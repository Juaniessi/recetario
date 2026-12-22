import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aPorcentaje, dePorcentaje, repartirHarina, panadero, pct, textos as textosReales, type Panadero, type Parte } from './panadero.ts';

// El espacio de «60 %» no se corta entre renglones: acá se compara como espacio común.
const textos = (p: Panadero) => JSON.parse(JSON.stringify(textosReales(p)).replaceAll("\u00a0", " "));

const PIZZA: Parte[] = [
  { orden: 0, peso: 200, es: 'harina' },
  { orden: 1, peso: 200, es: 'harina' },
  { orden: 2, peso: 240, es: 'agua' },
  { orden: 3, peso: 15 },
  { orden: 4, peso: 1 },
  { orden: 5, peso: 20, es: 'aceite' },
];

test('pizza al molde: 60 % de agua, 65 % con el aceite', () => {
  const p = panadero(PIZZA);
  assert.ok(p);
  assert.equal(p.harina, 400);
  assert.deepEqual(textos(p), { hidratacion: '60 %', agua: 'agua 60 %', liquidos: '65 %', liquido: 'agua 60 % + aceite 5 %' });
  assert.equal(pct(p.porOrden.get(3) ?? 0), '3,75 %');
  assert.equal(pct(p.porOrden.get(4) ?? 0), '0,25 %');
});

test('pan dulce: el agua sale de la leche, los huevos, la manteca y la miel', () => {
  const p = panadero([
    { orden: 0, peso: 150, es: 'harina' },
    { orden: 1, peso: 75, es: 'leche' },
    { orden: 2, peso: 150, es: 'huevo' },
    { orden: 3, peso: 105, es: 'leche' },
    { orden: 4, peso: 15, es: 'miel' },
    { orden: 5, peso: 350, es: 'harina' },
    { orden: 6, peso: 180, es: 'manteca' },
  ]);
  assert.ok(p);
  assert.equal(pct(p.porOrden.get(1) ?? 0), '15 %'); // 75 g de leche sobre 500 g de harina
  assert.equal(pct(p.porOrden.get(6) ?? 0), '36 %'); // 180 g de manteca, como dice el video
  assert.deepEqual(textos(p), {
    hidratacion: '60,1 %',
    agua: 'agua que aportan: leche 31,3 %, huevos 22,5 %, manteca 5,8 %, miel 0,5 %',
    liquidos: '66 %',
    liquido: 'leche 36 % + huevos 30 %',
  });
});

test('agua y miel juntas, y un rango se marca como aproximado', () => {
  const p = panadero([
    { orden: 0, peso: 480, es: 'harina' },
    { orden: 1, peso: 432, es: 'agua', rango: true },
    { orden: 2, peso: 20, es: 'miel' },
  ]);
  assert.ok(p);
  assert.equal(textos(p).agua, 'agua 90 % + la que aportan: miel 0,7 %');
  assert.equal(textos(p).hidratacion, '≈ 90,7 %');
});

test('sin harina no hay porcentaje panadero', () => {
  assert.equal(panadero([{ orden: 0, peso: 100, es: 'agua' }]), null);
});

test('del peso al % y de vuelta', () => {
  assert.equal(aPorcentaje(180, 500), 36);
  assert.deepEqual(aPorcentaje([80, 110], 500), [16, 22]);
  assert.equal(dePorcentaje(33, 350), 115.5);
  assert.equal(aPorcentaje(115.5, 350), 33);
  assert.equal(dePorcentaje(60, 500, 1.03), 291.3);
  assert.equal(aPorcentaje(291.3, 500, 1.03), 60);
  assert.equal(dePorcentaje(0.25, 350), 0.88);
});

test('las harinas suman 100 y el total no cambia', () => {
  assert.deepEqual(repartirHarina([150, 350], 0, 40), [200, 300]);
  assert.deepEqual(repartirHarina([100, 100, 300], 2, 50), [125, 125, 250]);
});
