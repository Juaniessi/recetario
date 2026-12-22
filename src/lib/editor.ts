// La pantalla de «Corregir esta receta» (src/components/CorregirReceta.astro). Lo que se
// ve es lo que hay: el orden, lo nuevo y lo sacado se leen de la página al guardar.
import { ordenable } from './arrastrar.ts';
import {
  conUnidad, escribirCantidad, esCantidad, esDeIngredientes, esRenglon, faltantes, huella, idNuevo, LARGO, LARGO_LINK, leerCantidad,
  linkDeCorreccion, revisarCorreccion, type Cambio, type IngredienteNuevo, type Orden,
} from './correccion.ts';
import { GRAMOS_POR_ML, type Liquido } from './densidad.ts';
import { dato, elemento, todos, uno } from './dom.ts';
import { alVolver, mandar } from './envio.ts';
import type { Cantidad } from './escala.ts';
import { ponerError, quitarError } from './globo.ts';
import { aPorcentaje, dePorcentaje, panadero, pct, repartirHarina, textos, type EnLaMasa, type Panadero } from './panadero.ts';
import { escribirRenglon, leerRenglon, soloTexto, type Trozo } from './renglon.ts';

interface Globito {
  en: string; // dónde está esa cantidad, o '' si no se corrige acá
  nombre: string;
  unidad?: string;
  valor: string | Cantidad;
}
// Una fila nueva como está escrita, a medio hacer o no: es lo que guarda el borrador.
type Crudo = Record<string, string>;
interface Borrador {
  cambios: Cambio[];
  listas: { en: string; era: string; filas: (number | Crudo)[] }[];
}

const caja = elemento('corregir', HTMLElement);
const abrir = elemento('c-abrir', HTMLButtonElement);
const form = elemento('c-form', HTMLFormElement);
const enviado = elemento('c-enviado', HTMLElement);
const repaso = elemento('c-repaso', HTMLDialogElement);
const cual = elemento('c-cual', HTMLDialogElement);
const guardar = elemento('c-guardar', HTMLButtonElement);
const campos = todos('[data-en]', form);
const listas = todos('[data-lista]', form);
const globitos: Record<string, Globito> = JSON.parse(dato(caja, 'globitos'));
const cambios = new Map<string, string | Cantidad>(); // por lugar, solo lo distinto
let link = '';
let volverA = 0; // hasta dónde estaba bajada la página

const filasDe = (lista: HTMLElement) => [...lista.children].filter((x): x is HTMLElement => x instanceof HTMLElement && x.matches('.ed-fila'));
const quedan = (lista: HTMLElement) => filasDe(lista).filter((f) => !f.matches('.sacado'));
const campoDe = (en: string) => campos.find((c) => c.dataset.en === en);
const sigue = (c: HTMLElement) => !c.closest('.sacado');
const original = (c: HTMLElement): string | Cantidad => (esCantidad(dato(c, 'en')) ? JSON.parse(dato(c, 'valor')) : dato(c, 'valor'));
// Los renglones llevan globitos y negritas; los otros textos, no.
const conFormato = (c: HTMLElement) => esRenglon(dato(c, 'en')) || c.dataset.campo === 'md';
const conPunto = (t: string) => t.replace(/(\d) (g|ml)\b/g, '$1\u00a0$2');

// --- Los globitos: la cantidad de un ingrediente adentro de un texto ---
const filaDeId = (id: string) => uno(`.ed-fila[data-id="${id}"]`, form);
function textoDeGlobito(id: string): string {
  const fila = filaDeId(id);
  if (fila?.matches('.nuevo')) {
    const i = leerNuevo(fila);
    return i.cantidad ? conUnidad(i.cantidad, i.unidad) : i.texto || i.nombre;
  }
  const g = globitos[id];
  if (!g) return id;
  if (fila?.matches('.sacado')) return g.nombre;
  const texto = campoDe(g.en.replace(/cantidad$/, 'texto'));
  return conUnidad((g.en && cambios.get(g.en)) || (texto && String(valorDe(texto))) || g.valor, g.unidad);
}
const estaSacado = (id: string) => !!filaDeId(id)?.matches('.sacado') || (id !== 'rinde' && !filaDeId(id));
function pintarGlobitos() {
  for (const g of todos('.globito[data-id]', form)) {
    g.textContent = textoDeGlobito(dato(g, 'id'));
    g.classList.toggle('muerto', estaSacado(dato(g, 'id')));
  }
}

