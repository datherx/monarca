/*
 * MONARCA — El último horizonte
 * A DATHERX ORIGINAL EXPERIENCE
 * Licencia: GPL-3.0-or-later.
 *
 * santuario.js — escena de llegada: el santuario de oyameles al amanecer,
 * con la mariposa descendiendo hacia la flor central. Se añade a Monarca.escenario.
 */
(function (global) {
  'use strict';

  var M = global.Monarca = global.Monarca || {};
  var U = M.nucleo;
  var E = M.escenario = M.escenario || {};
  var DOS_PI = Math.PI * 2;

  function crearSierraSantuario(perfil, densidad) {
    var W = 1400, H = 380;
    return E.utilidades.crearSprite({ x0: 0, y0: 0, w: W, h: H }, densidad, function (g) {
      function altura(x) {
        var u = x / W * DOS_PI;
        return perfil.base +
          perfil.arm[0] * Math.sin(u + perfil.fase) +
          perfil.arm[1] * Math.sin(u * 2 + perfil.fase * 1.6) +
          perfil.arm[2] * Math.sin(u * 3 + perfil.fase * 2.2) +
          perfil.arm[3] * Math.sin(u * 5 + perfil.fase * 0.7) +
          perfil.arm[4] * Math.sin(u * 8 + perfil.fase * 1.1);
      }
      function cresta(desfase, paso) {
        g.beginPath();
        for (var x = 0; x <= W; x += paso) {
          var y = H - altura(x) + desfase;
          if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
        }
      }
      g.save();
      g.translate(0, 5);
      cresta(0, 10);
      g.lineTo(W, H); g.lineTo(0, H); g.closePath();
      g.fillStyle = 'rgba(4,4,10,0.38)';
      g.fill();
      g.restore();

      cresta(0, 10);
      g.lineTo(W, H); g.lineTo(0, H); g.closePath();
      var grd = g.createLinearGradient(0, 20, 0, H);
      grd.addColorStop(0, perfil.color[0]);
      grd.addColorStop(0.62, perfil.color[1]);
      grd.addColorStop(1, perfil.color[1]);
      g.fillStyle = grd;
      g.fill();

      cresta(26, 14);
      g.strokeStyle = perfil.estrato;
      g.lineWidth = 1.3;
      g.stroke();

      cresta(0, 7);
      g.strokeStyle = perfil.borde;
      g.lineWidth = 1.6;
      g.lineJoin = 'round';
      g.stroke();
    });
  }

  function dibujarRamaOyamel(g, rnd, bx, by, side, alcance, grosor, relleno, luz, caida) {
    var tipX = bx + side * alcance;
    var tipY = by - alcance * 0.095 - rnd() * 4;
    g.beginPath();
    g.moveTo(bx, by - grosor * 0.56);
    g.quadraticCurveTo(bx + side * alcance * 0.5, by - alcance * 0.125 - grosor * 0.56, tipX, tipY);
    g.quadraticCurveTo(bx + side * alcance * 0.55, by + grosor * 0.22 - alcance * 0.02, bx + side * alcance * 0.14, by + grosor * 0.74);
    g.quadraticCurveTo(bx + side * alcance * 0.04, by + grosor * 0.92, bx, by + grosor * 0.62);
    g.closePath();
    g.fillStyle = relleno;
    g.fill();

    // Ramillas colgantes de agujas
    var n = 4 + Math.floor(rnd() * 3);
    for (var j = 0; j < n; j++) {
      var u = (j + 0.65 + rnd() * 0.3) / (n + 0.3);
      if (u > 0.975) u = 0.96;
      var px = bx + side * alcance * u;
      var py = by + grosor * 0.32 - Math.sin(u * Math.PI) * 2.6 - u * alcance * 0.04;
      var largo = caida * (0.46 + rnd() * 0.72) * (0.52 + u * 0.6) * (1 - Math.abs(u - 0.52) * 0.42);
      var anch = 2.1 + (1 - u) * 2.6 + rnd() * 1.2;
      g.beginPath();
      g.moveTo(px - side * anch, py);
      g.quadraticCurveTo(px + side * largo * 0.24, py + largo * 0.52, px + side * largo * 0.06, py + largo);
      g.quadraticCurveTo(px - side * anch * 0.45, py + largo * 0.46, px + side * anch, py + 2);
      g.closePath();
      g.fillStyle = relleno;
      g.fill();
      if (luz > 0 && j % 2 === 0) {
        g.beginPath();
        g.moveTo(px, py + 1);
        g.quadraticCurveTo(px + side * largo * 0.24, py + largo * 0.52, px + side * largo * 0.06, py + largo);
        g.strokeStyle = 'rgba(244,198,114,' + (luz * 0.42) + ')';
        g.lineWidth = 0.7;
        g.stroke();
      }
    }

    // Filo superior iluminado por el resplandor del santuario
    if (luz > 0) {
      g.beginPath();
      g.moveTo(bx + side * alcance * 0.04, by - grosor * 0.42);
      g.quadraticCurveTo(bx + side * alcance * 0.5, by - alcance * 0.125 - grosor * 0.56, tipX, tipY);
      g.strokeStyle = 'rgba(246,198,112,' + (luz * (0.55 + 0.45 * rnd())) + ')';
      g.lineWidth = 0.85 + rnd() * 0.55;
      g.stroke();
    }
  }

  function crearOyamel(alto, ancho, semilla, luz, capa, densidad) {
    var W = Math.ceil(ancho * 1.58);
    var rnd = U.rng(semilla);
    return E.utilidades.crearSprite({ x0: -W / 2, y0: -alto, w: W, h: alto + 8 }, densidad, function (g) {
      var grad = g.createLinearGradient(0, -alto, 0, 0);
      if (capa === 0) {
        grad.addColorStop(0, '#132630');
        grad.addColorStop(0.52, '#0B1A22');
        grad.addColorStop(1, '#050B11');
      } else {
        grad.addColorStop(0, '#192D36');
        grad.addColorStop(0.55, '#0E1D26');
        grad.addColorStop(1, '#08121A');
      }
      // Tronco
      g.beginPath();
      g.moveTo(-ancho * 0.040, 4);
      g.quadraticCurveTo(-ancho * 0.032, -alto * 0.45, -ancho * 0.009, -alto * 0.93);
      g.lineTo(ancho * 0.009, -alto * 0.93);
      g.quadraticCurveTo(ancho * 0.034, -alto * 0.45, ancho * 0.042, 4);
      g.closePath();
      g.fillStyle = grad;
      g.fill();
      // Luz cálida en el costado del tronco
      g.beginPath();
      g.moveTo(ancho * 0.020, -alto * 0.06);
      g.quadraticCurveTo(ancho * 0.018, -alto * 0.48, ancho * 0.006, -alto * 0.9);
      g.strokeStyle = 'rgba(246,198,112,' + (luz * 0.42) + ')';
      g.lineWidth = 1.25;
      g.stroke();

      // Pisos de ramas
      var niveles = 22;
      for (var i = 0; i < niveles; i++) {
        var t = i / (niveles - 1);
        var y = -alto * (0.16 + 0.815 * t) + (rnd() - 0.5) * alto * 0.014;
        var alcanceBase = ancho * (0.5 * Math.pow(1 - t, 0.80) + 0.028) * (0.86 + rnd() * 0.26);
        for (var l = 0; l < 2; l++) {
          if (t > 0.9 && l === 1) continue;
          var side = l === 0 ? -1 : 1;
          if (t < 0.12 && rnd() < 0.22) continue;
          var alcance = alcanceBase * (0.74 + rnd() * 0.3) * (t > 0.86 ? 0.72 : 1);
          var bx = side * ancho * 0.016;
          var caida = Math.max(16, alcance * 0.2 + 13);
          dibujarRamaOyamel(g, rnd, bx, y + (rnd() - 0.5) * 6, side, alcance,
            4.6 * (1 - t * 0.64) + 1.4, grad, luz, caida);
        }
      }

      // Remate de la copa
      g.beginPath();
      g.moveTo(0, -alto * 1.001);
      g.quadraticCurveTo(ancho * 0.036, -alto * 0.94, ancho * 0.018, -alto * 0.86);
      g.lineTo(-ancho * 0.018, -alto * 0.86);
      g.quadraticCurveTo(-ancho * 0.036, -alto * 0.94, 0, -alto);
      g.closePath();
      g.fillStyle = grad;
      g.fill();
    });
  }

  function crearBosqueSantuario(densidad) {
    var W = 1400, H = 320;
    var rnd = U.rng(0x5A17B0);
    return E.utilidades.crearSprite({ x0: 0, y0: 0, w: W, h: H }, densidad, function (g) {
      // Suelo del bosque
      var banda = g.createLinearGradient(0, H - 46, 0, H);
      banda.addColorStop(0, 'rgba(18,28,38,0.9)');
      banda.addColorStop(1, '#080D14');
      g.fillStyle = banda;
      g.fillRect(0, H - 42, W, 42);

      var colores = ['#162833', '#0B1720'];
      var colores2 = ['#1B303A', '#0D1B24'];
      var i, j;
      for (i = 0; i < 58; i++) {
        var x = 24 + (i + rnd() * 0.55) * ((W - 48) / 58);
        var alto = U.entre(rnd, 66, 168) * (0.8 + 0.34 * Math.abs(Math.sin(i * 0.67 + 0.4)));
        var ancho = alto * U.entre(rnd, 0.42, 0.6);
        var baseY = H - 8 - rnd() * 8;
        var par = rnd() < 0.45;
        E.utilidades.dibujarAbeto(g, x, baseY, alto, ancho, par ? colores2 : colores, rnd, rnd() < 0.5 ? 0.2 : 0);
        // Colonias de monarcas: racimos de puntos ámbar entre las ramas
        if (rnd() < 0.72) {
          var n = 4 + Math.floor(rnd() * 7);
          for (j = 0; j < n; j++) {
            var dx = (rnd() * 2 - 1) * ancho * 0.34;
            var dy = -(0.22 + rnd() * 0.56) * alto;
            var rr = 1.0 + rnd() * 1.7;
            g.globalAlpha = 0.5 + rnd() * 0.42;
            g.fillStyle = rnd() < 0.7 ? '#F0B453' : '#FFDA94';
            g.beginPath();
            g.arc(x + dx, baseY + dy, rr, 0, DOS_PI);
            g.fill();
          }
          g.globalAlpha = 1;
        }
      }
    });
  }

  function crearPastosSantuario(densidad) {
    var W = 1280, H = 150;
    var rnd = U.rng(0x5A57);
    return E.utilidades.crearSprite({ x0: 0, y0: 0, w: W, h: H }, densidad, function (g) {
      var base = H;
      for (var i = 0; i < 46; i++) {
        var x0 = 10 + (i + rnd() * 0.9) * ((W - 20) / 46);
        var alto = U.entre(rnd, 38, 112);
        var hojas = 5 + Math.floor(rnd() * 4);
        var tono = U.elegir(rnd, ['#060C11', '#0A1417', '#0E1B1C']);
        for (var h = 0; h < hojas; h++) {
          var desv = (rnd() * 2 - 1) * 18;
          var xm = x0 + desv * 0.34 + (rnd() * 2 - 1) * 7;
          var xt = x0 + desv * 1.2 + (rnd() * 2 - 1) * 9;
          var yt = base - alto * (0.44 + rnd() * 0.56);
          g.beginPath();
          g.moveTo(x0 + (rnd() * 2 - 1) * 4, base + 2);
          g.quadraticCurveTo(xm, base - alto * 0.56, xt, yt);
          g.quadraticCurveTo(xm + (rnd() * 2 - 1) * 3, base - alto * 0.36, x0 + 2, base + 2);
          g.closePath();
          g.fillStyle = tono;
          g.fill();
          if (rnd() < 0.34) {
            g.strokeStyle = 'rgba(236,184,96,0.15)';
            g.lineWidth = 0.9;
            g.beginPath();
            g.moveTo(x0, base - 6);
            g.quadraticCurveTo(xm, base - alto * 0.56, xt, yt);
            g.stroke();
          }
        }
      }
    });
  }

  function crearLunaSantuario(densidad) {
    return E.utilidades.crearSprite({ x0: 0, y0: 0, w: 240, h: 240 }, densidad, function (g) {
      var cx = 120, cy = 120, r = 76;
      g.save();
      g.beginPath();
      g.arc(cx, cy, r, 0, DOS_PI);
      g.clip();
      var grd = g.createLinearGradient(cx - r, cy - r, cx + r * 0.8, cy + r);
      grd.addColorStop(0, '#FFF8E7');
      grd.addColorStop(0.4, '#F5DFB3');
      grd.addColorStop(0.78, '#DDB67A');
      grd.addColorStop(1, '#BC8E57');
      g.fillStyle = grd;
      g.fillRect(cx - r, cy - r, r * 2, r * 2);
      g.fillStyle = 'rgba(128,88,46,0.20)';
      g.beginPath(); g.ellipse(cx - 20, cy - 16, 26, 18, -0.4, 0, DOS_PI); g.fill();
      g.fillStyle = 'rgba(126,86,44,0.16)';
      g.beginPath(); g.ellipse(cx + 20, cy + 14, 20, 26, 0.35, 0, DOS_PI); g.fill();
      g.fillStyle = 'rgba(126,86,44,0.13)';
      g.beginPath(); g.ellipse(cx - 8, cy + 32, 14, 9, 0.1, 0, DOS_PI); g.fill();
      g.fillStyle = 'rgba(255,246,222,0.28)';
      g.beginPath(); g.ellipse(cx - 22, cy - 26, 24, 16, -0.5, 0, DOS_PI); g.fill();
      g.restore();
      g.strokeStyle = 'rgba(255,242,208,0.5)';
      g.lineWidth = 1.2;
      g.beginPath(); g.arc(cx, cy, r - 0.8, Math.PI * 0.8, Math.PI * 1.76); g.stroke();
    });
  }

  function crearVinetaSantuario() {
    var c = E.utilidades.crearLienzo(320, 180, 1);
    var g = c.getContext('2d');
    var grd = g.createRadialGradient(160, 92, 38, 160, 92, 190);
    grd.addColorStop(0, 'rgba(6,5,10,0)');
    grd.addColorStop(0.56, 'rgba(6,5,10,0.08)');
    grd.addColorStop(0.82, 'rgba(4,4,8,0.38)');
    grd.addColorStop(1, 'rgba(2,2,5,0.84)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 320, 180);
    return c;
  }

  // -------------------------------------------------------------------------
  // Recursos del santuario
  // -------------------------------------------------------------------------

  E.crearRecursosSantuario = function (densidad, cfg) {
    densidad = U.limitar(densidad || 1, 0.75, 3.2);
    cfg = cfg || M.config;
    var dFondo = E.densidadFondo(densidad);
    var dCerca = E.densidadCerca(densidad);
    var dArbol = Math.min(densidad, 1.45);
    var rnd = U.rng(0x5A17A);

    var estrellas = [];
    for (var i = 0; i < 104; i++) {
      estrellas.push({
        x: rnd(), y: 0.015 + Math.pow(rnd(), 1.1) * 0.42,
        r: 0.4 + Math.pow(rnd(), 2.6) * 1.35,
        a: 0.25 + rnd() * 0.6, fase: rnd() * DOS_PI,
        color: rnd() < 0.2 ? '#F5DCAC' : (rnd() < 0.5 ? '#DCE6FF' : '#F7F2E6')
      });
    }

    var mariposasLuz = [];
    for (var m = 0; m < 28; m++) {
      var col = rnd();
      mariposasLuz.push({
        x: 0.04 + rnd() * 0.92, y: 0.17 + rnd() * 0.48,
        radio: 8 + rnd() * 26, vel: 0.22 + rnd() * 0.46,
        fase: rnd() * DOS_PI, tam: 2.3 + rnd() * 4.4,
        aleteo: 5.5 + rnd() * 4.5, par: 0.25 + rnd() * 0.75,
        color: col < 0.56 ? 0 : (col < 0.8 ? 2 : 1),
        giro: (rnd() * 2 - 1) * 0.4
      });
    }

    var motas = [];
    for (var k = 0; k < 32; k++) {
      motas.push({
        x: 0.1 + rnd() * 0.8, fase: rnd() * DOS_PI,
        vel: 0.6 + rnd() * 0.8, rise: 120 + rnd() * 180,
        tam: 6 + rnd() * 13, brillo: 0.5 + rnd() * 0.5,
        color: rnd() < 0.6 ? 0 : 1
      });
    }

    var paletas = E.utilidades.paletasFlor;
    var cabezas = [
      E.utilidades.crearCabezuelaFlor(paletas[0], 0x5A01, dCerca),
      E.utilidades.crearCabezuelaFlor(paletas[1], 0x5A02, dCerca),
      E.utilidades.crearCabezuelaFlor(paletas[2], 0x5A03, dCerca),
      E.utilidades.crearCabezuelaFlor(paletas[3], 0x5A04, dCerca)
    ];

    var disenoArboles = [
      { x: 0.065, capa: 0, alto: 694, ancho: 236, base: 746, semilla: 0xA101, luz: 0.5, factor: 0.84 },
      { x: 0.19, capa: 1, alto: 548, ancho: 164, base: 706, semilla: 0xA102, luz: 0.44, factor: 0.52 },
      { x: 0.305, capa: 1, alto: 432, ancho: 132, base: 692, semilla: 0xA103, luz: 0.36, factor: 0.44 },
      { x: 0.695, capa: 1, alto: 452, ancho: 138, base: 692, semilla: 0xA104, luz: 0.38, factor: 0.46 },
      { x: 0.812, capa: 1, alto: 566, ancho: 170, base: 708, semilla: 0xA105, luz: 0.46, factor: 0.54 },
      { x: 0.936, capa: 0, alto: 708, ancho: 244, base: 748, semilla: 0xA106, luz: 0.52, factor: 0.86 }
    ];
    var arboles = [];
    for (var a = 0; a < disenoArboles.length; a++) {
      var d = disenoArboles[a];
      var sprite = crearOyamel(d.alto, d.ancho, d.semilla, d.luz, d.capa, dArbol);
      arboles.push({
        capa: d.capa, x: d.x, base: d.base, factor: d.factor,
        sprite: sprite
      });
    }

    var floresCercanas = [
      { relX: 0.085, y: 600, variante: 2, fase: 0.3, brillo: 0.3 },
      { relX: 0.215, y: 614, variante: 0, fase: 1.9, brillo: 0.25 },
      { relX: 0.345, y: 634, variante: 1, fase: 3.1, brillo: 0.28 },
      { relX: 0.655, y: 636, variante: 3, fase: 4.4, brillo: 0.3 },
      { relX: 0.79, y: 610, variante: 1, fase: 5.2, brillo: 0.26 },
      { relX: 0.915, y: 596, variante: 2, fase: 2.4, brillo: 0.32 }
    ];

    return {
      densidad: densidad,
      luces: [
        E.utilidades.crearLuz(246, 188, 96, 1),
        E.utilidades.crearLuz(250, 236, 208, 1),
        E.utilidades.crearLuz(232, 160, 70, 0.95)
      ],
      luna: crearLunaSantuario(dCerca),
      estrellas: estrellas,
      sierras: [
        crearSierraSantuario({
          base: 172, arm: [64, 30, 15, 7, 3.5], fase: 1.4,
          color: ['#3A3858', '#252946'], borde: 'rgba(255,208,140,0.40)',
          estrato: 'rgba(255,216,160,0.09)'
        }, dFondo),
        crearSierraSantuario({
          base: 128, arm: [44, 22, 12, 6, 3], fase: 3.6,
          color: ['#232B4A', '#131A33'], borde: 'rgba(246,196,120,0.28)',
          estrato: 'rgba(250,210,150,0.06)'
        }, dFondo)
      ],
      bosque: crearBosqueSantuario(dFondo),
      pastos: crearPastosSantuario(dFondo),
      arboles: arboles,
      floresCabezas: cabezas,
      floresCercanas: floresCercanas,
      mariposasLuz: mariposasLuz,
      motas: motas,
      vineta: crearVinetaSantuario()
    };
  };

  // -------------------------------------------------------------------------
  // Dibujo de la escena de llegada
  // -------------------------------------------------------------------------

  function dibujarFranja(ctx, sprite, y, ancho, desplazamiento) {
    var w = sprite.w;
    var off = -U.mod(desplazamiento, w);
    ctx.drawImage(sprite.lienzo, off, y, w, sprite.h);
    for (var x = off + w; x < ancho + 40; x += w) {
      ctx.drawImage(sprite.lienzo, x, y, w, sprite.h);
    }
  }

  function dibujarFlorCentral(ctx, rec, vista, tiempo, reducir, op) {
    var ancho = vista.ancho;
    var cx = ancho * (op.posicion || 0.5);
    var destinoY = (op.destinoY === undefined ? 384 : op.destinoY);
    var baseY = 676;
    var mov = reducir ? 0.35 : 1;
    var viento = Math.sin(tiempo * 0.62 + 0.7) * 5.4 * mov + Math.sin(tiempo * 1.4 + 2.1) * 1.4 * mov;
    var tipX = cx + viento;
    var tipY = destinoY + 8;
    var cpX = cx + viento * 0.24 + 10;
    var cpY = baseY - (baseY - tipY) * 0.5;
    var brillo = 0.72 + 0.08 * Math.sin(tiempo * 0.9);

    // Resplandor detrás de la flor
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    E.utilidades.dibujarLuz(ctx, rec.luces, 0, tipX, destinoY - 2, 186, 168, 0.36 * brillo);
    E.utilidades.dibujarLuz(ctx, rec.luces, 1, tipX, destinoY - 6, 92, 86, 0.2 * brillo);
    ctx.restore();

    // Tallo principal
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#244436';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.quadraticCurveTo(cpX, cpY, tipX, tipY + 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120,165,124,0.5)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(cx - 1, baseY);
    ctx.quadraticCurveTo(cpX - 1, cpY, tipX - 0.8, tipY + 2);
    ctx.stroke();

    // Hojas grandes a lo largo del tallo
    var posiciones = [0.13, 0.24, 0.35, 0.46, 0.57, 0.67, 0.77, 0.86];
    for (var i = 0; i < posiciones.length; i++) {
      var t = posiciones[i];
      var u = 1 - t;
      var px = u * u * cx + 2 * u * t * cpX + t * t * tipX;
      var py = u * u * baseY + 2 * u * t * cpY + t * t * (tipY + 2);
      var lado = i % 2 === 0 ? -1 : 1;
      var large = (34 - i * 2.1) * (0.92 + 0.16 * Math.sin(i * 1.9 + 0.3));
      var anchoH = large * 0.34;
      var ang = lado * (0.86 + 0.12 * Math.sin(tiempo * 0.55 + i * 0.9 + 0.2)) - 0.34;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang + (lado < 0 ? Math.PI : 0));
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(large * 0.42, -anchoH, large, 0);
      ctx.quadraticCurveTo(large * 0.42, anchoH, 0, 0);
      ctx.closePath();
      var hg = ctx.createLinearGradient(0, 0, large, 0);
      hg.addColorStop(0, '#1B362A');
      hg.addColorStop(1, '#2F5A44');
      ctx.fillStyle = hg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(244,204,126,0.22)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(1, 0);
      ctx.lineTo(large - 1.5, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Cabezuela principal (algo mayor que las del vuelo)
    var sprite = rec.floresCabezas[0];
    var escala = 1.5;
    var balanceo = viento * 0.015 + Math.sin(tiempo * 1.6 + 0.5) * 0.02 * mov;
    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.rotate(balanceo);
    ctx.drawImage(sprite.lienzo, sprite.x0 * escala, sprite.y0 * escala, sprite.w * escala, sprite.h * escala);
    ctx.restore();

    // Destello central que respira
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var pulso = 0.5 + 0.5 * Math.sin(tiempo * 1.5);
    E.utilidades.dibujarLuz(ctx, rec.luces, 1, tipX, destinoY - 3, 34 + 4 * pulso, 30 + 3 * pulso, 0.2 + 0.1 * pulso);
    // Pétalos de luz muy tenues alrededor
    ctx.globalAlpha = 0.14 + 0.07 * pulso;
    ctx.strokeStyle = '#F0D58A';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(tipX, destinoY - 2, 66 + 3 * pulso, 51 + 2 * pulso, 0, 0, DOS_PI);
    ctx.stroke();
    ctx.restore();
  }

  function dibujarMariposasLuz(ctx, rec, vista, tiempo, pan, reducir) {
    var ancho = vista.ancho;
    var mf = reducir ? 0.24 : 1;
    var i, m, px, py;
    // Halos
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < rec.mariposasLuz.length; i++) {
      m = rec.mariposasLuz[i];
      px = m.x * ancho - pan * m.par + Math.cos(tiempo * m.vel * mf + m.fase) * m.radio * mf;
      py = m.y * 720 + Math.sin(tiempo * m.vel * 1.3 * mf + m.fase * 1.7) * m.radio * 0.5 * mf;
      E.utilidades.dibujarLuz(ctx, rec.luces, m.color, px, py, m.tam * 3.6, m.tam * 3.6, 0.3);
    }
    ctx.restore();

    // Alas en miniatura
    for (i = 0; i < rec.mariposasLuz.length; i++) {
      m = rec.mariposasLuz[i];
      px = m.x * ancho - pan * m.par + Math.cos(tiempo * m.vel * mf + m.fase) * m.radio * mf;
      py = m.y * 720 + Math.sin(tiempo * m.vel * 1.3 * mf + m.fase * 1.7) * m.radio * 0.5 * mf;
      var aleteo = reducir ? 0.62 : 0.32 + 0.68 * Math.abs(Math.sin(tiempo * m.aleteo + m.fase));
      var tam = m.tam;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(m.giro + Math.sin(tiempo * 0.6 + m.fase) * 0.25);
      ctx.scale(1, aleteo);
      ctx.fillStyle = m.color === 1 ? '#F5E7C6' : (m.color === 2 ? '#EFC36A' : '#E8A23C');
      ctx.strokeStyle = 'rgba(16,9,5,0.6)';
      ctx.lineWidth = 0.7;
      for (var lado = -1; lado <= 1; lado += 2) {
        ctx.beginPath();
        ctx.moveTo(0, -tam * 0.25);
        ctx.bezierCurveTo(lado * tam * 1.15, -tam * 1.25, lado * tam * 1.55, -tam * 0.18, lado * tam * 0.42, tam * 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(lado * tam * 0.36, tam * 0.42, tam * 0.34, tam * 0.26, lado * 0.45, 0, DOS_PI);
        ctx.fill();
      }
      if (tam > 4.4) {
        ctx.fillStyle = 'rgba(250,242,224,0.85)';
        ctx.beginPath(); ctx.arc(-tam * 0.95, -tam * 0.5, tam * 0.13, 0, DOS_PI); ctx.fill();
        ctx.beginPath(); ctx.arc(tam * 0.95, -tam * 0.5, tam * 0.13, 0, DOS_PI); ctx.fill();
      }
      ctx.fillStyle = '#1A120D';
      ctx.beginPath(); ctx.ellipse(0, tam * 0.08, tam * 0.14, tam * 0.55, 0, 0, DOS_PI); ctx.fill();
      ctx.restore();
    }
  }

  function dibujarMotas(ctx, rec, vista, tiempo, pan, reducir) {
    var ancho = vista.ancho;
    var i, m, ciclo, x, y;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < rec.motas.length; i++) {
      m = rec.motas[i];
      ciclo = U.mod(tiempo * (reducir ? 0.016 : 0.032) * m.vel + m.fase, 1);
      x = m.x * ancho - pan * 0.35 + Math.sin(ciclo * 7.5 + m.fase * 2.6 + tiempo * 0.35) * (13 + ciclo * 23);
      y = 660 - ciclo * (230 + m.rise * 0.6);
      var a = Math.sin(ciclo * Math.PI) * (0.3 + 0.26 * m.brillo);
      E.utilidades.dibujarLuz(ctx, rec.luces, m.color, x, y, m.tam, m.tam, a);
    }
    ctx.restore();
  }

  /**
   * Dibuja la escena completa del santuario.
   * avance: 0..1 dentro de la llegada (controla el paneo y la intensidad).
   * op: { reducir, posicion, destinoY, desplazamiento }
   */
  E.dibujarSantuario = function (ctx, rec, vista, tiempo, avance, op) {
    op = op || {};
    var ancho = vista.ancho;
    var reducir = !!op.reducir;
    var pan = U.limitar(avance, 0, 1.15) * (op.desplazamiento === undefined ? 120 : op.desplazamiento);
    var t = tiempo;
    var i, a, arbol, tinte;

    // Cielo del amanecer
    var cielo = ctx.createLinearGradient(0, 0, 0, 720);
    cielo.addColorStop(0, '#060A16');
    cielo.addColorStop(0.26, '#0E1730');
    cielo.addColorStop(0.5, '#242846');
    cielo.addColorStop(0.65, '#57414E');
    cielo.addColorStop(0.76, '#966A4A');
    cielo.addColorStop(0.86, '#3A2A2E');
    cielo.addColorStop(1, '#090C13');
    ctx.fillStyle = cielo;
    ctx.fillRect(0, 0, ancho, 720);

    // Estrellas
    ctx.save();
    for (i = 0; i < rec.estrellas.length; i++) {
      var e = rec.estrellas[i];
      var ea = e.a * (reducir ? 0.8 : 0.62 + 0.38 * Math.sin(t * 1.1 + e.fase));
      ctx.globalAlpha = U.limitar(ea * (1 - e.y * 1.55), 0, 1);
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(e.x * ancho, e.y * 720, e.r, 0, DOS_PI);
      ctx.fill();
    }
    ctx.restore();

    // Luna y resplandor cálido
    var cxLuna = ancho * 0.5 - pan * 0.16;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    E.utilidades.dibujarLuz(ctx, rec.luces, 0, cxLuna, 256, Math.max(340, ancho * 0.38), 300, 0.52);
    var horizonte = ctx.createRadialGradient(ancho * 0.5 - pan * 0.1, 478, 20, ancho * 0.5 - pan * 0.1, 478, Math.max(280, ancho * 0.52));
    horizonte.addColorStop(0, 'rgba(250,188,102,0.34)');
    horizonte.addColorStop(0.45, 'rgba(232,150,80,0.15)');
    horizonte.addColorStop(1, 'rgba(200,120,70,0)');
    ctx.fillStyle = horizonte;
    ctx.fillRect(0, 140, ancho, 500);
    ctx.restore();

    ctx.save();
    ctx.drawImage(rec.luna.lienzo, cxLuna - 100, 256 - 100, 200, 200);
    ctx.restore();

    // Sierras lejanas
    dibujarFranja(ctx, rec.sierras[0], 280, ancho, pan * 0.14 + 70);
    dibujarFranja(ctx, rec.sierras[1], 280, ancho, pan * 0.24 + 20);

    // Bruma entre montañas y bosque
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    E.utilidades.dibujarLuz(ctx, rec.luces, 1, ancho * 0.36, 470, ancho * 0.62, 58, 0.19);
    E.utilidades.dibujarLuz(ctx, rec.luces, 0, ancho * 0.66, 486, ancho * 0.55, 52, 0.14);
    ctx.restore();

    // Bosque de oyameles con colonias de monarcas
    dibujarFranja(ctx, rec.bosque, 346, ancho, pan * 0.48 + 30);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var luzBosque = ctx.createLinearGradient(0, 430, 0, 650);
    luzBosque.addColorStop(0, 'rgba(246,186,98,0.13)');
    luzBosque.addColorStop(0.6, 'rgba(240,165,78,0.05)');
    luzBosque.addColorStop(1, 'rgba(240,165,78,0)');
    ctx.fillStyle = luzBosque;
    ctx.fillRect(0, 430, ancho, 230);
    ctx.restore();

    // Oyameles interiores (detrás del claro)
    for (i = 0; i < rec.arboles.length; i++) {
      a = rec.arboles[i];
      if (a.capa !== 1) continue;
      arbol = a.sprite;
      var x1 = a.x * ancho - pan * a.factor;
      ctx.drawImage(arbol.lienzo, x1 + arbol.x0, a.base + arbol.y0, arbol.w, arbol.h);
    }

    // Colinas y claro
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 720);
    ctx.lineTo(0, 590);
    ctx.bezierCurveTo(ancho * 0.2, 616, ancho * 0.36, 648, ancho * 0.5, 648);
    ctx.bezierCurveTo(ancho * 0.64, 648, ancho * 0.8, 612, ancho, 586);
    ctx.lineTo(ancho, 720);
    ctx.closePath();
    var colinaLejos = ctx.createLinearGradient(0, 586, 0, 720);
    colinaLejos.addColorStop(0, '#172A30');
    colinaLejos.addColorStop(0.3, '#0C171E');
    colinaLejos.addColorStop(1, '#060A0F');
    ctx.fillStyle = colinaLejos;
    ctx.fill();
    ctx.strokeStyle = 'rgba(246,196,116,0.20)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, 590);
    ctx.bezierCurveTo(ancho * 0.2, 616, ancho * 0.36, 648, ancho * 0.5, 648);
    ctx.bezierCurveTo(ancho * 0.64, 648, ancho * 0.8, 612, ancho, 586);
    ctx.stroke();
    ctx.restore();

    // Oyameles cercanos que enmarcan la escena
    for (i = 0; i < rec.arboles.length; i++) {
      a = rec.arboles[i];
      if (a.capa !== 0) continue;
      arbol = a.sprite;
      var x0 = a.x * ancho - pan * a.factor;
      ctx.drawImage(arbol.lienzo, x0 + arbol.x0, a.base + arbol.y0, arbol.w, arbol.h);
    }

    // Pastos cercanos
    dibujarFranja(ctx, rec.pastos, 720 - rec.pastos.h, ancho, pan * 1.05 + 140);

    // Flores del claro
    for (i = 0; i < rec.floresCercanas.length; i++) {
      var fc = rec.floresCercanas[i];
      var sfx = fc.relX * ancho - pan * 0.55;
      if (sfx < -80 || sfx > ancho + 80) continue;
      var florTemp = {
        x: sfx, y: fc.y, variante: fc.variante, fase: fc.fase + 0.7,
        brillo: fc.brillo
      };
      E.utilidades.dibujarFlor(ctx, rec, florTemp, sfx, t, false, reducir);
    }

    // Flor central donde desciende la mariposa
    var opFlor = {
      posicion: op.posicion === undefined ? 0.5 : op.posicion,
      destinoY: op.destinoY === undefined ? 384 : op.destinoY
    };
    // Compañeras de la flor central, un poco más atrás
    var cxCentral = ancho * opFlor.posicion;
    var comp1 = { x: cxCentral - 54, y: opFlor.destinoY + 48, variante: 1, fase: 2.2, brillo: 0.32 };
    var comp2 = { x: cxCentral + 58, y: opFlor.destinoY + 62, variante: 3, fase: 4.1, brillo: 0.3 };
    if (cxCentral - 54 > -70) E.utilidades.dibujarFlor(ctx, rec, comp1, comp1.x, t, false, reducir);
    if (cxCentral + 58 < ancho + 70) E.utilidades.dibujarFlor(ctx, rec, comp2, comp2.x, t, false, reducir);

    dibujarFlorCentral(ctx, rec, vista, t, reducir, opFlor);

    // Luciérnagas, polen y mariposas luminosas
    dibujarMotas(ctx, rec, vista, t, pan, reducir);
    dibujarMariposasLuz(ctx, rec, vista, t, pan, reducir);

    // Viñeta
    ctx.save();
    ctx.drawImage(rec.vineta, 0, 0, ancho, 720);
    ctx.restore();
  };
})(typeof window !== 'undefined' ? window : globalThis);
