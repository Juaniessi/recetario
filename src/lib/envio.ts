// Mandar un pedido a GitHub y volver. Lo usan los tres: la prueba, la marca y la corrección.
import { quizas } from './dom.ts';
import { pedidoDelLink } from './github.ts';

const clave = (receta: string) => `enviado:${receta}`;

// Va en la misma pestaña, así «Volver a la receta» (o Atrás) deja al sitio donde estaba.
export function mandar(link: string, tipo: string, receta: string) {
  try {
    localStorage.setItem(clave(receta), `${tipo}:${pedidoDelLink(link).clave}`);
  } catch {}
  location.assign(link);
}

// Si se llega por el link del pedido de ese tipo, y es el último que se mandó desde este
// navegador, ya está hecho: se cierra solo y se avisa. Un link viejo no borra nada.
export function alVolver(tipo: string, receta: string, terminar: () => void) {
  const vino = new URLSearchParams(location.search).get('enviado');
  if (!vino) return;
  try {
    if (localStorage.getItem(clave(receta)) !== `${tipo}:${vino}`) return;
    localStorage.removeItem(clave(receta));
  } catch {
    return;
  }
  terminar();
  const aviso = quizas('mandado', HTMLElement);
  if (aviso) aviso.hidden = false;
  history.replaceState(null, '', location.pathname + location.hash);
}
