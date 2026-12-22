// Cuentas de los filtros del inicio. Sin DOM: se usan en la página y en los tests.
//
// Una receta: { cats, sabor, equipo, ingredientes, texto }.
//   - ingredientes: los nombres de sus ingredientes, ya normalizados.
// La selección: { cat, sabor, equipo, ing, q }.
//   - cat: una rama del árbol ("helados" o "helados/paletas"), o "".
//   - sabor, equipo: listas. Dentro de un grupo suman; entre grupos restan.
//   - ing: lo que se escribió en «Ingrediente». Cada palabra tiene que estar en
//     algún ingrediente de la receta («chocolate coco» = las que llevan los dos).
//   - q: el buscador de arriba, que mira todo.

export interface RecetaFiltrable {
  cats: string[];
  sabor: string[];
  equipo: string[];
  ingredientes: string[];
  texto: string;
}

export interface Seleccion {
  cat: string;
  sabor: string[];
  equipo: string[];
  ing: string;
  q: string;
}

export const GRUPOS = ['sabor', 'equipo'] as const;
export type Grupo = (typeof GRUPOS)[number];

export function vacia(): Seleccion {
  return { cat: '', sabor: [], equipo: [], ing: '', q: '' };
}

export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

// Una receta está en "helados" si cuelga de "helados" o de "helados/lo-que-sea".
export function enRama(receta: RecetaFiltrable, cat: string): boolean {
  return !cat || receta.cats.some((c) => c === cat || c.startsWith(`${cat}/`));
}

function pasa(receta: RecetaFiltrable, sel: Seleccion): boolean {
  if (!enRama(receta, sel.cat)) return false;
  for (const g of GRUPOS) {
    if (sel[g].length && !sel[g].some((v) => receta[g].includes(v))) return false;
  }
  if (sel.ing && ingredientesQueCoinciden(receta, sel.ing) === null) return false;
  if (sel.q && !palabrasDe(sel.q).every((p) => receta.texto.includes(p))) return false;
  return true;
}

const palabrasDe = (texto: string) => normalizar(texto).split(/\s+/).filter(Boolean);

// Los ingredientes de la receta que coinciden con lo escrito, o null si alguna
// palabra no aparece en ninguno.
export function ingredientesQueCoinciden(receta: RecetaFiltrable, texto: string): number[] | null {
  const palabras = palabrasDe(texto);
  const indices = new Set<number>();
  for (const p of palabras) {
    const hallados = receta.ingredientes.flatMap((nombre, i) => (nombre.includes(p) ? [i] : []));
    if (!hallados.length) return null;
    hallados.forEach((i) => indices.add(i));
  }
  return [...indices].sort((a, b) => a - b);
}

export function filtrar<R extends RecetaFiltrable>(recetas: R[], sel: Seleccion): R[] {
  return recetas.filter((r) => pasa(r, sel));
}

// Cuántas trae un botón del árbol con el resto de lo elegido.
export function contarRama(recetas: RecetaFiltrable[], sel: Seleccion, cat: string): number {
  return filtrar(recetas, { ...sel, cat }).length;
}

// Cuántas trae un botón transversal: lo demás elegido, y ese valor en su grupo.
export function contarValor(recetas: RecetaFiltrable[], sel: Seleccion, grupo: Grupo, valor: string): number {
  return filtrar(recetas, { ...sel, [grupo]: [valor] }).length;
}

export function alternar(lista: string[], valor: string): string[] {
  return lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor];
}

// La selección vive en la dirección: ?cat=helados&sabor=dulce&equipo=horno,waflera
export function leerSeleccion(search: string): Seleccion {
  const p = new URLSearchParams(search);
  const lista = (k: string) => (p.get(k) ?? '').split(',').filter(Boolean);
  return { cat: p.get('cat') ?? '', sabor: lista('sabor'), equipo: lista('equipo'), ing: p.get('ing') ?? '', q: p.get('q') ?? '' };
}

export function escribirSeleccion(sel: Seleccion): string {
  const p = new URLSearchParams();
  if (sel.cat) p.set('cat', sel.cat);
  for (const g of GRUPOS) if (sel[g].length) p.set(g, sel[g].join(','));
  if (sel.ing) p.set('ing', sel.ing);
  if (sel.q) p.set('q', sel.q);
  const s = p.toString().replaceAll('%2F', '/').replaceAll('%2C', ',');
  return s ? `?${s}` : '';
}

// El texto partido en tramos, marcando lo que coincide con lo buscado (sin mirar tildes).
export function tramos(texto: string, buscado: string): { texto: string; coincide: boolean }[] {
  const letras = [...texto];
  const llano = letras.map((c) => normalizar(c) || ' ').map((c) => c[0]).join('');
  const marcadas = new Set<number>();
  for (const p of palabrasDe(buscado)) {
    for (let i = llano.indexOf(p); i !== -1; i = llano.indexOf(p, i + 1)) for (let k = 0; k < p.length; k++) marcadas.add(i + k);
  }
  const salida: { texto: string; coincide: boolean }[] = [];
  letras.forEach((c, i) => {
    const ultimo = salida.at(-1);
    if (ultimo && ultimo.coincide === marcadas.has(i)) ultimo.texto += c;
    else salida.push({ texto: c, coincide: marcadas.has(i) });
  });
  return salida;
}

// Todas las palabras buscadas tienen que estar en el texto.
export const contiene = (texto: string, buscado: string) => palabrasDe(buscado).every((p) => normalizar(texto).includes(p));
