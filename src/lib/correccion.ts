// «Corregir esta receta»: cantidades y textos. Viaja igual que una prueba anotada (ver
// pedido.ts). Cada cambio dice dónde va y lleva la huella de lo que había: si la receta
// cambió en el medio, no se pisa nada.
import { cantidad, type Cantidad } from './escala.ts';
import { linkDeIssue } from './github.ts';
import { bloques, escribirRenglon, fijos, leerRenglon } from './renglon.ts';

export interface Cambio {
  en: string; // "titulo", "datos.0.Horno", "ingredientes.0.lista.2.cantidad", "renglon.7"
  era: string; // la huella de lo que había
  va: string | Cantidad;
}
export interface Correccion {
  tipo: 'correccion';
  receta: string;
  cambios: Cambio[];
}

export const LARGO = 1500;
export const LARGO_LINK = 7000; // GitHub corta los links más largos
const DONDE = /^(titulo|datos\.\d+\.[^.]+|ingredientes\.\d+\.lista\.\d+\.(nombre|nota|texto|funcion|cantidad|alternativa\.cantidad)|renglon\.\d+)$/;
export const esCantidad = (en: string) => en.endsWith('.cantidad');
export const esRenglon = (en: string) => en.startsWith('renglon.');
export const camino = (en: string): (string | number)[] => en.split('.').map((p) => (/^\d+$/.test(p) ? Number(p) : p));

// Un número corto que cambia si cambia el valor (FNV-1a).
export function huella(valor: string | Cantidad): string {
  let h = 0x811c9dc5;
  for (const c of JSON.stringify(valor)) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 0x01000193);
  return (h >>> 0).toString(36);
}

// "1.250" -> 1250 · "2,5" -> 2.5 · "2 a 3" -> [2, 3] · null si no se entiende
export function leerCantidad(texto: string): Cantidad | null {
  const uno = (t: string) => {
    const limpio = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) ? t.replaceAll('.', '') : t;
    const n = /^\d+([.,]\d+)?$/.test(limpio) ? Number(limpio.replace(',', '.')) : 0;
    return n > 0 && n <= 100000 ? n : null;
  };
  const partes = texto.trim().split(/\s*(?:\ba\b|-|–)\s*/);
  const [desde, hasta] = partes.map(uno);
  if (!desde || partes.length > 2) return null;
  if (partes.length === 1) return desde;
  return hasta && hasta > desde ? [desde, hasta] : null;
}

// Cómo se muestra en el cuadrito: el número exacto, sin redondear.
export const escribirCantidad = (c: Cantidad): string => (Array.isArray(c) ? c : [c]).map((n) => String(n).replace('.', ',')).join(' a ');

export const esCorreccion = (x: unknown): boolean => typeof x === 'object' && x !== null && (x as Record<string, unknown>).tipo === 'correccion';

function valorCantidad(v: unknown): Cantidad {
  const bien = (n: unknown): n is number => typeof n === 'number' && n > 0 && n <= 100000;
  if (bien(v)) return v;
  if (Array.isArray(v) && v.length === 2 && bien(v[0]) && bien(v[1]) && v[0] < v[1]) return [v[0], v[1]];
  throw new Error('Una de las cantidades no es válida.');
}
function valorTexto(v: unknown): string {
  const t = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
  if (!t) throw new Error('Un texto quedó vacío.');
  if (t.length > LARGO) throw new Error(`Un texto es muy largo (hasta ${LARGO} letras).`);
  return t;
}

// Revisa un pedido que llega de afuera. Lo que no cumple tira un error que se entiende.
export function revisarCorreccion(x: unknown): Correccion {
  if (!esCorreccion(x)) throw new Error('El pedido no se puede leer.');
  const p = x as Record<string, unknown>;
  if (typeof p.receta !== 'string' || !/^[a-z0-9-]+$/.test(p.receta)) throw new Error('El nombre de la receta no es válido.');
  if (!Array.isArray(p.cambios) || !p.cambios.length) throw new Error('No hay nada para cambiar.');
  const cambios = p.cambios.map((c: Record<string, unknown> | null): Cambio => {
    if (typeof c?.en !== 'string' || !DONDE.test(c.en) || typeof c.era !== 'string') throw new Error('El pedido trae un cambio que no se entiende.');
    const va = esCantidad(c.en) ? valorCantidad(c.va) : esRenglon(c.en) ? escribirRenglon(leerRenglon(valorTexto(c.va))) : valorTexto(c.va);
    return { en: c.en, era: c.era, va };
  });
  if (new Set(cambios.map((c) => c.en)).size !== cambios.length) throw new Error('El pedido cambia dos veces lo mismo.');
  return { tipo: 'correccion', receta: p.receta, cambios };
}

// Un renglón corregido tiene que conservar sus cantidades y sus links.
export function faltantes(antes: string, ahora: string): string[] {
  const quedan = fijos(leerRenglon(ahora));
  return fijos(leerRenglon(antes)).filter((f) => {
    const i = quedan.indexOf(f);
    if (i !== -1) quedan.splice(i, 1);
    return i === -1;
  });
}
export const mismosFijos = (antes: string, ahora: string) => fijos(leerRenglon(antes)).join() === fijos(leerRenglon(ahora)).join();

export const conUnidad = (c: string | Cantidad, unidad = 'g') => (typeof c === 'string' ? c : cantidad(c, 1, unidad));

// Los renglones de una receta por su lugar, para la página y para el programa.
export const renglonesDe = (cuerpo: string) => new Map(bloques(cuerpo).flatMap((b) => ('n' in b ? [[b.n, b.md] as const] : [])));

// «resumen» son los renglones que se leen en GitHub: "Sal: 6 g → 4 g".
export function linkDeCorreccion(c: Correccion, titulo: string, resumen: string[]): string {
  const lista = resumen.map((r) => `- ${r.replace(/[\\`*_[\]<>@#]/g, '\\$&')}`).join('\n');
  return linkDeIssue(`Corregir: ${titulo}`, `Tocá el botón verde para corregir **${titulo}**:\n\n${lista}`, c);
}
