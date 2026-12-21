/*
 * MONARCA — El último horizonte
 * A DATHERX ORIGINAL EXPERIENCE
 * Licencia: GPL-3.0-or-later.
 *
 * particulas.js — luciérnagas, polen y destellos con pool fijo.
 * Sin asignaciones por cuadro en el bucle crítico.
 */
(function (global) {
  'use strict';

  var M = global.Monarca = global.Monarca || {};
  var U = M.nucleo;
  var P = M.particulas = {};

  function crearParticula() {
    return {
      tipo: 'inactivo',
      x: 0, y: 0, vx: 0, vy: 0,
      vida: 0, vidaMax: 1,
      tam: 16, fase: 0, ritmo: 1, parpadeo: 1,
      arrastre: 0, onda: 0, color: 0, gravedad: 0, opacidad: 1
    };
  }

  /** Crea el sistema con un pool fijo de partículas reutilizables. */
  P.crear = function (semilla) {
    semilla = (semilla === undefined ? 0x50A1C0 : semilla) >>> 0;
    var sis = {
      semilla: semilla,
      rnd: U.rng(semilla),
      lista: [],
      ancho: 1280,
      alto: 720,
      sueloY: 652,
      capacidad: 220,
      nLuciernagas: 0,
      nPolen: 0,
      reducir: false,
      densidad: 1
    };
    for (var i = 0; i < 220; i++) sis.lista.push(crearParticula());
    return sis;
  };

  function prepararLuciernaga(p, sis) {
    var r = sis.rnd;
    p.tipo = 'luciernaga';
    p.x = r() * (sis.ancho + 80) - 40;
    p.y = 80 + r() * (sis.sueloY - 150);
    p.vx = (r() * 2 - 1) * 9;
    p.vy = (r() * 2 - 1) * 4;
    p.arrastre = 0.1 + r() * 0.14;
    p.onda = 4 + r() * 7;
    p.ritmo = 0.45 + r() * 0.8;
    p.parpadeo = 0.9 + r() * 1.7;
    p.fase = r() * U.PI2;
    p.tam = 13 + r() * 17;
    p.vida = Infinity;
    p.vidaMax = 1;
    p.color = r() < 0.62 ? 0 : (r() < 0.72 ? 2 : 1);
    p.opacidad = 0.75 + r() * 0.25;
  }

  function prepararPolen(p, sis) {
    var r = sis.rnd;
    p.tipo = 'polen';
    p.x = r() * (sis.ancho + 80) - 40;
    p.y = 130 + r() * (sis.sueloY - 110);
    p.vx = -2 - r() * 12;
    p.vy = (r() * 2 - 1) * 6;
    p.arrastre = 0.3 + r() * 0.3;
    p.onda = 4 + r() * 9;
    p.ritmo = 0.7 + r() * 1.1;
    p.fase = r() * U.PI2;
    p.tam = 4 + r() * 6;
    p.vida = Infinity;
    p.vidaMax = 1;
    p.color = r() < 0.45 ? 1 : 0;
    p.opacidad = 0.22 + r() * 0.3;
  }

  /**
   * Redimensiona y fija cuántas partículas ambientales hay.
   * Reinicia el pool; se llama al cambiar tamaño o calidad.
   */
  P.configurar = function (sis, opciones) {
    var cfg = M.config;
    var ancho = opciones.ancho || 1280;
    var alto = opciones.alto || 720;
    var reducir = !!opciones.reducir;
    var densidad = opciones.densidad === undefined ? 1 : U.limitar(opciones.densidad, 0.3, 1);
    var cap = reducir ? cfg.particulas.capacidadReducido : cfg.particulas.capacidad;
    cap = Math.max(40, Math.round(cap));
    // Ajusta el pool si cambió la capacidad.
    while (sis.lista.length < cap) sis.lista.push(crearParticula());
    if (sis.lista.length > cap) sis.lista.length = cap;

    sis.ancho = ancho;
    sis.alto = alto;
    sis.sueloY = cfg.mundo.sueloY;
    sis.reducir = reducir;
    sis.densidad = densidad;
    sis.capacidad = cap;
    sis.rnd = U.rng(sis.semilla + Math.round(ancho) * 13 + Math.round(alto) * 7 + (reducir ? 99 : 0));

    for (var i = 0; i < cap; i++) sis.lista[i].tipo = 'inactivo';

    var baseL = reducir ? cfg.particulas.luciernagasReducido : cfg.particulas.luciernagas;
    var baseP = reducir ? cfg.particulas.polenReducido : cfg.particulas.polen;
    var nL = Math.min(cap - 2, Math.round(baseL * densidad));
    var nP = Math.min(cap - nL, Math.round(baseP * densidad));
    sis.nLuciernagas = nL;
    sis.nPolen = nP;
    for (var a = 0; a < nL; a++) prepararLuciernaga(sis.lista[a], sis);
    for (var b = 0; b < nP; b++) prepararPolen(sis.lista[nL + b], sis);
  };

  /** Reinicia solo las posiciones ambientales sin tocar la capacidad. */
  P.reiniciarAmbiente = function (sis) {
    var n = sis.nLuciernagas + sis.nPolen;
    for (var i = 0; i < n; i++) {
      if (i < sis.nLuciernagas) prepararLuciernaga(sis.lista[i], sis);
      else prepararPolen(sis.lista[i], sis);
    }
  };

  /**
   * Actualiza el sistema.
   * opciones: { deriva: factor 0..1 del desplazamiento del mundo,
   *             velocidadBase, tiempo, reducir }
   */
  P.actualizar = function (sis, dt, opciones) {
    if (!(dt > 0)) return;
    opciones = opciones || {};
    var deriva = opciones.deriva === undefined ? 1 : opciones.deriva;
    var vel = opciones.velocidadBase === undefined ? 92 : opciones.velocidadBase;
    var t = opciones.tiempo || 0;
    var reducir = opciones.reducir === undefined ? sis.reducir : opciones.reducir;
    var factorMov = reducir ? 0.35 : 1;
    var lista = sis.lista;
    var ancho = sis.ancho;
    var minY = 40;
    var maxY = sis.sueloY + 20;

    for (var i = 0; i < lista.length; i++) {
      var p = lista[i];
      if (p.tipo === 'inactivo') continue;
      if (p.tipo === 'luciernaga' || p.tipo === 'polen') {
        var onda = Math.sin(t * p.ritmo + p.fase) * p.onda * factorMov;
        p.x += (p.vx - vel * p.arrastre * deriva) * dt * factorMov;
        p.y += (p.vy * factorMov + onda) * dt;
        if (p.x < -34) {
          p.x += ancho + 68;
          p.y = (p.tipo === 'luciernaga' ? 90 : 130) + sis.rnd() * (maxY - 160);
        } else if (p.x > ancho + 34) {
          p.x -= ancho + 68;
        }
        if (p.y < minY) { p.y = minY; p.vy = Math.abs(p.vy); }
        else if (p.y > maxY) { p.y = maxY; p.vy = -Math.abs(p.vy); }
      } else if (p.tipo === 'destello') {
        p.vida -= dt;
        if (p.vida <= 0) {
          p.tipo = 'inactivo';
          continue;
        }
        var arrastre = Math.exp(-dt * 1.25);
        p.vx *= arrastre;
        p.vy = p.vy * arrastre + p.gravedad * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }
  };

  /**
   * Lanza un estallido breve de destellos.
   * tipo: 'flor' | 'suelo' | 'llegada'
   */
  P.estallido = function (sis, x, y, cantidad, tipo, opciones) {
    opciones = opciones || {};
    tipo = tipo || 'flor';
    var r = sis.rnd;
    var lista = sis.lista;
    var n = Math.max(0, Math.round(cantidad * (sis.reducir ? 0.45 : 1) * Math.max(0.6, sis.densidad)));
    var creados = 0;
    var colorFijo = opciones.color;
    for (var i = 0; i < lista.length && creados < n; i++) {
      var p = lista[i];
      if (p.tipo !== 'inactivo') continue;
      p.tipo = 'destello';
      p.x = x + (r() * 2 - 1) * (opciones.dispersion || 12);
      p.y = y + (r() * 2 - 1) * 7;
      if (tipo === 'llegada') {
        var ang = r() * U.PI2;
        var vel = 18 + r() * 58;
        p.vx = Math.cos(ang) * vel;
        p.vy = Math.sin(ang) * vel * 0.7 - 12;
        p.vida = 1.6 + r() * 2.6;
        p.tam = 4 + r() * 10;
        p.gravedad = -4;
        p.color = colorFijo !== undefined ? colorFijo : (r() < 0.55 ? 0 : 1);
      } else if (tipo === 'suelo') {
        p.vx = (r() * 2 - 1) * 26;
        p.vy = -8 - r() * 22;
        p.vida = 0.6 + r() * 0.8;
        p.tam = 4 + r() * 5;
        p.gravedad = 28;
        p.color = colorFijo !== undefined ? colorFijo : 1;
      } else {
        p.vx = (r() * 2 - 1) * 48;
        p.vy = -16 - r() * 52;
        p.vida = 0.8 + r() * 1.2;
        p.tam = 5 + r() * 9;
        p.gravedad = 32;
        p.color = colorFijo !== undefined ? colorFijo : (r() < 0.68 ? 0 : 1);
      }
      p.vidaMax = p.vida;
      p.opacidad = 0.75 + r() * 0.25;
      p.arrastre = 0;
      p.onda = 0;
      p.ritmo = 0;
      p.fase = 0;
      creados++;
    }
    return creados;
  };

  P.desactivarDestellos = function (sis) {
    for (var i = 0; i < sis.lista.length; i++) {
      if (sis.lista[i].tipo === 'destello') sis.lista[i].tipo = 'inactivo';
    }
  };

  P.contar = function (sis) {
    var vivas = 0, luciernagas = 0, polen = 0, destellos = 0;
    for (var i = 0; i < sis.lista.length; i++) {
      var t = sis.lista[i].tipo;
      if (t === 'inactivo') continue;
      vivas++;
      if (t === 'luciernaga') luciernagas++;
      else if (t === 'polen') polen++;
      else if (t === 'destello') destellos++;
    }
    return { vivas: vivas, luciernagas: luciernagas, polen: polen, destellos: destellos, capacidad: sis.capacidad };
  };

  /**
   * Dibuja todas las partículas. recursos.luces: [ámbar, marfil, verde].
   */
  P.dibujar = function (ctx, sis, recursos, tiempo, reducir) {
    var luces = recursos.luces;
    if (!luces) return;
    var lista = sis.lista;
    var i, p;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Halos y destellos
    for (i = 0; i < lista.length; i++) {
      p = lista[i];
      if (p.tipo === 'inactivo') continue;
      if (p.tipo === 'luciernaga') {
        var s = 0.5 + 0.5 * Math.sin(tiempo * p.parpadeo + p.fase);
        var brillo = 0.16 + 0.84 * Math.pow(s, 3.2);
        if (reducir) brillo = 0.35 + 0.45 * s;
        var tam = p.tam * (0.86 + 0.14 * s);
        ctx.globalAlpha = brillo * p.opacidad;
        ctx.drawImage(luces[p.color], p.x - tam, p.y - tam, tam * 2, tam * 2);
      } else if (p.tipo === 'polen') {
        var va = 0.35 + 0.3 * Math.sin(tiempo * p.ritmo + p.fase);
        if (va < 0.08) va = 0.08;
        ctx.globalAlpha = va * p.opacidad * 1.5;
        var tp = p.tam;
        ctx.drawImage(luces[p.color], p.x - tp, p.y - tp, tp * 2, tp * 2);
      } else if (p.tipo === 'destello') {
        var k = U.limitar(p.vida / p.vidaMax, 0, 1);
        var a = Math.pow(k, 1.15) * p.opacidad;
        var td = p.tam * (0.5 + 0.6 * k);
        ctx.globalAlpha = a;
        ctx.drawImage(luces[p.color], p.x - td, p.y - td, td * 2, td * 2);
      }
    }

    // Núcleos luminosos de luciérnagas
    ctx.fillStyle = '#FFF2D0';
    for (i = 0; i < lista.length; i++) {
      p = lista[i];
      if (p.tipo !== 'luciernaga') continue;
      var s2 = 0.5 + 0.5 * Math.sin(tiempo * p.parpadeo + p.fase);
      var b2 = 0.25 + 0.75 * Math.pow(s2, 3.2);
      ctx.globalAlpha = b2 * p.opacidad * 0.9;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.25 + p.tam * 0.025, 0, U.PI2);
      ctx.fill();
    }

    ctx.restore();
    ctx.globalAlpha = 1;
  };
})(typeof window !== 'undefined' ? window : globalThis);
