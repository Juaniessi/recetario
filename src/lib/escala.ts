// Cuentas del escalado. Sin DOM: se usan en la página y en los tests.
import { enGramos, type Liquido } from './densidad.ts';

// Una cantidad de la receta: un número o un rango [desde, hasta].
export type Cantidad = number | [number, number];

export type Molde =
  | { forma: 'rectangular'; ancho: number; largo: number }
  | { forma: 'redondo'; diametro: number };

// Lo que hace falta de los ingredientes para sumar la masa.
export interface GrupoDeMasa {
  grupo?: string;
  fuera_de_la_masa?: boolean;
  lista: { cantidad?: Cantidad; unidad?: string; liquido?: Liquido; escala: boolean; opcional: boolean }[];
}

// Redondeo de cocina: un decimal debajo de 10, enteros arriba.
export function redondear(valor: number): number {
  if (valor < 10) return Math.round(valor * 10) / 10;
  return Math.round(valor);
}

// 1.5 -> "1,5" · 384 -> "384" · 1200 -> "1.200"
export function numero(valor: number): string {
  return valor.toLocaleString('es-AR', { maximumFractionDigits: 2 });
}

export function cantidad(base: Cantidad, factor: number, unidad?: string): string {
  const [desde, hasta] = Array.isArray(base) ? base : [base];
  const a = numero(redondear(desde * factor));
  const texto = hasta === undefined ? a : `${a}–${numero(redondear(hasta * factor))}`;
  return unidad ? `${texto} ${unidad}` : texto;
}

// Piezas, porciones, paletas: siempre enteros, nunca menos de 1.
export function rinde(base: number, factor: number): number {
  return Math.max(1, Math.round(base * factor));
}

export function superficie(molde: Molde): number {
  if (molde.forma === 'redondo') return Math.PI * (molde.diametro / 2) ** 2;
  return molde.ancho * molde.largo;
}

// Mismo espesor: escala por superficie. 30×30 sobre 20×20 = 2,25.
export function factorPorMolde(original: Molde, nuevo: Molde): number {
  return superficie(nuevo) / superficie(original);
}

// "Tengo 384 g de huevo": el factor sale de lo que hay contra lo que pide.
export function factorDesde(base: Cantidad, tengo: number): number {
  const pide = Array.isArray(base) ? base[0] : base;
  return tengo / pide;
}

// "Tengo 3 huevos de 50 g" sobre una receta que pide 175 g.
export function factorPorUnidades(base: number, unidades: number, gramosPorUnidad: number): number {
  return (unidades * gramosPorUnidad) / base;
}

// 175 g de huevo a 50 g cada uno -> "3,5". Redondea a medio.
export function unidades(gramos: number, gramosPorUnidad: number): string {
  return numero(Math.round((gramos / gramosPorUnidad) * 2) / 2);
}

// Un número como lo escribe Juan: el punto separa miles y la coma, decimales. Un punto
// que no puede ser de miles («4.5») se toma como coma: hay teclados que traen solo ese.
// NaN si no es un número.
function aNumero(texto: string): number {
  const deMiles = /^[-+]?[1-9]\d{0,2}(\.\d{3})+(,\d*)?$/.test(texto);
  return Number((deMiles ? texto.replaceAll('.', '') : texto).replace(',', '.'));
}

// Por cuánto multiplicar, como salga: "3", "3x", "x0,75", "× 1,5", "3/4", "½". Hasta 100:
// más que eso es un peso escrito en el lugar equivocado. null si no se entiende.
export function leerFactor(texto: string): number | null {
  const t = texto.normalize('NFKC').replace(/[\s×x*]/gi, '').replace('⁄', '/');
  const partes = t.split('/').map(aNumero);
  const f = partes.length === 2 ? partes[0] / partes[1] : partes[0];
  return t && partes.length <= 2 && Number.isFinite(f) && f > 0 && f <= 100 ? f : null;
}

// Lo que se escribe en el cuadrito de %: "10", "-5", "+2,5", "10 %". Vacío o un
// signo solo es 0 (se está escribiendo); null si no es un porcentaje que sirva.
export function leerPorcentaje(texto: string): number | null {
  const t = texto.replace(/[\s%]/g, '').replace('−', '-');
  if (t === '' || t === '-' || t === '+') return 0;
  const valor = aNumero(t);
  return Number.isFinite(valor) && valor > -100 && valor <= 500 ? valor : null;
}

// 10 -> "+10 %" · -2.5 -> "−2,5 %"
export function porcentaje(valor: number): string {
  return `${valor < 0 ? '−' : '+'}${numero(Math.abs(valor))} %`;
}

// Lo que un ingrediente suma a la masa, en gramos: 0 si no cuenta.
export function pesoEnMasa(g: GrupoDeMasa, i: GrupoDeMasa['lista'][number]): number {
  if (g.fuera_de_la_masa || i.cantidad === undefined || !i.escala || i.opcional) return 0;
  return enGramos(Array.isArray(i.cantidad) ? (i.cantidad[0] + i.cantidad[1]) / 2 : i.cantidad, i.unidad, i.liquido);
}

// Masa total de la receta: lo que tiene cantidad y escala, sin opcionales ni
// grupos marcados fuera_de_la_masa. Los ml cuentan por lo que
// pesan y un rango, por su punto medio.
export function masaTotal(ingredientes: GrupoDeMasa[]) {
  let total = 0;
  const fuera: string[] = [];
  for (const g of ingredientes) {
    if (g.fuera_de_la_masa) {
      fuera.push(g.grupo ?? 'un grupo');
      continue;
    }
    for (const i of g.lista) {
      total += pesoEnMasa(g, i);
    }
  }
  return { total, fuera };
}

// "2,25" -> 2.25 · "1.000" -> 1000. Devuelve null si no es un número positivo.
export function leerNumero(texto: string): number | null {
  const valor = aNumero(texto.trim());
  return Number.isFinite(valor) && valor > 0 ? valor : null;
}