// --- De la receta a la pantalla, y al revés ---
function dibujar(trozos: Trozo[]): Node[] {
  return trozos.map((t) => {
    if (t.tipo === 'texto') return document.createTextNode(t.texto);
    if ('dentro' in t) {
      const el = document.createElement(t.tipo === 'negrita' ? 'b' : 'i');
      el.append(...dibujar(t.dentro));
      return el;
    }
    const el = document.createElement('span');
    el.contentEditable = 'false';
    el.className = 'globito';
    if (t.tipo === 'dato') {
      el.dataset.id = t.id;
      el.textContent = textoDeGlobito(t.id);
    } else {
      el.dataset.md = t.md;
      el.textContent = t.texto;
    }
    return el;
  });
}
function leer(nodo: Node): Trozo[] {
  return [...nodo.childNodes].flatMap((n): Trozo[] => {
    if (n instanceof Text) return [{ tipo: 'texto', texto: n.data }];
    if (!(n instanceof HTMLElement)) return [];
    if (n.dataset.id) return [{ tipo: 'dato', id: n.dataset.id }];
    if (n.dataset.md) return [{ tipo: 'link', texto: n.textContent ?? '', md: n.dataset.md }];
    if (n.matches('b, strong')) return [{ tipo: 'negrita', dentro: leer(n) }];
    if (n.matches('i, em')) return [{ tipo: 'cursiva', dentro: leer(n) }];
    if (n.matches('br')) return [{ tipo: 'texto', texto: ' ' }];
    return leer(n);
  });
}
function escribir(c: HTMLElement, valor: string | Cantidad) {
  if (c instanceof HTMLInputElement) c.value = typeof valor === 'string' ? valor : escribirCantidad(valor);
  else if (conFormato(c)) c.replaceChildren(...dibujar(leerRenglon(String(valor))));
  else c.textContent = String(valor);
}
// Lo que dice el campo ahora; null si es una cantidad que no se entiende.
function valorDe(c: HTMLElement): string | Cantidad | null {
  if (c instanceof HTMLInputElement) return leerCantidad(c.value);
  if (conFormato(c)) return escribirRenglon(leer(c));
  return (c.textContent ?? '').replace(/\s+/g, ' ').trim();
}

// --- Las filas nuevas ---
const deFila = (fila: HTMLElement, campo: string) => uno(`[data-campo="${campo}"]`, fila);
const elegido = (fila: HTMLElement, que: string) => uno(`[data-elegir="${que}"] [aria-pressed="true"]`, fila)?.dataset.valor ?? '';
const esIngrediente = (fila: HTMLElement) => !!deFila(fila, 'nombre');
function elegir(fila: HTMLElement, que: string, valor: string) {
  for (const b of todos(`[data-elegir="${que}"] .chip`, fila)) b.setAttribute('aria-pressed', String(b.dataset.valor === valor));
}
function crudo(fila: HTMLElement): Crudo {
  const texto = (campo: string) => {
    const c = deFila(fila, campo);
    return !c ? '' : c instanceof HTMLInputElement ? c.value : String(valorDe(c) ?? '');
  };
  if (!esIngrediente(fila)) return { md: texto('md') };
  return { id: fila.dataset.id ?? '', nombre: texto('nombre'), cantidad: texto('cantidad'), texto: texto('texto'), unidad: elegido(fila, 'unidad'), liquido: elegido(fila, 'liquido'), masa: elegido(fila, 'masa') };
}
function leerNuevo(fila: HTMLElement): IngredienteNuevo {
  const x = crudo(fila);
  const i: IngredienteNuevo = { id: x.id, nombre: x.nombre };
  if (x.unidad === 'nada') return { ...i, texto: x.texto };
  i.cantidad = leerCantidad(x.cantidad) ?? undefined;
  i.unidad = x.unidad === 'ml' ? 'ml' : 'g';
  if (i.unidad === 'ml' && x.liquido) i.liquido = x.liquido as Liquido;
  if (x.masa && fila.closest('[data-en-la-masa]')) i.en_la_masa = x.masa as EnLaMasa;
  return i;
}
const vacia = (fila: HTMLElement) => fila.matches('.nuevo') && !['nombre', 'cantidad', 'texto', 'md'].some((k) => crudo(fila)[k]);
// El nombre corto con el que un paso la nombra. Una vez puesto no cambia.
function conId(fila: HTMLElement): string {
  fila.dataset.id ||= idNuevo(crudo(fila).nombre, [...Object.keys(globitos), ...todos('.ed-fila[data-id]', form).map((f) => dato(f, 'id'))]);
  return fila.dataset.id;
}
function mostrarPreguntas(fila: HTMLElement) {
  const unidad = elegido(fila, 'unidad');
  const ver = (selector: string, si: boolean) => {
    const el = uno(selector, fila);
    if (el) el.hidden = !si;
  };
  ver('input[data-campo="cantidad"]', unidad !== 'nada');
  ver('[data-campo="texto"]', unidad === 'nada');
  ver('.ed-porc', unidad !== 'nada' && !!fila.closest('[data-con-porc]'));
  ver('[data-ver="liquido"]', unidad === 'ml');
  ver('[data-ver="masa"]', unidad !== 'nada' && !!fila.closest('[data-en-la-masa]'));
}
const MASA_DE: Record<string, string> = { agua: 'agua', leche: 'leche', 'aceite-de-oliva': 'aceite' };

