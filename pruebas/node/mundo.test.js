'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cargar } = require('../apoyo/cargar');

const M = cargar('nucleo', 'config', 'mundo');
const W = M.mundo;
const cfg = M.config;

test('mundo: generación determinista del Capítulo I', () => {
  const a = W.generar(cfg);
  const b = W.generar(cfg);
  assert.deepEqual(a, b);
  assert.equal(a.semilla, cfg.semillaMundo);
  assert.equal(a.longitud, cfg.mundo.longitud);
  assert.equal(a.flores.length, 23);
  assert.equal(a.termicas.length, 8);
  assert.equal(a.flores[0].id, 'F1');
  assert.equal(a.flores[0].esInicio, true);
  assert.equal(a.flores[0].x, cfg.mundo.inicioX);
  assert.equal(a.flores[0].y, 556);
  assert.equal(a.flores[0].variante, 0);
  assert.equal(a.inicioFlor, a.flores[0]);
});

test('mundo: semillas distintas producen mundos distintos', () => {
  const a = W.generar(cfg, 123);
  const b = W.generar(cfg, 124);
  assert.notDeepEqual(a.flores, b.flores);
  assert.notDeepEqual(a.termicas, b.termicas);
  assert.equal(a.flores.length, 23);
});

test('mundo: flores ordenadas, dentro de bandas y con identificadores únicos', () => {
  const m = W.generar(cfg);
  const ids = new Set();
  const bandas = cfg.mundo.flores.bandas;
  for (let i = 0; i < m.flores.length; i++) {
    const f = m.flores[i];
    assert.equal(f.indice, i);
    assert.equal(f.id, 'F' + (i + 1));
    assert.ok(!ids.has(f.id));
    ids.add(f.id);
    if (i > 0) assert.ok(f.x > m.flores[i - 1].x, 'flores ordenadas por x');
    if (i > 0) {
      assert.ok(f.x >= cfg.mundo.flores.primeraX);
      assert.ok(f.x < cfg.mundo.longitud - cfg.mundo.flores.finMargen + 50);
      assert.ok(bandas.some(b => f.y >= b[0] && f.y <= b[1]), `y=${f.y} en banda`);
      assert.equal(f.esInicio, false);
      assert.ok(f.variante >= 0 && f.variante <= 3);
    }
    assert.ok(f.fase >= 0 && f.fase < Math.PI * 2);
    assert.equal(f.visitada, false);
  }
  assert.ok(W.variantes.includes('ámbar'));
  assert.equal(W.variantes.length, 4);
});

test('mundo: corrientes térmicas ordenadas y con separación esperada', () => {
  const m = W.generar(cfg);
  const tc = cfg.mundo.termicas;
  for (let i = 0; i < m.termicas.length; i++) {
    const t = m.termicas[i];
    assert.equal(t.id, 'T' + (i + 1));
    assert.equal(t.indice, i);
    assert.equal(t.ancho, cfg.termica.ancho);
    assert.ok(t.x >= tc.primeraX);
    assert.ok(t.x < cfg.mundo.longitud - tc.finMargen);
    if (i > 0) {
      const d = t.x - m.termicas[i - 1].x;
      assert.ok(d >= tc.separacionMin - 0.1 && d <= tc.separacionMax + 0.1, `separación ${d}`);
    }
  }
});

test('mundo: búsqueda de flor por id', () => {
  const m = W.generar(cfg);
  assert.equal(W.florPorId(m, 'F1'), m.flores[0]);
  assert.equal(W.florPorId(m, 'F23').indice, 22);
  assert.equal(W.florPorId(m, 'F24'), null);
  assert.equal(W.florPorId(m, 'f1'), null);
});

test('mundo: reiniciar y animar flores respeta el jardín', () => {
  const m = W.generar(cfg);
  W.reiniciarFlores(m, ['F2', 'F5'], cfg);
  assert.equal(m.flores[1].visitada, true);
  assert.equal(m.flores[1].brillo, 0.34);
  assert.equal(m.flores[4].visitada, true);
  assert.equal(m.flores[0].brillo, 0.24);
  assert.equal(m.flores[2].brillo, 0);
  m.flores[1].pulso = 1;

  W.animarFlores(m, 0, { tipo: 'flor', indice: 1 });
  assert.equal(m.flores[1].pulso, 1, 'dt 0 no cambia');
  for (let i = 0; i < 120; i++) W.animarFlores(m, 1 / 60, { tipo: 'flor', indice: 1 });
  assert.ok(m.flores[1].brillo > 0.8, 'flor en descanso se ilumina');
  assert.ok(m.flores[1].pulso < 0.1, 'pulso decae');
  assert.ok(m.flores[2].brillo < 0.01, 'flor no visitada permanece apagada');
  assert.ok(m.flores[4].brillo > 0.3, 'flor visitada conserva brillo');

  // Al salir del descanso, el brillo objetivo baja al de visitada.
  for (let i = 0; i < 180; i++) W.animarFlores(m, 1 / 60, null);
  assert.ok(m.flores[1].brillo >= 0.42 && m.flores[1].brillo < 0.43);
  W.reiniciarFlores(m, [], cfg);
  assert.equal(m.flores[1].visitada, false);
  assert.equal(m.flores[1].brillo, 0);
  assert.equal(m.flores[1].pulso, 0);
});
