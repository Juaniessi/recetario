// Mandar un pedido a GitHub y volver. Lo usan los tres: la prueba, la marca y la corrección.
import { quizas } from './dom.ts';
import { pedidoDelLink, seCreo } from './github.ts';
import { huella } from './huella.ts';

interface Mandado {
  tipo: string;
  clave: string;
  borrador: string; // la huella de lo escrito al mandar
}
const lugar = (receta: string) => `enviado:${receta}`;
const borrador = (tipo: string, receta: string) => localStorage.getItem(`${tipo}:${receta}`) ?? '';

// Va en la misma pestaña, así «Atrás» deja al sitio donde estaba.
export function mandar(link: string, tipo: string, receta: string) {
  try {
    const m: Mandado = { tipo, clave: pedidoDelLink(link).clave, borrador: huella(borrador(tipo, receta)) };
    localStorage.setItem(lugar(receta), JSON.stringify(m));
  } catch {}
  location.assign(link);
}

// El celular puede abrir la app de GitHub y Juan vuelve con el gesto de atrás. Entonces, al
// volver de cualquier forma, se mira si el pedido se creó: si está, se cierra solo y se
// avisa. Si no está, o no hay señal, lo escrito sigue ahí para mandarlo.
export function alVolver(tipo: string, receta: string, terminar: () => void) {
  let mirando = false;
  const pendiente = (): Mandado | null => {
    try {
      const m: Mandado | null = JSON.parse(localStorage.getItem(lugar(receta)) ?? 'null');
      if (m?.tipo !== tipo) return null;
      // Si después de mandarlo siguió escribiendo, eso no se borra.
      const ahora = borrador(tipo, receta);
      return !ahora || huella(ahora) === m.borrador ? m : null;
    } catch {
      return null;
    }
  };
  const cerrar = () => {
    localStorage.removeItem(lugar(receta));
    terminar();
    const aviso = quizas('mandado', HTMLElement);
    if (!aviso) return;
    aviso.hidden = false;
    aviso.scrollIntoView({ block: 'center' });
  };
  const mirar = async () => {
    if (mirando || document.visibilityState !== 'visible') return;
    mirando = true;
    // GitHub puede tardar unos segundos en mostrarlo.
    for (const espera of [0, 2000, 4000]) {
      await new Promise((r) => setTimeout(r, espera));
      const m = pendiente();
      if (!m) break;
      if (!(await seCreo(m.clave).catch(() => false))) continue;
      if (pendiente()?.clave === m.clave) cerrar();
      break;
    }
    mirando = false;
  };
  document.addEventListener('visibilitychange', mirar);
  window.addEventListener('pageshow', mirar);

  // Por el link «Volver a la receta» no hace falta preguntar.
  const vino = new URLSearchParams(location.search).get('enviado');
  if (vino && pendiente()?.clave === vino) {
    cerrar();
    history.replaceState(null, '', location.pathname + location.hash);
  }
}
