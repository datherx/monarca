/*
 * MONARCA — El último horizonte
 * A DATHERX ORIGINAL EXPERIENCE
 * Licencia: GPL-3.0-or-later.
 *
 * mundo.js — generación determinista del tramo: flores de algodoncillo,
 * corrientes térmicas y estado visual de las flores.
 */
(function (global) {
  'use strict';

  var M = global.Monarca = global.Monarca || {};
  var U = M.nucleo;
  var W = M.mundo = {};

  function redondear(v, dec) {
    var f = Math.pow(10, dec || 1);
    return Math.round(v * f) / f;
  }

  /**
   * Genera el mundo del Capítulo I de forma determinista.
   * La misma semilla produce siempre las mismas flores y corrientes.
   */
  W.generar = function (cfg, semilla) {
    cfg = cfg || M.config;
    if (semilla === undefined || semilla === null) semilla = cfg.semillaMundo;
    semilla = semilla >>> 0;
    var rnd = U.rng(semilla);
    var flores = [];
    var termicas = [];
    var nf = 0;

    function agregarFlor(x, y, variante, esInicio) {
      var f = {
        indice: flores.length,
        id: 'F' + (++nf),
        x: redondear(x, 2),
        y: redondear(y, 1),
        variante: variante,
        esInicio: !!esInicio,
        fase: rnd() * U.PI2,
        visitada: false,
        brillo: 0,
        pulso: 0
      };
      flores.push(f);
      return f;
    }

    // Flor inicial donde despierta la mariposa.
    agregarFlor(cfg.mundo.inicioX, 556, 0, true);

    var fc = cfg.mundo.flores;
    var x = fc.primeraX + rnd() * 50;
    var ultimaBanda = 1;
    var i = 0;
    while (x < cfg.mundo.longitud - fc.finMargen) {
      var banda = Math.floor(rnd() * fc.bandas.length);
      if (banda === ultimaBanda) banda = (banda + 1) % fc.bandas.length;
      ultimaBanda = banda;
      var rango = fc.bandas[banda];
      var y = U.entre(rnd, rango[0], rango[1]);
      var variante = (i + Math.floor(rnd() * 4)) % 4;
      agregarFlor(x, y, variante, false);
      x += U.entre(rnd, fc.separacionMin, fc.separacionMax);
      i++;
    }

    var tc = cfg.mundo.termicas;
    var xt = tc.primeraX;
    while (xt < cfg.mundo.longitud - tc.finMargen) {
      termicas.push({
        indice: termicas.length,
        id: 'T' + (termicas.length + 1),
        x: redondear(xt, 2),
        ancho: cfg.termica.ancho
      });
      xt += U.entre(rnd, tc.separacionMin, tc.separacionMax);
    }

    return {
      semilla: semilla,
      longitud: cfg.mundo.longitud,
      flores: flores,
      termicas: termicas,
      inicioFlor: flores[0]
    };
  };

  W.florPorId = function (mundo, id) {
    for (var i = 0; i < mundo.flores.length; i++) {
      if (mundo.flores[i].id === id) return mundo.flores[i];
    }
    return null;
  };

  /** Reinicia el estado visual de las flores y aplica las visitadas guardadas. */
  W.reiniciarFlores = function (mundo, idsVisitadas, cfg) {
    cfg = cfg || M.config;
    var vistas = idsVisitadas || [];
    for (var i = 0; i < mundo.flores.length; i++) {
      var f = mundo.flores[i];
      var visitada = vistas.indexOf(f.id) >= 0;
      f.visitada = visitada;
      f.pulso = 0;
      f.brillo = visitada ? 0.34 : (f.esInicio ? 0.24 : 0);
      f.visitas = 0;
    }
  };

  /**
   * Animación suave del brillo de cada flor según descanso y visitas.
   * descanso: objeto { tipo, indice } o null.
   */
  W.animarFlores = function (mundo, dt, descanso) {
    if (!(dt > 0)) return;
    var enFlor = descanso && descanso.tipo === 'flor' ? descanso.indice : -1;
    for (var i = 0; i < mundo.flores.length; i++) {
      var f = mundo.flores[i];
      var objetivo = 0;
      if (i === enFlor) objetivo = 1;
      else if (f.visitada) objetivo = 0.42;
      else if (f.esInicio) objetivo = 0.24;
      f.brillo = U.mezclaExp(f.brillo, objetivo, dt, 3.2);
      f.pulso = f.pulso * Math.exp(-dt * 1.55);
      if (f.pulso < 0.002) f.pulso = 0;
    }
  };

  /** Textura de la flor: solo para documentación y pruebas. */
  W.variantes = Object.freeze(['marfil', 'rosa', 'ámbar', 'oro']);
})(typeof window !== 'undefined' ? window : globalThis);
