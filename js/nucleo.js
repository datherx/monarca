/*
 * MONARCA — El último horizonte
 * A DATHERX ORIGINAL EXPERIENCE
 * Licencia: GPL-3.0-or-later (ver LICENSE en la raíz de monarca/).
 *
 * nucleo.js — matemáticas, aleatoriedad determinista y utilidades sin DOM.
 */
(function (global) {
  'use strict';

  var M = global.Monarca = global.Monarca || {};
  var U = M.nucleo = {};
  var PI2 = Math.PI * 2;

  U.PI2 = PI2;

  U.limitar = function (v, min, max) {
    return v < min ? min : (v > max ? max : v);
  };

  U.interpolar = function (a, b, t) {
    return a + (b - a) * t;
  };

  /** Curva suave de entrada y salida en [0,1]. */
  U.suavizar = function (t) {
    t = U.limitar(t, 0, 1);
    return t * t * (3 - 2 * t);
  };

  /** Curva más lenta al inicio. */
  U.suavizarSuave = function (t) {
    t = U.limitar(t, 0, 1);
    return t * t * t * (t * (t * 6 - 15) + 10);
  };

  /** Transición continua entre a y b. */
  U.mezcla = function (a, b, t) {
    return a + (b - a) * U.limitar(t, 0, 1);
  };

  /** Interpolación exponencial independiente de la tasa de cuadros. */
  U.mezclaExp = function (a, b, dt, rigidez) {
    if (dt <= 0) return a;
    var k = 1 - Math.exp(-rigidez * dt);
    return a + (b - a) * k;
  };

  /** Rango suave entre a y b. */
  U.suave = function (a, b, x) {
    if (a === b) return x >= b ? 1 : 0;
    return U.suavizar((x - a) / (b - a));
  };

  U.mod = function (n, m) {
    return ((n % m) + m) % m;
  };

  /** PRNG determinista mulberry32: devuelve una función que produce [0,1). */
  U.rng = function (semilla) {
    var a = semilla >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  U.hashTexto = function (texto) {
    var h = 2166136261;
    texto = String(texto);
    for (var i = 0; i < texto.length; i++) {
      h ^= texto.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };

  U.entre = function (rnd, a, b) {
    return a + (b - a) * rnd();
  };

  U.elegir = function (rnd, lista) {
    return lista[Math.floor(rnd() * lista.length) % lista.length];
  };

  U.ahora = function () {
    if (global.performance && typeof global.performance.now === 'function') {
      return global.performance.now();
    }
    return Date.now();
  };

  /** Números romanos sencillos para capítulos (1..10). */
  U.romano = function (n) {
    var romanos = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
    return romanos[n] || String(n);
  };

  /** Formatea segundos como mm:ss (solo para instrumentación). */
  U.formatoTiempo = function (segundos) {
    var s = Math.max(0, Math.floor(segundos));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  };
})(typeof window !== 'undefined' ? window : globalThis);
