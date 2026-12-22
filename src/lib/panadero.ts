// Porcentaje panadero: cuánto es cada ingrediente sobre el total de harina, y la
// hidratación de la masa. Sin DOM: lo usan la página al compilar y el navegador.
import { numero } from './escala.ts';

// Qué es cada cosa en la masa. «agua»: cuánta agua trae, en % de su peso (valores
// habituales, aproximados). «liquido»: si se cuenta entero entre los líquidos.
export const EN_LA_MASA = {
  harina: { nombre: 'harina', agua: 0, liquido: false },
  agua: { nombre: 'agua', agua: 100, liquido: true },
  leche: { nombre: 'leche', agua: 87, liquido: true },
  huevo: { nombre: 'huevos', agua: 75, liquido: true },
  aceite: { nombre: 'aceite', agua: 0, liquido: true },
  manteca: { nombre: 'manteca', agua: 16, liquido: false },
  miel: { nombre: 'miel', agua: 17, liquido: false },
} as const;
export type EnLaMasa = keyof typeof EN_LA_MASA;

export interface Parte {
  orden: number; // el lugar del ingrediente en la receta
  peso: number;
  es?: EnLaMasa;
  rango?: boolean; // la receta da «80 a 110»: se cuenta el punto medio
}

export interface Panadero {
  harina: number;
  porOrden: Map<number, number>; // % de cada ingrediente sobre la harina
  hidratacion: number;
  agua: [string, number][]; // de dónde sale el agua
  liquidos: number;
  liquido: [string, number][]; // cada líquido, entero
  aproximado: boolean; // algo de la harina o de los líquidos es un rango
}

export function panadero(partes: Parte[]): Panadero | null {
  const harina = partes.reduce((t, p) => t + (p.es === 'harina' ? p.peso : 0), 0);
  if (!harina) return null;
  const agua = new Map<string, number>();
  const liquido = new Map<string, number>();
  const sumar = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
  for (const p of partes) {
    if (!p.es) continue;
    const t = EN_LA_MASA[p.es];
    const pct = (p.peso / harina) * 100;
    if (t.agua) sumar(agua, t.nombre, (pct * t.agua) / 100);
    if (t.liquido) sumar(liquido, t.nombre, pct);
  }
  const ordenar = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]);
  const total = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
  return {
    harina,
    porOrden: new Map(partes.map((p) => [p.orden, (p.peso / harina) * 100])),
    hidratacion: total(agua),
    agua: ordenar(agua),
    liquidos: total(liquido),
    liquido: ordenar(liquido),
    aproximado: partes.some((p) => p.es && p.rango),
  };
}

// 60 -> "60 %" · 31.32 -> "31,3 %" · 3.75 -> "3,75 %" · 0.25 -> "0,25 %"
export function pct(v: number): string {
  const decimales = v < 10 ? 100 : 10;
  return `${numero(Math.round(v * decimales) / decimales)} %`;
}

const unDecimal = (v: number) => `${numero(Math.round(v * 10) / 10)} %`;
const lista = (partes: [string, number][], union: string) => partes.map(([n, v]) => `${n} ${unDecimal(v).replace(" ", "\u00a0")}`).join(union); // el % no se separa del número

// De dónde sale el agua. El agua que trae un ingrediente no es su % sobre la harina
// (la manteca del pan dulce es 36 %, y su agua, 5,8 %): por eso se aclara «que aportan».
function textoAgua(agua: [string, number][]): string {
  const sola = agua.filter(([n]) => n === 'agua');
  const resto = agua.filter(([n]) => n !== 'agua');
  if (!resto.length) return lista(sola, '');
  if (!sola.length) return `agua que aportan: ${lista(resto, ', ')}`;
  return `${lista(sola, '')} + la que aportan: ${lista(resto, ', ')}`;
}

// Los textos del cuadro de hidratación, para la página y para el navegador.
export function textos(p: Panadero) {
  const aprox = p.aproximado ? '≈ ' : '';
  return {
    hidratacion: aprox + unDecimal(p.hidratacion),
    agua: textoAgua(p.agua),
    liquidos: aprox + unDecimal(p.liquidos),
    liquido: lista(p.liquido, ' + '),
  };
}