function filaNueva(lista: HTMLElement, x: Crudo): HTMLElement {
  const plantilla = elemento(esDeIngredientes(dato(lista, 'lista')) ? 'c-nuevo-ingrediente' : 'c-nuevo-renglon', HTMLTemplateElement);
  const fila = plantilla.content.firstElementChild?.cloneNode(true) as HTMLElement;
  if (x.id) fila.dataset.id = x.id;
  lista.append(fila);
  for (const campo of ['nombre', 'cantidad', 'texto', 'md']) {
    const c = deFila(fila, campo);
    if (!c) continue;
    if (c instanceof HTMLInputElement) c.value = x[campo] ?? '';
    else escribir(c, x[campo] ?? '');
    preparar(c, () => {
      quitarError(c);
      pintarGlobitos();
      alCambiar();
    });
  }
  if (esIngrediente(fila)) {
    for (const p of porcentajes(fila)) prepararPorcentaje(p);
    elegir(fila, 'unidad', x.unidad || 'g');
    elegir(fila, 'liquido', x.liquido ?? '');
    elegir(fila, 'masa', x.masa ?? '');
    mostrarPreguntas(fila);
    for (const grupo of todos('[data-elegir]', fila)) {
      for (const b of todos('.chip', grupo)) {
        b.addEventListener('click', () => {
          const [que, valor] = [dato(grupo, 'elegir'), dato(b, 'valor')];
          elegir(fila, que, valor);
          if (que === 'liquido') elegir(fila, 'masa', MASA_DE[valor] ?? '');
          quitarError(grupo);
          mostrarPreguntas(fila);
          pintarGlobitos();
          alCambiar();
        });
      }
    }
  }
  prepararFila(fila);
  return fila;
}

// --- El % sobre la harina, en las masas: el mismo peso, dicho de otra forma ---
const porcentajes = (en: HTMLElement) => todos('input[data-porc]', en).filter((x): x is HTMLInputElement => x instanceof HTMLInputElement);
interface EnMasa {
  porc: HTMLInputElement;
  peso: HTMLInputElement;
  cantidad: Cantidad | null;
  gramos: number; // lo que pesa cada unidad
  es?: EnLaMasa;
}
function enMasa(porc: HTMLInputElement): EnMasa | null {
  const peso = uno('input:not([data-porc])', porc.closest<HTMLElement>('.ed-peso, .ed-medida') ?? form);
  const fila = porc.closest<HTMLElement>('.ed-fila');
  if (!(peso instanceof HTMLInputElement) || !fila) return null;
  if (peso.dataset.en) return { porc, peso, cantidad: cambios.get(peso.dataset.en) as Cantidad ?? original(peso), gramos: Number(porc.dataset.gramos), es: porc.dataset.es as EnLaMasa | undefined };
  const i = leerNuevo(fila);
  return { porc, peso, cantidad: i.cantidad ?? null, gramos: i.liquido ? GRAMOS_POR_ML[i.liquido] : 1, es: i.en_la_masa };
}
const deLaMasa = () => porcentajes(form).filter((p) => sigue(p) && !p.closest('.ed-porc[hidden]')).flatMap((p) => enMasa(p) ?? []);
const medio = (c: Cantidad) => (Array.isArray(c) ? (c[0] + c[1]) / 2 : c);
const pesa = (x: EnMasa) => (x.cantidad === null ? 0 : medio(x.cantidad) * x.gramos);
const cuentas = (xs: EnMasa[]): Panadero | null => panadero(xs.map((x, orden) => ({ orden, peso: pesa(x), es: x.es, rango: Array.isArray(x.cantidad) })));
const harinas = (xs: EnMasa[]) => xs.filter((x) => x.es === 'harina' && pesa(x));

function pintarPorcentajes() {
  const todas = deLaMasa();
  const p = cuentas(todas);
  const unaSola = harinas(todas).length === 1;
  for (const x of todas) {
    // Con una sola harina es siempre 100 %: no hay nada para cambiar.
    x.porc.readOnly = !p || (unaSola && x.es === 'harina');
    if (x.porc === document.activeElement || x.porc.hasAttribute('aria-invalid')) continue;
    const v = p && x.cantidad !== null ? aPorcentaje(x.cantidad, p.harina, x.gramos) : null;
    // Un rango ya es aproximado: «28 a 38», que entra en el celular.
    x.porc.value = v === null ? '' : escribirCantidad(Array.isArray(v) && v[0] >= 10 ? [Math.round(v[0]), Math.round(v[1])] : v);
  }
  elemento('c-hidratacion', HTMLElement).textContent = p?.hidratacion ? `Hidratación ${textos(p).hidratacion}` : '';
}
function ponerPeso(peso: HTMLInputElement, valor: string | Cantidad) {
  escribir(peso, valor);
  peso.dispatchEvent(new Event('input', { bubbles: true }));
}
function prepararPorcentaje(porc: HTMLInputElement) {
  // Mientras se escribe se parte siempre de lo que había al entrar: «40» pasa por «4».
  let antes: { x: EnMasa; texto: string }[] = [];
  let escrito = false; // entrar y salir sin escribir no cambia nada
  const volver = () => {
    for (const a of antes) if (a.x.peso.value !== a.texto) ponerPeso(a.x.peso, a.texto);
  };
  // Devuelve qué está mal, o null si se pudo.
  const aplicar = (): string | null => {
    const yo = antes.find((a) => a.x.porc === porc)?.x;
    const p = cuentas(antes.map((a) => a.x));
    const v = leerCantidad(porc.value.replace('%', ''));
    if (!yo || !p) return null;
    if (v === null) return 'Poné solo el número: 60, 2,5 o 15 a 20.';
    if (yo.es === 'harina') {
      const todas = harinas(antes.map((a) => a.x));
      if (todas.includes(yo)) {
        if (Array.isArray(v) || v >= 100) return 'Entre todas las harinas suman 100 %: poné un número menor.';
        repartirHarina(todas.map(pesa), todas.indexOf(yo), v).forEach((peso, i) => ponerPeso(todas[i].peso, peso));
        return null;
      }
      if (Array.isArray(v)) return 'Poné un solo número.';
    }
    // Si vuelve al % que tenía la receta, vuelve al peso exacto de la receta.
    const deLaReceta = yo.peso.dataset.en ? (original(yo.peso) as Cantidad) : null;
    const igual = deLaReceta !== null && String(aPorcentaje(deLaReceta, p.harina, yo.gramos)) === String(v);
    ponerPeso(yo.peso, igual ? deLaReceta : dePorcentaje(v, p.harina, yo.gramos));
    return null;
  };
  porc.addEventListener('focus', () => {
    if (porc.readOnly) return;
    escrito = false;
    if (!porc.hasAttribute('aria-invalid')) antes = deLaMasa().map((x) => ({ x, texto: x.peso.value }));
    porc.select();
  });
  porc.addEventListener('input', () => {
    escrito = true;
    quitarError(porc);
    if (aplicar()) volver();
  });
  porc.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    porc.blur();
  });
  porc.addEventListener('blur', () => {
    const vacio = !porc.value.trim() && !antes.find((a) => a.x.porc === porc)?.texto;
    const mensaje = escrito && !vacio ? aplicar() : null;
    if (!mensaje) return pintarPorcentajes();
    mostrarProblema(porc, { mensaje, arreglos: [['Dejarlo como estaba', () => {
      quitarError(porc);
      volver();
      pintarPorcentajes();
      contar();
    }]] }, false);
  });
}

