// «Anotar una prueba»: la página arma un pedido, Juan lo aprueba en GitHub (crea
// un issue) y .github/workflows/pedidos.yml lo escribe en la receta con
// scripts/aplicar-pedido.ts. Lo usan las dos puntas; sin DOM y sin archivos.

export interface Prueba {
  receta: string; // el nombre del archivo, sin .md
  fecha: string; // AAAA-MM-DD
  variante: string; // "molde de 25 × 25", "×1,5"
  minutos: number | null; // de horno
  centro: number | null; // °C en el centro
  texto: string;
}

export const LARGO_TEXTO = 1500;
export const LARGO_VARIANTE = 200;
const REPO = 'https://github.com/Juaniessi/recetario';

// "2026-12-22" -> "22/12/2026"
export const fechaLegible = (fecha: string) => fecha.split('-').reverse().join('/');

// La fecha local de esta máquina (toISOString da la de Londres: a la noche, mañana).
export function aFecha(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function esFecha(t: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
  const d = new Date(`${t}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(t);
}

const enUnRenglon = (t: string) => t.replace(/\s+/g, ' ').trim();

// Revisa un pedido que llega de afuera. Lo que no cumple tira un error que se entiende.
export function revisar(x: unknown): Prueba {
  if (typeof x !== 'object' || x === null) throw new Error('El pedido no se puede leer.');
  const p = x as Record<string, unknown>;
  const texto = typeof p.texto === 'string' ? enUnRenglon(p.texto) : '';
  const variante = typeof p.variante === 'string' ? enUnRenglon(p.variante) : '';
  const numero = (v: unknown, nombre: string, hasta: number) => {
    if (v === null || v === undefined) return null;
    if (typeof v !== 'number' || !(v > 0) || v > hasta) throw new Error(`${nombre}: el número no es válido.`);
    return v;
  };
  if (typeof p.receta !== 'string' || !/^[a-z0-9-]+$/.test(p.receta)) throw new Error('El nombre de la receta no es válido.');
  if (typeof p.fecha !== 'string' || !esFecha(p.fecha)) throw new Error('La fecha no es válida.');
  if (!texto) throw new Error('Falta contar cómo salió.');
  if (texto.length > LARGO_TEXTO) throw new Error(`El texto es muy largo (hasta ${LARGO_TEXTO} letras).`);
  if (variante.length > LARGO_VARIANTE) throw new Error(`La variante es muy larga (hasta ${LARGO_VARIANTE} letras).`);
  return {
    receta: p.receta,
    fecha: p.fecha,
    variante,
    minutos: numero(p.minutos, 'Tiempo de horno', 1440),
    centro: numero(p.centro, 'Temperatura del centro', 300),
    texto,
  };
}

// El link que abre GitHub con el pedido escrito. El JSON del final es lo que lee el programa.
export function linkDelPedido(p: Prueba, titulo: string): string {
  const cuerpo = [
    `Tocá el botón verde para anotar esta prueba en **${titulo}**.`,
    '',
    '```json',
    JSON.stringify(p),
    '```',
  ].join('\n');
  const q = new URLSearchParams({ title: `Prueba: ${titulo} (${fechaLegible(p.fecha)})`, body: cuerpo });
  return `${REPO}/issues/new?${q}`;
}

// El pedido que trae un issue, o null si es un issue común.
export function leerPedido(cuerpo: string): Prueba | null {
  const json = /```json\s*\n([\s\S]*?)\n\s*```/.exec(cuerpo)?.[1];
  if (!json) return null;
  let x: unknown;
  try {
    x = JSON.parse(json);
  } catch {
    throw new Error('El pedido llegó cortado o cambiado.');
  }
  return revisar(x);
}

// Lo que escribe Juan va como texto: sin HTML, sin formato y sin llaves (en una
// receta, {algo} es la cantidad de un ingrediente y cortaría la compilación).
function comoTexto(t: string): string {
  return t
    .replace(/[\\`*_[\]]/g, '\\$&')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('{', '(')
    .replaceAll('}', ')');
}

const coma = (n: number) => String(n).replace('.', ',');

export function renglon(p: Prueba): string {
  const titulo = fechaLegible(p.fecha) + (p.variante ? ` — ${comoTexto(p.variante)}` : '');
  const medidas = [
    p.minutos !== null && `${coma(p.minutos)} minutos de horno`,
    p.centro !== null && `${coma(p.centro)} °C en el centro`,
  ].filter((m) => m !== false);
  return `- **${titulo}.** ${medidas.length ? `${medidas.join(', ')}. ` : ''}${comoTexto(p.texto)}`;
}

// Suma el renglón al final de «Registro de pruebas». Si la receta no tiene esa
// sección, la crea en su lugar: antes de «Pendiente», o al final.
export function anotar(md: string, p: Prueba): string {
  const lineas = md.replaceAll('\r\n', '\n').trimEnd().split('\n');
  const nuevo = renglon(p);
  const seccion = lineas.findIndex((l) => /^## Registro de pruebas\s*$/.test(l));
  if (seccion === -1) {
    const pendiente = lineas.findIndex((l) => /^## Pendiente/.test(l));
    const bloque = ['## Registro de pruebas', '', nuevo];
    if (pendiente === -1) lineas.push('', ...bloque);
    else lineas.splice(pendiente, 0, ...bloque, '');
  } else {
    let fin = lineas.findIndex((l, i) => i > seccion && /^## /.test(l));
    if (fin === -1) fin = lineas.length;
    while (lineas[fin - 1].trim() === '') fin--;
    // Pegado al último renglón de la lista; separado si lo de arriba es el título o un párrafo.
    const enLista = lineas.slice(seccion + 1, fin).some((l) => l.startsWith('- '));
    lineas.splice(fin, 0, ...(enLista ? [nuevo] : ['', nuevo]));
  }
  return `${lineas.join('\n')}\n`;
}
