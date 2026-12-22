// Los pedidos que hace la página viajan en un issue de GitHub, que Juan aprueba con el
// botón verde. Acá está lo común a todos: armar el link y volver a leer lo que trae.
import { huella } from './huella.ts';

const REPO = 'https://github.com/Juaniessi/recetario';
const SITIO = 'https://juaniessi.github.io/recetario';
const DUENO = 'Juaniessi';

// El link que abre GitHub con el pedido escrito. El JSON del final es lo que lee el programa.
// La clave es distinta en cada pedido, aunque pida lo mismo: con ella la página ve si se creó.
export function linkDeIssue(titulo: string, explicacion: string, datos: { receta: string }): string {
  const json = JSON.stringify(datos);
  const clave = huella(`${Date.now()} ${json}`);
  const volver = `Después, tocá acá: **[← Volver a la receta](${SITIO}/${datos.receta}/?enviado=${clave})**`;
  const body = [explicacion, '', volver, '', '```json', json, '```'].join('\n');
  return `${REPO}/issues/new?${new URLSearchParams({ title: titulo, body })}`;
}

const claveDe = (cuerpo: string) => /\?enviado=(\w+)\)/.exec(cuerpo)?.[1] ?? '';

// Lo que lleva escrito un link.
export function pedidoDelLink(link: string) {
  const { searchParams } = new URL(link);
  const body = searchParams.get('body') ?? '';
  return { titulo: searchParams.get('title') ?? '', body, clave: claveDe(body) };
}

// ¿Juan ya creó ese pedido? Los issues son públicos: se pregunta sin sesión ni claves.
export async function seCreo(clave: string): Promise<boolean> {
  const url = `https://api.github.com/repos/${DUENO}/recetario/issues?state=all&per_page=10&creator=${DUENO}`;
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) return false;
  const issues: { body: string | null }[] = await r.json();
  return issues.some((i) => claveDe(i.body ?? '') === clave);
}

export interface IssueHecho {
  number: number;
  body: string;
  stateReason: string;
  author: { login: string };
}
// El número del pedido ya cumplido que pedía exactamente lo mismo, si lo hay.
export function yaHecho(datos: unknown, hechos: IssueHecho[]): number | undefined {
  const igual = JSON.stringify(datos);
  return hechos.find((h) => {
    if (h.author.login !== DUENO || h.stateReason !== 'COMPLETED') return false;
    try {
      return JSON.stringify(datosDelIssue(h.body)) === igual;
    } catch {
      return false;
    }
  })?.number;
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