// --- Ordenar, sacar y volver a poner ---
const nombreDeFila = (fila: HTMLElement) => fila.dataset.nombre || crudo(fila).nombre || 'renglón nuevo';
const pasosCon = (id: string) => todos(`.globito[data-id="${id}"]`, form).filter(sigue).flatMap((g) => g.closest<HTMLElement>('.editable') ?? []);

function numerar() {
  let siguiente = 1;
  for (const lista of listas.filter((l) => l.dataset.primero)) {
    let n = lista.dataset.sigue ? siguiente : Number(lista.dataset.primero);
    for (const f of quedan(lista)) {
      const num = uno('.ed-num', f);
      if (num) num.textContent = `${n++}.`;
    }
    siguiente = n;
  }
}
function prepararFila(fila: HTMLElement) {
  const manija = uno('.ed-manija', fila);
  if (manija) {
    ordenable(manija, () => {
      fila.classList.add('recien');
      setTimeout(() => fila.classList.remove('recien'), 1200);
      alCambiar();
    });
  }
  uno('.ed-sacar', fila)?.addEventListener('click', () => sacar(fila));
}
function sacar(fila: HTMLElement) {
  const lista = fila.parentElement;
  if (!lista) return;
  if (vacia(fila)) {
    fila.remove();
    return alCambiar();
  }
  if (quedan(lista).length === 1) {
    const boton = uno('.ed-sacar', fila);
    const textos = uno('.ed-textos', fila)?.lastElementChild;
    if (!boton || !(textos instanceof HTMLElement)) return;
    ponerError(textos, 'Tiene que quedar al menos uno. Agregá otro antes de sacar este.', false);
    setTimeout(() => quitarError(textos), 3000);
    return;
  }
  const afectados = fila.dataset.id ? pasosCon(fila.dataset.id) : [];
  fila.classList.add('sacado');
  const aviso = document.createElement('div');
  aviso.className = 'ed-aviso';
  const texto = document.createElement('span');
  const donde = [...new Set(afectados.map((c) => c.closest<HTMLElement>('.ed-fila')?.querySelector('.ed-num')?.textContent?.replace('.', '')).filter(Boolean))];
  texto.textContent = `Sacaste «${nombreDeFila(fila)}».${donde.length ? ` ${donde.length === 1 ? 'Lo nombra el paso' : 'Lo nombran los pasos'} ${donde.join(', ').replace(/, (\d+)$/, ' y $1')}: hay que corregirlo${donde.length === 1 ? '' : 's'}.` : ''}`;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'boton';
  b.textContent = 'Deshacer';
  b.addEventListener('click', () => ponerDeNuevo(fila));
  aviso.append(texto, b);
  fila.append(aviso);
  alCambiar();
  pintarGlobitos();
  for (const c of new Set(afectados)) controlar(c, false);
}
function ponerDeNuevo(fila: HTMLElement) {
  fila.classList.remove('sacado');
  uno('.ed-aviso', fila)?.remove();
  pintarGlobitos();
  for (const c of fila.dataset.id ? pasosCon(fila.dataset.id) : []) if (!problema(c)) quitarError(c);
  alCambiar();
}
// La lista como estaba en la receta.
function restaurar(lista: HTMLElement) {
  for (const f of filasDe(lista)) {
    if (f.matches('.nuevo')) f.remove();
    else if (f.matches('.sacado')) ponerDeNuevo(f);
  }
  lista.append(...filasDe(lista).sort((a, b) => Number(a.dataset.i) - Number(b.dataset.i)));
  pintarGlobitos();
}

