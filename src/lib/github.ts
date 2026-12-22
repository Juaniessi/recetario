// Los pedidos que hace la página viajan en un issue de GitHub, que Juan aprueba con el
// botón verde. Acá está lo común a todos: armar el link y volver a leer lo que trae.
import { huella } from './huella.ts';

const REPO = 'https://github.com/Juaniessi/recetario';
const SITIO = 'https://juaniessi.github.io/recetario';
const LARGO_POR_LOGIN = 5500; // más largo, el inicio de sesión de GitHub da error (medido: entre 6500 y 7000)

// El link que abre GitHub con el pedido escrito. El JSON del final es lo que lee el programa.
// Pasa por el inicio de sesión, que lleva solo al pedido: la app de GitHub no se queda con
// esa dirección (sí con las de los issues) y todo sigue en el navegador (Juan, 22/12/2026).
// Un pedido enorme va directo, aunque se abra la app.
export function linkDeIssue(titulo: string, explicacion: string, datos: { receta: string }): string {
  const json = JSON.stringify(datos);
  const volver = `Después, tocá acá: **[← Volver a la receta](${SITIO}/${datos.receta}/?enviado=${huella(json)})**`;
  const body = [explicacion, '', volver, '', '```json', json, '```'].join('\n');
  const directo = `${REPO}/issues/new?${new URLSearchParams({ title: titulo, body })}`;
  const porLogin = `https://github.com/login?${new URLSearchParams({ return_to: directo })}`;
  return porLogin.length <= LARGO_POR_LOGIN ? porLogin : directo;
}

// Lo que lleva un link: a qué página de GitHub va y con qué escrito.
export function pedidoDelLink(link: string) {
  const destino = new URL(new URL(link).searchParams.get('return_to') ?? link);
  const body = destino.searchParams.get('body') ?? '';
  return { destino, titulo: destino.searchParams.get('title') ?? '', body, clave: /\?enviado=(\w+)\)/.exec(body)?.[1] ?? '' };
}

// Los datos que trae un issue, sin revisar, o null si es un issue común.
export function datosDelIssue(cuerpo: string): unknown {
  const json = /```json\s*\n([\s\S]*?)\n\s*```/.exec(cuerpo)?.[1];
  if (!json) return null;
  try {
    return JSON.parse(json);
  } catch {
    throw new Error('El pedido llegó cortado o cambiado.');
  }
}
