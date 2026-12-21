'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cargar } = require('../apoyo/cargar');

const M = cargar('nucleo', 'config', 'mundo', 'fisica');
const F = M.fisica;
const W = M.mundo;
const cfg = M.config;

function mundo() { return W.generar(cfg); }

function estadoLibre(x, y, vy) {
  return {
    x: x === undefined ? 900 : x,
    y: y === undefined ? 300 : y,
    vy: vy || 0,
    descanso: null,
    inmunidad: 0,
    enTermica: false,
    indiceTermica: -1,
    progreso: 0,
    tiempo: 0,
    llegada: false
  };
}

function correr(estado, m, activo, segundos, dt) {
  const eventos = [];
  const pasos = Math.max(1, Math.round(segundos / dt));
  for (let i = 0; i < pasos; i++) F.paso(estado, dt, m, cfg, activo, eventos);
  return eventos;
}

test('fisica: estado inicial posado en la flor de inicio', () => {
  const m = mundo();
  const e = F.crearEstado(m, cfg);
  assert.equal(e.x, m.inicioFlor.x);
  assert.equal(e.y, m.inicioFlor.y - cfg.vuelo.posadoFlorY);
  assert.equal(e.vy, 0);
  assert.deepEqual(e.descanso, { tipo: 'inicio', indice: 0, florId: 'F1' });
  assert.equal(e.progreso, 0);
  assert.equal(e.llegada, false);
  assert.equal(e.tiempo, 0);
  assert.equal(e.enTermica, false);
  assert.equal(e.indiceTermica, -1);
});

test('fisica: el aleteo activo despega del descanso con inmunidad', () => {
  const m = mundo();
  const e = F.crearEstado(m, cfg);
  const eventos = [];
  F.paso(e, 1 / 120, m, cfg, false, eventos);
  assert.equal(eventos.length, 0);
  assert.ok(e.descanso, 'sin aleteo sigue posada');
  F.paso(e, 1 / 120, m, cfg, true, eventos);
  assert.equal(e.descanso, null);
  assert.equal(e.vy, cfg.vuelo.impulsoDespegue);
  assert.equal(e.inmunidad, cfg.vuelo.inmunidadPosado);
  assert.deepEqual(eventos.map(ev => ev.tipo), ['despegue']);
  F.paso(e, 1 / 120, m, cfg, false, eventos);
  assert.ok(e.inmunidad < cfg.vuelo.inmunidadPosado);
});

test('fisica: planeo pasivo avanza y cae con gravedad limitada', () => {
  const m = mundo();
  const e = estadoLibre(900, 300, 0);
  F.paso(e, 1 / 60, m, cfg, false, []);
  assert.ok(Math.abs(e.x - (900 + cfg.mundo.velocidadBase / 60)) < 1e-9);
  assert.ok(Math.abs(e.vy - cfg.vuelo.gravedad / 60) < 1e-9);
  assert.ok(e.y > 300);
  assert.ok(e.tiempo > 0);
  assert.ok(e.progreso > 0 && e.progreso < 1);
  const eventos = correr(e, m, false, 1.5, 1 / 60);
  assert.equal(e.vy, cfg.vuelo.velMaxCaida);
  assert.equal(e.descanso, null);
  assert.equal(eventos.length, 0);
});

test('fisica: mantener aleteo asciende hasta el límite y respeta el techo', () => {
  const m = mundo();
  const e = estadoLibre(1000, 500, 0);
  correr(e, m, true, 2, 1 / 60);
  assert.equal(e.vy, cfg.vuelo.velMaxSubida);
  assert.ok(e.y < 500);
  const e2 = estadoLibre(1000, cfg.mundo.margenTecho + 2, cfg.vuelo.velMaxSubida);
  F.paso(e2, 1 / 30, m, cfg, true, []);
  assert.equal(e2.y, cfg.mundo.margenTecho);
  assert.equal(e2.vy, 0);
  // Soltar tras subir recupera velocidad de caída sin superar el máximo.
  correr(e2, m, false, 3, 1 / 60);
  assert.equal(e2.vy, cfg.vuelo.velMaxCaida);
});

test('fisica: índice de corriente térmica y flores candidatas', () => {
  const m = mundo();
  const t = m.termicas[0];
  const mitad = t.ancho * 0.5;
  assert.equal(F.indiceTermica(m, t.x, cfg), 0);
  assert.equal(F.indiceTermica(m, t.x + mitad, cfg), 0);
  assert.equal(F.indiceTermica(m, t.x - mitad, cfg), 0);
  assert.equal(F.indiceTermica(m, t.x + mitad + 0.01, cfg), -1);
  assert.equal(F.indiceTermica(m, 0, cfg), -1);
  assert.equal(F.indiceTermica({ termicas: [] }, 100, cfg), -1);

  const f = m.flores[1];
  assert.equal(F.florParaPosar(m, f.x, f.y + cfg.vuelo.ventanaFlorMin - 0.01, cfg), null, 'por encima de ventana');
  assert.equal(F.florParaPosar(m, f.x, f.y + cfg.vuelo.ventanaFlorMin, cfg), f);
  assert.equal(F.florParaPosar(m, f.x, f.y + cfg.vuelo.ventanaFlorMax, cfg), f);
  assert.equal(F.florParaPosar(m, f.x + cfg.vuelo.radioFlorX, f.y, cfg), f);
  assert.equal(F.florParaPosar(m, f.x + cfg.vuelo.radioFlorX + 0.01, f.y, cfg), null);
  assert.equal(F.florParaPosar(m, f.x, f.y + cfg.vuelo.ventanaFlorMax + 0.01, cfg), null);
});

