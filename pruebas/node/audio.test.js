'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cargar } = require('../apoyo/cargar');

const M = cargar('nucleo', 'config', 'audio');

test('audio: sin AudioContext la obra sigue en silencio sin lanzar errores', () => {
  const anterior = globalThis.AudioContext;
  const anteriorWebkit = globalThis.webkitAudioContext;
  delete globalThis.AudioContext;
  delete globalThis.webkitAudioContext;
  try {
    const a = M.audio.crear();
    const e0 = a.estado();
    assert.equal(e0.soportado, false);
    assert.equal(e0.disponible, false);
    assert.equal(e0.activo, false);
    assert.equal(e0.fallo, false);
    assert.equal(e0.sonido, true);
    assert.equal(e0.volumen, 0.6);
    assert.equal(a.activar(), false);
    assert.equal(a.estado().fallo, true);
    assert.doesNotThrow(() => a.aplicar({ sonido: false, volumen: 2 }));
    assert.equal(a.estado().sonido, false);
    assert.equal(a.estado().volumen, 1);
    a.aplicar({ volumen: -3 });
    assert.equal(a.estado().volumen, 0);
    assert.doesNotThrow(() => a.actualizar(0.016, { modo: 'vuelo', activo: true, enTermica: true }));
    assert.doesNotThrow(() => a.evento('flap'));
    assert.doesNotThrow(() => a.cerrar());
  } finally {
    if (anterior !== undefined) globalThis.AudioContext = anterior;
    if (anteriorWebkit !== undefined) globalThis.webkitAudioContext = anteriorWebkit;
  }
});

test('audio: un AudioContext que falla se degrada sin excepción', () => {
  const anterior = globalThis.AudioContext;
  globalThis.AudioContext = function () { throw new Error('sin dispositivo de audio'); };
  try {
    const a = M.audio.crear();
    assert.equal(a.estado().soportado, true);
    assert.equal(a.activar(), false);
    assert.equal(a.estado().fallo, true);
    assert.equal(a.estado().activo, false);
    assert.doesNotThrow(() => a.evento('llegada'));
    assert.doesNotThrow(() => a.actualizar(0.5, { modo: 'llegada' }));
  } finally {
    if (anterior === undefined) delete globalThis.AudioContext;
    else globalThis.AudioContext = anterior;
  }
});
