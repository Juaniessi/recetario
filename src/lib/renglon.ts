// Un renglón de una receta (un paso, una nota), en trozos: para corregirlo en la página
// sin que se vean los signos de Markdown, y volver a escribirlo. Sin DOM.

export type Trozo =
  | { tipo: 'texto'; texto: string }
  | { tipo: 'dato'; id: string } // {id}: la cantidad de un ingrediente
  | { tipo: 'link'; texto: string; md: string } // no se edita: viaja como está
  | { tipo: 'negrita' | 'cursiva'; dentro: Trozo[] };

const PIEZA = /\\([\\`*_[\]<>#+.{}-])|&(amp|lt|gt);|\{([a-z0-9-]+)\}|\[([^\]]+)\]\([^)\s]+\)|\*\*(.+?)\*\*|\*([^*]+)\*/g;
const ENTIDAD: Record<string, string> = { amp: '&', lt: '<', gt: '>' };

export function leerRenglon(md: string): Trozo[] {
  const salida: Trozo[] = [];
  const texto = (t: string) => {
    const ultimo = salida.at(-1);
    if (!t) return;
    if (ultimo?.tipo === 'texto') ultimo.texto += t;
    else salida.push({ tipo: 'texto', texto: t });
  };
  let desde = 0;
  for (const m of md.matchAll(PIEZA)) {
    texto(md.slice(desde, m.index));
    desde = m.index + m[0].length;
    if (m[1]) texto(m[1]);
    else if (m[2]) texto(ENTIDAD[m[2]]);
    else if (m[3]) salida.push({ tipo: 'dato', id: m[3] });
    else if (m[4]) salida.push({ tipo: 'link', texto: m[4], md: m[0] });
    else if (m[5]) salida.push({ tipo: 'negrita', dentro: leerRenglon(m[5]) });
    else salida.push({ tipo: 'cursiva', dentro: leerRenglon(m[6]) });
  }
  texto(md.slice(desde));
  return salida;
}

// Lo que se escribe va como texto: ni HTML, ni formato, ni cantidades inventadas.
const escapar = (t: string) =>
  t.replace(/\s+/g, ' ').replace(/[\\`*_[\]]/g, '\\$&').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('{', '(').replaceAll('}', ')');

function escribir(trozos: Trozo[]): string {
  return trozos
    .map((t) => {
      if (t.tipo === 'texto') return escapar(t.texto);
      if (t.tipo === 'dato') return `{${t.id}}`;
      if (t.tipo === 'link') return t.md;
      // Los espacios de las puntas van afuera: «** hola**» no se lee como negrita.
      const dentro = escribir(t.dentro);
      const signo = t.tipo === 'negrita' ? '**' : '*';
      const limpio = dentro.trim();
      if (!limpio) return dentro;
      return dentro.slice(0, dentro.indexOf(limpio)) + signo + limpio + signo + dentro.slice(dentro.indexOf(limpio) + limpio.length);
    })
    .join('');
}

export function escribirRenglon(trozos: Trozo[]): string {
  const md = escribir(trozos).replace(/ {2,}/g, ' ').trim();
  // Un signo al principio lo convertiría en título, lista o cita.
  return md.replace(/^([#>+-])/, '\\$1').replace(/^(\d+)\.(?=\s|$)/, '$1\\.');
}

// Lo que no se puede perder al corregir: las cantidades y los links, en orden alfabético.
export function fijos(trozos: Trozo[]): string[] {
  return trozos.flatMap((t) => (t.tipo === 'dato' ? [`{${t.id}}`] : t.tipo === 'link' ? [t.md] : t.tipo === 'texto' ? [] : fijos(t.dentro))).sort();
}

// Sin signos, con cada cantidad escrita.
export const soloTexto = (trozos: Trozo[], dato: (id: string) => string): string =>
  trozos.map((t) => (t.tipo === 'dato' ? dato(t.id) : 'dentro' in t ? soloTexto(t.dentro, dato) : t.texto)).join('');

// Los renglones que se pueden corregir de una receta, sin tablas ni títulos. «n» cuenta
// los que tienen algo escrito: así no importan las líneas en blanco del principio.
export interface Renglon {
  n: number;
  sangria: string; // "", "1. ", "  - "
  md: string;
}
export type Bloque = { titulo: string } | Renglon;

export function bloques(cuerpo: string): Bloque[] {
  return cuerpo
    .replaceAll('\r\n', '\n')
    .split('\n')
    .filter((l) => l.trim())
    .flatMap((l, n): Bloque[] => {
      const titulo = /^#+\s+(.*)$/.exec(l)?.[1];
      if (titulo) return [{ titulo }];
      if (/^\s*\|/.test(l)) return [];
      const [, sangria, md] = /^(\s*(?:\d+\.\s+|[-*]\s+)?)(.*)$/.exec(l) ?? ['', '', l];
      return [{ n, sangria, md }];
    });
}

// Cambia el renglón n. Lo demás queda igual.
export function cambiarRenglon(cuerpo: string, n: number, md: string): string {
  let i = -1;
  return cuerpo
    .split('\n')
    .map((l) => {
      if (!l.trim() || ++i !== n) return l;
      return (/^\s*(?:\d+\.\s+|[-*]\s+)?/.exec(l)?.[0] ?? '') + md;
    })
    .join('\n');
}