test('fisica: una corriente térmica eleva sin aleteo y emite eventos de entrada/salida', () => {
  const m = mundo();
  const t = m.termicas[0];
  const e = estadoLibre(t.x - 70, 400, 0);
  const eventos = [];
  for (let i = 0; i < 72; i++) F.paso(e, 1 / 60, m, cfg, false, eventos);
  assert.equal(e.enTermica, true);
  assert.equal(e.indiceTermica, 0);
  assert.ok(e.vy <= cfg.vuelo.termicaVelMax + 0.5);
  assert.ok(e.y < 400, 'la térmica eleva la mariposa');
  const entrada = eventos.find(ev => ev.tipo === 'termica' && ev.dentro);
  assert.ok(entrada);
  assert.equal(entrada.termica, m.termicas[0]);
  // Avanzar hasta salir por la derecha de la corriente (x = t.x + 88).
  const pasosMax = Math.ceil((t.x + t.ancho / 2 + 5 - e.x) / (cfg.mundo.velocidadBase / 60));
  for (let i = 0; i < pasosMax + 10; i++) F.paso(e, 1 / 60, m, cfg, false, eventos);
  assert.equal(e.enTermica, false);
  assert.equal(e.indiceTermica, -1);
  assert.ok(eventos.some(ev => ev.tipo === 'termica' && !ev.dentro && ev.indice === -1));
  assert.ok(e.y < 400, 'el impulso de la térmica se conserva al salir');
});

test('fisica: posado suave en flor, sólo si desciende y sin inmunidad', () => {
  const m = mundo();
  const f = m.flores[1];
  const e = estadoLibre(f.x - 1, f.y + 15, 0);
  const eventos = [];
  F.paso(e, 1 / 60, m, cfg, false, eventos);
  assert.equal(e.descanso && e.descanso.tipo, 'flor');
  assert.equal(e.descanso.florId, 'F2');
  assert.equal(e.y, f.y - cfg.vuelo.posadoFlorY);
  assert.equal(e.vy, 0);
  assert.equal(e.enTermica, false);
  assert.equal(e.indiceTermica, -1);
  const ev = eventos.find(x => x.tipo === 'posado');
  assert.ok(ev);
  assert.equal(ev.flor, f);
  assert.deepEqual(ev.descanso, e.descanso);

  // Ascenso rápido: no se posa.
  const ascendente = estadoLibre(f.x, f.y + 15, -60);
  const evAsc = [];
  F.paso(ascendente, 1 / 120, m, cfg, false, evAsc);
  assert.equal(ascendente.descanso, null);
  assert.equal(evAsc.some(x => x.tipo === 'posado'), false);

  // Inmunidad tras despegue: no se posa aunque descienda.
  const inmune = estadoLibre(f.x, f.y + 15, 0);
  inmune.inmunidad = 0.5;
  F.paso(inmune, 1 / 120, m, cfg, false, []);
  assert.equal(inmune.descanso, null);
});

test('fisica: posado en el suelo y despegue posterior', () => {
  const m = mundo();
  const e = estadoLibre(500, cfg.mundo.sueloY - cfg.vuelo.posadoSueloY - 0.3, 0);
  const eventos = correr(e, m, false, 0.3, 1 / 120);
  assert.equal(e.descanso.tipo, 'suelo');
  assert.equal(e.descanso.indice, -1);
  assert.equal(e.descanso.florId, null);
  assert.equal(e.y, cfg.mundo.sueloY - cfg.vuelo.posadoSueloY);
  assert.equal(e.vy, 0);
  const ev = eventos.find(x => x.tipo === 'posado');
  assert.ok(ev);
  assert.equal(ev.flor, null);
  const yAntes = e.y;
  F.paso(e, 1 / 60, m, cfg, true, eventos);
  assert.equal(e.descanso, null);
  assert.equal(e.vy, cfg.vuelo.impulsoDespegue);
  assert.equal(e.y, yAntes);
});

test('fisica: llegada al santuario al cruzar la longitud', () => {
  const m = mundo();
  const e = estadoLibre(cfg.mundo.longitud - 1, 300, 0);
  const eventos = [];
  F.paso(e, 1 / 60, m, cfg, false, eventos);
  assert.equal(e.x, cfg.mundo.longitud);
  assert.equal(e.progreso, 1);
  assert.equal(e.llegada, true);
  assert.equal(eventos.filter(x => x.tipo === 'llegada').length, 1);
  assert.ok(e.descanso === null);
});

test('fisica: pasos inválidos no alteran el estado', () => {
  const m = mundo();
  const e = estadoLibre(800, 300, 12);
  const copia = JSON.parse(JSON.stringify(e));
  F.paso(e, 0, m, cfg, true, []);
  F.paso(e, -1, m, cfg, true, []);
  assert.deepEqual(e, copia);
});

test('fisica: simular es equivalente a pasos manuales', () => {
  const m = mundo();
  const a = estadoLibre(900, 300, 0);
  const b = estadoLibre(900, 300, 0);
  const evA = F.simular(a, m, cfg, false, 1, 1 / 60);
  const evB = correr(b, m, false, 1, 1 / 60);
  assert.deepEqual(a, b);
  assert.deepEqual(evA, evB);
});
