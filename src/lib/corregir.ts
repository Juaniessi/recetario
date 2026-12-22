// Escribe una corrección en el archivo de la receta. Lo usa solo GitHub (y las pruebas):
// la página no necesita el lector de YAML.
import { isScalar, parseDocument } from 'yaml';
import { camino, esRenglon, huella, mismosFijos, renglonesDe, type Correccion } from './correccion.ts';
import { cambiarRenglon } from './renglon.ts';
import type { Cantidad } from './escala.ts';

const CAMBIO = 'La receta cambió después de que abriste la página. Recargala y volvé a corregir.';

export function corregir(md: string, c: Correccion): string {
  const m = /^---\n([\s\S]*?\n)---\n([\s\S]*)$/.exec(md.replaceAll('\r\n', '\n'));
  if (!m) throw new Error('La receta no tiene encabezado.');
  const doc = parseDocument(m[1]);
  let cuerpo = m[2];
  const renglones = renglonesDe(cuerpo);
  for (const { en, era, va } of c.cambios) {
    const donde = camino(en);
    if (esRenglon(en)) {
      const n = Number(donde[1]);
      const antes = renglones.get(n);
      if (antes === undefined || huella(antes) !== era || typeof va !== 'string') throw new Error(CAMBIO);
      if (!mismosFijos(antes, va)) throw new Error('A un paso le falta una cantidad o un link que tenía.');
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
  return `---\n${doc.toString({ lineWidth: 0, flowCollectionPadding: false })}---\n${cuerpo}`;
}
