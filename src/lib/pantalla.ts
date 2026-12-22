// La pantalla encendida (Chrome Android, Safari iOS 16.4+). La piden el botón de arriba y los
// timers: se apaga cuando ya no la quiere ninguno.
const motivos = new Set<string>();
const avisar: (() => void)[] = [];
let bloqueo: WakeLockSentinel | null = null;
let pidiendo = false;

export const sePuede = () => 'wakeLock' in navigator;
export const encendida = () => !!bloqueo;
export const laQuiere = (motivo: string) => motivos.has(motivo);
export const alCambiar = (f: () => void) => void avisar.push(f);

async function acomodar() {
  if (!sePuede() || pidiendo) return;
  pidiendo = true;
  try {
    if (motivos.size && !bloqueo && document.visibilityState === 'visible') {
      bloqueo = await navigator.wakeLock.request('screen');
      bloqueo.addEventListener('release', () => {
        bloqueo = null;
        for (const f of avisar) f();
      });
    } else if (!motivos.size && bloqueo) await bloqueo.release();
  } catch {
    bloqueo = null;
  }
  pidiendo = false;
  for (const f of avisar) f();
}

export function pedirPantalla(motivo: string, si: boolean) {
  if (motivos.has(motivo) === si) return;
  if (si) motivos.add(motivo);
  else motivos.delete(motivo);
  acomodar();
}

// Al volver a la pestaña el navegador ya la soltó: se vuelve a pedir.
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', acomodar);
