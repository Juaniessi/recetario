// «Corregir esta receta»: cantidades, textos, y ordenar, agregar y sacar. Viaja igual que una prueba anotada (ver
// pedido.ts). Cada cambio dice dónde va y lleva la huella de lo que había: si la receta
// cambió en el medio, no se pisa nada.
import { cantidad, leerNumero, type Cantidad } from './escala.ts';
import { GRAMOS_POR_ML, type Liquido } from './densidad.ts';
import { linkDeIssue } from './github.ts';
import { EN_LA_MASA, type EnLaMasa } from './panadero.ts';
import { escribirRenglon, fijos, leerRenglon } from './renglon.ts';

export interface Cambio {
  en: string; // "titulo", "datos.0.Horno", "ingredientes.0.lista.2.cantidad", "renglon.7"
  era: string; // la huella de lo que había
  va: string | Cantidad;
}
export interface IngredienteNuevo {
  id: string;
  nombre: string;
  cantidad?: Cantidad; // con su unidad; si no se pesa, «texto»
  unidad?: 'g' | 'ml';
  liquido?: Liquido;
  texto?: string;
  en_la_masa?: EnLaMasa;
}
// Cómo queda una lista: cada lugar es el índice de uno que estaba, o uno nuevo. El que no
// se nombra, se saca.
export interface Orden {
  en: string; // "ingredientes.0.lista" o "lista.2" (la tercera del texto)
  era: string; // la huella de los nombres, o de los renglones
  orden: (number | string | IngredienteNuevo)[];
}
export interface Correccion {
  tipo: 'correccion';
  receta: string;
  cambios: Cambio[];
  ordenes: Orden[];
}

export const LARGO = 1500;
export const LARGO_LINK = 7000; // GitHub corta los links más largos
const DONDE = /^(titulo|datos\.\d+\.[^.]+|ingredientes\.\d+\.lista\.\d+\.(nombre|nota|texto|funcion|cantidad|alternativa\.cantidad)|renglon\.\d+)$/;
const LISTA = /^(ingredientes\.\d+\.lista|lista\.\d+)$/;
export const esDeIngredientes = (en: string) => en.startsWith('ingredientes.');
export const esCantidad = (en: string) => en.endsWith('.cantidad');
export const esRenglon = (en: string) => en.startsWith('renglon.');
export const camino = (en: string): (string | number)[] => en.split('.').map((p) => (/^\d+$/.test(p) ? Number(p) : p));

// Un número corto que cambia si cambia el valor (FNV-1a).
export function huella(valor: string | Cantidad | string[]): string {
  let h = 0x811c9dc5;
  for (const c of JSON.stringify(valor)) h = Math.imul(h ^ (c.codePointAt(0) ?? 0), 0x01000193);
  return (h >>> 0).toString(36);
}

// "1.250" -> 1250 · "2,5" -> 2.5 · "2 a 3" -> [2, 3] · null si no se entiende
export function leerCantidad(texto: string): Cantidad | null {
  const uno = (t: string) => {
    const n = /^[\d.,]+$/.test(t) ? leerNumero(t) : null;
    return n && n <= 100000 ? n : null;
  };
  const partes = texto.trim().split(/\s*(?:\ba\b|-|–)\s*/);
  const [desde, hasta] = partes.map(uno);
  if (!desde || partes.length > 2) return null;
  if (partes.length === 1) return desde;
  return hasta && hasta > desde ? [desde, hasta] : null;
}

// Cómo se muestra en el cuadrito: el número exacto, sin redondear.
export const escribirCantidad = (c: Cantidad): string => (Array.isArray(c) ? c : [c]).map((n) => n.toLocaleString('es-AR', { maximumFractionDigits: 10 })).join(' a ');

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

const esId = (x: unknown): x is string => typeof x === 'string' && /^[a-z0-9-]+$/.test(x);

function ingredienteNuevo(x: Record<string, unknown>): IngredienteNuevo {
  if (!esId(x.id) || x.id === 'rinde') throw new Error('Un ingrediente nuevo no se entiende.');
  const i: IngredienteNuevo = { id: x.id, nombre: valorTexto(x.nombre) };
  if (x.texto !== undefined) return { ...i, texto: valorTexto(x.texto) };
  i.cantidad = valorCantidad(x.cantidad);
  if (x.unidad !== 'g' && x.unidad !== 'ml') throw new Error(`A «${i.nombre}» le falta la unidad: g o ml.`);
  i.unidad = x.unidad;
  if (x.unidad === 'ml') {
    if (typeof x.liquido !== 'string' || !Object.hasOwn(GRAMOS_POR_ML, x.liquido)) throw new Error(`Falta decir qué líquido es «${i.nombre}».`);
    i.liquido = x.liquido as Liquido;
  }
  if (x.en_la_masa !== undefined) {
    if (typeof x.en_la_masa !== 'string' || !Object.hasOwn(EN_LA_MASA, x.en_la_masa)) throw new Error(`No se entiende qué es «${i.nombre}» en la masa.`);
    i.en_la_masa = x.en_la_masa as EnLaMasa;
  }
  return i;
}

