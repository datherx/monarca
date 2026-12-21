/*
 * MONARCA — El último horizonte
 * A DATHERX ORIGINAL EXPERIENCE
 * Licencia: GPL-3.0-or-later.
 *
 * audio.js — identidad sonora original y opcional, sintetizada en tiempo real
 * con Web Audio: viento, pad nocturno, aleteo, campanas de flor, corriente
 * térmica y llegada. Si Web Audio no existe o falla, la obra sigue en silencio.
 */
(function (global) {
  'use strict';

  var M = global.Monarca = global.Monarca || {};
  var U = M.nucleo;
  var A = M.audio = {};

  var ESCALAS_FLOR = [
    [587.33, 880.0, 1174.66],
    [659.25, 987.77, 1318.51],
    [523.25, 783.99, 1046.5],
    [739.99, 1108.73, 1479.98]
  ];

  function soportado() {
    return typeof global.AudioContext !== 'undefined' || typeof global.webkitAudioContext !== 'undefined';
  }

  /** Crea el motor de audio. No hace sonido hasta activar() tras un gesto. */
  A.crear = function () {
    var ctx = null;
    var maestro = null;
    var padGain = null;
    var vientoGain = null;
    var vientoFiltro = null;
    var ruido = null;
    var iniciado = false;
    var fallo = false;
    var sonidoActivo = true;
    var volumen = 0.6;
    var ultimoAleteo = 0;
    var ultimoViento = -1;
    var semillaSfx = 0x5F1A;
    var objetos = [];

    function registrar(nodo) {
      objetos.push(nodo);
      if (objetos.length > 240) objetos.splice(0, 120);
      return nodo;
    }

    function rndSfx() {
      semillaSfx = (Math.imul(semillaSfx, 1664525) + 1013904223) >>> 0;
      return semillaSfx / 4294967296;
    }

    function crearRuidoBuffer() {
      var largo = Math.floor(ctx.sampleRate * 2.4);
      var buf = ctx.createBuffer(1, largo, ctx.sampleRate);
      var datos = buf.getChannelData(0);
      var rnd = U.rng(0xA1E0C3);
      for (var i = 0; i < largo; i++) datos[i] = rnd() * 2 - 1;
      return buf;
    }

    function construir() {
      maestro = ctx.createGain();
      maestro.gain.value = 0;
      maestro.connect(ctx.destination);

      // --- Pad nocturno: acorde abierto en Re con aire cálido ---
      padGain = ctx.createGain();
      padGain.gain.value = 0;
      padGain.connect(maestro);
      var filtroPad = ctx.createBiquadFilter();
      filtroPad.type = 'lowpass';
      filtroPad.frequency.value = 540;
      filtroPad.Q.value = 0.4;
      filtroPad.connect(padGain);

      var notas = [73.42, 110.0, 146.83, 220.0, 369.99];
      var tipos = ['sine', 'triangle', 'triangle', 'sine', 'sine'];
      var niveles = [0.19, 0.14, 0.12, 0.06, 0.024];
      for (var n = 0; n < notas.length; n++) {
        var osc = ctx.createOscillator();
        osc.type = tipos[n];
        osc.frequency.value = notas[n] * (1 + (n - 2) * 0.0009);
        var g = ctx.createGain();
        g.gain.value = niveles[n];
        osc.connect(g);
        g.connect(filtroPad);
        // Respiración lenta de cada voz
        var lfo = ctx.createOscillator();
        lfo.frequency.value = 0.045 + n * 0.017;
        var lfoG = ctx.createGain();
        lfoG.gain.value = notas[n] * 0.0016;
        lfo.connect(lfoG);
        lfoG.connect(osc.frequency);
        lfo.start();
        osc.start();
        registrar(osc);
        registrar(lfo);
      }

      // --- Viento: ruido filtrado en lazo ---
      ruido = crearRuidoBuffer();
      var fuenteViento = ctx.createBufferSource();
      fuenteViento.buffer = ruido;
      fuenteViento.loop = true;
      vientoFiltro = ctx.createBiquadFilter();
      vientoFiltro.type = 'bandpass';
      vientoFiltro.frequency.value = 420;
      vientoFiltro.Q.value = 0.65;
      vientoGain = ctx.createGain();
      vientoGain.gain.value = 0.0001;
      fuenteViento.connect(vientoFiltro);
      vientoFiltro.connect(vientoGain);
      vientoGain.connect(maestro);
      fuenteViento.start();
      registrar(fuenteViento);

      var lfoViento = ctx.createOscillator();
      lfoViento.frequency.value = 0.07;
      var lfoVientoG = ctx.createGain();
      lfoVientoG.gain.value = 130;
      lfoViento.connect(lfoVientoG);
      lfoVientoG.connect(vientoFiltro.frequency);
      lfoViento.start();
      registrar(lfoViento);
    }

    function asegurar() {
      if (ctx) return true;
      if (!soportado()) { fallo = true; return false; }
      try {
        var AC = global.AudioContext || global.webkitAudioContext;
        ctx = new AC();
        construir();
        return true;
      } catch (e) {
        ctx = null;
        fallo = true;
        return false;
      }
    }

    function aplicarVolumen() {
      if (!ctx || !maestro) return;
      try {
        var t = ctx.currentTime;
        maestro.gain.cancelScheduledValues(t);
        maestro.gain.setTargetAtTime(sonidoActivo ? volumen * 0.72 : 0.0001, t, 0.12);
      } catch (e) { /* sin acción */ }
    }

    function activar() {
      if (!asegurar()) return false;
      try {
        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
          var p = ctx.resume();
          if (p && typeof p.catch === 'function') p.catch(function () {});
        }
        iniciado = true;
        aplicarVolumen();
        if (padGain) padGain.gain.setTargetAtTime(0.24, ctx.currentTime, 1.2);
        return true;
      } catch (e) {
        fallo = true;
        return false;
      }
    }

    function aplicar(op) {
      op = op || {};
      if (typeof op.sonido === 'boolean') sonidoActivo = op.sonido;
      if (typeof op.volumen === 'number' && isFinite(op.volumen)) {
        volumen = U.limitar(op.volumen, 0, 1);
      }
      if (ctx) {
        if (sonidoActivo && !iniciado) { /* espera gesto */ }
        else if (sonidoActivo && ctx.state === 'suspended') activar();
        aplicarVolumen();
      }
    }

    function actualizar(dt, op) {
      if (!ctx || !iniciado || !sonidoActivo || !vientoGain) return;
      op = op || {};
      try {
        var t = ctx.currentTime;
        var enVuelo = op.modo === 'vuelo' || op.modo === 'llegada';
        var objetivo = 0.018;
        if (op.modo === 'llegada') objetivo = 0.022;
        else if (enVuelo) {
          objetivo = 0.024 + (op.activo ? 0.01 : 0.006);
          if (op.enTermica) objetivo += 0.024;
        } else if (op.modo === 'final') objetivo = 0.016;
        if (Math.abs(objetivo - ultimoViento) > 0.002) {
          ultimoViento = objetivo;
          vientoGain.gain.setTargetAtTime(objetivo, t, 0.5);
          var freq = 360 + (enVuelo ? 50 : 0) + (op.enTermica ? 240 : 0) + (op.activo ? 45 : 0);
          vientoFiltro.frequency.setTargetAtTime(freq, t, 0.6);
        }
        if (padGain) {
          var objPad = op.modo === 'final' ? 0.3 : 0.24;
          padGain.gain.setTargetAtTime(objPad, t, 1.4);
        }
      } catch (e) { /* sin acción */ }
    }

    function envolver(param, t0, ataque, pico, caida) {
      param.setValueAtTime(0.0001, t0);
      param.linearRampToValueAtTime(Math.max(0.0002, pico), t0 + ataque);
      param.exponentialRampToValueAtTime(0.0001, t0 + ataque + caida);
    }

    function soplo(t0, freqIni, freqFin, q, pico, ataque, caida, tipo) {
      if (!ctx || !ruido) return;
      try {
        var fuente = ctx.createBufferSource();
        fuente.buffer = ruido;
        fuente.loop = true;
        var f = ctx.createBiquadFilter();
        f.type = tipo || 'bandpass';
        f.Q.value = q;
        f.frequency.setValueAtTime(freqIni, t0);
        f.frequency.exponentialRampToValueAtTime(Math.max(40, freqFin), t0 + ataque + caida);
        var g = ctx.createGain();
        envolver(g.gain, t0, ataque, pico, caida);
        fuente.connect(f);
        f.connect(g);
        g.connect(maestro);
        fuente.start(t0);
        fuente.stop(t0 + ataque + caida + 0.08);
        registrar(fuente);
      } catch (e) { /* sin acción */ }
    }

    function tono(t0, tipo, freq, pico, ataque, caida, freqFin) {
      if (!ctx) return;
      try {
        var osc = ctx.createOscillator();
        osc.type = tipo;
        osc.frequency.setValueAtTime(freq, t0);
        if (freqFin) osc.frequency.exponentialRampToValueAtTime(freqFin, t0 + ataque + caida);
        var g = ctx.createGain();
        envolver(g.gain, t0, ataque, pico, caida);
        osc.connect(g);
        g.connect(maestro);
        osc.start(t0);
        osc.stop(t0 + ataque + caida + 0.08);
        registrar(osc);
      } catch (e) { /* sin acción */ }
    }

    function campana(t0, frecuencias, picoBase, caidaBase) {
      for (var i = 0; i < frecuencias.length; i++) {
        var pico = picoBase / (1 + i * 0.72);
        var caida = caidaBase - i * 0.28;
        tono(t0 + i * 0.018, 'sine', frecuencias[i], pico, 0.018, caida);
        tono(t0 + i * 0.014, 'sine', frecuencias[i] * 2.003, pico * 0.16, 0.012, caida * 0.55);
      }
    }

    function evento(tipo, datos) {
      if (!ctx || !iniciado || !sonidoActivo || fallo) return;
      datos = datos || {};
      try {
        var t0 = ctx.currentTime + 0.012;
        if (tipo === 'flap') {
          if (t0 - ultimoAleteo < 0.17) return;
          ultimoAleteo = t0;
          soplo(t0, 240 + rndSfx() * 90, 130, 1.05, 0.028, 0.02, 0.13);
        } else if (tipo === 'despegue') {
          soplo(t0, 300, 620, 0.8, 0.045, 0.08, 0.42);
        } else if (tipo === 'flor') {
          var v = U.limitar(datos.variante || 0, 0, ESCALAS_FLOR.length - 1);
          campana(t0, ESCALAS_FLOR[v], 0.075, 2.3);
        } else if (tipo === 'suelo') {
          tono(t0, 'sine', 118, 0.075, 0.012, 0.3, 66);
          soplo(t0, 220, 110, 0.6, 0.024, 0.015, 0.2, 'lowpass');
        } else if (tipo === 'termica') {
          soplo(t0, 300, 760, 0.55, 0.06, 0.9, 1.7);
          tono(t0, 'sine', 587.33, 0.012, 0.7, 1.6);
          tono(t0, 'sine', 880, 0.008, 0.9, 1.4);
        } else if (tipo === 'llegada') {
          // Acorde amplio de llegada
          var acorde = [73.42, 110.0, 146.83, 185.0, 220.0, 293.66, 369.99, 440.0];
          for (var n = 0; n < acorde.length; n++) {
            tono(t0 + n * 0.22, n < 3 ? 'sine' : 'triangle', acorde[n], 0.048 / (1 + n * 0.2), 2.4, 4.6);
          }
          // Campanadas lejanas escalonadas
          campana(t0 + 1.4, [587.33, 880.0, 1174.66], 0.04, 2.8);
          campana(t0 + 3.1, [739.99, 1108.73, 1479.98], 0.034, 2.9);
          campana(t0 + 4.9, [659.25, 987.77, 1318.51], 0.03, 3.2);
          soplo(t0, 520, 280, 0.5, 0.028, 2.0, 4.8);
        }
      } catch (e) { /* sin acción */ }
    }

    return {
      soportado: soportado,
      activar: activar,
      aplicar: aplicar,
      actualizar: actualizar,
      evento: evento,
      disponible: function () { return !!ctx && !fallo; },
      activo: function () { return !!ctx && iniciado && sonidoActivo && !fallo; },
      estado: function () {
        return {
          soportado: soportado(),
          disponible: !!ctx && !fallo,
          activo: !!ctx && iniciado && sonidoActivo && !fallo,
          fallo: fallo,
          sonido: sonidoActivo,
          volumen: volumen
        };
      },
      cerrar: function () {
        try {
          if (ctx && typeof ctx.close === 'function') ctx.close();
        } catch (e) { /* sin acción */ }
        ctx = null;
        iniciado = false;
      }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
