// Los pedidos que hace la página viajan en un issue de GitHub, que Juan aprueba con el
// botón verde. Acá está lo común a todos: armar el link y volver a leer lo que trae.
const REPO = 'https://github.com/Juaniessi/recetario';

// El link que abre GitHub con el pedido escrito. El JSON del final es lo que lee el programa.
export function linkDeIssue(titulo: string, explicacion: string, datos: object): string {
  const body = [explicacion, '', '```json', JSON.stringify(datos), '```'].join('\n');
  return `${REPO}/issues/new?${new URLSearchParams({ title: titulo, body })}`;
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
