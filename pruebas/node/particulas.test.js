'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cargar } = require('../apoyo/cargar');

const M = cargar('nucleo', 'config', 'particulas');
const P = M.particulas;
const cfg = M.config;

test('particulas: pool fijo y configuración normal', () => {
  const s = P.crear();
  assert.equal(s.lista.length, 220);
  assert.equal(P.contar(s).vivas, 0);
  P.configurar(s, { ancho: 1280, alto: 720 });
  assert.equal(s.capacidad, cfg.particulas.capacidad);
  assert.equal(s.lista.length, 220);
  assert.equal(s.nLuciernagas, 32);
  assert.equal(s.nPolen, 38);
  const c = P.contar(s);
  assert.deepEqual(c, { vivas: 70, luciernagas: 32, polen: 38, destellos: 0, capacidad: 220 });
});

test('particulas: modo reducido y densidad', () => {
  const s = P.crear();
  P.configurar(s, { ancho: 800, alto: 600, reducir: true });
  assert.equal(s.capacidad, cfg.particulas.capacidadReducido);
  assert.equal(s.lista.length, 90);
  const c = P.contar(s);
  assert.equal(c.luciernagas, cfg.particulas.luciernagasReducido);
  assert.equal(c.polen, cfg.particulas.polenReducido);
  assert.equal(c.vivas, 20);

  P.configurar(s, { ancho: 1280, alto: 720, reducir: false, densidad: 0.5 });
  assert.equal(s.lista.length, 220);
  assert.equal(s.nLuciernagas, 16);
  assert.equal(s.nPolen, 19);
  assert.equal(P.contar(s).vivas, 35);

  P.configurar(s, { ancho: 1280, alto: 720, densidad: 9 });
  assert.equal(s.nLuciernagas, 32, 'densidad se limita a 1');
});

test('particulas: actualizar mantiene partículas dentro de límites y es estable', () => {
  const s = P.crear(99);
  P.configurar(s, { ancho: 1280, alto: 720 });
  const antes = s.lista.slice(0, 70).map(p => [p.x, p.y]);
  const copia = s.lista.slice(0, 70).map(p => ({ x: p.x, y: p.y }));
  P.actualizar(s, 0, {});
  s.lista.slice(0, 70).forEach((p, i) => assert.equal(p.x, copia[i].x));
  let movidas = 0;
  for (let i = 0; i < 300; i++) {
    P.actualizar(s, 1 / 60, { deriva: 1, velocidadBase: 92, tiempo: i / 60, reducir: false });
  }
  for (let i = 0; i < 70; i++) {
    const p = s.lista[i];
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y));
    assert.ok(p.x >= -34.001 && p.x <= 1280 + 34.001, `x=${p.x}`);
    assert.ok(p.y >= 39.999 && p.y <= cfg.mundo.sueloY + 20.001, `y=${p.y}`);
    if (Math.abs(p.x - antes[i][0]) > 0.01 || Math.abs(p.y - antes[i][1]) > 0.01) movidas++;
  }
  assert.ok(movidas > 50, 'las partículas se mueven con el mundo');
  assert.equal(P.contar(s).vivas, 70, 'sin pérdidas ni altas');
});

test('particulas: estallidos usan el pool y respetan el modo reducido', () => {
  const s = P.crear(5);
  P.configurar(s, { ancho: 1280, alto: 720 });
  const n = P.estallido(s, 300, 200, 20, 'flor', {});
  assert.equal(n, 20);
  assert.equal(P.contar(s).destellos, 20);
  assert.equal(P.contar(s).vivas, 90);
  const total = s.lista.length;
  assert.equal(total, 220);
  const n2 = P.estallido(s, 300, 200, 999, 'llegada', {});
  assert.equal(n2, 220 - 90, 'no excede la capacidad del pool');
  assert.equal(s.lista.length, 220);
  P.desactivarDestellos(s);
  assert.equal(P.contar(s).destellos, 0);
  assert.equal(P.contar(s).vivas, 70);
  for (let i = 0; i < 40; i++) {
    P.estallido(s, 100, 100, 55, 'llegada', {});
    P.desactivarDestellos(s);
  }
  assert.equal(s.lista.length, 220, 'el pool nunca crece');

  const r = P.crear(6);
  P.configurar(r, { ancho: 1280, alto: 720, reducir: true });
  const nr = P.estallido(r, 0, 0, 20, 'flor', {});
  assert.equal(nr, Math.round(20 * 0.45));
  assert.equal(P.contar(r).capacidad, cfg.particulas.capacidadReducido);
});

test('particulas: los destellos caducan solos', () => {
  const s = P.crear(9);
  P.configurar(s, { ancho: 1280, alto: 720 });
  P.estallido(s, 100, 200, 30, 'flor', {});
  assert.equal(P.contar(s).destellos, 30);
  for (let i = 0; i < 360; i++) P.actualizar(s, 1 / 60, { deriva: 1, tiempo: i / 60 });
  assert.equal(P.contar(s).destellos, 0);
  assert.equal(P.contar(s).vivas, 70);

  P.estallido(s, 100, 200, 10, 'llegada', {});
  assert.ok(P.contar(s).destellos <= 10);
  P.desactivarDestellos(s);
  assert.equal(P.contar(s).destellos, 0);
});

test('particulas: reiniciarAmbiente conserva capacidad y cuentas', () => {
  const s = P.crear(10);
  P.configurar(s, { ancho: 900, alto: 600, reducir: true });
  const antes = s.capacidad;
  P.reiniciarAmbiente(s);
  assert.equal(s.capacidad, antes);
  assert.deepEqual(P.contar(s), {
    vivas: 20, luciernagas: 10, polen: 10, destellos: 0, capacidad: antes
  });
});
