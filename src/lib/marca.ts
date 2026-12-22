// «Cómo está esta receta»: marcarla como probada, de la casa o en desuso. Viaja igual
// que una prueba anotada (ver pedido.ts). Lleva solo lo que cambió: si el celular tenía
// abierta una versión vieja de la página, no pisa lo demás.
import { linkDeIssue } from './github.ts';

export const ESTADOS = ['en-prueba', 'final', 'pendiente'] as const;
export type Estado = (typeof ESTADOS)[number];
export const NOMBRE_ESTADO: Record<Estado, string> = { 'en-prueba': 'En prueba', final: 'Ya probada', pendiente: 'Pendiente' };

export interface Marca {
  tipo: 'marca';
  receta: string; // el nombre del archivo, sin .md
  estado?: Estado;
  de_la_casa?: boolean;
  en_desuso?: boolean | string; // true, o el nombre de la que la reemplaza
}

const esNombre = (x: unknown): x is string => typeof x === 'string' && /^[a-z0-9-]+$/.test(x);

export const esMarca = (x: unknown): boolean => typeof x === 'object' && x !== null && (x as Record<string, unknown>).tipo === 'marca';

// Revisa un pedido que llega de afuera. Lo que no cumple tira un error que se entiende.
export function revisarMarca(x: unknown): Marca {
  if (!esMarca(x)) throw new Error('El pedido no se puede leer.');
  const p = x as Record<string, unknown>;
  if (!esNombre(p.receta)) throw new Error('El nombre de la receta no es válido.');
  const m: Marca = { tipo: 'marca', receta: p.receta };
  if (p.estado !== undefined) {
    const estado = ESTADOS.find((e) => e === p.estado);
    if (!estado) throw new Error('El estado no es válido.');
    m.estado = estado;
  }
  if (p.de_la_casa !== undefined) {
    if (typeof p.de_la_casa !== 'boolean') throw new Error('«De la casa» tiene que ser sí o no.');
    m.de_la_casa = p.de_la_casa;
  }
  if (p.en_desuso !== undefined) {
    if (typeof p.en_desuso !== 'boolean' && !esNombre(p.en_desuso)) throw new Error('El nombre de la receta que la reemplaza no es válido.');
    if (p.en_desuso === p.receta) throw new Error('Una receta no se puede reemplazar a sí misma.');
    m.en_desuso = p.en_desuso;
  }
  if (m.estado === undefined && m.de_la_casa === undefined && m.en_desuso === undefined) throw new Error('No hay nada para cambiar.');
  if (m.de_la_casa && m.en_desuso) throw new Error('Una receta en desuso no puede ser «De la casa».');
  return m;
}

// "ya probada, de la casa". «nombre» da el título de la que la reemplaza, si se sabe.
export function describir(m: Marca, nombre = (id: string) => id): string {
  const partes = [
    m.estado && NOMBRE_ESTADO[m.estado].toLowerCase(),
    m.de_la_casa !== undefined && (m.de_la_casa ? 'de la casa' : 'ya no es de la casa'),
    m.en_desuso !== undefined &&
      (m.en_desuso === false ? 'se vuelve a hacer' : m.en_desuso === true ? 'en desuso' : `en desuso, ahora hacemos ${nombre(m.en_desuso)}`),
  ];
  return partes.filter(Boolean).join('; ');
}

export function linkDeMarca(m: Marca, titulo: string, nombre?: (id: string) => string): string {
  return linkDeIssue(`Marcar: ${titulo}`, `Tocá el botón verde para marcar **${titulo}**: ${describir(m, nombre)}.`, m);
}

// Dónde empieza y termina el encabezado de una receta.
function encabezado(lineas: string[]): number {
  const fin = lineas.indexOf('---', 1);
  if (lineas[0] !== '---' || fin === -1) throw new Error('La receta no tiene encabezado.');
  return fin;
}
const valor = (lineas: string[], fin: number, clave: string) =>
  lineas.slice(0, fin).find((l) => l.startsWith(`${clave}:`))?.slice(clave.length + 1).replace(/\s#.*$/, '').trim();

export const estaEnDesuso = (md: string): boolean => {
  const lineas = md.replaceAll('\r\n', '\n').split('\n');
  return !['false', undefined].includes(valor(lineas, encabezado(lineas), 'en_desuso'));
};

// Cambia las líneas del encabezado, sin tocar el resto. En desuso y de la casa no van
// juntas: marcar una saca la otra.
export function marcar(md: string, m: Marca): string {
  const lineas = md.replaceAll('\r\n', '\n').split('\n');
  const fin = encabezado(lineas);
  let casa = m.de_la_casa ?? valor(lineas, fin, 'de_la_casa') === 'true';
  let desuso = m.en_desuso === undefined ? (valor(lineas, fin, 'en_desuso') ?? 'false') : String(m.en_desuso);
  if (m.en_desuso) casa = false;
  if (m.de_la_casa) desuso = 'false';
  const estado = m.estado ?? valor(lineas, fin, 'estado');
  if (!estado) throw new Error('La receta no dice en qué estado está.');
  const cabeza = lineas.slice(0, fin).filter((l) => !/^(de_la_casa|en_desuso):/.test(l));
  const donde = cabeza.findIndex((l) => l.startsWith('estado:'));
  cabeza.splice(donde, 1, `estado: ${estado}`, ...(casa ? ['de_la_casa: true'] : []), ...(desuso === 'false' ? [] : [`en_desuso: ${desuso}`]));
  return [...cabeza, ...lineas.slice(fin)].join('\n');
}