function revisarOrden(x: Record<string, unknown> | null): Orden {
  if (typeof x?.en !== 'string' || !LISTA.test(x.en) || typeof x.era !== 'string' || !Array.isArray(x.orden)) throw new Error('El pedido trae un cambio que no se entiende.');
  if (!x.orden.length) throw new Error('Una lista no puede quedar vacía.');
  const deIngredientes = esDeIngredientes(x.en);
  const orden = x.orden.map((o: unknown) => {
    if (Number.isInteger(o) && (o as number) >= 0) return o as number;
    if (deIngredientes && typeof o === 'object' && o !== null) return ingredienteNuevo(o as Record<string, unknown>);
    if (deIngredientes || typeof o !== 'string') throw new Error('El pedido trae un renglón que no se entiende.');
    const trozos = leerRenglon(valorTexto(o));
    if (fijos(trozos).some((f) => !f.startsWith('{'))) throw new Error('Un renglón nuevo no puede traer links.');
    return escribirRenglon(trozos);
  });
  const viejos = orden.filter((o) => typeof o === 'number');
  if (new Set(viejos).size !== viejos.length) throw new Error('El pedido repite un renglón.');
  return { en: x.en, era: x.era, orden };
}

// Revisa un pedido que llega de afuera. Lo que no cumple tira un error que se entiende.
export function revisarCorreccion(x: unknown): Correccion {
  if (!esCorreccion(x)) throw new Error('El pedido no se puede leer.');
  const p = x as Record<string, unknown>;
  if (typeof p.receta !== 'string' || !/^[a-z0-9-]+$/.test(p.receta)) throw new Error('El nombre de la receta no es válido.');
  const lista = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v : []);
  const ordenes = lista(p.ordenes).map(revisarOrden);
  if (!lista(p.cambios).length && !ordenes.length) throw new Error('No hay nada para cambiar.');
  const cambios = lista(p.cambios).map((c: Record<string, unknown> | null): Cambio => {
    if (typeof c?.en !== 'string' || !DONDE.test(c.en) || typeof c.era !== 'string') throw new Error('El pedido trae un cambio que no se entiende.');
    const va = esCantidad(c.en) ? valorCantidad(c.va) : esRenglon(c.en) ? escribirRenglon(leerRenglon(valorTexto(c.va))) : valorTexto(c.va);
    return { en: c.en, era: c.era, va };
  });
  if (new Set([...cambios, ...ordenes].map((c) => c.en)).size !== cambios.length + ordenes.length) throw new Error('El pedido cambia dos veces lo mismo.');
  return { tipo: 'correccion', receta: p.receta, cambios, ordenes };
}

// Las cantidades y los links que un renglón tenía y ya no tiene.
export function faltantes(antes: string, ahora: string): string[] {
  const quedan = fijos(leerRenglon(ahora));
  return fijos(leerRenglon(antes)).filter((f) => {
    const i = quedan.indexOf(f);
    if (i !== -1) quedan.splice(i, 1);
    return i === -1;
  });
}
// Los links no se tocan desde la página: ni se pierden ni aparecen otros.
export const mismosLinks = (antes: string, ahora: string) => {
  const links = (md: string) => fijos(leerRenglon(md)).filter((f) => !f.startsWith('{'));
  return links(antes).join() === links(ahora).join();
};

// "Azúcar rubia (o mascabo)" -> "azucar-rubia", sin repetir los que ya están.
export function idNuevo(nombre: string, usados: Iterable<string>): string {
  const base =
    nombre.replace(/[(,].*$/, '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30).replace(/-$/, '') || 'ingrediente';
  const ya = new Set([...usados, 'rinde']);
  let id = base;
  for (let n = 2; ya.has(id); n++) id = `${base}-${n}`;
  return id;
}

export const conUnidad = (c: string | Cantidad, unidad = 'g') => (typeof c === 'string' ? c : cantidad(c, 1, unidad));

// «resumen» son los renglones que se leen en GitHub: "Sal: 6 g → 4 g".
export function linkDeCorreccion(c: Correccion, titulo: string, resumen: string[]): string {
  const lista = resumen.map((r) => `- ${r.replace(/[\\`*_[\]<>@#]/g, '\\$&')}`).join('\n');
  return linkDeIssue(`Corregir: ${titulo}`, `Tocá el botón verde para corregir **${titulo}**:\n\n${lista}`, c);
}
