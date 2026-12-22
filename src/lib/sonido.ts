// El sonido de los timers, con <audio> común y no con el generador de sonidos del navegador:
// en el Firefox del celular de Juan ese no sonaba (22/12/2026).
const HZ = 22050;

// Un WAV mono de 16 bits. «onda» da el valor (de -1 a 1) en cada segundo.
export function wav(segundos: number, onda: (t: number) => number): Uint8Array<ArrayBuffer> {
  const n = Math.round(segundos * HZ);
  const v = new DataView(new ArrayBuffer(44 + n * 2));
  const texto = (en: number, t: string) => [...t].forEach((c, i) => v.setUint8(en + i, c.charCodeAt(0)));
  texto(0, 'RIFF');
  v.setUint32(4, 36 + n * 2, true);
  texto(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, HZ, true);
  v.setUint32(28, HZ * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  texto(36, 'data');
  v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, onda(i / HZ))) * 32767), true);
  return new Uint8Array(v.buffer);
}

// Pitidos seguidos: cada nota arranca 0,2 s después de la anterior y dura 0,15.
const pitidos = (notas: number[]) => (t: number) => {
  const i = Math.floor(t / 0.2);
  const u = t - i * 0.2;
  if (i < 0 || i >= notas.length || u > 0.15) return 0;
  return Math.sign(Math.sin(2 * Math.PI * notas[i] * u)) * 0.6 * Math.min(1, u / 0.01, (0.15 - u) / 0.01);
};

const SONIDOS = {
  // Con un ratito de silencio antes: el celular se come el principio.
  arranque: () => wav(0.8, (t) => pitidos([1175, 1568])(t - 0.2)),
  aviso: () => wav(4.2, (t) => pitidos([880, 1175])(t % 1.4)),
  alarma: () => wav(1.4, pitidos([1175, 1175, 1568])),
  // Casi nada: no se oye, pero no es silencio, para que el navegador lo cuente como audio.
  fondo: () => wav(10, (t) => Math.sin(2 * Math.PI * 40 * t) * 0.0002),
};
type Sonido = keyof typeof SONIDOS;

const links = new Map<Sonido, string>();
function link(s: Sonido): string {
  let l = links.get(s);
  if (!l) links.set(s, (l = URL.createObjectURL(new Blob([SONIDOS[s]()], { type: 'audio/wav' }))));
  return l;
}

let voz: HTMLAudioElement | undefined;
let fondo: HTMLAudioElement | undefined;
let suena: Sonido | null = null;
let trabado = false;

// El navegador no deja sonar hasta que se toque la página, y al recargarla vuelve a cero.
export const bloqueado = () => trabado || navigator.userActivation?.hasBeenActive === false;
export const destrabar = () => void (trabado = false);

function tocar(s: Sonido) {
  if (!voz) {
    voz = new Audio();
    voz.addEventListener('ended', () => (suena = null));
  }
  if (suena !== s) {
    suena = s;
    voz.src = link(s);
    voz.loop = s === 'alarma';
  }
  voz.play().then(destrabar, (e: unknown) => {
    // Cortado por el sonido siguiente no es estar trabado.
    if (e instanceof DOMException && e.name === 'NotAllowedError') trabado = true;
  });
}

export const arranque = () => tocar('arranque');
export const aviso = () => tocar('aviso');

export function alarma(si: boolean) {
  if (si && !bloqueado() && (suena !== 'alarma' || voz?.paused)) tocar('alarma');
  if (!si && suena === 'alarma') {
    voz?.pause();
    suena = null;
  }
}

// Con la receta tapada, un audio casi mudo hace que el celular no duerma la página. Solo
// entonces: mientras está a la vista no hace falta, y cortaría la música que esté puesta.
export function mantenerViva(si: boolean, cadaTanto: () => void) {
  if (si && !fondo) {
    fondo = new Audio(link('fondo'));
    fondo.loop = true;
    fondo.addEventListener('timeupdate', cadaTanto); // otro reloj, por si frenan el de la página
  }
  if (si && fondo?.paused) fondo.play().catch(() => {});
  if (!si) fondo?.pause();
}

// Deja listo el audio de fondo, así arranca apenas se tapa la página.
export const preparar = () => void (link('fondo'), link('alarma'), link('aviso'));
