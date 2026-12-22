// El error de un campo: un globo rojo pegado abajo, a la vista. Solo para el navegador.
export function ponerError(campo: HTMLElement, mensaje: string, conFoco = true) {
  quitarError(campo);
  const globo = document.createElement('span');
  globo.className = 'globo';
  globo.setAttribute('role', 'alert');
  globo.textContent = mensaje;
  campo.setAttribute('aria-invalid', 'true');
  campo.after(globo);
  if (conFoco) campo.focus();
}

export function quitarError(campo: HTMLElement) {
  campo.removeAttribute('aria-invalid');
  if (campo.nextElementSibling?.classList.contains('globo')) campo.nextElementSibling.remove();
}