// --- Qué cambió ---
// Las filas que quedan, por su lugar original o como están escritas si son nuevas.
const filasUtiles = (lista: HTMLElement) => quedan(lista).filter((f) => !vacia(f));
function cambioDeLista(lista: HTMLElement): boolean {
  const filas = filasUtiles(lista);
  return filas.length !== JSON.parse(dato(lista, 'era')).length || filas.some((f, i) => f.dataset.i !== String(i));
}
const cambiosVigentes = () => [...cambios].filter(([en]) => {
  const c = campoDe(en);
  return c && sigue(c);
});
// « (60 %)», antes y ahora, para el repaso. Vacío si no va en la masa.
function porcentajesDe(peso: HTMLElement | null): [string, string] {
  const decir = (xs: EnMasa[]) => {
    const i = xs.findIndex((x) => x.peso === peso);
    const v = cuentas(xs)?.porOrden.get(i);
    return v === undefined ? '' : ` (${pct(v).replace(' ', '\u00a0')})`;
  };
  const deLaReceta = porcentajes(form).flatMap((p) => enMasa(p) ?? []).filter((x) => x.peso.dataset.en);
  return [decir(deLaReceta.map((x) => ({ ...x, cantidad: original(x.peso) as Cantidad }))), decir(deLaMasa())];
}
// En el repaso va el número tal como se guarda, sin el redondeo de la receta.
const exacta = (v: string | Cantidad, unidad?: string) => (typeof v === 'string' ? v : `${escribirCantidad(v)} ${unidad ?? ''}`.trim());
function contarCambio(en: string, va: string | Cantidad): string {
  const c = campoDe(en);
  if (!c) return en;
  const nombre = dato(c, 'nombre');
  if (esCantidad(en)) {
    const [antes, ahora] = porcentajesDe(c);
    return conPunto(`${nombre}: ${exacta(original(c), c.dataset.unidad)}${antes} → ${exacta(va, c.dataset.unidad)}${ahora}`);
  }
  return `${nombre}: ${esRenglon(en) ? plano(String(va)) : String(va)}`;
}
const plano = (md: string) => soloTexto(leerRenglon(escribirRenglon(leerRenglon(md))), textoDeGlobito);
const primerTexto = (fila: HTMLElement) => plano(String(valorDe(uno('.editable', fila) ?? fila) ?? ''));
function contarLista(lista: HTMLElement): string[] {
  if (!cambioDeLista(lista)) return [];
  const deIngredientes = esDeIngredientes(dato(lista, 'lista'));
  const sacados = filasDe(lista).filter((f) => f.matches('.sacado:not(.nuevo)'));
  const nuevas = filasUtiles(lista).filter((f) => f.matches('.nuevo'));
  const orden = filasUtiles(lista).filter((f) => !f.matches('.nuevo'));
  const enOrden = (filas: HTMLElement[]) => filas.every((f, i) => !i || Number(filas[i - 1].dataset.i) < Number(f.dataset.i));
  const movida = enOrden(orden) ? null : orden.find((f) => enOrden(orden.filter((o) => o !== f)));
  return [
    ...sacados.map((f) => (deIngredientes ? `Se saca: ${nombreDeFila(f)}` : `Se saca de ${dato(lista, 'seccion')}: ${primerTexto(f)}`)),
    ...nuevas.map((f) => {
      if (!deIngredientes) return `Se agrega ${dato(lista, 'que')}: ${primerTexto(f)}`;
      const i = leerNuevo(f);
      return conPunto(`Se agrega: ${i.nombre}, ${i.cantidad ? exacta(i.cantidad, i.unidad) + porcentajesDe(deFila(f, 'cantidad'))[1] : i.texto}`);
    }),
    ...(enOrden(orden) ? [] : [movida ? `Cambia de lugar: ${deIngredientes ? nombreDeFila(movida) : primerTexto(movida)}` : `Cambia el orden: ${dato(lista, 'seccion')}`]),
  ];
}

// --- El borrador, en este navegador ---
const CLAVE = `correccion:${dato(caja, 'receta')}`;
const listaDeCambios = (cuales: [string, string | Cantidad][]): Cambio[] =>
  cuales.flatMap(([en, va]) => {
    const c = campoDe(en);
    return c ? [{ en, era: huella(original(c)), va }] : [];
  });
const eraDe = (lista: HTMLElement) => huella(JSON.parse(dato(lista, 'era')) as string[]);
function guardarBorrador() {
  const b: Borrador = {
    cambios: listaDeCambios([...cambios]),
    listas: listas.filter(cambioDeLista).map((l) => ({ en: dato(l, 'lista'), era: eraDe(l), filas: filasUtiles(l).map((f) => (f.matches('.nuevo') ? crudo(f) : Number(f.dataset.i))) })),
  };
  try {
    if (b.cambios.length || b.listas.length) localStorage.setItem(CLAVE, JSON.stringify(b));
    else localStorage.removeItem(CLAVE);
  } catch {}
}
// Se retoma solo lo que sigue valiendo: si la receta ya cambió ahí, se descarta.
function leerBorrador() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE) ?? 'null');
    if (!guardado) return;
    const b: Borrador = Array.isArray(guardado) ? { cambios: guardado, listas: [] } : guardado;
    for (const { en, era, va } of b.cambios) {
      const c = campoDe(en);
      if (c && huella(original(c)) === era) cambios.set(en, va);
    }
    llenar();
    for (const { en, era, filas } of b.listas) {
      const lista = listas.find((l) => l.dataset.lista === en);
      if (!lista || eraDe(lista) !== era) continue;
      const viejas = filasDe(lista);
      for (const f of filas) {
        if (typeof f === 'number') lista.append(viejas[f]);
        else filaNueva(lista, f);
      }
      for (const v of viejas) if (!filas.includes(Number(v.dataset.i))) sacar(v);
    }
    pintarGlobitos();
  } catch {}
}

