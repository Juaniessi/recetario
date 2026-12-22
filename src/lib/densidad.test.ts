import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enGramos } from './densidad.ts';
import { cantidad, pesoEnMasa } from './escala.ts';

test('15 ml de aceite de oliva pesan 14 g; 300 ml de agua, 300 g', () => {
  assert.equal(cantidad(enGramos(15, 'ml', 'aceite-de-oliva'), 1, 'g'), '14 g');
  assert.equal(enGramos(300, 'ml', 'agua'), 300);
  assert.equal(cantidad(enGramos(180, 'ml', 'leche'), 1, 'g'), '185 g');
});

test('lo que ya está en gramos no cambia', () => {
  assert.equal(enGramos(20, 'g', 'aceite-de-oliva'), 20);
});

test('en la masa, los ml cuentan por lo que pesan', () => {
  const aceite = { cantidad: 15, unidad: 'ml', liquido: 'aceite-de-oliva' as const, escala: true, opcional: false };
  assert.equal(pesoEnMasa({ lista: [aceite] }, aceite), 13.7);
});
