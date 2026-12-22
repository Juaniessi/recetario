import { test } from 'node:test';
import { pedidoDelLink, yaHecho, type IssueHecho } from './github.ts';
import assert from 'node:assert/strict';
import { anotar, aFecha, leerPedido, linkDelPedido, renglon, revisar, type Prueba } from './pedido.ts';

const P: Prueba = { receta: 'brownie-manteca-dorada', fecha: '2026-12-24', variante: 'molde de 20 × 20', minutos: 32, centro: 86.5, texto: 'Salió parejo.' };

test('el pedido va en el link y vuelve igual', () => {
  const p = { ...P, texto: 'Con "comillas", ñ, 50 % y & <b>' };
  const { titulo, body } = pedidoDelLink(linkDelPedido(p, 'Brownie de manteca dorada'));
  assert.equal(titulo, 'Prueba: Brownie de manteca dorada (24/12/2026)');
  assert.deepEqual(leerPedido(body), p);
});

test('GitHub cambia los saltos de línea: se lee igual', () => {
  const { body } = pedidoDelLink(linkDelPedido(P, 'x'));
  assert.deepEqual(leerPedido(body.replaceAll('\n', '\r\n')), P);
});

test('el link trae cómo volver a la receta', () => {
  const link = linkDelPedido(P, 'x');
  const { body, clave } = pedidoDelLink(link);
  assert.ok(link.startsWith('https://github.com/Juaniessi/recetario/issues/new?'));
  assert.ok(clave && body.includes(`(https://juaniessi.github.io/recetario/brownie-manteca-dorada/?enviado=${clave})`));
  assert.notEqual(clave, pedidoDelLink(linkDelPedido({ ...P, texto: 'otra' }, 'x')).clave);
});

test('un pedido repetido se reconoce', () => {
  const hecho = (n: number, body: string, stateReason = 'COMPLETED', login = 'Juaniessi'): IssueHecho => ({ number: n, body, stateReason, author: { login } });
  const body = pedidoDelLink(linkDelPedido(P, 'x')).body.replaceAll('\n', '\r\n');
  assert.equal(yaHecho(P, [hecho(9, 'hola'), hecho(8, 'x\n```json\n{roto\n```'), hecho(7, body)]), 7);
  assert.equal(yaHecho({ ...P, texto: 'otra' }, [hecho(7, body)]), undefined);
  assert.equal(yaHecho(P, [hecho(7, body, 'NOT_PLANNED'), hecho(6, body, 'COMPLETED', 'otro')]), undefined);
});

test('un issue común no es un pedido', () => {
  assert.equal(leerPedido('Hola, no me sale el pan'), null);
});

test('el texto más largo entra en el link de GitHub', () => {
  const link = linkDelPedido({ ...P, texto: 'mañana salió bien '.repeat(100).slice(0, 1500), variante: 'ñ'.repeat(200) }, 'Brownie de manteca dorada');
  assert.ok(link.length < 6000, String(link.length));
});

test('lo que no cumple se rechaza', () => {
  assert.throws(() => revisar({ ...P, receta: '../../x' }), /receta/);
  assert.throws(() => revisar({ ...P, fecha: '2026-02-31' }), /fecha/);
  assert.throws(() => revisar({ ...P, texto: '  ' }), /cómo salió/);
  assert.throws(() => revisar({ ...P, minutos: -3 }), /horno/);
  assert.throws(() => revisar({ ...P, texto: 'a'.repeat(1501) }), /largo/);
  assert.throws(() => leerPedido('```json\n{"receta":\n```'), /cortado/);
});

test('el renglón queda con el formato de siempre', () => {
  assert.equal(renglon(P), '- **24/12/2026 — molde de 20 × 20.** 32 minutos de horno, 86,5 °C en el centro. Salió parejo.');
  assert.equal(renglon({ ...P, variante: '', minutos: null, centro: null }), '- **24/12/2026.** Salió parejo.');
});

test('lo escrito va como texto: ni HTML, ni cantidades, ni títulos', () => {
  const r = renglon(revisar({ ...P, variante: '', minutos: null, centro: null, texto: 'uso {harina}\n## Notas\n<script>' }));
  assert.equal(r, '- **24/12/2026.** uso (harina) ## Notas &lt;script>');
});

test('se suma al final del registro, sin tocar lo que sigue', () => {
  const md = '## Registro de pruebas\n\n- **01/11/2026.** Uno.\n\n## Pendiente\n\n- Algo.\n';
  assert.equal(anotar(md, P), `## Registro de pruebas\n\n- **01/11/2026.** Uno.\n${renglon(P)}\n\n## Pendiente\n\n- Algo.\n`);
  assert.equal(anotar('## Registro de pruebas\n', P), `## Registro de pruebas\n\n${renglon(P)}\n`);
});

test('sin registro, lo crea antes de Pendiente o al final', () => {
  assert.equal(anotar('## Notas\n\nx\n\n## Pendiente\n\ny\n', P), `## Notas\n\nx\n\n## Registro de pruebas\n\n${renglon(P)}\n\n## Pendiente\n\ny\n`);
  assert.equal(anotar('## Notas\n\nx\n', P), `## Notas\n\nx\n\n## Registro de pruebas\n\n${renglon(P)}\n`);
});

test('la fecha es la local, también a la noche', () => {
  assert.equal(aFecha(new Date(2026, 11, 24, 23, 30)), '2026-12-24');
});