// --- Seguir lo que se toca ---
function contar() {
  const n = cambiosVigentes().length + listas.flatMap(contarLista).length;
  const texto = n === 1 ? '1 cambio' : `${n} cambios`;
  elemento('c-cuantos', HTMLElement).textContent = n ? texto : 'Sin cambios';
  guardar.disabled = !n && !form.querySelector('[aria-invalid]');
  abrir.textContent = n ? `✏️ Seguir corrigiendo (${texto})` : '✏️ Corregir esta receta';
}
function alCambiar() {
  numerar();
  pintarPorcentajes();
  guardarBorrador();
  contar();
}
function anotar(c: HTMLElement) {
  quitarError(c);
  delete c.dataset.acepta;
  const en = dato(c, 'en');
  const valor = valorDe(c);
  const igual = valor === null || huella(valor) === huella(original(c));
  if (igual) cambios.delete(en);
  else cambios.set(en, valor);
  c.classList.toggle('cambiado', !igual);
  if (!conFormato(c)) pintarGlobitos();
  alCambiar();
}
function deshacer(en: string) {
  const c = campoDe(en);
  if (!c) return;
  escribir(c, original(c));
  anotar(c);
  pintarGlobitos();
}

// --- Qué está mal, y cómo se arregla en un toque ---
interface Problema {
  mensaje: string;
  arreglos?: [string, () => void][];
}
function problema(c: HTMLElement): Problema | null {
  const comoEstaba: [string, () => void] = ['Dejarlo como estaba', () => deshacer(dato(c, 'en'))];
  const v = valorDe(c);
  if (v === null) return { mensaje: 'Poné solo el número: 250, 4,5 o 2 a 3.', arreglos: [comoEstaba] };
  if (typeof v !== 'string') return null;
  if (!v) return { mensaje: 'No puede quedar vacío.', arreglos: [comoEstaba] };
  if (v.length > LARGO) return { mensaje: `Es muy largo: hasta ${LARGO} letras.` };
  const muerto = uno('.globito.muerto', c);
  if (muerto) {
    return {
      mensaje: `Nombra «${muerto.textContent}», que sacaste. Corregí el texto.`,
      arreglos: [['Borrar el globito tachado', () => {
        for (const g of todos('.globito.muerto', c)) g.remove();
        if (c.dataset.en) anotar(c);
        else alCambiar();
        c.focus();
      }]],
    };
  }
  if (!c.dataset.en || !conFormato(c)) return null;
  const faltan = faltantes(dato(c, 'valor'), v).filter((f) => !f.startsWith('{') || !estaSacado(f.slice(1, -1)));
  const deLink = faltan.some((f) => !f.startsWith('{'));
  if (deLink) return { mensaje: 'Se borró un link, y tiene que quedar.', arreglos: [comoEstaba] };
  if (!faltan.length || c.dataset.acepta === faltan.join()) return null;
  return {
    mensaje: `Se borró la cantidad «${textoDeGlobito(faltan[0].slice(1, -1))}». ¿Fue sin querer?`,
    arreglos: [comoEstaba, ['Está bien así', () => {
      c.dataset.acepta = faltan.join();
      quitarError(c);
      contar();
    }]],
  };
}
function mostrarProblema(c: HTMLElement, p: Problema, conFoco: boolean) {
  ponerError(c, p.mensaje, conFoco);
  for (const [texto, hacer] of p.arreglos ?? []) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = texto;
    b.addEventListener('click', hacer);
    c.nextElementSibling?.append(' ', b);
  }
  contar();
}
function controlar(c: HTMLElement, conFoco = true): boolean {
  const p = problema(c);
  if (p) mostrarProblema(c, p, conFoco);
  return !p;
}
// Una fila nueva tiene que estar completa. Devuelve el campo que falta, ya marcado.
function controlarNueva(fila: HTMLElement): HTMLElement | null {
  const mal = (c: HTMLElement | null, mensaje: string) => {
    if (c) mostrarProblema(c, { mensaje }, true);
    return c;
  };
  if (!esIngrediente(fila)) {
    const c = deFila(fila, 'md');
    return c && !controlar(c) ? c : null;
  }
  const i = leerNuevo(fila);
  if (!i.nombre) return mal(deFila(fila, 'nombre'), 'Falta el nombre.');
  if (elegido(fila, 'unidad') === 'nada') return i.texto ? null : mal(deFila(fila, 'texto'), 'Falta decir cuánto: a gusto, un puñado…');
  if (!i.cantidad) return mal(uno('.ed-medida', fila), 'Falta el peso, solo el número: 250, 4,5 o 2 a 3.');
  if (i.unidad === 'ml' && !i.liquido) return mal(uno('[data-elegir="liquido"]', fila), 'Elegí qué líquido es. Si no está, cargalo en gramos.');
  return null;
}

