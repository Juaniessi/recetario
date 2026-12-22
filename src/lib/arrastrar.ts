// Ordenar una lista arrastrando de la manija, con el dedo o el mouse; o con las flechas
// del teclado. Una raya muestra dónde cae y la página se corre sola cerca de los bordes.
const BORDE = 110; // px desde arriba o abajo en los que se corre la página

export function ordenable(manija: HTMLElement, alSoltar: () => void) {
  const fila = manija.closest<HTMLElement>('li');
  if (!fila) return;

  const mover = (antesDe: Element | null) => {
    if (antesDe === fila || antesDe === fila.nextElementSibling) return;
    fila.parentElement?.insertBefore(fila, antesDe);
    alSoltar();
  };

  manija.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    if (e.key === 'ArrowUp' && fila.previousElementSibling) mover(fila.previousElementSibling);
    if (e.key === 'ArrowDown' && fila.nextElementSibling) mover(fila.nextElementSibling.nextElementSibling);
    manija.focus();
    fila.scrollIntoView({ block: 'nearest' });
  });

  manija.addEventListener('pointerdown', (e) => {
    const lista = fila.parentElement;
    if (e.button !== 0 || !lista) return;
    e.preventDefault();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    manija.setPointerCapture(e.pointerId);
    const inicio = e.clientY + window.scrollY;
    const otras = [...lista.children].filter((x): x is HTMLElement => x instanceof HTMLElement && x !== fila);
    const esUltima = fila === lista.lastElementChild;
    const raya = document.createElement('div');
    raya.className = 'ed-raya';
    let y = e.clientY;
    let antesDe: HTMLElement | null = null;
    let cuadro = 0;

    const pintar = () => {
      fila.style.transform = `translateY(${y + window.scrollY - inicio}px)`;
      antesDe = otras.find((o) => {
        const r = o.getBoundingClientRect();
        return y < r.top + r.height / 2;
      }) ?? null;
      const ultima = otras.at(-1);
      const final = esUltima || !ultima ? fila : ultima;
      raya.style.top = `${antesDe ? antesDe.offsetTop : final.offsetTop + final.offsetHeight}px`;
    };
    let ultimo = 0;
    const correr = (ahora: number) => {
      const pasaron = ultimo ? Math.min(ahora - ultimo, 100) : 0;
      ultimo = ahora;
      const paso = y < BORDE ? y - BORDE : y > window.innerHeight - BORDE ? y - window.innerHeight + BORDE : 0;
      if (paso) {
        window.scrollBy(0, (paso * pasaron) / 100); // más rápido cuanto más al borde
        pintar();
      }
      cuadro = requestAnimationFrame(correr);
    };
    const alMover = (m: PointerEvent) => {
      y = m.clientY;
      pintar();
    };
    const terminar = (soltar: boolean) => {
      cancelAnimationFrame(cuadro);
      manija.removeEventListener('pointermove', alMover);
      manija.removeEventListener('pointerup', alLevantar);
      manija.removeEventListener('pointercancel', alCancelar);
      document.removeEventListener('keydown', alEscapar);
      raya.remove();
      fila.classList.remove('arrastrando');
      fila.style.transform = '';
      if (soltar) mover(antesDe);
    };
    const alLevantar = () => terminar(true);
    const alCancelar = () => terminar(false);
    const alEscapar = (k: KeyboardEvent) => k.key === 'Escape' && terminar(false);

    fila.classList.add('arrastrando');
    lista.append(raya);
    pintar();
    cuadro = requestAnimationFrame(correr);
    manija.addEventListener('pointermove', alMover);
    manija.addEventListener('pointerup', alLevantar);
    manija.addEventListener('pointercancel', alCancelar);
    document.addEventListener('keydown', alEscapar);
  });
}
