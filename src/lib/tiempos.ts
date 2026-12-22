// Los tiempos escritos en los pasos («28 a 35 minutos», «media hora», «2 h 30») y las
// cuentas del timer. Los segundos no cuentan: son del microondas o de mirar la olla.

const MIN = 60_000;
const N = String.raw`(?:\d+(?:[.,]\d+)?|una?|media)`;
const U = String.raw`(?:minutos?|min|horas?|hs?)(?![\p{L}])`;
const TIEMPO = new RegExp(
  String.raw`(?<![\p{L}\d.,])(${N})(?:\s+(${U}))?(?:\s*[–-]\s*|\s+(?:a|o)\s+)(${N})\s+(${U})|(?<![\p{L}\d.,])(${N})\s+(${U})(\s+y\s+media(?![\p{L}])|\s+\d{1,2}(?![\p{L}\d.,]|\s*°))?`,
  'giu',
);

const valor = (n: string) => (/^una?$/i.test(n) ? 1 : /^media$/i.test(n) ? 0.5 : Number(n.replace(',', '.')));
const enMs = (n: string, unidad: string) => Math.round(valor(n) * (/^h/i.test(unidad) ? 60 : 1) * MIN);

export interface Tiempo {
  texto: string;
  desde?: number; // solo en un rango: el primer aviso
  hasta: number;
}

function leer(m: RegExpMatchArray): Tiempo {
  const [texto, n1, u1, n2, u2, n, u, resto = ''] = m;
  if (n2) return { texto, desde: enMs(n1, u1 ?? u2), hasta: enMs(n2, u2) };
  const extra = /media/i.test(resto) ? enMs('media', u) : Number(resto) * MIN;
  return { texto, hasta: enMs(n, u) + (/^h/i.test(u) || /media/i.test(resto) ? extra : 0) };
}

export const tiemposDe = (texto: string): Tiempo[] => [...texto.matchAll(TIEMPO)].map(leer);

// Hace tocables los tiempos del Procedimiento, y solo ahí: en las notas cuentan lo que pasó.
export function marcarTiempos(html: string): string {
  return html.replace(/(<h2[^>]*>Procedimiento<\/h2>)([\s\S]*?)(?=<h2|$)/, (_, titulo: string, pasos: string) =>
    titulo +
    pasos.replace(/(<[^>]*>)|([^<]+)/g, (todo, etiqueta: string | undefined) =>
      etiqueta
        ? todo
        : todo.replace(TIEMPO, (...m) => {
            const t = leer(m as unknown as RegExpMatchArray);
            const desde = t.desde ? ` data-desde="${t.desde}"` : '';
            return `<button type="button" class="tiempo"${desde} data-hasta="${t.hasta}" aria-label="Poner un timer de ${t.texto}">${t.texto}</button>`;
          }),
    ),
  );
}

// Para qué es un tiempo, en una palabra: lo último que se nombra antes de él en el paso, o lo
// primero de después en la misma oración. Si no se reconoce nada, null.
const PARA_QUE: [string, RegExp][] = [
  ['Fuera de la heladera', /(?<!\p{L})sac(?:á|al[ao]s?)(?!\p{L})(?:[^.]*?de la heladera)?/giu],
  ['Temperatura ambiente', /temperatura ambiente/giu],
  ['Horno', /(?<!\p{L})horn(?:o|e)/giu],
  ['Leudado', /leud|duplique/giu],
  ['Pliegues', /pliegue/giu],
  ['Heladera', /(?:a la|en la|en|,) heladera/giu],
  ['Freezer', /freezer|congel/giu],
  ['Reposo', /repos|descans|sin tocar|esperá/giu],
  ['Enfriar', /enfriar/giu],
  ['Hervor', /herv/giu],
  ['Batido', /bat[íi]/giu],
  ['Amasado', /amas[áa]/giu],
  ['Waflera', /waflera/giu],
  ['Licuado', /licu[áa]/giu],
  ['Sofrito', /sofre/giu],
  ['Calentar', /calentá/giu],
  ['Mezcla', /mezclá|emulsioná/giu],
];
export function paraQue(antes: string, despues = ''): string | null {
  const veces = (t: string) =>
    PARA_QUE.flatMap(([nombre, re]) => [...t.matchAll(re)].map((m) => ({ nombre, fin: m.index + m[0].length }))).sort((a, b) => a.fin - b.fin);
  if (/^de reposo/i.test(despues)) return 'Reposo';
  const seguro = (veces(antes).at(-1) ?? veces(despues.split('.')[0])[0])?.nombre;
  return seguro ?? (/dejal[ao]s?$/i.test(antes) ? 'Reposo' : null);
}

export interface Timer {
  id: number;
  direccion: string; // la receta, con su escala
  receta: string;
  paso: string;
  cual: number; // qué tiempo de la receta es
  texto: string;
  inicio: number;
  desde?: number; // las dos, horas del reloj: si la página se cierra, la cuenta sigue bien
  hasta: number;
  avisado?: boolean;
}

export type Fase = 'corre' | 'mirar' | 'listo';
export const fase = (t: Timer, ahora: number): Fase => (ahora >= t.hasta ? 'listo' : t.desde && ahora >= t.desde ? 'mirar' : 'corre');

// Lo que falta para el próximo aviso.
export const falta = (t: Timer, ahora: number) => (fase(t, ahora) === 'corre' ? (t.desde ?? t.hasta) : t.hasta) - ahora;

// Más de dos horas: no se deja la pantalla encendida tanto tiempo, y así puede no sonar.
export const esLargo = (t: Timer) => t.hasta - t.inicio > 120 * MIN;

export function sumarMinuto(t: Timer, ahora: number): Timer {
  const f = fase(t, ahora);
  if (f === 'listo') return { ...t, desde: undefined, hasta: ahora + MIN };
  return { ...t, desde: f === 'corre' && t.desde ? t.desde + MIN : t.desde, hasta: t.hasta + MIN };
}

// 65000 -> "1:05" · 3900000 -> "1:05:00"
export function reloj(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const dos = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${dos(m)}:${dos(s % 60)}` : `${m}:${dos(s % 60)}`;
}
