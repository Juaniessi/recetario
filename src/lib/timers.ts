// Los timers: se arrancan tocando un tiempo de un paso y quedan fijos abajo, en todo el sitio.
// Se guarda a qué hora suenan, no cuánto falta: si la página se cierra, la cuenta sigue bien.
import { elemento, todos, uno } from './dom.ts';
import { pedirPantalla } from './pantalla.ts';
import { alarma, arranque, aviso, bloqueado, destrabar, mantenerViva, preparar } from './sonido.ts';
import { esLargo, falta, fase, paraQue, reloj, sumarMinuto, type Timer } from './tiempos.ts';

const LUGAR = 'timers';
const DESHACER = 6000;
const SUENA = 10 * 60_000; // después sigue a la vista, pero callado

const caja = elemento('timers', HTMLElement);
const molde = elemento('timer-molde', HTMLTemplateElement);
const sinSonido = elemento('timers-sonido', HTMLButtonElement);
const lista = elemento('timers-lista', HTMLElement);

let timers: Timer[] = [];
const sacados = new Map<number, number>(); // id -> hasta cuándo se puede deshacer
let latido: number | undefined;

function leer() {
  try {
    const t: unknown = JSON.parse(localStorage.getItem(LUGAR) ?? '[]');
    timers = Array.isArray(t) ? t.filter((x) => Number.isFinite(x?.hasta) && Number.isFinite(x?.id)) : [];
  } catch {
    timers = [];
  }
}
function guardar() {
  try {
    localStorage.setItem(LUGAR, JSON.stringify(timers.filter((t) => !sacados.has(t.id))));
  } catch {}
}

// --- El sonido ---
// Firefox no vibra: no tiene esta función.
const vibrar = (patron: number[]) => void navigator.vibrate?.(patron);
let ultimo = 0;
function sonar(ahora: number) {
  const listo = timers.some((t) => !sacados.has(t.id) && fase(t, ahora) === 'listo' && ahora - t.hasta < SUENA);
  alarma(listo);
  if (listo && ahora - ultimo > 1400) {
    ultimo = ahora;
    vibrar([250, 100, 250, 100, 400]);
  }
  for (const t of timers) {
    if (fase(t, ahora) !== 'mirar' || t.avisado || sacados.has(t.id)) continue;
    t.avisado = true;
    guardar();
    if (listo) continue;
    aviso();
    vibrar([200, 100, 200]);
  }
}

// --- En pantalla ---
const aca = (t: Timer) => new URL(t.direccion, location.href).pathname === location.pathname;
const parte = (fila: HTMLElement, clase: string) => uno(`.${clase}`, fila)!;

function fila(t: Timer): HTMLElement {
  const hay = uno(`[data-timer="${t.id}"]`, lista);
  if (hay) return hay;
  const f = (molde.content.cloneNode(true) as DocumentFragment).firstElementChild as HTMLElement;
  f.dataset.timer = String(t.id);
  parte(f, 'timer-paso').textContent = aca(t) ? t.paso : `${t.paso.replace(/ · paso \d+$/, '')} · ${t.receta}`;
  parte(f, 'timer-que').addEventListener('click', () => irA(t));
  parte(f, 'timer-mas').addEventListener('click', () => {
    timers = timers.map((x) => (x.id === t.id ? sumarMinuto(x, Date.now()) : x));
    guardar();
    pintar();
  });
  parte(f, 'timer-sacar').addEventListener('click', () => sacar(t.id));
  parte(f, 'timer-deshacer').addEventListener('click', () => {
    sacados.delete(t.id);
    guardar();
    pintar();
  });
  lista.append(f);
  return f;
}

// Si todavía corría, se puede deshacer: con las manos mojadas es fácil errarle.
function sacar(id: number) {
  const t = timers.find((x) => x.id === id);
  if (!t) return;
  if (fase(t, Date.now()) === 'listo') timers = timers.filter((x) => x.id !== id);
  else sacados.set(id, Date.now() + DESHACER);
  navigator.vibrate?.(0);
  guardar();
  pintar();
}

