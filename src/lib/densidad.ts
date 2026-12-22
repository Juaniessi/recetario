// Cuánto pesa cada líquido, en gramos por mililitro, a temperatura ambiente. Juan
// pesa todo: lo que va en ml muestra al lado sus gramos. Son valores habituales; en
// los que cambian según la marca, se dice.
export const GRAMOS_POR_ML = {
  agua: 1,
  leche: 1.03,
  crema: 0.994, // 35 a 40 % de grasa
  'aceite-de-oliva': 0.913, // la norma da de 0,910 a 0,916
  'jugo-de-naranja': 1.038,
  'jugo-de-limon': 1.03,
  'vinagre-de-alcohol': 1.01,
  'pure-de-tomate': 1.045, // cambia según lo espeso
  'leche-de-coco': 1.005, // de 1,003 a 1,008
  'esencia-de-vainilla': 0.96, // con alcohol; sin alcohol pesa un poco más
} as const;
export type Liquido = keyof typeof GRAMOS_POR_ML;

// Una cantidad de la receta pasada a gramos. Lo que ya está en gramos queda igual.
export function enGramos(valor: number, unidad?: string, liquido?: Liquido): number {
  if (unidad !== 'ml' || !liquido) return valor;
  return Math.round(valor * GRAMOS_POR_ML[liquido] * 100) / 100;
}
