// Escribe una corrección en el archivo de la receta. Lo usa solo GitHub (y las pruebas):
// la página no necesita el lector de YAML.
import { isMap, isScalar, isSeq, parseDocument } from 'yaml';
import { camino, esDeIngredientes, esRenglon, huella, mismosLinks, type Correccion } from './correccion.ts';
import { cambiarRenglon, listasDe, ordenarListas, renglonesDe } from './cuerpo.ts';
import type { Cantidad } from './escala.ts';

const CAMBIO = 'La receta cambió después de que abriste la página. Recargala y volvé a corregir.';

export function corregir(md: string, c: Correccion): string {
  const m = /^---\n([\s\S]*?\n)---\n([\s\S]*)$/.exec(md.replaceAll('\r\n', '\n'));
  if (!m) throw new Error('La receta no tiene encabezado.');
  const doc = parseDocument(m[1]);
  let cuerpo = m[2];
  const renglones = renglonesDe(cuerpo);
  const listas = listasDe(cuerpo);

  // Primero se controla que las listas sean las que vio Juan; se ordenan al final, para
  // que los lugares de los otros cambios sigan valiendo.
  const delTexto = new Map<number, (number | string)[]>();
  const deIngredientes = c.ordenes.flatMap((o) => {
    const donde = camino(o.en);
    if (esDeIngredientes(o.en)) {
      const seq = doc.getIn(donde, true);
      if (!isSeq(seq) || huella(seq.items.map((i) => (isMap(i) ? String(i.get('nombre')) : ''))) !== o.era) throw new Error(CAMBIO);
      return [{ seq, orden: o.orden, viejos: [...seq.items] }];
    }
    const lista = listas[Number(donde[1])];
    if (!lista || huella(lista.items.map((i) => i.md)) !== o.era) throw new Error(CAMBIO);
    if (o.orden.some((x) => typeof x === 'number' && !lista.items[x])) throw new Error(CAMBIO);
    delTexto.set(lista.k, o.orden as (number | string)[]);
    return [];
  });

  for (const { en, era, va } of c.cambios) {
    const donde = camino(en);
    if (esRenglon(en)) {
      const n = Number(donde[1]);
      const antes = renglones.get(n);
      if (antes === undefined || huella(antes) !== era || typeof va !== 'string') throw new Error(CAMBIO);
      if (!mismosLinks(antes, va)) throw new Error('Un renglón perdió un link que tenía.');
      cuerpo = cambiarRenglon(cuerpo, n, va);
      continue;
    }
    const nodo = doc.getIn(donde, true);
    if (nodo === undefined) throw new Error(CAMBIO);
    const antes = (isScalar(nodo) ? nodo.value : (nodo as { toJSON(): unknown }).toJSON()) as string | Cantidad;
    if (huella(antes) !== era) throw new Error(CAMBIO);
    // Cambiar el valor y no el nodo conserva las comillas y los comentarios de al lado.
    if (isScalar(nodo) && !Array.isArray(va)) nodo.value = va;
    else {
      const nuevo = doc.createNode(va, { flow: true });
      nuevo.comment = (nodo as { comment?: string | null }).comment;
      doc.setIn(donde, nuevo);
    }
  }

  for (const { seq, orden, viejos } of deIngredientes) {
    seq.items = orden.map((o) => {
      if (typeof o === 'number') {
        if (!viejos[o]) throw new Error(CAMBIO);
        return viejos[o];
      }
      const nuevo = doc.createNode(o);
      // Un rango va en una línea, como en las demás recetas: [2, 3].
      const rango = isMap(nuevo) && nuevo.get('cantidad', true);
      if (isSeq(rango)) rango.flow = true;
      return nuevo;
    });
  }
  if (delTexto.size) cuerpo = ordenarListas(cuerpo, delTexto);
  return `---\n${doc.toString({ lineWidth: 0, flowCollectionPadding: false })}---\n${cuerpo}`;
}
