/*
 * MONARCA — El último horizonte
 * A DATHERX ORIGINAL EXPERIENCE
 * Licencia: GPL-3.0-or-later.
 *
 * fisica.js — simulación pura del vuelo: aleteo, planeo, corrientes
 * térmicas, posado en flores o suelo, despegue y llegada.
 */
(function (global) {
  'use strict';

  var M = global.Monarca = global.Monarca || {};
  var U = M.nucleo;
  var F = M.fisica = {};

  function emitir(eventos, ev) {
    if (eventos) eventos.push(ev);
  }

  /** Índice de la corriente térmica que contiene x, o -1. */
  F.indiceTermica = function (mundo, x, cfg) {
    var termicas = mundo.termicas;
    for (var i = 0; i < termicas.length; i++) {
      var t = termicas[i];
      var ancho = t.ancho || cfg.termica.ancho;
      if (Math.abs(x - t.x) <= ancho * 0.5) return i;
    }
    return -1;
  };

  /** Flor bajo la trayectoria de descenso, o null. */
  F.florParaPosar = function (mundo, x, y, cfg) {
    var v = cfg.vuelo;
    var flores = mundo.flores;
    for (var i = 0; i < flores.length; i++) {
      var f = flores[i];
      if (Math.abs(x - f.x) > v.radioFlorX) continue;
      if (y >= f.y + v.ventanaFlorMin && y <= f.y + v.ventanaFlorMax) return f;
    }
    return null;
  };

  /** Crea el estado inicial: la mariposa posada en la flor inicial. */
  F.crearEstado = function (mundo, cfg) {
    cfg = cfg || M.config;
    var inicio = mundo.inicioFlor || mundo.flores[0];
    return {
      x: inicio.x,
      y: inicio.y - cfg.vuelo.posadoFlorY,
      vy: 0,
      descanso: { tipo: 'inicio', indice: inicio.indice, florId: inicio.id },
      inmunidad: 0,
      enTermica: false,
      indiceTermica: -1,
      progreso: 0,
      tiempo: 0,
      llegada: false
    };
  };

  /**
   * Avanza la física un paso dt.
   * activo: true cuando el aleteo está activo (mantener pulsado o alterno).
   * Modifica estado y agrega eventos a eventos[].
   */
  F.paso = function (estado, dt, mundo, cfg, activo, eventos) {
    if (!(dt > 0)) return estado;
    cfg = cfg || M.config;
    var v = cfg.vuelo;
    var m = cfg.mundo;
    estado.tiempo += dt;

    if (estado.inmunidad > 0) {
      estado.inmunidad -= dt;
      if (estado.inmunidad < 0) estado.inmunidad = 0;
    }

    // --- Posada: el mundo se detiene; el aleteo activo despega. ---
    if (estado.descanso) {
      estado.vy = 0;
      estado.enTermica = false;
      estado.indiceTermica = -1;
      if (activo) {
        estado.descanso = null;
        estado.vy = v.impulsoDespegue;
        estado.inmunidad = v.inmunidadPosado;
        emitir(eventos, { tipo: 'despegue' });
      }
      return estado;
    }

    // --- Vuelo ---
    var idxTermica = F.indiceTermica(mundo, estado.x, cfg);
    if (idxTermica !== estado.indiceTermica) {
      estado.indiceTermica = idxTermica;
      estado.enTermica = idxTermica >= 0;
      emitir(eventos, {
        tipo: 'termica',
        dentro: estado.enTermica,
        indice: idxTermica,
        termica: estado.enTermica ? mundo.termicas[idxTermica] : null
      });
    }

    var vy = estado.vy + v.gravedad * dt;

    if (activo) {
      vy += v.impulso * dt;
    }

    if (idxTermica >= 0) {
      vy += cfg.termica.aceleracion * dt;
      if (!activo && vy < v.termicaVelMax) vy = v.termicaVelMax;
    }

    if (vy < v.velMaxSubida) vy = v.velMaxSubida;
    if (vy > v.velMaxCaida) vy = v.velMaxCaida;

    var xNuevo = estado.x + m.velocidadBase * dt;
    var yNuevo = estado.y + vy * dt;

    // Techo del cielo.
    if (yNuevo <= m.margenTecho) {
      yNuevo = m.margenTecho;
      if (vy < 0) vy = 0;
    }

    // Posado en flor: sólo al descender suavemente y sin inmunidad.
    if (estado.inmunidad <= 0 && vy > v.vyMaxPosado) {
      var flor = F.florParaPosar(mundo, xNuevo, yNuevo, cfg);
      if (flor) {
        estado.x = xNuevo;
        estado.y = flor.y - v.posadoFlorY;
        estado.vy = 0;
        estado.descanso = { tipo: 'flor', indice: flor.indice, florId: flor.id };
        estado.enTermica = false;
        estado.indiceTermica = -1;
        estado.progreso = U.limitar(estado.x / m.longitud, 0, 1);
        emitir(eventos, { tipo: 'posado', descanso: estado.descanso, flor: flor });
        return estado;
      }
    }

    // Posado en el suelo.
    var sueloPosado = m.sueloY - v.posadoSueloY;
    if (yNuevo >= sueloPosado) {
      estado.x = xNuevo;
      estado.y = sueloPosado;
      estado.vy = 0;
      estado.descanso = { tipo: 'suelo', indice: -1, florId: null };
      estado.enTermica = false;
      estado.indiceTermica = -1;
      estado.progreso = U.limitar(estado.x / m.longitud, 0, 1);
      emitir(eventos, { tipo: 'posado', descanso: estado.descanso, flor: null });
      return estado;
    }

    estado.x = xNuevo;
    estado.y = yNuevo;
    estado.vy = vy;
    estado.progreso = U.limitar(estado.x / m.longitud, 0, 1);

    if (estado.x >= m.longitud) {
      estado.x = m.longitud;
      estado.progreso = 1;
      estado.llegada = true;
      emitir(eventos, { tipo: 'llegada' });
    }
    return estado;
  };

  /** Simulación de conveniencia para pruebas: avanza n pasos de tamaño dt. */
  F.simular = function (estado, mundo, cfg, activo, segundos, dt) {
    dt = dt || 1 / 60;
    var pasos = Math.max(1, Math.round(segundos / dt));
    var eventos = [];
    for (var i = 0; i < pasos; i++) {
      F.paso(estado, dt, mundo, cfg, typeof activo === 'function' ? activo(estado) : activo, eventos);
    }
    return eventos;
  };
})(typeof window !== 'undefined' ? window : globalThis);
