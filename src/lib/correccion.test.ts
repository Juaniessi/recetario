import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { escribirCantidad, faltantes, huella, leerCantidad, idNuevo, linkDeCorreccion, revisarCorreccion, type Cambio, type Orden } from './correccion.ts';
import { parse } from 'yaml';
import { corregir } from './corregir.ts';
import { listasDe, ordenarListas, renglonesDe } from './cuerpo.ts';
import { datosDelIssue } from './github.ts';
import { escribirRenglon, fijos, leerRenglon } from './renglon.ts';

const MD = `---
titulo: Pan
datos:
  - Horno: 180 °C, 20 minutos
ingredientes:
  - grupo: Masa
    lista:
      - id: sal
        nombre: Sal
        cantidad: 6 # probada
        unidad: g
        nota: estimación
      - id: agua
        nombre: Agua
        cantidad: [200, 250]
        unidad: g
---

## Procedimiento

1. **Mezclar.** Poné {sal} de sal.
2. Hornear, ver [otra](../otra/).

| a | b |

## Notas

- Uno.
`;
const c = (en: string, antes: Cambio['va'], va: Cambio['va']): Cambio => ({ en, era: huella(antes), va });
const pedir = (...cambios: Cambio[]) => corregir(MD, revisarCorreccion({ tipo: 'correccion', receta: 'pan', cambios }));

test('cambia solo lo pedido', () => {
  assert.equal(pedir(c('ingredientes.0.lista.0.cantidad', 6, 4.5)), MD.replace('cantidad: 6 #', 'cantidad: 4.5 #'));
  assert.equal(pedir(c('ingredientes.0.lista.1.cantidad', [200, 250], [210, 260])), MD.replace('[200, 250]', '[210, 260]'));
  assert.equal(pedir(c('ingredientes.0.lista.1.cantidad', [200, 250], 230)), MD.replace('[200, 250]', '230'));
  assert.equal(pedir(c('ingredientes.0.lista.0.cantidad', 6, [4, 5])), MD.replace('cantidad: 6 #', 'cantidad: [4, 5] #'));
  assert.equal(pedir(c('datos.0.Horno', '180 °C, 20 minutos', '170 °C, 25 minutos')), MD.replace('180 °C, 20', '170 °C, 25'));
  assert.equal(pedir(c('renglon.1', '**Mezclar.** Poné {sal} de sal.', '**Mezclar bien.** Agregá {sal} de sal fina.')), MD.replace('**Mezclar.** Poné {sal} de sal.', '**Mezclar bien.** Agregá {sal} de sal fina.'));
  assert.equal(pedir(c('renglon.5', 'Uno.', 'Dos.')), MD.replace('- Uno.', '- Dos.'));
});

const ordenar = (...ordenes: Orden[]) => corregir(MD, revisarCorreccion({ tipo: 'correccion', receta: 'pan', ordenes }));
const PASOS = huella(['**Mezclar.** Poné {sal} de sal.', 'Hornear, ver [otra](../otra/).']);

