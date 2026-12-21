'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cargar } = require('../apoyo/cargar');

const M = cargar('nucleo', 'config');
const U = M.nucleo;

test('nucleo: limitar, interpolar, suavizar y mezclas', () => {
  assert.equal(U.limitar(5, 0, 3), 3);
  assert.equal(U.limitar(-5, 0, 3), 0);
  assert.equal(U.limitar(2, 0, 3), 2);
  assert.equal(U.interpolar(10, 20, 0.25), 12.5);
  assert.equal(U.suavizar(0), 0);
  assert.equal(U.suavizar(0.5), 0.5);
  assert.equal(U.suavizar(1), 1);
  assert.equal(U.suavizar(-3), 0);
  assert.equal(U.suavizar(4), 1);
  assert.equal(U.suavizarSuave(0), 0);
  assert.equal(U.suavizarSuave(0.5), 0.5);
  assert.equal(U.suavizarSuave(1), 1);
  assert.equal(U.mezcla(0, 100, 0.25), 25);
  assert.equal(U.mezcla(0, 100, 2), 100);
  assert.equal(U.mezcla(10, 20, -1), 10);
});

test('nucleo: mezcla exponencial independiente del dt', () => {
  assert.equal(U.mezclaExp(2, 10, 0, 4), 2);
  assert.equal(U.mezclaExp(2, 10, -1, 4), 2);
  const unPaso = U.mezclaExp(0, 1, 0.5, 2);
  const dosPasos = U.mezclaExp(U.mezclaExp(0, 1, 0.25, 2), 1, 0.25, 2);
  assert.ok(Math.abs(unPaso - dosPasos) < 1e-12);
  assert.ok(unPaso > 0 && unPaso < 1);
  assert.ok(Math.abs(U.mezclaExp(0, 1, 100, 2) - 1) < 1e-9);
});

test('nucleo: rango suave y módulo', () => {
  assert.equal(U.suave(2, 2, 3), 1);
  assert.equal(U.suave(2, 2, 1), 0);
  assert.equal(U.suave(0, 10, 5), 0.5);
  assert.equal(U.suave(0, 10, 2.5), U.suavizar(0.25));
  assert.equal(U.mod(-1, 5), 4);
  assert.equal(U.mod(7, 5), 2);
  assert.equal(U.mod(-10, 5), 0);
});

test('nucleo: rng mulberry32 es determinista y reproducible', () => {
  const a = U.rng(12345);
  const b = U.rng(12345);
  const c = U.rng(12346);
  const secA = Array.from({ length: 12 }, () => a());
  const secB = Array.from({ length: 12 }, () => b());
  const secC = Array.from({ length: 12 }, () => c());
  assert.deepEqual(secA, secB);
  assert.notDeepEqual(secA, secC);
  for (const v of secA) assert.ok(v >= 0 && v < 1);
  const r = U.rng(1);
  assert.equal(U.entre(r, 10, 20) >= 10 && U.entre(U.rng(2), 10, 20) <= 20, true);
  const lista = ['a', 'b', 'c'];
  const elegido = U.elegir(U.rng(7), lista);
  assert.ok(lista.includes(elegido));
  assert.equal(U.elegir(() => 0.999, lista), 'c');
});

test('nucleo: hash, romanos y tiempo', () => {
  assert.equal(U.hashTexto('monarca'), U.hashTexto('monarca'));
  assert.notEqual(U.hashTexto('monarca'), U.hashTexto('Monarca'));
  assert.equal(U.hashTexto(''), 2166136261);
  assert.equal(typeof U.hashTexto(123), 'number');
  assert.equal(U.romano(1), 'I');
  assert.equal(U.romano(4), 'IV');
  assert.equal(U.romano(10), 'X');
  assert.equal(U.romano(11), '11');
  assert.equal(U.formatoTiempo(0), '00:00');
  assert.equal(U.formatoTiempo(65), '01:05');
  assert.equal(U.formatoTiempo(-8), '00:00');
  assert.equal(U.formatoTiempo(605), '10:05');
});

test('config: valores congelados, paleta y textos del Capítulo I', () => {
  assert.ok(Object.isFrozen(M.config));
  assert.equal(M.config.version, '0.1.0');
  assert.equal(M.config.claveAlmacen, 'monarca.estado.v1');
  assert.equal(M.config.mundo.longitud, 15600);
  assert.equal(M.config.textos.capituloTitulo, 'El despertar');
  assert.equal(M.config.colores.obsidiana, '#0B0B0C');
  assert.equal(M.config.colores.ambar, '#C9A227');
  assert.equal(M.config.ajustes.porDefecto.aleteoAlternado, false);
});