function irA(t: Timer) {
  if (!aca(t)) return void location.assign(t.direccion);
  todos('.tiempo')[t.cual]?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

const poner = (el: HTMLElement, texto: string) => {
  if (el.textContent !== texto) el.textContent = texto;
};

function pintar() {
  const ahora = Date.now();
  for (const [id, hasta] of sacados) {
    if (ahora < hasta) continue;
    sacados.delete(id);
    timers = timers.filter((t) => t.id !== id);
  }
  for (const f of todos('[data-timer]', lista)) if (!timers.some((t) => String(t.id) === f.dataset.timer)) f.remove();

  for (const t of timers) {
    const f = fila(t);
    const en = sacados.has(t.id) ? 'sacado' : fase(t, ahora);
    f.dataset.fase = en;
    const hace = Math.floor((ahora - t.hasta) / 60_000);
    poner(parte(f, 'timer-cuenta'), en === 'sacado' ? 'Sacado' : en === 'listo' ? '¡Listo!' : reloj(falta(t, ahora)));
    poner(
      parte(f, 'timer-detalle'),
      en === 'listo' ? (hace > 0 ? `Terminó hace ${hace} min` : t.texto)
        : en === 'mirar' ? 'Fijate cómo va'
          : esLargo(t) ? 'Es largo: poné también la alarma del celular' : t.texto,
    );
    parte(f, 'timer-cuenta').classList.toggle('con-horas', (parte(f, 'timer-cuenta').textContent ?? '').length > 6);
    poner(parte(f, 'timer-sacar'), en === 'listo' ? 'Parar' : '✕');
    parte(f, 'timer-sacar').setAttribute('aria-label', en === 'listo' ? 'Parar' : 'Sacar el timer');
  }

  const vivos = timers.filter((t) => !sacados.has(t.id));
  for (const [i, b] of todos('.tiempo').entries())
    b.setAttribute('aria-pressed', String(vivos.some((t) => t.cual === i && aca(t))));

  sonar(ahora);
  sinSonido.hidden = !vivos.length || !bloqueado();
  mantenerViva(document.visibilityState === 'hidden' && vivos.some((t) => ahora - t.hasta < SUENA), pintar);
  caja.hidden = !timers.length;
  pedirPantalla('timer', vivos.some((t) => !esLargo(t) && ahora - t.hasta < SUENA));
  if (timers.length) latido ??= window.setInterval(pintar, 250);
  else {
    clearInterval(latido);
    latido = undefined;
  }
}

// «Horno · paso 9». Si no se sabe para qué es, con qué empieza el paso.
function nombrePaso(boton: HTMLElement): string {
  const li = boton.closest('li');
  const ol = li?.parentElement;
  if (!li || !(ol instanceof HTMLOListElement)) return 'Timer';
  const antes = document.createRange();
  antes.setStart(li, 0);
  antes.setEndBefore(boton);
  const despues = document.createRange();
  despues.setStartAfter(boton);
  despues.setEnd(li, li.childNodes.length);
  const limpio = (r: Range) => r.toString().replace(/\s+/g, ' ').trim();
  const paso = `paso ${ol.start + [...ol.children].indexOf(li)}`;
  return `${paraQue(limpio(antes), limpio(despues)) ?? limpio(antes).slice(0, 24).replace(/\s\S*$/, '')} · ${paso}`;
}

todos('.tiempo').forEach((b, cual) =>
  b.addEventListener('click', () => {
    const corre = timers.find((t) => !sacados.has(t.id) && t.cual === cual && aca(t));
    if (corre) {
      fila(corre).animate([{ transform: 'translateY(-6px)' }, { transform: 'none' }], { duration: 300 });
      return;
    }
    const ahora = Date.now();
    const desde = Number(b.dataset.desde);
    timers.push({
      id: ahora,
      direccion: location.pathname + location.hash,
      receta: document.title.replace(/ · Recetario$/, ''),
      paso: nombrePaso(b),
      cual,
      texto: b.textContent ?? '',
      inicio: ahora,
      desde: desde ? ahora + desde : undefined,
      hasta: ahora + Number(b.dataset.hasta),
    });
    guardar();
    pintar();
    // Dos pitidos: confirman que arrancó y que el volumen está alto.
    if (!timers.some((t) => fase(t, ahora) === 'listo')) arranque();
    preparar();
    vibrar([60]);
  }),
);

// Al volver a abrir la página el navegador no deja sonar hasta que se la toque. Vale el toque
// terminado («click»): para Firefox, apoyar el dedo no alcanza.
document.addEventListener('click', () => {
  destrabar();
  if (timers.length) pintar();
});
document.addEventListener('visibilitychange', pintar);
window.addEventListener('storage', (e) => {
  if (e.key !== LUGAR) return;
  leer();
  pintar();
});
// El lugar que ocupa abajo, para que no tape el final de la página ni la barra de corregir.
new ResizeObserver(() => document.documentElement.style.setProperty('--timers', `${caja.offsetHeight}px`)).observe(caja);

leer();
if (timers.length) preparar();
pintar();