// --- Escribir ---
// El botón que mete una cantidad en el texto: flota sobre el renglón, así nada se corre.
const meter = document.createElement('button');
meter.type = 'button';
meter.className = 'ed-meter';
meter.textContent = '＋ Cantidad';
meter.addEventListener('pointerdown', (e) => e.preventDefault()); // que no se cierre el teclado
let destino: { campo: HTMLElement; lugar: Range | null } | null = null;
function lugarEn(c: HTMLElement): Range | null {
  const s = getSelection();
  const r = s?.rangeCount ? s.getRangeAt(0) : null;
  return r && c.contains(r.commonAncestorContainer) ? r.cloneRange() : null;
}
meter.addEventListener('click', () => {
  const campo = uno('.editable', meter.parentElement ?? form);
  if (!campo) return;
  destino = { campo, lugar: lugarEn(campo) };
  const opciones = todos('.ed-fila', form).filter((f) => sigue(f) && (f.dataset.id || (f.matches('.nuevo') && esIngrediente(f) && crudo(f).nombre)));
  elemento('c-opciones', HTMLElement).replaceChildren(
    ...opciones.map((f) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'boton';
      const id = conId(f);
      const g = document.createElement('span');
      g.className = 'globito';
      g.textContent = textoDeGlobito(id);
      const nombre = campoDe(globitos[id]?.en.replace(/cantidad$/, 'nombre') ?? '');
      b.append(g, ` ${nombre ? valorDe(nombre) : nombreDeFila(f)}`);
      b.addEventListener('click', () => {
        cual.close();
        insertar(id);
      });
      return b;
    }),
  );
  cual.showModal();
});
elemento('c-cual-cerrar', HTMLButtonElement).addEventListener('click', () => cual.close());
function insertar(id: string) {
  if (!destino) return;
  const { campo, lugar } = destino;
  campo.focus();
  const r = lugar ?? document.createRange();
  if (!lugar) {
    r.selectNodeContents(campo);
    r.collapse(false);
  }
  r.deleteContents();
  const [globito] = dibujar([{ tipo: 'dato', id }]);
  // Con un espacio a cada lado, si no lo hay.
  const alrededor = (antes: boolean) => {
    const otro = document.createRange();
    otro.selectNodeContents(campo);
    if (antes) otro.setEnd(r.startContainer, r.startOffset);
    else otro.setStart(r.endContainer, r.endOffset);
    return otro.toString();
  };
  const [previo, posterior] = [alrededor(true), alrededor(false)];
  const cola = document.createTextNode(/^[\s.,;:)]/.test(posterior) ? '' : ' ');
  const pieza = document.createDocumentFragment();
  if (previo && !/[\s(]$/.test(previo)) pieza.append(' ');
  pieza.append(globito, cola);
  r.insertNode(pieza);
  r.setStartAfter(cola);
  r.collapse(true);
  getSelection()?.removeAllRanges();
  getSelection()?.addRange(r);
  campo.dispatchEvent(new Event('input', { bubbles: true }));
}

function preparar(c: HTMLElement, alEscribir: () => void) {
  if (c instanceof HTMLInputElement) {
    c.addEventListener('focus', () => c.select());
    c.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      c.blur();
    });
  } else {
    c.contentEditable = 'true';
    c.setAttribute('role', 'textbox');
    c.setAttribute('aria-label', c.dataset.nombre ?? c.dataset.guia ?? '');
    // Un renglón es un renglón: Enter termina, y lo pegado entra como texto.
    c.addEventListener('beforeinput', (e) => {
      if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') {
        e.preventDefault();
        c.blur();
      } else if (e.inputType.startsWith('format')) e.preventDefault();
    });
    c.addEventListener('paste', (e) => {
      e.preventDefault();
      const lugar = lugarEn(c);
      if (!lugar) return;
      lugar.deleteContents();
      lugar.insertNode(document.createTextNode((e.clipboardData?.getData('text/plain') ?? '').replace(/\s+/g, ' ')));
      lugar.collapse(false);
      getSelection()?.removeAllRanges();
      getSelection()?.addRange(lugar);
      c.dispatchEvent(new Event('input', { bubbles: true }));
    });
    c.addEventListener('drop', (e) => e.preventDefault());
    if (conFormato(c)) c.addEventListener('focus', () => c.before(meter));
    if (conFormato(c)) c.addEventListener('blur', () => !cual.open && meter.remove());
  }
  c.addEventListener('input', () => {
    // El navegador deja un salto de línea al borrar todo, y taparía la guía.
    if (!(c instanceof HTMLInputElement) && !c.textContent) c.replaceChildren();
    alEscribir();
  });
  // Al salir del campo se avisa enseguida. Si el globo ya está, no se rehace: se
  // perdería el toque en su botón.
  if (c.dataset.en) {
    c.addEventListener('blur', () => {
      if (!c.hasAttribute('aria-invalid') && !cual.open) controlar(c, false);
    });
  }
}

