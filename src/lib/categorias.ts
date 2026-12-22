// Lee el árbol de src/data/categorias.yml. Corre solo al compilar.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

export interface Rama {
  id: string;
  nombre: string;
  aclaracion: string;
  color: string;
  principal: boolean;
  sub: { id: string; nombre: string }[];
}

// Como está escrito en categorias.yml: varios datos se pueden omitir.
type RamaEscrita = Pick<Rama, 'id' | 'nombre'> & Partial<Omit<Rama, 'id' | 'nombre'>>;

export function leerArbol(): Rama[] {
  const texto = readFileSync(join(process.cwd(), 'src/data/categorias.yml'), 'utf8');
  return (parse(texto) as RamaEscrita[]).map((rama) => ({
    id: rama.id,
    nombre: rama.nombre,
    aclaracion: rama.aclaracion ?? '',
    color: rama.color ?? 'indigo',
    principal: rama.principal === true,
    sub: (rama.sub ?? []).map((s) => ({ id: `${rama.id}/${s.id}`, nombre: s.nombre })),
  }));
}

// Todos los ids válidos: "helados" y "helados/paletas".
export function idsValidos(arbol: Rama[] = leerArbol()): Set<string> {
  return new Set(arbol.flatMap((r) => [r.id, ...r.sub.map((s) => s.id)]));
}

// El color de una receta es el de la rama grande de su primera categoría.
export function colorDeRama(id: string, arbol: Rama[] = leerArbol()): string {
  return arbol.find((r) => r.id === id.split('/')[0])?.color ?? 'indigo';
}

// "postres-y-pasteleria/chocolate" -> "Postres y pastelería › Chocolate"
export function nombreDeRama(id: string, arbol: Rama[] = leerArbol()): string {
  const [padre, hijo] = id.split('/');
  const rama = arbol.find((r) => r.id === padre);
  if (!rama) return id;
  if (!hijo) return rama.nombre;
  const sub = rama.sub.find((s) => s.id === id);
  return `${rama.nombre} › ${sub ? sub.nombre : hijo}`;
}
