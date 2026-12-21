/*
 * MONARCA — El último horizonte
 * A DATHERX ORIGINAL EXPERIENCE
 * Licencia: GPL-3.0-or-later.
 *
 * mariposa.js — mariposa monarca original dibujada en vector y pre-renderizada
 * en sprites para las alas y el cuerpo. Animación procedural: aleteo, planeo,
 * descanso, inclinación y antenas.
 */
(function (global) {
  'use strict';

  var M = global.Monarca = global.Monarca || {};
  var U = M.nucleo;
  var B = M.mariposa = {};

  var LIM_ALA = { x0: -70, y0: -10, w: 120, h: 103 };
  var LIM_CUERPO = { x0: -36, y0: -12, w: 62, h: 24 };

  var PAL_CERCA = {
    base: '#A45C1A',
    medio: '#D4882A',
    claro: '#E8AC48',
    luz: '#F2C86A',
    borde: '#0D0A08',
    vena: '#2A1608',
    mancha: '#F4E9D2'
  };

  var PAL_LEJOS = {
    base: '#7E4A16',
    medio: '#AE7024',
    claro: '#C68E38',
    luz: '#D3A14A',
    borde: '#090706',
    vena: '#1F1107',
    mancha: '#D9CFBA'
  };

  function crearLienzo(lw, lh, densidad) {
    var c = global.document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(lw * densidad));
    c.height = Math.max(1, Math.ceil(lh * densidad));
    return c;
  }

  function crearSprite(bounds, densidad, pintar) {
    var c = crearLienzo(bounds.w, bounds.h, densidad);
    var g = c.getContext('2d');
    g.scale(densidad, densidad);
    g.translate(-bounds.x0, -bounds.y0);
    pintar(g);
    return { lienzo: c, x0: bounds.x0, y0: bounds.y0, w: bounds.w, h: bounds.h };
  }

  function curva(g, x0, y0, cx, cy, x1, y1) {
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(cx, cy, x1, y1);
    g.stroke();
  }

  function puntos(g, lista) {
    for (var i = 0; i < lista.length; i++) {
      var p = lista[i];
      g.beginPath();
      g.ellipse(p[0], p[1], p[2], p[3] || p[2], 0, 0, U.PI2);
      g.fill();
    }
  }

  function trazarHindwing(g) {
    g.beginPath();
    g.moveTo(-2, 3);
    g.bezierCurveTo(-14, 8, -34, 18, -48, 34);
    g.bezierCurveTo(-60, 47, -66, 65, -52, 77);
    g.bezierCurveTo(-40, 87, -18, 75, -4, 55);
    g.bezierCurveTo(3, 42, 5, 22, 2, 10);
    g.bezierCurveTo(1, 6, 0, 4, -2, 3);
    g.closePath();
  }

  function trazarForewing(g) {
    g.beginPath();
    g.moveTo(1, 2);
    g.bezierCurveTo(11, -2, 27, 5, 39, 20);
    g.bezierCurveTo(49, 33, 51, 47, 45, 58);
    g.bezierCurveTo(39, 68, 27, 70, 18, 62);
    g.bezierCurveTo(8, 53, 2, 37, -4, 22);
    g.bezierCurveTo(-6, 14, -4, 6, 1, 2);
    g.closePath();
  }

  function pintarAlaTrasera(g, paleta, delantera) {
    var trazar = delantera ? trazarForewing : trazarHindwing;

    // 1. Relleno con degradado ámbar.
    trazar(g);
    var grad = g.createLinearGradient(
      delantera ? 0 : -4, delantera ? 4 : 6,
      delantera ? 36 : -46, delantera ? 56 : 80
    );
    grad.addColorStop(0, paleta.base);
    grad.addColorStop(0.36, paleta.medio);
    grad.addColorStop(0.76, paleta.claro);
    grad.addColorStop(1, paleta.luz);
    g.fillStyle = grad;
    g.fill();

    // 2. Detalles interiores con recorte a la silueta.
    g.save();
    trazar(g);
    g.clip();

    var sombra = g.createRadialGradient(-2, 4, 3, -2, 4, delantera ? 52 : 86);
    sombra.addColorStop(0, 'rgba(72,35,8,0.58)');
    sombra.addColorStop(0.45, 'rgba(72,35,8,0.16)');
    sombra.addColorStop(1, 'rgba(72,35,8,0)');
    g.fillStyle = sombra;
    g.fillRect(-72, -14, 126, 112);

    var luz = g.createLinearGradient(
      delantera ? 10 : -14, 5,
      delantera ? 42 : -58, delantera ? 48 : 84
    );
    luz.addColorStop(0, 'rgba(255,224,156,0)');
    luz.addColorStop(1, delantera ? 'rgba(255,224,156,0.26)' : 'rgba(255,224,156,0.16)');
    g.fillStyle = luz;
    g.fillRect(-72, -14, 126, 112);

    g.strokeStyle = paleta.vena;
    g.lineCap = 'round';
    g.globalAlpha = 0.86;
    g.lineWidth = delantera ? 1.55 : 1.65;
    if (delantera) {
      curva(g, 3, 6, 14, 12, 39, 23);
      curva(g, 3, 7, 17, 22, 43, 38);
      curva(g, 2, 11, 13, 34, 34, 52);
      curva(g, 0, 17, 9, 42, 22, 59);
      g.lineWidth = 1.05;
      curva(g, 20, 16, 30, 20, 39, 25);
      curva(g, 18, 24, 30, 30, 42, 36);
      curva(g, 12, 36, 22, 46, 32, 53);
      // Zona apical oscura.
      g.globalAlpha = 1;
      var apex = g.createRadialGradient(40, 51, 3, 40, 51, 27);
      apex.addColorStop(0, 'rgba(14,11,9,0.97)');
      apex.addColorStop(0.52, 'rgba(14,11,9,0.82)');
      apex.addColorStop(1, 'rgba(14,11,9,0)');
      g.fillStyle = apex;
      g.fillRect(11, 14, 46, 58);
    } else {
      curva(g, -2, 8, -18, 16, -48, 30);
      curva(g, -2, 11, -22, 34, -58, 53);
      curva(g, -2, 14, -14, 50, -46, 74);
      curva(g, -1, 19, -3, 46, -20, 73);
      g.lineWidth = 1.05;
      curva(g, -14, 15, -29, 24, -46, 31);
      curva(g, -12, 29, -32, 42, -53, 51);
      curva(g, -9, 40, -20, 57, -36, 72);
    }
    g.globalAlpha = 1;

    // Margen oscuro interior.
    trazar(g);
    g.lineJoin = 'round';
    g.strokeStyle = paleta.borde;
    g.lineWidth = delantera ? 15 : 14;
    g.stroke();
    g.restore();

    // Borde fino exterior.
    trazar(g);
    g.strokeStyle = '#090706';
    g.lineWidth = 1.7;
    g.lineJoin = 'round';
    g.stroke();

    // Manchas color marfil.
    g.fillStyle = paleta.mancha;
    if (delantera) {
      puntos(g, [
        [32.2, 36.5, 2.45, 2.1],
        [36.8, 44.0, 2.35, 2.15],
        [30.4, 48.6, 1.95, 1.85],
        [36.4, 31.4, 1.7, 1.55],
        [24.2, 56.6, 1.65, 1.55],
        [15.8, 58.6, 1.45, 1.4],
        [8.4, 55.4, 1.3, 1.25],
        [3.9, 46.6, 1.15, 1.15]
      ]);
    } else {
      puntos(g, [
        [-48.6, 45.4, 1.85, 1.75],
        [-53.8, 56.8, 1.95, 1.85],
        [-51.2, 68.6, 1.85, 1.8],
        [-41.8, 76.2, 1.7, 1.7],
        [-30.8, 78.0, 1.6, 1.6],
        [-20.2, 70.8, 1.55, 1.5],
        [-11.4, 60.2, 1.4, 1.35],
        [-5.4, 48.6, 1.25, 1.2]
      ]);
    }
  }

  function pintarAlas(g, paleta) {
    pintarAlaTrasera(g, paleta, false);
    pintarAlaTrasera(g, paleta, true);
  }

  function pintarCuerpo(g, esc) {
    // Abdomen
    g.beginPath();
    g.moveTo(0, -4.2);
    g.bezierCurveTo(-10, -5.2, -24, -3.2, -31, 0.4);
    g.bezierCurveTo(-24, 3.6, -10, 5.1, 0, 4.2);
    g.closePath();
    var gAbd = g.createLinearGradient(0, -5, 0, 5);
    gAbd.addColorStop(0, '#3A2C20');
    gAbd.addColorStop(0.45, '#1A1410');
    gAbd.addColorStop(1, '#070605');
    g.fillStyle = gAbd;
    g.fill();
    // Brillo cálido en el dorso del abdomen.
    g.beginPath();
    g.moveTo(-2, -3.6);
    g.bezierCurveTo(-10, -4.4, -22, -2.7, -28, 0.1);
    g.strokeStyle = 'rgba(230,180,90,0.30)';
    g.lineWidth = 0.9;
    g.lineCap = 'round';
    g.stroke();
    // Manchas color crema del abdomen.
    g.fillStyle = 'rgba(244,233,210,0.88)';
    for (var i = 0; i < 5; i++) {
      g.beginPath();
      g.ellipse(-25 + i * 5.2, 0.6 + (i % 2) * 0.7, 0.9, 1.25, 0.2, 0, U.PI2);
      g.fill();
    }

    // Tórax
    g.beginPath();
    g.ellipse(2, 0, 9.6, 6.9, 0, 0, U.PI2);
    var gTor = g.createLinearGradient(0, -7, 0, 7);
    gTor.addColorStop(0, '#3F3022');
    gTor.addColorStop(0.5, '#1D1611');
    gTor.addColorStop(1, '#090706');
    g.fillStyle = gTor;
    g.fill();
    g.strokeStyle = 'rgba(230,180,90,0.22)';
    g.lineWidth = 0.9;
    g.beginPath();
    g.ellipse(2, 0, 8.8, 6.1, 0, Math.PI * 1.08, Math.PI * 1.82);
    g.stroke();
    // Motas claras del tórax.
    g.fillStyle = 'rgba(244,233,210,0.85)';
    g.beginPath(); g.ellipse(-1.4, 3.1, 0.95, 1.15, 0, 0, U.PI2); g.fill();
    g.beginPath(); g.ellipse(4.2, 3.6, 0.8, 0.95, 0, 0, U.PI2); g.fill();
    g.beginPath(); g.ellipse(1.2, -2.2, 0.7, 0.8, 0, 0, U.PI2); g.fill();

    // Cabeza
    g.beginPath();
    g.ellipse(14.2, 0, 5.3, 4.9, 0, 0, U.PI2);
    var gCab = g.createRadialGradient(16.2, -1.6, 0.6, 14.2, 0, 6);
    gCab.addColorStop(0, '#3B2C1F');
    gCab.addColorStop(0.6, '#19130F');
    gCab.addColorStop(1, '#080605');
    g.fillStyle = gCab;
    g.fill();
    // Ojo y brillo.
    g.beginPath();
    g.ellipse(16.3, -1.2, 1.7, 2.0, 0.15, 0, U.PI2);
    g.fillStyle = '#080605';
    g.fill();
    g.beginPath();
    g.arc(16.9, -1.8, 0.62, 0, U.PI2);
    g.fillStyle = 'rgba(240,213,138,0.92)';
    g.fill();
  }

  /**
   * Crea los sprites de la mariposa a una densidad de píxeles dada.
   * densidad = escala de render * tamaño de la mariposa.
   */
  B.crearRecursos = function (densidad, cfg) {
    densidad = Math.max(0.5, densidad || 1);
    if (typeof document === 'undefined') return null;

    var alaCerca = crearSprite(LIM_ALA, densidad, function (g) { pintarAlas(g, PAL_CERCA); });
    var alaLejos = crearSprite(LIM_ALA, densidad, function (g) { pintarAlas(g, PAL_LEJOS); });
    var cuerpo = crearSprite(LIM_CUERPO, densidad, function (g) { pintarCuerpo(g, densidad); });

    // Halo cálido de 256 px para rodear a la mariposa.
    var halo = document.createElement('canvas');
    halo.width = 256; halo.height = 256;
    var hg = halo.getContext('2d');
    var grd = hg.createRadialGradient(128, 128, 4, 128, 128, 126);
    grd.addColorStop(0, 'rgba(240,196,104,0.42)');
    grd.addColorStop(0.35, 'rgba(230,180,80,0.20)');
    grd.addColorStop(0.7, 'rgba(201,162,39,0.06)');
    grd.addColorStop(1, 'rgba(201,162,39,0)');
    hg.fillStyle = grd;
    hg.fillRect(0, 0, 256, 256);

    return {
      densidad: densidad,
      alaCerca: alaCerca,
      alaLejos: alaLejos,
      cuerpo: cuerpo,
      halo: halo
    };
  };

  B.crearAnimacion = function () {
    return {
      fase: 0,
      apertura: 0.88,
      inclinacion: -0.22,
      eventoAleteo: false,
      hora: 0,
      aleteando: false
    };
  };

  /**
   * Actualiza la animación de la mariposa.
   * op: { modo: 'vuelo'|'descanso'|'inicio'|'llegada'|'final',
   *       activo, vy, enTermica, tiempo, reducir }
   */
  B.actualizar = function (anim, dt, op) {
    if (!(dt > 0)) { anim.eventoAleteo = false; return; }
    op = op || {};
    var tiempo = op.tiempo || 0;
    var reducir = !!op.reducir;
    var modo = op.modo || 'vuelo';
    var activo = !!op.activo;
    var vy = op.vy || 0;
    var enTermica = !!op.enTermica;
    anim.hora = tiempo;
    anim.eventoAleteo = false;

    var esVuelo = modo === 'vuelo' || modo === 'llegada';
    if (esVuelo) {
      var objetivoTilt = U.limitar(vy * 0.00155, -0.34, 0.36) - (activo ? 0.035 : 0);
      if (enTermica && !activo) objetivoTilt -= 0.03;
      anim.inclinacion = U.mezclaExp(anim.inclinacion, objetivoTilt, dt, 5.2);
      if (activo) {
        var frecuencia = reducir ? 1.9 : 2.32;
        var velFase = U.PI2 * frecuencia;
        anim.fase += velFase * dt;
        if (anim.fase >= U.PI2) {
          anim.fase -= U.PI2;
          anim.eventoAleteo = true;
        }
        var base = reducir ? 0.58 : 0.30;
        var amplitud = reducir ? 0.36 : 0.70;
        var objActivo = base + amplitud * (0.5 + 0.5 * Math.cos(anim.fase));
        anim.apertura = U.mezclaExp(anim.apertura, objActivo, dt, 40);
        anim.aleteando = true;
      } else {
        anim.aleteando = false;
        var objPlaneo = 0.90 + 0.032 * Math.sin(tiempo * 1.9 + 0.4);
        if (enTermica) objPlaneo += 0.028 * Math.sin(tiempo * 2.7);
        anim.apertura = U.mezclaExp(anim.apertura, objPlaneo, dt, 8.5);
        // La fase se aquieta suavemente en planeo.
        anim.fase = U.mezclaExp(anim.fase, 0, dt, 2.2);
      }
    } else {
      // Descanso, inicio o final: respiración lenta de las alas.
      anim.aleteando = false;
      var objDesc = 0.26 + 0.085 * (0.5 + 0.5 * Math.sin(tiempo * 1.12 + 1.1));
      anim.apertura = U.mezclaExp(anim.apertura, objDesc, dt, 3.4);
      var tiltDesc = -0.27 + 0.022 * Math.sin(tiempo * 0.86);
      anim.inclinacion = U.mezclaExp(anim.inclinacion, tiltDesc, dt, 4.0);
    }
  };

  function dibujarAla(ctx, sprite, apertura, signo) {
    var ap = U.limitar(apertura, 0.1, 1.06);
    ctx.save();
    if (signo > 0) {
      ctx.rotate((1 - ap) * 0.075);
      ctx.scale(1, ap);
    } else {
      ctx.rotate(-(1 - ap) * 0.06);
      ctx.scale(1, -ap);
    }
    ctx.drawImage(sprite.lienzo, sprite.x0, sprite.y0, sprite.w, sprite.h);
    ctx.restore();
  }

  function dibujarAntenas(ctx, anim, op) {
    var tiempo = anim.hora;
    var vy = op.vy || 0;
    var esVuelo = op.modo === 'vuelo' || op.modo === 'llegada';
    var balanceo = esVuelo ? Math.sin(tiempo * 2.25) * 1.1 - U.limitar(vy, -178, 112) * 0.0105
      : Math.sin(tiempo * 0.9) * 0.8;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(22,15,10,0.92)';
    ctx.lineWidth = 1.15;

    // Antena superior
    ctx.beginPath();
    ctx.moveTo(15.6, -3.4);
    ctx.bezierCurveTo(21.5, -9.5, 27.5, -14.2 + balanceo * 0.5, 33.8, -14.4 + balanceo);
    ctx.stroke();
    // Antena inferior
    ctx.beginPath();
    ctx.moveTo(15.6, 3.0);
    ctx.bezierCurveTo(21.5, 8.6, 27.5, 12.0 + balanceo * 0.4, 33.4, 12.4 + balanceo * 0.8);
    ctx.stroke();

    // Puntas ámbar.
    ctx.fillStyle = '#E6B450';
    ctx.beginPath(); ctx.arc(33.8, -14.4 + balanceo, 1.5, 0, U.PI2); ctx.fill();
    ctx.beginPath(); ctx.arc(33.4, 12.4 + balanceo * 0.8, 1.45, 0, U.PI2); ctx.fill();
  }

  /**
   * Dibuja la mariposa en coordenadas lógicas de pantalla.
   * op: { x, y, tamano, tiempo, modo, vy, activo, enTermica, brillo, reducir }
   */
  B.dibujar = function (ctx, anim, recursos, op) {
    if (!recursos) return;
    var x = op.x, y = op.y;
    var tamano = op.tamano || 1;
    var tiempo = op.tiempo || 0;
    var reducir = !!op.reducir;
    var esVuelo = op.modo === 'vuelo' || op.modo === 'llegada';
    var brillo = op.brillo === undefined ? (anim.aleteando ? 0.55 : 0.32) : op.brillo;

    // Halo cálido detrás de la mariposa.
    if (!reducir) {
      var tamHalo = 250 * tamano;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = U.limitar(0.16 + brillo * 0.30, 0, 0.7);
      ctx.drawImage(recursos.halo, x - tamHalo * 0.5 - 3 * tamano, y - tamHalo * 0.5 + 2 * tamano, tamHalo, tamHalo);
      ctx.restore();
    }

    var balanceo = anim.aleteando ? Math.sin(anim.fase * 2) * 0.9 : Math.sin(tiempo * 0.85) * 0.35;

    ctx.save();
    ctx.translate(x, y + balanceo * tamano);
    ctx.rotate(anim.inclinacion);
    ctx.scale(tamano, tamano);

    var ap = anim.apertura;
    // Ala lejana (arriba) ligeramente más cerrada.
    dibujarAla(ctx, recursos.alaLejos, ap * 0.975, -1);
    // Ala cercana (abajo).
    dibujarAla(ctx, recursos.alaCerca, ap, 1);

    // Cuerpo pre-renderizado.
    ctx.drawImage(recursos.cuerpo.lienzo, recursos.cuerpo.x0, recursos.cuerpo.y0, recursos.cuerpo.w, recursos.cuerpo.h);

    // Patas diminutas cuando descansa.
    if (!esVuelo) {
      ctx.strokeStyle = 'rgba(20,14,10,0.85)';
      ctx.lineWidth = 0.95;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(3, 4.6); ctx.quadraticCurveTo(5.2, 8.4, 3.4, 11.2);
      ctx.moveTo(-1, 4.8); ctx.quadraticCurveTo(0.6, 8.4, -1.6, 10.6);
      ctx.stroke();
    }

    dibujarAntenas(ctx, anim, op);
    ctx.restore();
  };
})(typeof window !== 'undefined' ? window : globalThis);
