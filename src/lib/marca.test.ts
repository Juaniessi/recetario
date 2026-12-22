import { test } from 'node:test';
import assert from 'node:assert/strict';
import { datosDelIssue } from './github.ts';
import { describir, esMarca, estaEnDesuso, linkDeMarca, marcar, revisarMarca, type Marca } from './marca.ts';

const M: Marca = { tipo: 'marca', receta: 'porchetta', estado: 'final', de_la_casa: true };
const MD = '---\ntitulo: Porchetta\nestado: en-prueba\ncategorias:\n  - x\n---\n\nestado: esto es texto\n';

test('la marca va en el link y vuelve igual', () => {
  const url = new URL(linkDeMarca(M, 'Porchetta (panceta de cerdo arrollada)'));
  assert.equal(url.searchParams.get('title'), 'Marcar: Porchetta (panceta de cerdo arrollada)');
  const datos = datosDelIssue(url.searchParams.get('body') ?? '');
  assert.ok(esMarca(datos));
  assert.deepEqual(revisarMarca(datos), M);
});

test('una prueba anotada no es una marca', () => {
  assert.equal(esMarca({ receta: 'x', fecha: '2026-12-22', texto: 'a' }), false);
});

test('lo que no cumple se rechaza', () => {
  assert.throws(() => revisarMarca({ ...M, receta: '../x' }), /receta/);
  assert.throws(() => revisarMarca({ ...M, estado: 'rica' }), /estado/);
  assert.throws(() => revisarMarca({ ...M, de_la_casa: 'si' }), /sí o no/);
  assert.throws(() => revisarMarca({ tipo: 'marca', receta: 'x', en_desuso: 'a\nb: c' }), /reemplaza/);
  assert.throws(() => revisarMarca({ tipo: 'marca', receta: 'x', en_desuso: 'x' }), /sí misma/);
  assert.throws(() => revisarMarca({ ...M, en_desuso: true }), /desuso/);
  assert.throws(() => revisarMarca({ tipo: 'marca', receta: 'x' }), /nada para cambiar/);
});

test('cambia solo el encabezado', () => {
  assert.equal(marcar(MD, M), MD.replace('estado: en-prueba\n', 'estado: final\nde_la_casa: true\n'));
  assert.equal(marcar(MD.replaceAll('\n', '\r\n'), M), marcar(MD, M));
});

test('solo cambia lo que trae el pedido', () => {
  const casa = marcar(MD, M);
  assert.equal(marcar(casa, { tipo: 'marca', receta: 'x', estado: 'en-prueba' }), casa.replace('estado: final', 'estado: en-prueba'));
  assert.equal(marcar(casa, { tipo: 'marca', receta: 'x', de_la_casa: false }), casa.replace('de_la_casa: true\n', ''));
});

test('en desuso saca de la casa, y al revés; y se puede volver atrás', () => {
  const vieja = marcar(marcar(MD, M), { tipo: 'marca', receta: 'x', en_desuso: 'otra' });
  assert.equal(vieja, MD.replace('estado: en-prueba\n', 'estado: final\nen_desuso: otra\n'));
  assert.equal(estaEnDesuso(vieja), true);
  assert.equal(marcar(vieja, { tipo: 'marca', receta: 'x', de_la_casa: true }), marcar(MD, M));
  const vuelta = marcar(vieja, { tipo: 'marca', receta: 'x', en_desuso: false });
  assert.equal(estaEnDesuso(vuelta), false);
  assert.equal(vuelta, MD.replace('en-prueba', 'final'));
});

test('se cuenta en castellano', () => {
  assert.equal(describir(M), 'ya probada; de la casa');
  assert.equal(describir({ tipo: 'marca', receta: 'x', en_desuso: 'y' }, () => 'Brownie'), 'en desuso, ahora hacemos Brownie');
});