test('ordenar, agregar y sacar ingredientes', () => {
  const era = huella(['Sal', 'Agua']);
  const [antes, sal, agua, despues] = MD.split(/(?=      - id: sal)|(?=      - id: agua)|(?=---\n\n## Proc)/);
  const en = 'ingredientes.0.lista';
  assert.equal(ordenar({ en, era, orden: [1, 0] }), antes + agua + sal + despues);
  assert.equal(ordenar({ en, era, orden: [1] }), antes + agua + despues);
  assert.equal(
    ordenar({ en, era, orden: [0, { id: 'leche', nombre: 'Leche: entera', cantidad: [20, 30], unidad: 'ml', liquido: 'leche', en_la_masa: 'leche' }, 1] }),
    `${antes}${sal}      - id: leche\n        nombre: "Leche: entera"\n        cantidad: [20, 30]\n        unidad: ml\n        liquido: leche\n        en_la_masa: leche\n${agua}${despues}`,
  );
  assert.throws(() => ordenar({ en, era: 'x', orden: [1, 0] }), /Recargala/);
  assert.throws(() => ordenar({ en, era, orden: [5] }), /Recargala/);
});

test('ordenar, agregar y sacar pasos: se numeran solos', () => {
  assert.equal(
    ordenar({ en: 'lista.0', era: PASOS, orden: [1, 'Usar {sal} y *esto*', 0] }),
    MD.replace('1. **Mezclar.** Poné {sal} de sal.\n2. Hornear, ver [otra](../otra/).', '1. Hornear, ver [otra](../otra/).\n2. Usar {sal} y *esto*\n3. **Mezclar.** Poné {sal} de sal.'),
  );
  assert.throws(() => ordenar({ en: 'lista.0', era: PASOS, orden: [0, 7] }), /Recargala/);
});

test('un texto y el orden, en el mismo pedido', () => {
  const r = corregir(MD, revisarCorreccion({ tipo: 'correccion', receta: 'pan', cambios: [c('renglon.1', '**Mezclar.** Poné {sal} de sal.', 'Mezclar.'), c('ingredientes.0.lista.0.nombre', 'Sal', 'Sal fina')], ordenes: [{ en: 'lista.0', era: PASOS, orden: [1, 0] }, { en: 'ingredientes.0.lista', era: huella(['Sal', 'Agua']), orden: [1, 0] }] }));
  assert.match(r, /1\. Hornear, .*\n2\. Mezclar\.\n/);
  assert.match(r, /nombre: Agua[\s\S]*nombre: Sal fina/);
});

test('las tandas de pasos siguen la cuenta, y lo que cuelga va con su renglón', () => {
  const md = '## P\n\n**A**\n\n1. a\n2. b\n\n**B**\n\n3. c\n4. d\n\n## Notas\n\n- x\n\n  | t |\n\n  fin\n- y\n  - z\n- w\n';
  assert.deepEqual(listasDe(md).map((l) => [l.tipo, l.primero, l.sigue, l.items.length]), [['pasos', 1, false, 2], ['pasos', 3, true, 2], ['puntos', 0, false, 3]]);
  assert.equal(ordenarListas(md, new Map([[0, ['nuevo', 1, 0]]])), md.replace('1. a\n2. b', '1. nuevo\n2. b\n3. a').replace('3. c\n4. d', '4. c\n5. d'));
  assert.equal(ordenarListas(md, new Map([[2, [1, 0]]])), md.replace('- x\n\n  | t |\n\n  fin\n- y\n  - z\n- w', '- y\n  - z\n- x\n\n  | t |\n\n  fin'));
});

test('una cantidad no queda pegada a la palabra de al lado', () => {
  assert.match(ordenar({ en: 'lista.0', era: PASOS, orden: [0, 'con{sal}de sal, ({agua}) y {agua}.'] }), /\n2\. con \{sal\} de sal, \(\{agua\}\) y \{agua\}\.\n/);
});

test('un ingrediente nuevo tiene su nombre corto', () => {
  assert.equal(idNuevo('Azúcar rubia (o mascabo)', []), 'azucar-rubia');
  assert.equal(idNuevo('Sal, fina', ['sal', 'sal-2']), 'sal-3');
  assert.equal(idNuevo('¿?', []), 'ingrediente');
});

test('un orden que no cumple se rechaza', () => {
  const con = (orden: unknown[], en = 'ingredientes.0.lista') => () => revisarCorreccion({ tipo: 'correccion', receta: 'pan', ordenes: [{ en, era: 'x', orden }] });
  assert.throws(con([]), /vacía/);
  assert.throws(con([0, 0]), /repite/);
  assert.throws(con([-1]), /no se entiende/);
  assert.throws(con(['texto']), /no se entiende/);
  assert.throws(con([0], 'categorias'), /no se entiende/);
  assert.throws(con([{ id: 'x', nombre: 'Leche', cantidad: 5, unidad: 'ml' }]), /qué líquido/);
  assert.throws(con([{ id: 'x', nombre: 'Leche', cantidad: 5, unidad: 'taza' }]), /unidad/);
  assert.throws(con([{ id: '../x', nombre: 'a', texto: 'b' }]), /no se entiende/);
  assert.throws(con([0, 'ver [x](https://malo.com)'], 'lista.0'), /links/);
  assert.throws(con([{ id: 'x' }], 'lista.0'), /no se entiende/);
});

test('un texto con signos no rompe el encabezado', () => {
  const r = pedir(c('ingredientes.0.lista.0.nota', 'estimación', 'ojo: "poca" # [ver] {x}'));
  assert.match(r, /nota: 'ojo: "poca" # \[ver\] \{x\}'|nota: "ojo: /);
  assert.equal(corregir(r, { tipo: 'correccion', receta: 'pan', cambios: [c('ingredientes.0.lista.0.nota', 'ojo: "poca" # [ver] {x}', 'estimación')], ordenes: [] }).includes('estimación'), true);
});

test('si la receta cambió en el medio, no se pisa', () => {
  assert.throws(() => pedir(c('ingredientes.0.lista.0.cantidad', 7, 4)), /Recargala/);
  assert.throws(() => pedir(c('ingredientes.0.lista.9.cantidad', 7, 4)), /Recargala/);
  assert.throws(() => pedir(c('renglon.1', 'otra cosa', 'x')), /Recargala/);
});

test('un paso no puede perder sus links ni traer otros', () => {
  assert.throws(() => pedir(c('renglon.2', 'Hornear, ver [otra](../otra/).', 'Ver [otra](https://malo.com).')), /link/);
  assert.throws(() => pedir(c('renglon.2', 'Hornear, ver [otra](../otra/).', 'Hornear.')), /link/);
  assert.deepEqual(faltantes('{sal} y {sal} y {agua}', '{sal}'), ['{agua}', '{sal}']);
});

test('lo que no cumple se rechaza', () => {
  const con = (x: object) => () => revisarCorreccion({ tipo: 'correccion', receta: 'pan', cambios: [{ en: 'titulo', era: 'x', va: 'y', ...x }] });
  assert.throws(con({ en: 'estado' }), /no se entiende/);
  assert.throws(con({ en: 'fuente.link' }), /no se entiende/);
  assert.throws(con({ en: 'ingredientes.0.lista.0.id' }), /no se entiende/);
  assert.throws(con({ va: '  ' }), /vacío/);
  assert.throws(con({ va: 'a'.repeat(1501) }), /largo/);
  assert.throws(con({ en: 'ingredientes.0.lista.0.cantidad', va: -2 }), /cantidades/);
  assert.throws(con({ en: 'ingredientes.0.lista.0.cantidad', va: [3, 2] }), /cantidades/);
  assert.throws(() => revisarCorreccion({ tipo: 'correccion', receta: '../x', cambios: [] }), /receta/);
  assert.throws(() => revisarCorreccion({ tipo: 'correccion', receta: 'x', cambios: [] }), /nada/);
});

test('lo escrito en un paso va como texto', () => {
  assert.equal(escribirRenglon([{ tipo: 'texto', texto: '# hola <b> *x* {sal}\n& listo' }]), '\\# hola &lt;b> \\*x\\* (sal) &amp; listo');
  assert.equal(escribirRenglon([{ tipo: 'texto', texto: '2. Amasar' }]), '2\\. Amasar');
  assert.equal(escribirRenglon([{ tipo: 'negrita', dentro: [{ tipo: 'texto', texto: ' hola ' }] }, { tipo: 'texto', texto: 'chau' }]), '**hola** chau');
});

test('las cantidades se leen como las escribe Juan', () => {
  const casos: [string, ReturnType<typeof leerCantidad>][] = [['4', 4], ['4,5', 4.5], ['4.5', 4.5], ['1.000', 1000], ['1.250,5', 1250.5], ['2 a 3', [2, 3]], ['2-3', [2, 3]], ['', null], ['0', null], ['-3', null], ['3 a 2', null], ['4 g', null], ['1 a 2 a 3', null]];
  for (const [t, v] of casos) assert.deepEqual(leerCantidad(t), v, t);
  assert.equal(escribirCantidad([2.5, 3]), '2,5 a 3');
  assert.equal(escribirCantidad(1000), '1.000');
  for (const n of [1000, 1250.5, 2.4, 0.125, 1.375]) assert.equal(leerCantidad(escribirCantidad(n)), n);
});

test('el pedido va en el link y vuelve igual', () => {
  const p = revisarCorreccion({ tipo: 'correccion', receta: 'pan', cambios: [c('ingredientes.0.lista.0.cantidad', 6, 4), c('renglon.1', 'x', '**Año** «ñ» & {sal}')] });
  const url = new URL(linkDeCorreccion(p, 'Pan', ['Sal: 6 g → 4 g']));
  assert.deepEqual(revisarCorreccion(datosDelIssue(url.searchParams.get('body') ?? '')), p);
});

const DIR = new URL('../content/recetas/', import.meta.url);
for (const f of readdirSync(DIR).filter((x) => x.endsWith('.md'))) {
  // Compara lo que dice la receta y no cómo está escrita: un espacio de más en un
  // archivo hecho a mano no tiene que frenar una subida.
  test(`${f}: corregirla no pierde nada`, () => {
    const partir = (t: string) => [t.split('\n---\n')[0].slice(4), t.split('\n---\n').slice(1).join('\n---\n')];
    const md = readFileSync(new URL(f, DIR), 'utf8').replaceAll('\r\n', '\n');
    const [antes, cuerpo] = partir(md);
    const [ahora, mismo] = partir(corregir(md, { tipo: 'correccion', receta: 'x', cambios: [], ordenes: [] }));
    assert.deepEqual(parse(ahora), parse(antes));
    assert.equal(mismo, cuerpo);
    assert.equal(ordenarListas(cuerpo, new Map()).replace(/^\d+\./gm, '#.'), cuerpo.replace(/^\d+\./gm, '#.'));
    for (const r of renglonesDe(cuerpo).values()) {
      const escrito = escribirRenglon(leerRenglon(r));
      assert.deepEqual(fijos(leerRenglon(escrito)), fijos(leerRenglon(r)));
      assert.equal(escribirRenglon(leerRenglon(escrito)), escrito);
    }
  });
}
