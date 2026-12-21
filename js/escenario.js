/*
 * MONARCA — El último horizonte
 * A DATHERX ORIGINAL EXPERIENCE
 * Licencia: GPL-3.0-or-later.
 *
 * escenario.js — arte procedural en Canvas 2D para el vuelo: cielo nocturno,
 * luna, estrellas, sierras y bosques de papel recortado, niebla, suelo,
 * flores de algodoncillo y corrientes térmicas. Todo se dibuja y pre-renderiza
 * localmente; no se carga ninguna imagen, fuente ni script externo.
 */
(function (global) {
  'use strict';

  var M = global.Monarca = global.Monarca || {};
  var U = M.nucleo;
  var E = M.escenario = {};
  var DOS_PI = Math.PI * 2;

  var PAL = {
    cieloAlto: '#050811',
    cieloMedio: '#0A1326',
    cieloBajo: '#162342',
    horizonte: '#27385E',
    sierraLejos: ['#273A60', '#131E38'],
    sierraMedio: ['#182747', '#0C1529'],
    sierraCerca: ['#0F1B31', '#070D1A'],
    bosqueLejos: ['#102236', '#0A1626'],
    bosqueCerca: ['#091725', '#050E17'],
    suelo: ['#1B2534', '#0C1017', '#06080C'],
    pasto: ['#060C11', '#0B171B', '#102221'],
    tallo: '#254234',
    talloMedio: '#3A6249',
    hoja: '#1D3B2E',
    hojaLuz: '#3C6450',
    ambar: '#E6B450'
  };

  function crearLienzo(lw, lh, densidad) {
    var c = document.createElement('canvas');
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

  function dibujarLuz(ctx, luces, indice, cx, cy, radioX, radioY, alpha) {
    if (alpha <= 0.001 || !luces || !luces[indice]) return;
    ctx.globalAlpha = U.limitar(alpha, 0, 1);
    ctx.drawImage(luces[indice], cx - radioX, cy - radioY, radioX * 2, radioY * 2);
  }

  function trazarPoligono(g, puntos, color) {
    g.beginPath();
    g.moveTo(puntos[0][0], puntos[0][1]);
    for (var i = 1; i < puntos.length; i++) g.lineTo(puntos[i][0], puntos[i][1]);
    g.closePath();
    g.fillStyle = color;
    g.fill();
  }

  // -------------------------------------------------------------------------
  // Luces, luna, estrellas
  // -------------------------------------------------------------------------

  function crearLuz(r, g, b, fuerza) {
    var c = crearLienzo(192, 192, 1);
    var ctx = c.getContext('2d');
    var grd = ctx.createRadialGradient(96, 96, 0, 96, 96, 94);
    grd.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',' + (0.95 * fuerza) + ')');
    grd.addColorStop(0.18, 'rgba(' + r + ',' + g + ',' + b + ',' + (0.52 * fuerza) + ')');
    grd.addColorStop(0.46, 'rgba(' + r + ',' + g + ',' + b + ',' + (0.16 * fuerza) + ')');
    grd.addColorStop(0.76, 'rgba(' + r + ',' + g + ',' + b + ',' + (0.035 * fuerza) + ')');
    grd.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 192, 192);
    return c;
  }

  function crearLuna(densidad) {
    return crearSprite({ x0: 0, y0: 0, w: 380, h: 380 }, Math.min(densidad, 2.2) * 0.72, function (g) {
      var cx = 190, cy = 190, r = 44;
      // Halo atmosférico
      var halo = g.createRadialGradient(cx, cy, r * 0.4, cx, cy, 184);
      halo.addColorStop(0, 'rgba(214,224,245,0.34)');
      halo.addColorStop(0.22, 'rgba(164,186,228,0.18)');
      halo.addColorStop(0.55, 'rgba(96,124,182,0.065)');
      halo.addColorStop(1, 'rgba(60,84,140,0)');
      g.fillStyle = halo;
      g.fillRect(0, 0, 380, 380);

      // Disco lunar con luz superior izquierda
      g.save();
      g.beginPath();
      g.arc(cx, cy, r, 0, DOS_PI);
      g.clip();
      var disco = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      disco.addColorStop(0, '#FBF4E4');
      disco.addColorStop(0.42, '#EFE2C8');
      disco.addColorStop(0.8, '#CDBB9A');
      disco.addColorStop(1, '#B29F80');
      g.fillStyle = disco;
      g.fillRect(cx - r, cy - r, r * 2, r * 2);
      // Mares y cráteres muy tenues
      g.fillStyle = 'rgba(126,112,92,0.20)';
      g.beginPath(); g.ellipse(cx - 12, cy - 12, 17, 12, -0.4, 0, DOS_PI); g.fill();
      g.fillStyle = 'rgba(120,106,88,0.16)';
      g.beginPath(); g.ellipse(cx + 14, cy + 8, 13, 17, 0.3, 0, DOS_PI); g.fill();
      g.fillStyle = 'rgba(120,106,88,0.13)';
      g.beginPath(); g.ellipse(cx - 5, cy + 20, 9, 6, 0.1, 0, DOS_PI); g.fill();
      g.fillStyle = 'rgba(255,250,235,0.22)';
      g.beginPath(); g.ellipse(cx - 17, cy - 19, 14, 10, -0.5, 0, DOS_PI); g.fill();
      // Sombra creciente en el borde inferior derecho
      var sombra = g.createRadialGradient(cx - 14, cy - 16, r * 0.3, cx + 6, cy + 8, r * 1.3);
      sombra.addColorStop(0, 'rgba(8,12,26,0)');
      sombra.addColorStop(0.72, 'rgba(8,12,26,0)');
      sombra.addColorStop(1, 'rgba(8,12,26,0.46)');
      g.fillStyle = sombra;
      g.fillRect(cx - r, cy - r, r * 2, r * 2);
      g.restore();

      // Borde iluminado
      g.strokeStyle = 'rgba(255,248,230,0.42)';
      g.lineWidth = 1.1;
      g.beginPath();
      g.arc(cx, cy, r - 0.7, Math.PI * 0.82, Math.PI * 1.72);
      g.stroke();
    });
  }

  function crearEstrellas(densidad) {
    var W = 1280, H = 560;
    var rnd = U.rng(0x45A7E1);
    var colores = ['#F6F1E4', '#D5E2FA', '#F3D9A4', '#C9D6EF', '#FFFFFF'];
    var s = crearSprite({ x0: 0, y0: 0, w: W, h: H }, densidad, function (g) {
      // Vía láctea muy tenue
      var via = g.createLinearGradient(200, 0, 1040, 500);
      via.addColorStop(0, 'rgba(120,150,210,0)');
      via.addColorStop(0.45, 'rgba(130,160,215,0.052)');
      via.addColorStop(0.62, 'rgba(190,190,220,0.035)');
      via.addColorStop(1, 'rgba(110,140,200,0)');
      g.fillStyle = via;
      g.beginPath();
      g.moveTo(90, 0); g.quadraticCurveTo(520, 150, 1180, 520);
      g.lineTo(1280, 520); g.quadraticCurveTo(680, 120, 400, 0);
      g.closePath();
      g.fill();

      for (var i = 0; i < 210; i++) {
        var x = rnd() * W;
        var y = 6 + Math.pow(rnd(), 1.25) * 470;
        var r = 0.35 + Math.pow(rnd(), 2.8) * 1.5;
        var a = 0.22 + rnd() * 0.68;
        g.globalAlpha = a;
        g.fillStyle = U.elegir(rnd, colores);
        g.beginPath();
        g.arc(x, y, r, 0, DOS_PI);
        g.fill();
        if (r > 1.25) {
          g.globalAlpha = a * 0.35;
          g.fillRect(x - r * 3.4, y - 0.3, r * 6.8, 0.6);
          g.fillRect(x - 0.3, y - r * 3.4, 0.6, r * 6.8);
        }
      }
      g.globalAlpha = 1;
      // Polvo de estrellas casi imperceptible
      for (var j = 0; j < 260; j++) {
        g.globalAlpha = 0.12 + rnd() * 0.25;
        g.fillStyle = '#DCE6F8';
        g.fillRect(rnd() * W, rnd() * 520, 0.7, 0.7);
      }
      g.globalAlpha = 1;
    });
    s.estrellasVivas = [];
    for (var k = 0; k < 14; k++) {
      s.estrellasVivas.push({
        x: rnd(), y: 0.05 + rnd() * 0.58,
        tam: 1.1 + rnd() * 1.1, ritmo: 0.7 + rnd() * 1.6, fase: rnd() * DOS_PI,
        color: k % 4 === 0 ? '#F5D9A0' : '#EAF0FF'
      });
    }
    return s;
  }

  // -------------------------------------------------------------------------
  // Sierras de papel recortado (tiles periódicos)
  // -------------------------------------------------------------------------

  function crearSierra(perfil, densidad) {
    var W = 1400, H = 380;
    return crearSprite({ x0: 0, y0: 0, w: W, h: H }, densidad, function (g) {
      function altura(x) {
        var u = x / W * DOS_PI;
        var h = perfil.arm[0] * Math.sin(u + perfil.fase) +
          perfil.arm[1] * Math.sin(u * 2 + perfil.fase * 1.7) +
          perfil.arm[2] * Math.sin(u * 3 + perfil.fase * 2.3) +
          perfil.arm[3] * Math.sin(u * 5 + perfil.fase * 0.6) +
          perfil.arm[4] * Math.sin(u * 8 + perfil.fase * 1.3);
        return perfil.base + h;
      }
      function trazarCresta(desfase, paso) {
        g.beginPath();
        for (var x = 0; x <= W + paso; x += paso) {
          var xx = Math.min(x, W);
          var y = H - altura(xx) + desfase;
          if (x === 0) g.moveTo(xx, y);
          else g.lineTo(xx, y);
        }
      }

      // Sombra proyectada de la capa (papel sobre papel)
      g.save();
      g.translate(0, 6);
      trazarCresta(0, 8);
      g.lineTo(W, H); g.lineTo(0, H); g.closePath();
      g.fillStyle = 'rgba(2,4,9,0.42)';
      g.fill();
      g.restore();

      // Cuerpo principal
      trazarCresta(0, 8);
      g.lineTo(W, H); g.lineTo(0, H); g.closePath();
      var grd = g.createLinearGradient(0, 20, 0, H);
      grd.addColorStop(0, perfil.color[0]);
      grd.addColorStop(0.6, perfil.color[1]);
      grd.addColorStop(1, perfil.color[1]);
      g.fillStyle = grd;
      g.fill();

      // Estrato interior de papel
      trazarCresta(24, 12);
      g.strokeStyle = perfil.estrato;
      g.lineWidth = 1.3;
      g.stroke();
      trazarCresta(52, 16);
      g.strokeStyle = perfil.estratoSuave;
      g.lineWidth = 1;
      g.stroke();

      // Borde recortado iluminado
      trazarCresta(0, 6);
      g.strokeStyle = perfil.borde;
      g.lineWidth = 1.5;
      g.lineJoin = 'round';
      g.stroke();
    });
  }

  // -------------------------------------------------------------------------
  // Bosques de oyameles (abetos) en silueta recortada
  // -------------------------------------------------------------------------

  function dibujarAbeto(g, x, baseY, alto, ancho, colores, rnd, luzExtra) {
    var grad = g.createLinearGradient(x - ancho * 0.5, baseY - alto, x + ancho * 0.55, baseY);
    grad.addColorStop(0, colores[0]);
    grad.addColorStop(1, colores[1]);
    g.fillStyle = grad;

    // Tronco
    g.fillRect(x - ancho * 0.055, baseY - alto * 0.16, ancho * 0.11, alto * 0.17);

    var niveles = 6;
    for (var i = 0; i < niveles; i++) {
      var t = i / (niveles - 1);
      var cy = baseY - alto * (0.07 + 0.69 * t);
      var media = ancho * (1 - 0.78 * t) * 0.5 * (0.92 + rnd() * 0.16);
      var altoNivel = alto * (0.25 - 0.022 * i);
      var jx = (rnd() * 2 - 1) * ancho * 0.035;

      g.beginPath();
      g.moveTo(x + jx, cy - altoNivel);
      g.quadraticCurveTo(x + jx - media * 0.42, cy - altoNivel * 0.35, x - media, cy + rnd() * 3);
      g.quadraticCurveTo(x - media * 0.4, cy + altoNivel * 0.26, x + jx, cy + altoNivel * 0.44 + rnd() * 2.5);
      g.quadraticCurveTo(x + media * 0.4, cy + altoNivel * 0.26, x + media, cy + rnd() * 3);
      g.quadraticCurveTo(x + jx + media * 0.42, cy - altoNivel * 0.35, x + jx, cy - altoNivel);
      g.closePath();
      g.fill();

      // Filo de luz en el lado izquierdo de cada piso
      if (luzExtra > 0) {
        g.beginPath();
        g.moveTo(x + jx, cy - altoNivel);
        g.quadraticCurveTo(x + jx - media * 0.42, cy - altoNivel * 0.35, x - media, cy + 1.5);
        g.strokeStyle = luzExtra > 0.16 ? 'rgba(214,196,158,0.16)' : 'rgba(150,190,200,0.10)';
        g.lineWidth = 1.05;
        g.stroke();
      }
    }
  }

  function crearBosque(perfil, densidad) {
    var W = 1400, H = 350;
    var rnd = U.rng(perfil.semilla);
    return crearSprite({ x0: 0, y0: 0, w: W, h: H }, densidad, function (g) {
      // Banda de tierra del bosque
      var banda = g.createLinearGradient(0, H - 34, 0, H);
      banda.addColorStop(0, perfil.colores[1]);
      banda.addColorStop(1, '#04090F');
      g.fillStyle = banda;
      g.fillRect(0, H - 32, W, 32);

      for (var i = 0; i < perfil.cantidad; i++) {
        var x = 30 + (i + rnd() * 0.6) * ((W - 60) / perfil.cantidad);
        var alto = U.entre(rnd, perfil.altoMin, perfil.altoMax);
        // Árboles más altos hacia el centro de cada grupo
        alto *= 0.82 + 0.32 * Math.abs(Math.sin(i * 0.73 + perfil.semilla));
        var ancho = alto * U.entre(rnd, 0.42, 0.6);
        var baseY = H - 6 - rnd() * 7;
        var col = rnd() < 0.35 ? perfil.colores : [perfil.colores[0], perfil.colores[1]];
        dibujarAbeto(g, x, baseY, alto, ancho, col, rnd, rnd() < 0.3 ? perfil.luz : 0);
      }
    });
  }

  // -------------------------------------------------------------------------
  // Suelo, pastos frontales, niebla, texturas
  // -------------------------------------------------------------------------

  function crearSuelo(densidad) {
    var W = 1280, H = 110;
    var rnd = U.rng(0x50E10);
    return crearSprite({ x0: 0, y0: 0, w: W, h: H }, densidad, function (g) {
      function borde(x) {
        var u = x / W * DOS_PI;
        return 5 + Math.sin(u * 3 + 0.4) * 2.0 + Math.sin(u * 7 + 1.7) * 1.2 + Math.sin(u * 13 + 0.2) * 0.6;
      }
      g.beginPath();
      g.moveTo(0, H);
      for (var x = 0; x <= W; x += 10) g.lineTo(x, borde(x));
      g.lineTo(W, H);
      g.closePath();
      var grd = g.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, PAL.suelo[0]);
      grd.addColorStop(0.28, '#101621');
      grd.addColorStop(0.62, PAL.suelo[1]);
      grd.addColorStop(1, PAL.suelo[2]);
      g.fillStyle = grd;
      g.fill();

      // Estratos de tierra recortada
      function capa(desfase, color, amplitud, frecuencia, fase) {
        g.beginPath();
        g.moveTo(0, H);
        for (var xx = 0; xx <= W; xx += 16) {
          var u = xx / W * DOS_PI;
          g.lineTo(xx, desfase + Math.sin(u * frecuencia + fase) * amplitud + Math.sin(u * (frecuencia * 2.3) + fase) * amplitud * 0.35);
        }
        g.lineTo(W, H);
        g.closePath();
        g.fillStyle = color;
        g.fill();
      }
      capa(28, 'rgba(8,11,16,0.55)', 4.2, 2, 0.6);
      capa(46, 'rgba(5,7,10,0.55)', 5.0, 3, 2.1);
      capa(72, 'rgba(3,4,6,0.62)', 3.4, 2, 4.0);

      // Musgo y tierra iluminada
      capa(19, 'rgba(28,44,38,0.42)', 3.0, 4, 1.2);
      capa(14, 'rgba(38,58,46,0.26)', 2.2, 6, 0.2);

      // Borde superior con luz
      g.beginPath();
      for (var xb = 0; xb <= W; xb += 8) {
        var yb = borde(xb);
        if (xb === 0) g.moveTo(xb, yb); else g.lineTo(xb, yb);
      }
      g.strokeStyle = 'rgba(190,204,224,0.18)';
      g.lineWidth = 1.25;
      g.stroke();

      // Piedras y matas de pasto en el borde
      for (var i = 0; i < 90; i++) {
        var px = rnd() * W;
        var py = borde(px) + 1.5 + rnd() * 3;
        var alto = 4 + rnd() * 11;
        g.strokeStyle = rnd() < 0.5 ? 'rgba(10,16,20,0.92)' : 'rgba(22,36,34,0.85)';
        g.lineWidth = 1.1;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(px, py + 2);
        g.quadraticCurveTo(px + (rnd() * 2 - 1) * 3, py - alto * 0.5, px + (rnd() * 2 - 1) * 5, py - alto);
        g.stroke();
      }
      for (var k = 0; k < 22; k++) {
        var sx = rnd() * W, sy = borde(sx) + 8 + rnd() * 26;
        g.fillStyle = 'rgba(70,82,98,0.18)';
        g.beginPath();
        g.ellipse(sx, sy, 3 + rnd() * 4.5, 1.6 + rnd() * 2, rnd() * 0.6, 0, DOS_PI);
        g.fill();
      }
    });
  }

  function crearPastos(densidad) {
    var W = 1280, H = 170;
    var rnd = U.rng(0x9A570);
    return crearSprite({ x0: 0, y0: 0, w: W, h: H }, densidad, function (g) {
      var base = H;
      // Matas densas de pasto oscuro
      for (var i = 0; i < 54; i++) {
        var x0 = 12 + (i + rnd() * 0.85) * ((W - 24) / 54);
        var alto = U.entre(rnd, 44, 132);
        var hojas = 5 + Math.floor(rnd() * 5);
        var tono = U.elegir(rnd, PAL.pasto);
        for (var h = 0; h < hojas; h++) {
          var desv = (rnd() * 2 - 1) * 20;
          var xm = x0 + desv * 0.35 + (rnd() * 2 - 1) * 8;
          var xt = x0 + desv * 1.25 + (rnd() * 2 - 1) * 10;
          var yt = base - alto * (0.45 + rnd() * 0.55);
          g.beginPath();
          g.moveTo(x0 + (rnd() * 2 - 1) * 4, base + 2);
          g.quadraticCurveTo(xm, base - alto * 0.55, xt, yt);
          g.quadraticCurveTo(xm + (rnd() * 2 - 1) * 3, base - alto * 0.38, x0 + 2, base + 2);
          g.closePath();
          g.fillStyle = tono;
          g.fill();
          if (rnd() < 0.28) {
            g.strokeStyle = 'rgba(180,150,90,0.12)';
            g.lineWidth = 0.9;
            g.beginPath();
            g.moveTo(x0, base - 6);
            g.quadraticCurveTo(xm, base - alto * 0.55, xt, yt);
            g.stroke();
          }
        }
      }
      // Hojas anchas de algodoncillo en primer plano
      for (var l = 0; l < 12; l++) {
        var lx = rnd() * W, ly = base - 22 - rnd() * 46;
        var ll = 26 + rnd() * 28;
        g.save();
        g.translate(lx, ly);
        g.rotate(-0.7 + rnd() * 1.4);
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(ll * 0.45, -ll * 0.30, ll, 0);
        g.quadraticCurveTo(ll * 0.45, ll * 0.30, 0, 0);
        g.closePath();
        g.fillStyle = rnd() < 0.5 ? '#091417' : '#0C1B1D';
        g.fill();
        g.strokeStyle = 'rgba(150,180,160,0.09)';
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(0, 0); g.lineTo(ll, 0); g.stroke();
        g.restore();
      }
    });
  }

  function crearNiebla(densidad) {
    var rnd = U.rng(0xF06);
    return crearSprite({ x0: 0, y0: 0, w: 640, h: 190 }, densidad, function (g) {
      for (var i = 0; i < 9; i++) {
        var x = 50 + rnd() * 540, y = 82 + rnd() * 36;
        var rx = 95 + rnd() * 140, ry = 20 + rnd() * 26;
        g.save();
        g.translate(x, y);
        g.scale(1, ry / rx);
        var grd = g.createRadialGradient(0, 0, 0, 0, 0, rx);
        grd.addColorStop(0, 'rgba(176,194,224,0.11)');
        grd.addColorStop(0.5, 'rgba(156,178,214,0.055)');
        grd.addColorStop(1, 'rgba(140,164,204,0)');
        g.fillStyle = grd;
        g.beginPath(); g.arc(0, 0, rx, 0, DOS_PI); g.fill();
        g.restore();
      }
    });
  }

  function crearGrano() {
    var tam = 128;
    var c = crearLienzo(tam, tam, 1);
    var g = c.getContext('2d');
    var rnd = U.rng(0xA4A1);
    for (var i = 0; i < 980; i++) {
      var v = rnd();
      g.fillStyle = v < 0.55 ? 'rgba(255,255,255,' + (0.02 + rnd() * 0.055) + ')' : 'rgba(0,0,0,' + (0.03 + rnd() * 0.07) + ')';
      g.fillRect(Math.floor(rnd() * tam), Math.floor(rnd() * tam), rnd() < 0.85 ? 1 : 2, 1);
    }
    return c;
  }

  function crearVineta() {
    var c = crearLienzo(320, 180, 1);
    var g = c.getContext('2d');
    var grd = g.createRadialGradient(160, 88, 42, 160, 90, 188);
    grd.addColorStop(0, 'rgba(3,5,9,0)');
    grd.addColorStop(0.55, 'rgba(3,5,9,0.07)');
    grd.addColorStop(0.82, 'rgba(2,4,8,0.36)');
    grd.addColorStop(1, 'rgba(1,2,5,0.82)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 320, 180);
    // Oscurecimiento inferior para dar peso a la composición
    var inf = g.createLinearGradient(0, 120, 0, 180);
    inf.addColorStop(0, 'rgba(2,4,8,0)');
    inf.addColorStop(1, 'rgba(2,4,8,0.42)');
    g.fillStyle = inf;
    g.fillRect(0, 120, 320, 60);
    return c;
  }

  // -------------------------------------------------------------------------
  // Flores de algodoncillo (cabezuelas pre-renderizadas, tallos en vivo)
  // -------------------------------------------------------------------------

  var FLORES = [
    { petalo: '#F2E8D6', petalo2: '#D8C8AE', luz: '#FFF8EA', centro: '#D9A93B', centroLuz: '#FFE7A8', capullo: '#E7DAC2' },
    { petalo: '#E7BDC4', petalo2: '#C997A2', luz: '#FAE3E6', centro: '#E6B450', centroLuz: '#FFE9B0', capullo: '#DBAEB6' },
    { petalo: '#EFB053', petalo2: '#C9872A', luz: '#FFD58A', centro: '#F8E2AE', centroLuz: '#FFF4D8', capullo: '#D99B42' },
    { petalo: '#F1CC6C', petalo2: '#D1A33F', luz: '#FFF0B8', centro: '#8B531A', centroLuz: '#E8B450', capullo: '#E2BD5E' }
  ];

  function crearCabezuelaFlor(paleta, semilla, densidad) {
    var rnd = U.rng(semilla);
    return crearSprite({ x0: -54, y0: -58, w: 108, h: 108 }, densidad, function (g) {
      // Pedúnculos desde el punto de unión
      var attachX = 0, attachY = 36;
      var flores = [
        [-33, -6], [-27, -21], [-16, -31], [-3, -36], [11, -34], [24, -26], [35, -13],
        [-20, -5], [-7, -15], [7, -18], [21, -7], [10, 3], [-7, 5], [30, 3],
        [-36, 8], [19, 15]
      ];
      var i;
      g.lineCap = 'round';
      // Tallitos
      for (i = 0; i < flores.length; i++) {
        var fx = flores[i][0] + (rnd() - 0.5) * 2.4;
        var fy = flores[i][1] + (rnd() - 0.5) * 2.4;
        g.beginPath();
        g.moveTo(attachX, attachY);
        g.quadraticCurveTo(fx * 0.28 + (rnd() - 0.5) * 3, fy * 0.35 + 15, fx, fy + 3.5);
        g.strokeStyle = 'rgba(74,112,86,0.92)';
        g.lineWidth = 1.25;
        g.stroke();
        // Sombra de la florecilla
        g.fillStyle = 'rgba(6,10,10,0.34)';
        g.beginPath();
        g.ellipse(fx + 1, fy + 1.8, 6.0, 4.8, 0, 0, DOS_PI);
        g.fill();
      }
      // Capullos
      for (i = 0; i < 3; i++) {
        var bx = -24 + i * 21 + (rnd() - 0.5) * 5;
        var by = 15 + rnd() * 7;
        g.fillStyle = paleta.capullo;
        g.beginPath();
        g.ellipse(bx, by, 2.7, 4.3, -0.5 + i * 0.5, 0, DOS_PI);
        g.fill();
        g.strokeStyle = 'rgba(60,88,66,0.7)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(bx * 0.2, attachY);
        g.quadraticCurveTo(bx * 0.6, by + 8, bx, by + 3.5);
        g.stroke();
      }
      // Florecillas de cinco pétalos en cúpula
      for (i = 0; i < flores.length; i++) {
        var x = flores[i][0] + (rnd() - 0.5) * 2.6;
        var y = flores[i][1] + (rnd() - 0.5) * 2.6;
        var rot = rnd() * DOS_PI;
        var esc = 0.86 + rnd() * 0.26;
        g.save();
        g.translate(x, y);
        g.scale(esc, esc);
        g.rotate(rot);
        for (var p = 0; p < 5; p++) {
          g.save();
          g.rotate(p * DOS_PI / 5);
          g.beginPath();
          g.moveTo(0, -1.2);
          g.quadraticCurveTo(2.5, -3.2, 4.8, -2.0);
          g.quadraticCurveTo(6.3, -0.6, 6.4, 0);
          g.quadraticCurveTo(5.2, 1.7, 2.4, 1.2);
          g.quadraticCurveTo(1.1, 0.7, 0, 1.2);
          g.closePath();
          g.fillStyle = p % 2 === 0 ? paleta.petalo : paleta.petalo2;
          g.fill();
          // Luz del pétalo
          g.strokeStyle = paleta.luz;
          g.globalAlpha = 0.46;
          g.lineWidth = 0.65;
          g.beginPath();
          g.moveTo(1.4, -0.6);
          g.quadraticCurveTo(3.6, -2.1, 5.6, -1.35);
          g.stroke();
          g.globalAlpha = 1;
          g.restore();
        }
        // Corona central
        g.beginPath();
        g.arc(0, 0, 2.15, 0, DOS_PI);
        g.fillStyle = paleta.centro;
        g.fill();
        g.beginPath();
        g.arc(-0.55, -0.6, 0.85, 0, DOS_PI);
        g.fillStyle = paleta.centroLuz;
        g.fill();
        g.restore();
      }
    });
  }

  // -------------------------------------------------------------------------
  // Recursos del escenario de vuelo
  // -------------------------------------------------------------------------

  E.crearRecursos = function (densidad, cfg) {
    densidad = U.limitar(densidad || 1, 0.75, 3.2);
    cfg = cfg || M.config;
    var dFondo = Math.min(densidad, 1.55);
    var dCerca = Math.min(densidad, 2.4);

    var sierras = [
      crearSierra({
        base: 182, arm: [72, 34, 16, 8, 4], fase: 0.7,
        color: PAL.sierraLejos, borde: 'rgba(188,208,240,0.36)',
        estrato: 'rgba(198,214,244,0.085)', estratoSuave: 'rgba(198,214,244,0.045)'
      }, dFondo),
      crearSierra({
        base: 146, arm: [50, 25, 13, 7, 3.5], fase: 2.3,
        color: PAL.sierraMedio, borde: 'rgba(156,180,224,0.22)',
        estrato: 'rgba(180,200,236,0.06)', estratoSuave: 'rgba(180,200,236,0.035)'
      }, dFondo),
      crearSierra({
        base: 108, arm: [36, 19, 10, 5.5, 3], fase: 4.4,
        color: PAL.sierraCerca, borde: 'rgba(201,162,39,0.18)',
        estrato: 'rgba(201,180,120,0.05)', estratoSuave: 'rgba(201,180,120,0.03)'
      }, dFondo)
    ];

    var bosqueLejano = crearBosque({
      semilla: 0xB05C1, cantidad: 46, altoMin: 72, altoMax: 150,
      colores: PAL.bosqueLejos, luz: 0.1
    }, dFondo);
    var bosqueCercano = crearBosque({
      semilla: 0xB05C2, cantidad: 30, altoMin: 104, altoMax: 232,
      colores: PAL.bosqueCerca, luz: 0.22
    }, dFondo);

    var floresCabezas = [
      crearCabezuelaFlor(FLORES[0], 0xF101, dCerca),
      crearCabezuelaFlor(FLORES[1], 0xF102, dCerca),
      crearCabezuelaFlor(FLORES[2], 0xF103, dCerca),
      crearCabezuelaFlor(FLORES[3], 0xF104, dCerca)
    ];

    var grano = crearGrano();
    var granoPatron = null;
    var pruebaCtx = document.createElement('canvas').getContext('2d');
    if (pruebaCtx) granoPatron = pruebaCtx.createPattern(grano, 'repeat');

    return {
      densidad: densidad,
      luces: [
        crearLuz(244, 190, 92, 1),
        crearLuz(247, 238, 218, 1),
        crearLuz(146, 214, 170, 0.9)
      ],
      luna: crearLuna(densidad),
      estrellas: crearEstrellas(dFondo),
      sierras: sierras,
      bosqueLejano: bosqueLejano,
      bosqueCercano: bosqueCercano,
      suelo: crearSuelo(dFondo),
      pastos: crearPastos(dFondo),
      niebla: crearNiebla(Math.min(densidad, 1.5)),
      floresCabezas: floresCabezas,
      floresPaletas: FLORES,
      granoPatron: granoPatron,
      vineta: crearVineta()
    };
  };

  function dibujarTile(ctx, sprite, camX, factor, y, ancho, desplazamiento) {
    var w = sprite.w;
    var off = -U.mod(camX * factor + (desplazamiento || 0), w);
    ctx.drawImage(sprite.lienzo, off, y, w, sprite.h);
    for (var x = off + w; x < ancho + 40; x += w) {
      ctx.drawImage(sprite.lienzo, x, y, w, sprite.h);
    }
  }

  function dibujarCielo(ctx, rec, vista, t) {
    var grd = ctx.createLinearGradient(0, 0, 0, 560);
    grd.addColorStop(0, PAL.cieloAlto);
    grd.addColorStop(0.34, PAL.cieloMedio);
    grd.addColorStop(0.72, '#12203C');
    grd.addColorStop(1, PAL.horizonte);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, vista.ancho, 720);

    // Resplandor frío de horizonte
    var horizonte = ctx.createLinearGradient(0, 360, 0, 600);
    horizonte.addColorStop(0, 'rgba(86,116,178,0)');
    horizonte.addColorStop(0.65, 'rgba(86,116,178,0.13)');
    horizonte.addColorStop(1, 'rgba(120,146,198,0.05)');
    ctx.fillStyle = horizonte;
    ctx.fillRect(0, 360, vista.ancho, 240);
  }

  function dibujarEstrellas(ctx, rec, vista, camX, t, reducir) {
    var est = rec.estrellas;
    var off = -U.mod(camX * 0.018, est.w);
    ctx.globalAlpha = 0.95;
    for (var x = off; x < vista.ancho + 40; x += est.w) {
      ctx.drawImage(est.lienzo, x, 0, est.w, est.h);
    }
    ctx.globalAlpha = 1;
    if (reducir) return;
    // Estrellas titilantes fijas en la bóveda
    for (var i = 0; i < est.estrellasVivas.length; i++) {
      var e = est.estrellasVivas[i];
      var sx = e.x * vista.ancho - camX * 0.018 * 0.12;
      var a = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * e.ritmo + e.fase));
      ctx.globalAlpha = a * 0.85;
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(sx, e.y * 470, e.tam, 0, DOS_PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function dibujarLuna(ctx, rec, vista, camX, t) {
    var l = rec.luna;
    var x = vista.ancho * 0.78 - (camX * 0.011) % (vista.ancho * 2 + 600);
    var y = vista.alto * 0.035 + 14;
    if (x < -l.w) x += vista.ancho * 2 + 600;
    // En pantallas angostas, la luna se mantiene dentro de la vista
    if (vista.ancho < 720) x = vista.ancho * 0.74;
    ctx.save();
    ctx.globalAlpha = 0.96;
    ctx.drawImage(l.lienzo, x - l.x0, y - l.y0, l.w, l.h);
    ctx.restore();
  }

  function dibujarSierras(ctx, rec, vista, camX) {
    var p = [0.055, 0.11, 0.2];
    for (var i = 0; i < rec.sierras.length; i++) {
      dibujarTile(ctx, rec.sierras[i], camX, p[i], 280, vista.ancho, i * 140);
    }
  }

  function dibujarNieblaCapa(ctx, rec, camX, factor, y, tiempo, ancho, alpha, desfase) {
    var n = rec.niebla;
    var w = 780;
    var off = -U.mod(camX * factor + tiempo * 2.2 * (desfase % 2 ? -1 : 1) + desfase * 190, w * 1.25);
    ctx.save();
    ctx.globalAlpha = alpha;
    for (var x = off - w; x < ancho + w; x += w * 1.25) {
      ctx.drawImage(n.lienzo, x, y, w, n.h * 0.9);
    }
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Corrientes térmicas
  // -------------------------------------------------------------------------

  function dibujarTermica(ctx, rec, sx, tiempo, activa, reducir) {
    var ancho = 176;
    var factorMov = reducir ? 0.35 : 1;
    var t = tiempo * factorMov;
    var suelo = 652;
    var alto = 520;
    var fuerza = activa ? 1 : 0.72;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Columna cálida
    var col = ctx.createLinearGradient(0, 640, 0, 130);
    col.addColorStop(0, 'rgba(230,176,80,' + (0.055 * fuerza) + ')');
    col.addColorStop(0.45, 'rgba(232,188,102,' + (0.10 * fuerza) + ')');
    col.addColorStop(0.82, 'rgba(232,188,102,' + (0.04 * fuerza) + ')');
    col.addColorStop(1, 'rgba(232,188,102,0)');
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(sx - ancho * 0.30, suelo);
    ctx.bezierCurveTo(sx - ancho * 0.42, suelo - 170, sx - ancho * 0.14, suelo - 360, sx - ancho * 0.22, suelo - alto);
    ctx.lineTo(sx + ancho * 0.24, suelo - alto);
    ctx.bezierCurveTo(sx + ancho * 0.14, suelo - 350, sx + ancho * 0.42, suelo - 160, sx + ancho * 0.32, suelo);
    ctx.closePath();
    ctx.fill();

    // Cintas de aire cálido ascendente
    var cintas = 6;
    for (var k = 0; k < cintas; k++) {
      var baseX = sx + (k - (cintas - 1) / 2) * (ancho * 0.105);
      var fase = k * 1.37 + sx * 0.004;
      ctx.beginPath();
      for (var y = suelo - 4; y >= suelo - alto; y -= 22) {
        var avance = (suelo - y) / alto;
        var amp = (7 + avance * 22) * (0.72 + 0.28 * Math.sin(k * 2.1 + 1));
        var x = baseX + Math.sin(y * 0.021 + t * 1.65 + fase) * amp
          + Math.sin(y * 0.009 - t * 1.05 + k * 2.3) * (9 + avance * 13);
        if (y === suelo - 4) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      var grad = ctx.createLinearGradient(0, suelo, 0, suelo - alto);
      grad.addColorStop(0, 'rgba(230,176,80,0)');
      grad.addColorStop(0.16, 'rgba(240,198,112,' + (0.25 * fuerza) + ')');
      grad.addColorStop(0.55, 'rgba(248,218,150,' + (0.19 * fuerza) + ')');
      grad.addColorStop(0.86, 'rgba(240,205,130,' + (0.07 * fuerza) + ')');
      grad.addColorStop(1, 'rgba(240,205,130,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = k % 2 === 0 ? 1.65 : 1.15;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Motas que ascienden
    for (var m = 0; m < 9; m++) {
      var sem = U.rng(0x7E4 + m * 131 + Math.round(sx));
      var xBase = sx + (sem() * 2 - 1) * ancho * 0.34;
      var ciclo = U.mod(t * (0.055 + sem() * 0.045) * (reducir ? 0.5 : 1) + sem(), 1);
      var yM = suelo - 26 - ciclo * (alto - 70);
      var xM = xBase + Math.sin(ciclo * 9 + m * 1.8 + t * 0.8) * (10 + ciclo * 20);
      var aM = Math.sin(ciclo * Math.PI) * (0.34 + sem() * 0.3);
      var tamM = 11 + sem() * 14;
      dibujarLuz(ctx, rec.luces, m % 3 === 1 ? 1 : 0, xM, yM, tamM, tamM, aM * fuerza);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // -------------------------------------------------------------------------
  // Flores de algodoncillo en el mundo
  // -------------------------------------------------------------------------

  function puntoCuadratico(x0, y0, cx, cy, x1, y1, t) {
    var u = 1 - t;
    return {
      x: u * u * x0 + 2 * u * t * cx + t * t * x1,
      y: u * u * y0 + 2 * u * t * cy + t * t * y1
    };
  }

  function dibujarFlor(ctx, rec, flor, sx, tiempo, descansando, reducir) {
    var suelo = 652;
    var baseX = sx;
    var baseY = suelo + 3;
    var tipY = flor.y + 8;
    var largo = baseY - tipY;
    var mov = reducir ? 0.35 : 1;
    var viento = Math.sin(tiempo * 0.72 + flor.fase) * 5.2 * mov
      + Math.sin(tiempo * 1.63 + flor.fase * 1.7) * 1.3 * mov;
    var tipX = baseX + viento;
    var cpX = baseX + viento * 0.28 + Math.sin(flor.fase) * 5;
    var cpY = baseY - largo * 0.52;

    // Halo de la flor (detrás del tallo)
    var brillo = flor.brillo;
    var radio = 74 + 46 * brillo + (descansando ? 22 : 0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    dibujarLuz(ctx, rec.luces, flor.variante === 1 ? 0 : (flor.variante === 2 ? 0 : 1), sx, flor.y + 6, radio, radio * 0.88, 0.07 + 0.30 * brillo + (descansando ? 0.16 : 0));
    ctx.restore();

    // Tallo
    ctx.lineCap = 'round';
    ctx.strokeStyle = PAL.tallo;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(baseX, baseY);
    ctx.quadraticCurveTo(cpX, cpY, tipX, tipY + 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(86,132,100,0.54)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(baseX - 0.8, baseY);
    ctx.quadraticCurveTo(cpX - 0.8, cpY, tipX - 0.7, tipY + 2);
    ctx.stroke();

    // Hojas alternas a lo largo del tallo
    var posiciones = [0.2, 0.36, 0.52, 0.68, 0.82];
    for (var i = 0; i < posiciones.length; i++) {
      var p = puntoCuadratico(baseX, baseY, cpX, cpY, tipX, tipY + 2, posiciones[i]);
      var lado = i % 2 === 0 ? -1 : 1;
      var hojaLargo = (21 - i * 1.8) * (0.9 + 0.2 * Math.sin(flor.fase + i));
      var hojaAncho = hojaLargo * 0.36;
      var ang = lado * (0.92 + 0.15 * Math.sin(tiempo * 0.6 + i + flor.fase)) + (i < 2 ? -0.3 : -0.55);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang + (lado < 0 ? Math.PI : 0));
      // Hoja lanceolada
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(hojaLargo * 0.45, -hojaAncho, hojaLargo, 0);
      ctx.quadraticCurveTo(hojaLargo * 0.45, hojaAncho, 0, 0);
      ctx.closePath();
      var hg = ctx.createLinearGradient(0, 0, hojaLargo, 0);
      hg.addColorStop(0, '#1E3A2E');
      hg.addColorStop(1, '#2D5641');
      ctx.fillStyle = hg;
      ctx.fill();
      ctx.strokeStyle = 'rgba(112,156,124,0.30)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(1, 0);
      ctx.lineTo(hojaLargo - 1.5, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Cabezuela
    var sprite = rec.floresCabezas[U.limitar(flor.variante, 0, rec.floresCabezas.length - 1)];
    var balanceo = viento * 0.017 + Math.sin(tiempo * 1.9 + flor.fase) * 0.025 * mov;
    ctx.save();
    ctx.translate(tipX, tipY);
    ctx.rotate(balanceo);
    var escala = 0.92 + 0.08 * Math.sin(flor.fase * 2);
    ctx.drawImage(sprite.lienzo, sprite.x0 * escala, sprite.y0 * escala, sprite.w * escala, sprite.h * escala);
    ctx.restore();

    // Si la mariposa descansa aquí, un pulso muy leve recorre la cabezuela
    if (descansando) {
      var pulso = 0.5 + 0.5 * Math.sin(tiempo * 2.1 + flor.fase);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.16 + 0.12 * pulso;
      ctx.strokeStyle = '#F0D58A';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(tipX, tipY - 2, 42 + 2 * pulso, 34 + 2 * pulso, 0, 0, DOS_PI);
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // -------------------------------------------------------------------------
  // Composición: detrás de la mariposa y frente
  // -------------------------------------------------------------------------

  /**
   * Dibuja todo el escenario de vuelo detrás de la mariposa.
   * op: { reducir, progreso, descanso, termicaIndice }
   */
  E.dibujarDetras = function (ctx, rec, vista, mundo, camX, tiempo, op) {
    op = op || {};
    var reducir = !!op.reducir;
    var ancho = vista.ancho;

    dibujarCielo(ctx, rec, vista, tiempo);
    dibujarEstrellas(ctx, rec, vista, camX, tiempo, reducir);
    dibujarLuna(ctx, rec, vista, camX, tiempo);
    dibujarSierras(ctx, rec, vista, camX);

    // Niebla lejana entre sierras y bosque
    dibujarNieblaCapa(ctx, rec, camX, 0.24, 388, tiempo, ancho, 0.72, 0);

    dibujarTile(ctx, rec.bosqueLejano, camX, 0.34, 652 - 350, ancho, 60);
    dibujarNieblaCapa(ctx, rec, camX, 0.46, 474, tiempo, ancho, 0.5, 1);

    dibujarTile(ctx, rec.bosqueCercano, camX, 0.58, 652 - 350, ancho, 0);

    // Suelo
    dibujarTile(ctx, rec.suelo, camX, 1, 652, ancho, 0);

    // Corrientes térmicas (detrás de las flores)
    var termicas = mundo.termicas;
    for (var i = 0; i < termicas.length; i++) {
      var sx = termicas[i].x - camX;
      if (sx < -170 || sx > ancho + 170) continue;
      dibujarTermica(ctx, rec, sx, tiempo, op.termicaIndice === i, reducir);
    }

    // Flores visibles
    var flores = mundo.flores;
    for (var j = 0; j < flores.length; j++) {
      var f = flores[j];
      var fx = f.x - camX;
      if (fx < -90 || fx > ancho + 90) continue;
      var descansando = !!(op.descanso && op.descanso.tipo === 'flor' && op.descanso.indice === j);
      dibujarFlor(ctx, rec, f, fx, tiempo, descansando, reducir);
    }
  };

  /**
   * Dibuja pastos en primer plano, viñeta y grano cinematográfico.
   * Se llama después de la mariposa y antes de las partículas.
   */
  E.dibujarFrente = function (ctx, rec, vista, camX, tiempo, op) {
    op = op || {};
    var reducir = !!op.reducir;
    var ancho = vista.ancho;

    // Pastos muy próximos, con leve paralaje extra
    dibujarTile(ctx, rec.pastos, camX, 1.22, 720 - rec.pastos.h, ancho, 0);

    // Viñeta
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.drawImage(rec.vineta, 0, 0, ancho, 720);
    ctx.restore();

    // Grano de película muy sutil (estático, no distrae)
    if (rec.granoPatron && !reducir) {
      ctx.save();
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = rec.granoPatron;
      ctx.fillRect(0, 0, ancho, 720);
      ctx.restore();
    }
  };

  // Utilidades expuestas para el módulo del santuario y pruebas
  E.utilidades = {
    crearLienzo: crearLienzo,
    crearSprite: crearSprite,
    dibujarLuz: dibujarLuz,
    dibujarTile: dibujarTile,
    crearLuz: crearLuz,
    crearSierra: crearSierra,
    dibujarAbeto: dibujarAbeto,
    crearCabezuelaFlor: crearCabezuelaFlor,
    dibujarFlor: dibujarFlor,
    paletasFlor: FLORES,
    paleta: PAL
  };
  E.densidadFondo = function (d) { return Math.min(U.limitar(d || 1, 0.75, 3.2), 1.55); };
  E.densidadCerca = function (d) { return Math.min(U.limitar(d || 1, 0.75, 3.2), 2.4); };
})(typeof window !== 'undefined' ? window : globalThis);
