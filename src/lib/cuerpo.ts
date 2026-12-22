// El cuerpo de una receta (procedimiento, notas, pruebas) visto como listas de renglones,
// para poder corregirlos, ordenarlos, agregar y sacar. Sin DOM.

export interface Renglon {
  n: number; // su lugar entre los que tienen algo escrito
  md: string;
}
export interface Item extends Renglon {
  desde: number; // las líneas del archivo que ocupa, con lo que cuelga de él
  hasta: number;
  hijos: Renglon[]; // viñetas o texto de adentro: van con el renglón
}
export interface Lista {
  k: number; // su lugar entre las listas de la receta
  tipo: 'pasos' | 'puntos';
  seccion: string;
  primero: number; // con qué número empieza
  sigue: boolean; // sigue la cuenta de la lista anterior (hay un subtítulo en el medio)
  items: Item[];
}
export type Parte = { titulo: string } | { suelto: Renglon } | { lista: Lista };

const lineasDe = (cuerpo: string) => cuerpo.replaceAll('\r\n', '\n').split('\n');

export function partes(cuerpo: string): Parte[] {
  const salida: Parte[] = [];
  let seccion = '';
  let lista: Lista | null = null;
  let anterior: Lista | null = null; // la última de pasos de esta sección
  let k = 0;
  let n = -1;
  lineasDe(cuerpo).forEach((l, i) => {
    if (!l.trim()) return;
    n++;
    const titulo = /^#+\s+(.*)$/.exec(l)?.[1];
    if (titulo) {
      salida.push({ titulo });
      seccion = titulo;
      lista = anterior = null;
      return;
    }
    const item = /^(?:(\d+)\.|[-*])\s+(.*)$/.exec(l);
    if (item) {
      const tipo = item[1] ? 'pasos' : 'puntos';
      if (lista?.tipo !== tipo) {
        const primero = Number(item[1] ?? 0);
        lista = { k: k++, tipo, seccion, primero, sigue: !!anterior && tipo === 'pasos' && primero === anterior.primero + anterior.items.length, items: [] };
        if (tipo === 'pasos') anterior = lista;
        salida.push({ lista });
      }
      lista.items.push({ n, md: item[2], desde: i, hasta: i + 1, hijos: [] });
      return;
    }
    const tabla = /^\s*\|/.test(l);
    const md = l.replace(/^\s+(?:(?:\d+\.|[-*])\s+)?/, '');
    if (/^\s/.test(l) && lista) {
      const padre = lista.items[lista.items.length - 1];
      padre.hasta = i + 1;
      if (!tabla) padre.hijos.push({ n, md });
      return;
    }
    lista = null;
    if (!tabla) salida.push({ suelto: { n, md } });
  });
  return salida;
}

export const listasDe = (cuerpo: string): Lista[] => partes(cuerpo).flatMap((p) => ('lista' in p ? [p.lista] : []));

export const renglonesDe = (cuerpo: string): Map<number, string> =>
  new Map(
    partes(cuerpo)
      .flatMap((p) => ('suelto' in p ? [p.suelto] : 'lista' in p ? p.lista.items.flatMap((i) => [i, ...i.hijos]) : []))
      .map((r) => [r.n, r.md]),
  );

// Cambia el texto del renglón n. Lo demás queda igual.
export function cambiarRenglon(cuerpo: string, n: number, md: string): string {
  let i = -1;
  return lineasDe(cuerpo)
    .map((l) => (l.trim() && ++i === n ? (/^\s*(?:(?:\d+\.|[-*])\s+)?/.exec(l)?.[0] ?? '') + md : l))
    .join('\n');
}

// Reescribe listas con otro orden: cada lugar es un renglón que estaba (su índice) o el
// texto de uno nuevo. Los que no se nombran se sacan. Los pasos se numeran de nuevo.
export function ordenarListas(cuerpo: string, ordenes: Map<number, (number | string)[]>): string {
  const lineas = lineasDe(cuerpo);
  const listas = listasDe(cuerpo);
  let siguiente = 1; // el número que le toca al próximo paso
  const nuevas = listas.map((l) => {
    const orden = ordenes.get(l.k) ?? l.items.map((_, i) => i);
    const desde = l.sigue ? siguiente : l.primero;
    if (l.tipo === 'pasos') siguiente = desde + orden.length;
    return orden.flatMap((o, i) => {
      const signo = l.tipo === 'pasos' ? `${desde + i}. ` : '- ';
      if (typeof o === 'string') return [signo + o];
      const [primera, ...resto] = lineas.slice(l.items[o].desde, l.items[o].hasta);
      return [primera.replace(/^(?:\d+\.|[-*])\s+/, signo), ...resto];
    });
  });
  // De abajo para arriba, así los lugares de las de arriba no se corren.
  for (const l of [...listas].reverse()) {
    const desde = l.items[0].desde;
    lineas.splice(desde, l.items[l.items.length - 1].hasta - desde, ...nuevas[l.k]);
  }
  return lineas.join('\n');
}
