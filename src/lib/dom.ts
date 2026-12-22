// Buscar elementos en la página sabiendo qué son. Solo para el navegador.

type Tipo<T extends Element> = new () => T;

// El elemento con ese id, o null si esta página no lo tiene (una receta sin
// molde no tiene la pestaña del molde).
export function quizas<T extends HTMLElement>(id: string, tipo: Tipo<T>): T | null {
  const el = document.getElementById(id);
  return el instanceof tipo ? el : null;
}

// El elemento con ese id, que tiene que estar. Si falta, el error dice cuál.
export function elemento<T extends HTMLElement>(id: string, tipo: Tipo<T>): T {
  const el = quizas(id, tipo);
  if (!el) throw new Error(`Falta «${id}» en la página.`);
  return el;
}

export function todos(selector: string, dentro: ParentNode = document): HTMLElement[] {
  return [...dentro.querySelectorAll<HTMLElement>(selector)];
}

export function uno(selector: string, dentro: ParentNode = document): HTMLElement | null {
  return dentro.querySelector<HTMLElement>(selector);
}

// Un data-… del elemento, o '' si no lo tiene.
export function dato(el: HTMLElement, nombre: string): string {
  return el.dataset[nombre] ?? '';
}