// --- Abrir, repasar, guardar y volver ---
function llenar() {
  for (const c of campos) {
    quitarError(c);
    const nuevo = cambios.get(dato(c, 'en'));
    escribir(c, nuevo ?? original(c));
    c.classList.toggle('cambiado', nuevo !== undefined);
  }
}
function mostrar(que: 'boton' | 'form' | 'enviado') {
  abrir.hidden = que !== 'boton';
  abrir.setAttribute('aria-expanded', String(que === 'form'));
  form.hidden = que !== 'form';
  enviado.hidden = que !== 'enviado';
  document.body.classList.toggle('corrigiendo', que === 'form');
}
function empezar() {
  numerar();
  contar();
  volverA = window.scrollY;
  mostrar('form');
  window.scrollTo(0, 0);
}
function salir(a: 'boton' | 'enviado') {
  mostrar(a);
  window.scrollTo(0, volverA);
}
const recortar = (t: string) => (t.length > 90 ? `${t.slice(0, 90).trimEnd()}…` : t);
function pintarRepaso() {
  const renglon = (textos: string[], alDeshacer: () => void) => {
    const li = document.createElement('li');
    const div = document.createElement('div');
    for (const t of textos) {
      const p = document.createElement('p');
      p.textContent = t;
      div.append(p);
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'boton';
    b.textContent = 'Deshacer';
    b.addEventListener('click', () => {
      alDeshacer();
      alCambiar();
      repaso.close();
      if (!guardar.disabled) form.requestSubmit(); // vuelve a controlar y a mostrar
    });
    li.append(div, b);
    return li;
  };
  const deCampos = cambiosVigentes();
  const deListas = listas.filter(cambioDeLista);
  elemento('c-cambios', HTMLUListElement).replaceChildren(
    ...deCampos.map(([en, va]) => renglon([contarCambio(en, va)], () => deshacer(en))),
    ...deListas.map((l) => renglon(contarLista(l), () => restaurar(l))),
  );
  for (const l of deListas) for (const f of filasUtiles(l)) if (f.matches('.nuevo') && esIngrediente(f)) conId(f);
  const ordenes: Orden[] = deListas.map((l) => ({
    en: dato(l, 'lista'),
    era: eraDe(l),
    orden: filasUtiles(l).map((f) => (!f.matches('.nuevo') ? Number(f.dataset.i) : esIngrediente(f) ? leerNuevo(f) : crudo(f).md)),
  }));
  const c = revisarCorreccion({ tipo: 'correccion', receta: dato(caja, 'receta'), cambios: listaDeCambios(deCampos), ordenes });
  link = linkDeCorreccion(c, dato(caja, 'titulo'), [...deCampos.map(([en, va]) => contarCambio(en, va)), ...deListas.flatMap(contarLista)].map(recortar));
  const largo = link.length > LARGO_LINK;
  elemento('c-largo', HTMLElement).hidden = !largo;
  elemento('c-mandar', HTMLButtonElement).disabled = largo;
}

for (const c of campos) preparar(c, () => anotar(c));
for (const p of porcentajes(form)) prepararPorcentaje(p);
for (const l of listas) {
  for (const f of filasDe(l)) prepararFila(f);
  l.nextElementSibling?.addEventListener('click', () => {
    const fila = filaNueva(l, {});
    numerar();
    uno('.editable', fila)?.focus();
    fila.scrollIntoView({ block: 'center' });
  });
}
abrir.addEventListener('click', empezar);
elemento('c-salir', HTMLButtonElement).addEventListener('click', () => salir('boton'));
form.addEventListener('submit', (e) => {
  e.preventDefault();
  for (const c of campos.filter(sigue)) if (!controlar(c)) return c.scrollIntoView({ block: 'center' });
  for (const f of listas.flatMap(filasUtiles).filter((x) => x.matches('.nuevo'))) {
    const mal = controlarNueva(f);
    if (mal) return mal.scrollIntoView({ block: 'center' });
  }
  const porcMal = porcentajes(form).find((p) => p.hasAttribute('aria-invalid') && sigue(p));
  if (porcMal) return porcMal.scrollIntoView({ block: 'center' });
  contar();
  if (guardar.disabled) return;
  pintarRepaso();
  repaso.showModal();
});
elemento('c-seguir', HTMLButtonElement).addEventListener('click', () => repaso.close());
elemento('c-mandar', HTMLButtonElement).addEventListener('click', () => {
  repaso.close();
  guardarBorrador();
  salir('enviado');
  mandar(link, 'correccion', dato(caja, 'receta'));
});
elemento('c-reabrir', HTMLButtonElement).addEventListener('click', () => mandar(link, 'correccion', dato(caja, 'receta')));
elemento('c-corregir', HTMLButtonElement).addEventListener('click', empezar);
function terminar() {
  cambios.clear();
  for (const l of listas) restaurar(l);
  llenar();
  alCambiar();
  mostrar('boton');
}
elemento('c-listo', HTMLButtonElement).addEventListener('click', terminar);

llenar();
leerBorrador();
alCambiar(); // deja el borrador igual a lo que se ve
alVolver('correccion', dato(caja, 'receta'), terminar);
