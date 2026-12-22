import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wav } from './sonido.ts';

test('el WAV está bien armado', () => {
  const b = wav(0.5, (t) => (t < 0.25 ? 2 : -0.5));
  const v = new DataView(b.buffer);
  const letras = (en: number) => String.fromCharCode(...b.slice(en, en + 4));
  assert.deepEqual([letras(0), letras(8), letras(12), letras(36)], ['RIFF', 'WAVE', 'fmt ', 'data']);
  assert.equal(b.length, 44 + 11025 * 2);
  assert.deepEqual([v.getUint32(4, true), v.getUint32(24, true), v.getUint32(40, true)], [b.length - 8, 22050, b.length - 44]);
  assert.deepEqual([v.getInt16(44, true), v.getInt16(b.length - 2, true)], [32767, -16383]);
});
