import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';

// En casa prefieren el mascabo y es fácil creer que cualquier azúcar sirve (Juan, 22/12/2026):
// cada azúcar dice si se puede cambiar, en el ingrediente y en las Notas.
interface Ingrediente {
  nombre: string;
  nota?: string;
  alternativa?: { nombre: string };
}
const CARPETA = 'src/content/recetas';
const esAzucar = (nombre: string) => /az[uú]car/i.test(nombre) && !/sin az[uú]car|invertido/i.test(nombre);

function faltan(md: string): string[] {
  const [, datos, cuerpo] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(md.replaceAll('\r\n', '\n')) ?? [];
  const grupos: { lista: Ingrediente[] }[] = parse(datos).ingredientes ?? [];
  const azucares = grupos.flatMap((g) => g.lista).filter((i) => esAzucar(i.nombre));
  const mal = azucares.filter((i) => !/mascabo/i.test(`${i.nombre} ${i.nota} ${i.alternativa?.nombre}`)).map((i) => i.nombre);
  if (azucares.length && !/^- .*mascabo/im.test(cuerpo)) mal.push('las Notas');
  return mal;
}

test('se nota si un azúcar no dice nada del mascabo', () => {
  const receta = (extra: string, nota: string) => `---\ningredientes:\n  - lista:\n      - nombre: Azúcar\n${extra}---\n\n## Notas\n\n${nota}\n`;
  assert.deepEqual(faltan(receta('', '- Otra cosa.')), ['Azúcar', 'las Notas']);
  assert.deepEqual(faltan(receta('        nota: no uses mascabo\n', '- **No va azúcar mascabo.**')), []);
});

// En GitHub no: una corrección del celular no se tiene que trabar por esto.
test('todo azúcar dice si va mascabo', { skip: !!process.env.CI }, () => {
  const recetas = readdirSync(CARPETA).filter((f) => f.endsWith('.md'));
  const mal = recetas.flatMap((f) => faltan(readFileSync(`${CARPETA}/${f}`, 'utf8')).map((n) => `${f}: ${n}`));
  assert.deepEqual(mal, [], `Falta decir si va azúcar mascabo (ver COMO-AGREGAR-RECETA.md):\n${mal.join('\n')}`);
});
