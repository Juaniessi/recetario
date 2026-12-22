import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esLargo, falta, fase, marcarTiempos, paraQue, reloj, sumarMinuto, tiemposDe, type Timer } from './tiempos.ts';

const min = (t: string) => tiemposDe(t).map((x) => [x.desde === undefined ? null : x.desde / 60000, x.hasta / 60000]);

test('los tiempos, como están escritos en las recetas', () => {
  const casos: [string, (number | null)[][]][] = [
    ['La original dice 28 a 35 minutos.', [[28, 35]]],
    ['Horneá 18–22 minutos, volcando', [[18, 22]]],
    ['Mezclá con la mano 2 o 3 minutos.', [[2, 3]]],
    ['Esperá 1,5–2 horas antes', [[90, 120]]],
    ['duplique, 1,5 a 2 horas (o toda la noche)', [[90, 120]]],
    ['unas 4 horas.', [[null, 240]]],
    ['Dejala un minuto y volcala', [[null, 1]]],
    ['leudar de media hora a una hora, hasta', [[30, 60]]],
    ['la grasa: 2 h 30 a 160 °C.', [[null, 150]]],
    ['una hora y media', [[null, 90]]],
    ['hacé 3 o 4 tandas de pliegues cada 30 minutos', [[null, 30]]],
    ['15 minutos con vapor. Bajá a 200 °C y seguí 8 minutos más', [[null, 15], [null, 8]]],
  ];
  for (const [t, esperado] of casos) assert.deepEqual(min(t), esperado, t);
  for (const t of ['unos 10 segundos', 'unos minutos más', 'por eso la hora afuera', '85–88 °C', 'migas húmedas', 'toda la noche', 'algún minuto', '4 hornos'])
    assert.deepEqual(min(t), [], t);
});

test('solo se tocan los tiempos de los pasos, sin romper el HTML', () => {
  const html = '<p>5 minutos</p><h2 id="procedimiento">Procedimiento</h2><ol><li title="5 minutos"><strong>3 o 4 horas antes</strong> y 1 hora.</li></ol><h2 id="notas">Notas</h2><p>9 minutos</p>';
  const listo = marcarTiempos(html);
  assert.equal(listo.match(/<button/g)?.length, 2);
  assert.equal(listo.replace(/<button[^>]*>|<\/button>/g, ''), html);
  assert.ok(listo.includes('data-desde="10800000" data-hasta="14400000"'));
});

test('las cuentas del timer', () => {
  const M = 60000;
  const t: Timer = { id: 1, direccion: '/', receta: 'x', paso: 'Paso 1', cual: 0, texto: '28 a 35 minutos', inicio: 0, desde: 28 * M, hasta: 35 * M };
  assert.deepEqual([0, 28, 34, 35].map((m) => fase(t, m * M)), ['corre', 'mirar', 'mirar', 'listo']);
  assert.deepEqual([0, 28].map((m) => falta(t, m * M) / M), [28, 7]);
  assert.deepEqual([sumarMinuto(t, 0).desde, sumarMinuto(t, 0).hasta], [29 * M, 36 * M]);
  assert.deepEqual([sumarMinuto(t, 30 * M).desde, sumarMinuto(t, 30 * M).hasta], [28 * M, 36 * M]);
  assert.equal(falta(sumarMinuto(t, 50 * M), 50 * M), M);
  assert.deepEqual([esLargo(t), esLargo({ ...t, hasta: 121 * M })], [false, true]);
  assert.deepEqual([65000, 3900000, 400, -5].map(reloj), ['1:05', '1:05:00', '0:01', '0:00']);
});

test('para qué es cada tiempo', () => {
  assert.equal(paraQue('Volcá en el molde, emparejá y horneá hasta que el centro marque 88 °C. La original dice'), 'Horno');
  assert.equal(paraQue('Sacala de la heladera'), 'Fuera de la heladera');
  assert.equal(paraQue('Volcalo en el molde y llevalo a la heladera unas'), 'Heladera');
  assert.equal(paraQue('Horneá', 'y después a la heladera'), 'Horno');
  assert.equal(paraQue('Dejala leudar', 'a temperatura ambiente'), 'Leudado');
  assert.equal(paraQue('Tapala y dejala', 'a temperatura ambiente, y después a la heladera'), 'Temperatura ambiente');
  assert.equal(paraQue('Licuá tibio a máxima potencia', 'largo. Enfriala en la heladera'), 'Licuado');
  assert.equal(paraQue('Dejala', 'y volcala sobre el chocolate'), 'Reposo');
  assert.equal(paraQue('Calculo de', 'en total. Al horno'), null);
});
