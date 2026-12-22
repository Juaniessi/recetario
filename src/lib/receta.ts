// Armado de la página de una receta, al compilar.
import type { CollectionEntry } from 'astro:content';
import { enGramos } from './densidad.ts';
import { cantidad, rinde, unidades, type Cantidad } from './escala.ts';

// Los tipos salen del esquema de src/content.config.ts: no se escriben dos veces.
export type Receta = CollectionEntry<'recetas'>['data'];
export type Ingrediente = Receta['ingredientes'][number]['lista'][number];

const ENTIDADES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escapar = (t = '') => t.replace(/[&<>"]/g, (c) => ENTIDADES[c]);

// Una cantidad que el script de la página reescala. Si no escala, queda fija salvo
// por el % propio. «orden» es el lugar del ingrediente en la receta: así el % de
// uno cambia también sus cantidades en los pasos.
export function htmlCantidad(base: Cantidad, unidad?: string, escala = true, orden?: number): string {
  const datos = Array.isArray(base) ? base.join(',') : base;
  const ing = orden === undefined ? '' : ` data-ing="${orden}"`;
  return `<span class="cant${escala ? '' : ' fija'}" data-base="${datos}" data-unidad="${escapar(unidad)}"${ing}>${cantidad(base, 1, unidad)}</span>`;
}

export function htmlRinde(r: NonNullable<Receta['rinde']>): string {
  return `<span class="cant" data-base="${r.cantidad}" data-unidad="${escapar(r.unidad)}" data-entero>${rinde(r.cantidad, 1)} ${escapar(r.unidad)}</span>`;
}

export function htmlIngrediente(ing: Ingrediente, orden: number): string {
  if (ing.cantidad === undefined) return `<span class="cant fija">${escapar(ing.texto)}</span>`;
  return htmlCantidad(ing.cantidad, ing.unidad, ing.escala, orden);
}

// Lo que va en ml, en gramos: "" si ya está en gramos.
function htmlGramos(ing: Ingrediente, orden: number): string {
  if (ing.cantidad === undefined || ing.unidad !== 'ml') return '';
  const g = (v: number) => enGramos(v, ing.unidad, ing.liquido);
  const base: Cantidad = Array.isArray(ing.cantidad) ? [g(ing.cantidad[0]), g(ing.cantidad[1])] : g(ing.cantidad);
  return htmlCantidad(base, 'g', ing.escala, orden);
}

// La columna Peso de la lista: "150 g", o "15 ml = 14 g".
export function htmlPeso(ing: Ingrediente, orden: number): string {
  const gramos = htmlGramos(ing, orden);
  const tal = htmlIngrediente(ing, orden);
  return gramos ? `<span class="ml">${tal}<span class="igual"> = </span></span>${gramos}` : tal;
}

// "≈ 3,5 huevos", que el script de la página recalcula al escalar.
export function htmlUnidadNatural(ing: Ingrediente, orden: number): string {
  const u = ing.unidad_natural;
  if (!u || typeof ing.cantidad !== 'number') return '';
  const n = unidades(ing.cantidad, u.gramos);
  return `<span class="natural" data-ing="${orden}" data-base="${ing.cantidad}" data-gramos="${u.gramos}" data-nombre="${escapar(u.nombre)}" data-plural="${escapar(u.plural)}">≈ ${n} ${n === '1' ? escapar(u.nombre) : escapar(u.plural)}</span>`;
}

// Reemplaza {id} y {rinde} en el procedimiento por la cantidad escalable.
// Un {id} que no existe corta la compilación: mejor un error que un paso mudo.
export function reemplazarCantidades(html: string, receta: Receta, archivo: string): string {
  const todos = receta.ingredientes.flatMap((g) => g.lista);
  return html.replace(/\{([a-z0-9-]+)\}/g, (_, id: string) => {
    if (id === 'rinde') {
      if (!receta.rinde) throw new Error(`${archivo}: un paso usa {rinde} y la receta no tiene «rinde».`);
      return htmlRinde(receta.rinde);
    }
    const orden = todos.findIndex((i) => i.id === id);
    if (orden === -1) throw new Error(`${archivo}: un paso usa {${id}} y no hay ningún ingrediente con «id: ${id}».`);
    const gramos = htmlGramos(todos[orden], orden);
    return htmlIngrediente(todos[orden], orden) + (gramos && ` <span class="en-gramos">(${gramos})</span>`);
  });
}

export const ETIQUETAS = {
  estado: { final: 'Final', 'en-prueba': 'En prueba', pendiente: 'Pendiente' },
  sabor: { dulce: 'Dulce', salado: 'Salado' },
  equipo: { horno: 'Horno', waflera: 'Waflera', cacerola: 'Cacerola', sarten: 'Sartén', freezer: 'Freezer', 'sin-horno': 'Sin horno' },
};

// "pistacho" -> "Pistacho" · "dulce-de-leche" -> "Dulce de leche"
export function etiquetaIngrediente(slug: string): string {
  const t = slug.replaceAll('-', ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
}
