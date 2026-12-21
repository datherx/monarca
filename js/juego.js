/*
 * MONARCA — El último horizonte
 * A DATHERX ORIGINAL EXPERIENCE
 * Licencia: GPL-3.0-or-later.
 *
 * juego.js — orquestador: bucle de animación con paso fijo para la física,
 * cámara, entrada (puntero, teclado, aleteo alternado), integración con la
 * interfaz, audio opcional, llegada al santuario, guardado y ganchos de prueba.
 */
(function (global) {
  'use strict';

  var M = global.Monarca = global.Monarca || {};
  var U = M.nucleo;
  var J = M.juego = {};

  var PASO = 1 / 120;
  var TAM_VUELO = 0.68;
  var TAM_DESCANSO = 0.62;
  var TAM_LLEGADA = 0.72;

  function redondear(v, dec) {
    var f = Math.pow(10, dec || 0);
    return Math.round(v * f) / f;
  }

  J.iniciar = function (opciones) {
    opciones = opciones || {};
    var doc = opciones.documento || global.document;
    var win = opciones.ventana || global;
    if (!doc || !doc.getElementById('app')) return null;
    if (J.instancia) return J.instancia;

    var cfg = opciones.cfg || M.config;
    var app = doc.getElementById('app');
    var escena = doc.getElementById('escena');
    var lienzo = doc.getElementById('lienzo');
    var cortina = doc.getElementById('cortina');
    var ctx = lienzo.getContext('2d', { alpha: false }) || lienzo.getContext('2d');

    // -----------------------------------------------------------------------
    // Parámetros de URL (sólo lectura; no realizan peticiones de red)
    // -----------------------------------------------------------------------
    var busqueda = '';
    try { busqueda = String((win.location && win.location.search) || ''); } catch (e0) { busqueda = ''; }
    function param(nombre) {
      var m = new RegExp('[?&]' + nombre + '=([^&#]*)').exec(busqueda);
      if (!m) return null;
      try { return decodeURIComponent(m[1].replace(/\+/g, ' ')); } catch (e1) { return m[1]; }
    }
    var esPrueba = param('pruebas') === '1';
    var forzarReducir = param('reducir') === '1';
    var escenaInicial = param('escena');

    // -----------------------------------------------------------------------
    // Estado persistente, mundo, audio y recursos visuales
    // -----------------------------------------------------------------------
    var almacen = M.almacenamiento.crear({ cfg: cfg });
    var estado = almacen.cargar();
    var mundo = M.mundo.generar(cfg);
    M.mundo.reiniciarFlores(mundo, estado.jardin.floresVisitadas, cfg);
    var audio = M.audio.crear();

    var modo = 'portada';
    var tiempo = 0;
    var camX = 0;
    var camTransicion = 0;
    var estadoVuelo = M.fisica.crearEstado(mundo, cfg);
    var anim = M.mariposa.crearAnimacion();
    var sis = M.particulas.crear(0x50A1C0);
    var vista = null;
    var recursos = null;
    var recursosSantuario = null;
    var recursosMariposa = null;
    var densidadRecursos = 0;
    var reducido = false;
    var ultimaReduccion = null;
    var interfaz = null;

    var entrada = { puntero: false, teclado: false, alterno: false, forzada: null };

    var llegadaT = 0;
    var llegadaDesde = { x: 0, y: 0 };
    var llegadaTituloVisible = false;
    var llegadaTituloOculto = false;
    var llegadaEstallido = false;
    var duracionLlegada = cfg.llegada.duracion;
    var llegadaTimer = null;

    var modoAnteriorPausa = 'vuelo';
    var reanudarAlCerrarPausa = false;
    var avisoNoPersistente = false;

    var btnPausa = doc.getElementById('btn-pausa');
    var raf = 0;
    var ultimoMs = 0;
    var acumulador = 0;
    var cuadros = 0;
    var msAcumulados = 0;
    var msPromedio = 0;
    var fpsMedidos = 0;
    var ventanaFpsInicio = 0;
    var resizeTimer = null;
    var arrancado = false;

    // -----------------------------------------------------------------------
    // Persistencia
    // -----------------------------------------------------------------------
    function guardar() {
      var r = almacen.guardar(estado);
      if (r && r.ok && r.persistente === false && !avisoNoPersistente) {
        avisoNoPersistente = true;
        if (interfaz) interfaz.aviso('Sin guardado permanente en este navegador', 3400);
      }
      return r;
    }

    // -----------------------------------------------------------------------
    // Reducción de movimiento y ajustes
    // -----------------------------------------------------------------------
    function reducirEfectivo() {
      if (forzarReducir) return true;
      var a = estado && estado.ajustes ? estado.ajustes.reducirMovimiento : 'auto';
      if (a === 'si') return true;
      if (a === 'no') return false;
      try {
        return !!(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches);
      } catch (e2) { return false; }
    }

    function configurarParticulas() {
      if (!vista) return;
      var densidad = U.limitar(0.55 + vista.ancho / 3000, 0.55, 1);
      M.particulas.configurar(sis, {
        ancho: vista.ancho, alto: cfg.mundo.alto,
        reducir: reducido, densidad: densidad
      });
    }

    function aplicarReduccion() {
      var r = reducirEfectivo();
      var cambio = ultimaReduccion === null || r !== ultimaReduccion;
      reducido = r;
      ultimaReduccion = r;
      if (app) app.classList.toggle('movimiento-reducido', r);
      if (cambio && vista) configurarParticulas();
      return cambio;
    }

    function aplicarAjustesAudio() {
      audio.aplicar({
        sonido: !!estado.ajustes.sonido,
        volumen: Number(estado.ajustes.volumen)
      });
      if (interfaz) interfaz.actualizarPista(!!estado.ajustes.aleteoAlternado);
    }

    function infoInterfaz() {
      return {
        audioSoportado: audio.soportado(),
        almacenDisponible: almacen.disponible()
      };
    }

    function refrescarInterfaz() {
      if (!interfaz) return;
      interfaz.actualizarPortada(estado, mundo);
      interfaz.pintarJardin(estado, mundo);
      interfaz.actualizarFinal(estado, mundo);
      interfaz.sincronizarAjustes(estado.ajustes, infoInterfaz());
    }

    // -----------------------------------------------------------------------
    // Vista, recursos y partículas
    // -----------------------------------------------------------------------
    function calcularVista() {
      var cw = escena.clientWidth || 1280;
      var ch = escena.clientHeight || 720;
      var ancho = Math.max(480, Math.round(cfg.mundo.alto * cw / Math.max(1, ch)));
      var dpr = Math.min(win.devicePixelRatio || 1, cfg.resolucion.dprMax);
      var escala = dpr;
      var pix = ancho * cfg.mundo.alto * escala * escala;
      if (pix > cfg.resolucion.presupuestoPixeles) {
        escala = Math.sqrt(cfg.resolucion.presupuestoPixeles / (ancho * cfg.mundo.alto));
        escala = Math.max(cfg.resolucion.calidadMinima, escala);
      }
      return {
        ancho: ancho, alto: cfg.mundo.alto, escala: escala,
        cssAncho: cw, cssAlto: ch
      };
    }

    function aplicarVista(forzar) {
      var v = calcularVista();
      if (!forzar && vista && v.ancho === vista.ancho && v.cssAncho === vista.cssAncho &&
          v.cssAlto === vista.cssAlto && Math.abs(v.escala - vista.escala) < 0.01) {
        return false;
      }
      vista = v;
      lienzo.width = Math.max(1, Math.round(v.ancho * v.escala));
      lienzo.height = Math.max(1, Math.round(v.alto * v.escala));
      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
      }
      var d = U.limitar(v.escala, 0.8, 2.2);
      if (!recursos || Math.abs(d - densidadRecursos) > 0.12) {
        densidadRecursos = d;
        recursos = M.escenario.crearRecursos(d, cfg);
        recursosSantuario = M.escenario.crearRecursosSantuario(d, cfg);
        recursosMariposa = M.mariposa.crearRecursos(U.limitar(d, 0.85, 2.4), cfg);
      }
      configurarParticulas();
      return true;
    }

    function programarRedimension() {
      if (resizeTimer) win.clearTimeout(resizeTimer);
      resizeTimer = win.setTimeout(function () {
        resizeTimer = null;
        aplicarVista(false);
      }, 140);
    }

    // -----------------------------------------------------------------------
    // Cámara
    // -----------------------------------------------------------------------
    function objetivoCamaraInicio() {
      return mundo.inicioFlor.x - (vista ? vista.ancho : 1280) * cfg.camara.posicionInicio;
    }

    function alinearCamaraInicio() {
      camX = objetivoCamaraInicio();
      camTransicion = cfg.camara.transicionInicio;
    }

    // -----------------------------------------------------------------------
    // Entrada: aleteo efectivo
    // -----------------------------------------------------------------------
    function activoAleteo() {
      if (entrada.forzada !== null) return !!entrada.forzada;
      if (estado.ajustes.aleteoAlternado) return !!entrada.alterno;
      return !!(entrada.puntero || entrada.teclado);
    }

    function soltarEntradas() {
      entrada.puntero = false;
      entrada.teclado = false;
      entrada.forzada = null;
    }

    // -----------------------------------------------------------------------
    // Llegada al santuario
    // -----------------------------------------------------------------------
    function posicionLlegada() {
      var a = duracionLlegada > 0 ? U.limitar(llegadaT / duracionLlegada, 0, 1) : 1;
      var k = U.suavizar(U.limitar(a / 0.72, 0, 1));
      var tx = vista.ancho * 0.5;
      var ty = cfg.camara.destinoY - 8;
      return {
        avance: a,
        x: U.interpolar(llegadaDesde.x, tx, k),
        y: U.interpolar(llegadaDesde.y, ty, k),
        tx: tx, ty: ty
      };
    }

    function iniciarLlegada() {
      if (modo !== 'vuelo') return;
      modo = 'llegada';
      acumulador = 0;
      soltarEntradas();
      estadoVuelo.descanso = null;
      estadoVuelo.enTermica = false;
      estadoVuelo.indiceTermica = -1;
      estadoVuelo.vy = 0;
      llegadaDesde.x = U.limitar(estadoVuelo.x - camX, 60, vista.ancho - 60);
      llegadaDesde.y = U.limitar(estadoVuelo.y, 80, 624);
      duracionLlegada = reducido ? cfg.llegada.duracionReducida : cfg.llegada.duracion;
      llegadaT = 0;
      llegadaTituloVisible = false;
      llegadaTituloOculto = false;
      llegadaEstallido = false;
      if (llegadaTimer) { win.clearTimeout(llegadaTimer); llegadaTimer = null; }
      if (cortina) {
        cortina.classList.add('opaca');
        llegadaTimer = win.setTimeout(function () {
          cortina.classList.remove('opaca');
          llegadaTimer = null;
        }, reducido ? 15 : 430);
      }
      M.almacenamiento.completarCapituloI(estado);
      guardar();
      refrescarInterfaz();
      if (interfaz) {
        interfaz.mostrarHud(false);
        interfaz.mostrarPista(false);
        interfaz.ocultarCapitulo();
        interfaz.mostrarLlegada(true);
        interfaz.mostrarTituloLlegada(false);
        interfaz.anunciar('Has llegado al santuario de los oyameles.');
      }
      audio.evento('llegada');
    }

    function mostrarFinal() {
      if (modo === 'final') return;
      modo = 'final';
      soltarEntradas();
      if (llegadaTimer) { win.clearTimeout(llegadaTimer); llegadaTimer = null; }
      if (cortina) cortina.classList.remove('opaca');
      if (interfaz) {
        interfaz.limpiarLlegada();
        interfaz.mostrarHud(false);
        interfaz.mostrarPista(false);
        interfaz.mostrarFinal(true);
        interfaz.actualizarFinal(estado, mundo);
        interfaz.enfocarFinal();
        interfaz.anunciar('Capítulo I completado. El último horizonte: has llegado al santuario de los oyameles.');
      }
    }

    function posicionFinal() {
      return { x: vista.ancho * 0.5, y: cfg.camara.destinoY - 8 };
    }

    // -----------------------------------------------------------------------
    // Dibujo
    // -----------------------------------------------------------------------
    function modoEscena() {
      return modo === 'pausa' ? modoAnteriorPausa : modo;
    }

    function dibujarVuelo() {
      var descanso = estadoVuelo.descanso;
      var m = modoEscena();
      var enTermica = m === 'vuelo' && estadoVuelo.enTermica;
      var idxTerm = enTermica ? estadoVuelo.indiceTermica : -1;
      M.escenario.dibujarDetras(ctx, recursos, vista, mundo, camX, tiempo, {
        reducir: reducido, descanso: descanso, termicaIndice: idxTerm
      });
      var modoAnim = 'inicio';
      if (m === 'final') modoAnim = 'final';
      else if (m === 'llegada') modoAnim = 'llegada';
      else if (descanso) modoAnim = descanso.tipo === 'inicio' ? 'inicio' : 'descanso';
      else modoAnim = 'vuelo';
      var esVuelo = modoAnim === 'vuelo' || modoAnim === 'llegada';
      M.mariposa.dibujar(ctx, anim, recursosMariposa, {
        x: estadoVuelo.x - camX,
        y: estadoVuelo.y,
        tamano: esVuelo ? TAM_VUELO : TAM_DESCANSO,
        tiempo: tiempo,
        modo: modoAnim,
        vy: estadoVuelo.vy,
        activo: m === 'vuelo' && activoAleteo(),
        enTermica: enTermica,
        brillo: esVuelo ? (activoAleteo() ? 0.6 : 0.42) : 0.34,
        reducir: reducido
      });
      M.escenario.dibujarFrente(ctx, recursos, vista, camX, tiempo, { reducir: reducido });
      M.particulas.dibujar(ctx, sis, recursos, tiempo, reducido);
    }

    function dibujarSantuarioEscena() {
      var p = posicionLlegada();
      var esFinal = modoEscena() === 'final';
      M.escenario.dibujarSantuario(ctx, recursosSantuario, vista, tiempo, p.avance, {
        reducir: reducido,
        posicion: 0.5,
        destinoY: cfg.camara.destinoY,
        desplazamiento: cfg.llegada.avanceX
      });
      M.mariposa.dibujar(ctx, anim, recursosMariposa, {
        x: p.x, y: p.y,
        tamano: TAM_LLEGADA,
        tiempo: tiempo,
        modo: esFinal ? 'final' : 'llegada',
        vy: 0, activo: false, enTermica: false,
        brillo: esFinal ? 0.52 : 0.42,
        reducir: reducido
      });
      M.particulas.dibujar(ctx, sis, recursosSantuario, tiempo, reducido);
    }

    function dibujar() {
      if (!ctx || !vista || !recursos) return;
      ctx.setTransform(vista.escala, 0, 0, vista.escala, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      var m = modoEscena();
      if (m === 'llegada' || m === 'final') dibujarSantuarioEscena();
      else dibujarVuelo();
    }

    // -----------------------------------------------------------------------
    // Actualización por cuadro
    // -----------------------------------------------------------------------
    function actualizarCamara(dt) {
      if (modo === 'final' || modo === 'llegada') return;
      var objetivo;
      if (modo === 'vuelo' && camTransicion < cfg.camara.transicionInicio) {
        camTransicion += dt;
        var k = U.suavizar(U.limitar(camTransicion / cfg.camara.transicionInicio, 0, 1));
        var oIni = objetivoCamaraInicio();
        var oVue = estadoVuelo.x - vista.ancho * cfg.camara.posicionVuelo;
        objetivo = U.interpolar(oIni, oVue, k);
      } else {
        var pos = modo === 'vuelo' ? cfg.camara.posicionVuelo : cfg.camara.posicionInicio;
        objetivo = estadoVuelo.x - vista.ancho * pos;
      }
      camX = U.mezclaExp(camX, objetivo, dt, modo === 'portada' ? 3.4 : 5.2);
    }

    function actualizarLlegada(dt) {
      llegadaT += dt;
      var a = duracionLlegada > 0 ? U.limitar(llegadaT / duracionLlegada, 0, 1) : 1;
      if (!llegadaEstallido && a >= 0.46) {
        llegadaEstallido = true;
        M.particulas.estallido(sis, vista.ancho * 0.5, cfg.camara.destinoY - 10, 44, 'llegada', { dispersion: 30 });
      }
      if (!llegadaTituloVisible && a >= cfg.llegada.tituloEntrada) {
        llegadaTituloVisible = true;
        if (interfaz) interfaz.mostrarTituloLlegada(true);
      }
      if (llegadaTituloVisible && !llegadaTituloOculto && a >= cfg.llegada.tituloSalida) {
        llegadaTituloOculto = true;
        if (interfaz) interfaz.mostrarTituloLlegada(false);
      }
      M.particulas.actualizar(sis, dt, {
        deriva: 0.12, velocidadBase: cfg.mundo.velocidadBase,
        tiempo: tiempo, reducir: reducido
      });
      if (llegadaT >= duracionLlegada) mostrarFinal();
    }

    function actualizar(dt) {
      if (!vista) return;
      if (modo === 'pausa') {
        audio.actualizar(0, { modo: 'pausa', activo: false, enTermica: false });
        return;
      }
      tiempo += dt;
      var m = modoEscena();

      if (m === 'vuelo') {
        acumulador += dt;
        var pasos = 0;
        while (acumulador >= PASO && pasos < 12 && modo === 'vuelo') {
          acumulador -= PASO;
          pasos++;
          ejecutarPaso(PASO);
        }
        if (acumulador > PASO * 12) acumulador = 0;
      } else if (m === 'llegada') {
        actualizarLlegada(dt);
      }

      if (modo === 'final') {
        // Congela el santuario en su cuadro final; sólo respira la mariposa.
      } else if (modo === 'llegada') {
        // La posición se calcula desde llegadaT.
      } else {
        actualizarCamara(dt);
        M.mundo.animarFlores(mundo, dt, estadoVuelo.descanso);
        if (modo !== 'portada') {
          M.particulas.actualizar(sis, dt, {
            deriva: 1, velocidadBase: cfg.mundo.velocidadBase,
            tiempo: tiempo, reducir: reducido
          });
        } else {
          M.particulas.actualizar(sis, dt, {
            deriva: 0.18, velocidadBase: cfg.mundo.velocidadBase,
            tiempo: tiempo, reducir: reducido
          });
        }
      }

      // Animación de la mariposa
      var descanso = estadoVuelo.descanso;
      var modoAnim;
      if (modo === 'portada') modoAnim = 'inicio';
      else if (modo === 'final') modoAnim = 'final';
      else if (modo === 'llegada') modoAnim = 'llegada';
      else if (descanso) modoAnim = descanso.tipo === 'inicio' ? 'inicio' : 'descanso';
      else modoAnim = 'vuelo';
      M.mariposa.actualizar(anim, dt, {
        modo: modoAnim,
        activo: modo === 'vuelo' && activoAleteo(),
        vy: estadoVuelo.vy,
        enTermica: modo === 'vuelo' && estadoVuelo.enTermica,
        tiempo: tiempo,
        reducir: reducido
      });
      if (anim.eventoAleteo && modo === 'vuelo') audio.evento('flap');

      audio.actualizar(dt, {
        modo: modo,
        activo: modo === 'vuelo' && activoAleteo(),
        enTermica: modo === 'vuelo' && estadoVuelo.enTermica
      });

      // Ventana móvil de FPS para métricas de prueba
      if (win.performance && typeof win.performance.now === 'function') {
        var ahora = win.performance.now();
        if (!ventanaFpsInicio) ventanaFpsInicio = ahora;
        fpsMedidos++;
        if (ahora - ventanaFpsInicio >= 500) {
          fpsTemp = fpsMedidos * 1000 / (ahora - ventanaFpsInicio);
          fpsMedidos = 0;
          ventanaFpsInicio = ahora;
        }
      }
    }

    var fpsTemp = 0;

    // -----------------------------------------------------------------------
    // Eventos de la física y llegada
    // -----------------------------------------------------------------------
    function contarFloresVisitadas() {
      var n = 0;
      var vistas = estado.jardin.floresVisitadas;
      for (var i = 0; i < vistas.length; i++) {
        if (M.mundo.florPorId(mundo, vistas[i])) n++;
      }
      return n;
    }

    function procesarEvento(ev) {
      if (!ev) return;
      if (ev.tipo === 'despegue') {
        audio.evento('despegue');
        return;
      }
      if (ev.tipo === 'termica') {
        if (ev.dentro) {
          audio.evento('termica');
          if (interfaz) {
            interfaz.aviso('Corriente térmica · suelta para elevarte', 2500);
            interfaz.anunciar('Entras en una corriente térmica. Suelta el aleteo para elevarte planeando.');
          }
        }
        return;
      }
      if (ev.tipo === 'llegada') {
        iniciarLlegada();
        return;
      }
      if (ev.tipo === 'posado') {
        var d = ev.descanso;
        if (d && d.tipo === 'flor' && ev.flor) {
          var flor = ev.flor;
          var nueva = M.almacenamiento.registrarFlorVisitada(estado, flor.id);
          M.mundo.reiniciarFlores(mundo, estado.jardin.floresVisitadas, cfg);
          flor = mundo.flores[flor.indice] || flor;
          flor.pulso = 1;
          audio.evento('flor', { variante: flor.variante || 0 });
          M.particulas.estallido(sis, flor.x - camX, flor.y - 12, nueva ? 20 : 10, 'flor', {});
          if (nueva) {
            guardar();
            refrescarInterfaz();
            if (interfaz) {
              var n = contarFloresVisitadas();
              interfaz.aviso('Flor iluminada · ' + n + ' de ' + mundo.flores.length, 2600);
              interfaz.anunciar('Descansas en una flor de algodoncillo. Jardín: ' + n + ' de ' + mundo.flores.length + ' flores iluminadas.');
            }
          } else if (interfaz) {
            interfaz.anunciar('Descansas en una flor de algodoncillo.');
          }
        } else if (d && d.tipo === 'suelo') {
          audio.evento('suelo');
          M.particulas.estallido(sis, estadoVuelo.x - camX, cfg.mundo.sueloY - 4, 8, 'suelo', {});
          if (interfaz) interfaz.anunciar('Descansas en el suelo. Aletea para volver a elevarte.');
        }
      }
    }

    function ejecutarPaso(dt) {
      var eventos = [];
      M.fisica.paso(estadoVuelo, dt, mundo, cfg, activoAleteo(), eventos);
      for (var i = 0; i < eventos.length && modo === 'vuelo'; i++) {
        procesarEvento(eventos[i]);
      }
      if (modo === 'vuelo' && estadoVuelo.llegada) iniciarLlegada();
      if (interfaz && modo === 'vuelo') interfaz.actualizarHud(estadoVuelo.progreso);
    }

    // -----------------------------------------------------------------------
    // Pausa, vuelo y portada
    // -----------------------------------------------------------------------
    function reanudar() {
      if (modo !== 'pausa') return;
      modo = modoAnteriorPausa === 'llegada' ? 'llegada' : 'vuelo';
      reanudarAlCerrarPausa = false;
      acumulador = 0;
      ultimoMs = 0;
      if (interfaz) {
        interfaz.enfocarEscena();
        interfaz.anunciar('Vuelo reanudado.');
      }
    }

    function pausar() {
      if (modo !== 'vuelo' && modo !== 'llegada') return;
      modoAnteriorPausa = modo;
      modo = 'pausa';
      reanudarAlCerrarPausa = true;
      soltarEntradas();
      if (interfaz) {
        var abierto = interfaz.abrirModal('pausa', { disparador: btnPausa });
        if (!abierto) {
          modo = modoAnteriorPausa;
          reanudarAlCerrarPausa = false;
        } else {
          interfaz.anunciar('Vuelo en pausa.');
        }
      }
    }

    function limpiarTemporizadores() {
      if (llegadaTimer) { win.clearTimeout(llegadaTimer); llegadaTimer = null; }
      if (cortina) cortina.classList.remove('opaca');
    }

    function iniciarVuelo() {
      if (modo === 'llegada') return;
      modo = 'vuelo';
      reanudarAlCerrarPausa = false;
      acumulador = 0;
      ultimoMs = 0;
      soltarEntradas();
      limpiarTemporizadores();
      estadoVuelo = M.fisica.crearEstado(mundo, cfg);
      M.almacenamiento.registrarFlorVisitada(estado, mundo.inicioFlor.id);
      M.mundo.reiniciarFlores(mundo, estado.jardin.floresVisitadas, cfg);
      guardar();
      alinearCamaraInicio();
      camTransicion = 0;
      if (interfaz) {
        interfaz.cerrarTodos();
        interfaz.limpiarLlegada();
        interfaz.ocultarCapitulo();
        interfaz.mostrarPortada(false);
        interfaz.mostrarFinal(false);
        interfaz.mostrarHud(true);
        interfaz.actualizarHud(0);
        interfaz.mostrarPista(true);
        interfaz.atenuarPista(7500);
        interfaz.aviso('', 0);
        interfaz.actualizarPista(!!estado.ajustes.aleteoAlternado);
        interfaz.mostrarCapitulo(cfg.textos.capituloTitulo, cfg.textos.capituloLinea);
        refrescarInterfaz();
        interfaz.enfocarEscena();
        interfaz.anunciar('Comienza el Capítulo I, El despertar. Mantén pulsado para aletear y suelta para planear.');
      }
      if (app) app.setAttribute('data-modo', 'vuelo');
      if (estado.ajustes.sonido) audio.activar();
      audio.aplicar({ sonido: estado.ajustes.sonido, volumen: estado.ajustes.volumen });
    }

    function irPortada() {
      modo = 'portada';
      reanudarAlCerrarPausa = false;
      soltarEntradas();
      acumulador = 0;
      ultimoMs = 0;
      limpiarTemporizadores();
      estadoVuelo = M.fisica.crearEstado(mundo, cfg);
      M.mundo.reiniciarFlores(mundo, estado.jardin.floresVisitadas, cfg);
      alinearCamaraInicio();
      camTransicion = cfg.camara.transicionInicio;
      if (interfaz) {
        interfaz.cerrarTodos();
        interfaz.limpiarLlegada();
        interfaz.ocultarCapitulo();
        interfaz.mostrarHud(false);
        interfaz.mostrarPista(false);
        interfaz.aviso('');
        interfaz.mostrarFinal(false);
        interfaz.mostrarPortada(true);
        refrescarInterfaz();
        var btn = doc.getElementById('btn-comenzar');
        if (btn) interfaz.enfocar(btn);
        interfaz.anunciar('Portada de MONARCA, El último horizonte.');
      }
      if (app) app.setAttribute('data-modo', 'portada');
      audio.actualizar(0, { modo: 'portada', activo: false, enTermica: false });
    }

    // -----------------------------------------------------------------------
    // Acciones para la interfaz
    // -----------------------------------------------------------------------
    function normalizarAjustes(a) {
      a = a || {};
      var mov = a.reducirMovimiento;
      if (mov !== 'auto' && mov !== 'si' && mov !== 'no') mov = 'auto';
      var vol = Number(a.volumen);
      if (!isFinite(vol)) vol = 0.6;
      return {
        sonido: !!a.sonido,
        volumen: U.limitar(vol, 0, 1),
        reducirMovimiento: mov,
        aleteoAlternado: !!a.aleteoAlternado
      };
    }

    var acciones = {
      alComenzar: function () { iniciarVuelo(); },
      alReiniciarVuelo: function () { iniciarVuelo(); },
      alIrPortada: function () { irPortada(); },
      alPausar: function () { pausar(); },
      alModalAbierto: function (nombre) {
        if (nombre === 'jardin') {
          if (interfaz) interfaz.pintarJardin(estado, mundo);
        } else if (nombre === 'ajustes') {
          if (interfaz) interfaz.sincronizarAjustes(estado.ajustes, infoInterfaz());
        } else if (nombre === 'diario') {
          if (!estado.diario.leido) {
            M.almacenamiento.marcarDiarioLeido(estado);
            guardar();
          }
        }
      },
      alModalCerrado: function (nombre) {
        if (nombre === 'pausa' && modo === 'pausa' && reanudarAlCerrarPausa) reanudar();
      },
      alCambiarAjustes: function (nuevos) {
        estado.ajustes = normalizarAjustes(nuevos);
        if (!estado.ajustes.aleteoAlternado) entrada.alterno = false;
        aplicarReduccion();
        audio.aplicar({ sonido: estado.ajustes.sonido, volumen: estado.ajustes.volumen });
        if (interfaz) interfaz.actualizarPista(estado.ajustes.aleteoAlternado);
        guardar();
      },
      alActivarAudio: function () {
        return audio.activar();
      },
      alExportar: function () {
        return { ok: true, texto: almacen.exportar(estado), nombre: 'monarca-progreso.json' };
      },
      alImportarTexto: function (texto) {
        var res = almacen.importar(String(texto === undefined || texto === null ? '' : texto));
        if (!res.ok) return { ok: false, errores: res.errores };
        estado = res.estado;
        guardar();
        M.mundo.reiniciarFlores(mundo, estado.jardin.floresVisitadas, cfg);
        aplicarReduccion();
        audio.aplicar({ sonido: estado.ajustes.sonido, volumen: estado.ajustes.volumen });
        refrescarInterfaz();
        return { ok: true };
      },
      alBorrarProgreso: function () {
        var ajustesPrevios = normalizarAjustes(estado.ajustes);
        estado = almacen.borrar();
        estado.ajustes = ajustesPrevios;
        guardar();
        M.mundo.reiniciarFlores(mundo, estado.jardin.floresVisitadas, cfg);
        refrescarInterfaz();
        return { ok: true };
      }
    };

    // -----------------------------------------------------------------------
    // Entrada (puntero, teclado, primer gesto de audio)
    // -----------------------------------------------------------------------
    function objetivoEsControl(t) {
      return !!(t && typeof t.closest === 'function' &&
        t.closest('button, a, input, textarea, select, label, summary, [contenteditable="true"]'));
    }

    function despertarAudio() {
      if (estado.ajustes.sonido && audio.soportado()) audio.activar();
    }

    function alPointerDown(ev) {
      if (modo !== 'vuelo') return;
      if (interfaz && interfaz.modalAbierto()) return;
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      if (objetivoEsControl(ev.target)) return;
      if (ev.target && typeof ev.target.closest === 'function' && ev.target.closest('#hud, .pista-vuelo, .aviso-vuelo')) return;
      ev.preventDefault();
      if (estado.ajustes.aleteoAlternado) entrada.alterno = !entrada.alterno;
      else entrada.puntero = true;
      if (escena.setPointerCapture && ev.pointerId !== undefined) {
        try { escena.setPointerCapture(ev.pointerId); } catch (e4) { /* sin acción */ }
      }
      if (interfaz) interfaz.atenuarPista(450);
    }

    function alPointerUp() {
      entrada.puntero = false;
    }

    function esTeclaAleteo(ev) {
      var k = ev.key;
      return k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'Up' ||
        k === 'w' || k === 'W' || ev.code === 'Space';
    }

    function alKeyDown(ev) {
      if (interfaz && interfaz.modalAbierto()) return;
      var k = ev.key;
      var enCampo = ev.target && typeof ev.target.closest === 'function' &&
        ev.target.closest('input, textarea, select, [contenteditable="true"]');
      if (k === 'Escape' || k === 'Esc' || k === 'p' || k === 'P') {
        if ((modo === 'vuelo' || modo === 'llegada') && !enCampo) {
          ev.preventDefault();
          pausar();
        }
        return;
      }
      if (!esTeclaAleteo(ev) || modo !== 'vuelo') return;
      if (objetivoEsControl(ev.target)) return;
      ev.preventDefault();
      if (ev.repeat) return;
      if (estado.ajustes.aleteoAlternado) entrada.alterno = !entrada.alterno;
      else entrada.teclado = true;
      if (interfaz) interfaz.atenuarPista(450);
    }

    function alKeyUp(ev) {
      if (!esTeclaAleteo(ev)) return;
      if (modo === 'vuelo' && !objetivoEsControl(ev.target)) ev.preventDefault();
      if (!estado.ajustes.aleteoAlternado) entrada.teclado = false;
    }

    function alPerderFoco() {
      soltarEntradas();
    }

    function alCambiarVisibilidad() {
      if (doc.hidden) {
        soltarEntradas();
        if (modo === 'vuelo' || modo === 'llegada') pausar();
      } else {
        ultimoMs = 0;
        acumulador = 0;
      }
    }

    // -----------------------------------------------------------------------
    // Preparación de escenas para pruebas y capturas
    // -----------------------------------------------------------------------
    function posicionarVuelo(x, y, vy) {
      modo = 'vuelo';
      reanudarAlCerrarPausa = false;
      soltarEntradas();
      acumulador = 0;
      if (llegadaTimer) { win.clearTimeout(llegadaTimer); llegadaTimer = null; }
      if (cortina) cortina.classList.remove('opaca');
      estadoVuelo = {
        x: x, y: y, vy: vy || 0,
        descanso: null, inmunidad: 0, enTermica: false, indiceTermica: -1,
        progreso: U.limitar(x / mundo.longitud, 0, 1), tiempo: 0, llegada: false
      };
      camX = x - vista.ancho * cfg.camara.posicionVuelo;
      camTransicion = cfg.camara.transicionInicio;
      M.mundo.reiniciarFlores(mundo, estado.jardin.floresVisitadas, cfg);
      M.mundo.animarFlores(mundo, 0.016, null);
      if (interfaz) {
        interfaz.cerrarTodos();
        interfaz.limpiarLlegada();
        interfaz.ocultarCapitulo();
        interfaz.mostrarPortada(false);
        interfaz.mostrarFinal(false);
        interfaz.mostrarHud(true);
        interfaz.actualizarHud(estadoVuelo.progreso);
        interfaz.aviso('', 0);
        interfaz.mostrarPista(true);
        interfaz.actualizarPista(!!estado.ajustes.aleteoAlternado);
      }
      if (app) app.setAttribute('data-modo', 'vuelo');
    }

    function prepararLlegada(avance) {
      modo = 'llegada';
      reanudarAlCerrarPausa = false;
      soltarEntradas();
      acumulador = 0;
      if (llegadaTimer) { win.clearTimeout(llegadaTimer); llegadaTimer = null; }
      if (cortina) cortina.classList.remove('opaca');
      M.almacenamiento.completarCapituloI(estado);
      guardar();
      refrescarInterfaz();
      duracionLlegada = reducido ? cfg.llegada.duracionReducida : cfg.llegada.duracion;
      llegadaDesde = { x: vista.ancho * 0.30, y: 300 };
      llegadaT = duracionLlegada * U.limitar(avance, 0, 1);
      llegadaTituloVisible = avance >= cfg.llegada.tituloEntrada;
      llegadaTituloOculto = avance >= cfg.llegada.tituloSalida;
      llegadaEstallido = avance >= 0.46;
      if (interfaz) {
        interfaz.cerrarTodos();
        interfaz.mostrarPortada(false);
        interfaz.mostrarFinal(false);
        interfaz.mostrarHud(false);
        interfaz.mostrarPista(false);
        interfaz.aviso('');
        interfaz.limpiarLlegada();
        interfaz.mostrarLlegada(true);
        interfaz.mostrarTituloLlegada(llegadaTituloVisible && !llegadaTituloOculto);
      }
      if (app) app.setAttribute('data-modo', 'llegada');
      tiempo += 1.5;
    }

    function ejecutarIrA(nombre, avance) {
      nombre = String(nombre || '');
      if (nombre === 'inicio') {
        iniciarVuelo();
      } else if (nombre === 'vuelo' || nombre === 'inicio-vuelo') {
        posicionarVuelo(3200, 320, 0);
      } else if (nombre === 'flor') {
        var flor = mundo.flores[Math.min(12, mundo.flores.length - 1)];
        posicionarVuelo(flor.x, flor.y - cfg.vuelo.posadoFlorY, 0);
        estadoVuelo.descanso = { tipo: 'flor', indice: flor.indice, florId: flor.id };
        M.almacenamiento.registrarFlorVisitada(estado, flor.id);
        M.mundo.reiniciarFlores(mundo, estado.jardin.floresVisitadas, cfg);
        mundo.flores[flor.indice].pulso = 1;
        mundo.flores[flor.indice].brillo = 1;
        guardar();
        refrescarInterfaz();
        M.particulas.estallido(sis, vista.ancho * cfg.camara.posicionVuelo, flor.y - 12, 20, 'flor', {});
      } else if (nombre === 'termica') {
        var idx = Math.min(2, mundo.termicas.length - 1);
        var termica = mundo.termicas[idx];
        posicionarVuelo(termica.x + 24, 372, -70);
        estadoVuelo.enTermica = true;
        estadoVuelo.indiceTermica = idx;
      } else if (nombre === 'llegada') {
        prepararLlegada(avance === undefined || avance === null ? 0.5 : Number(avance));
      } else if (nombre === 'final') {
        prepararLlegada(1);
        mostrarFinal();
      } else if (nombre === 'jardin' || nombre === 'diario' || nombre === 'ajustes' || nombre === 'creditos') {
        if (modo !== 'portada') irPortada();
        var disparador = doc.getElementById(nombre === 'jardin' ? 'btn-jardin' : nombre === 'diario' ? 'btn-diario' : nombre === 'ajustes' ? 'btn-ajustes' : 'btn-creditos');
        interfaz.abrirModal(nombre, { disparador: disparador });
      } else if (nombre === 'pausa') {
        if (modo !== 'vuelo' && modo !== 'llegada') {
          if (modo === 'portada') posicionarVuelo(3200, 320, 0); else iniciarVuelo();
        }
        pausar();
      } else if (nombre === 'portada') {
        irPortada();
      }
      dibujar();
      return instantanea();
    }

    function instantanea() {
      var finalEl = doc.getElementById('final');
      var hudEl = doc.getElementById('hud');
      var portadaEl = doc.getElementById('portada');
      return {
        modo: modo, modoEscena: modoEscena(),
        x: redondear(estadoVuelo.x, 2), y: redondear(estadoVuelo.y, 2), vy: redondear(estadoVuelo.vy, 2),
        progreso: redondear(estadoVuelo.progreso, 4),
        descanso: estadoVuelo.descanso ? { tipo: estadoVuelo.descanso.tipo, florId: estadoVuelo.descanso.florId || null } : null,
        enTermica: !!estadoVuelo.enTermica, indiceTermica: estadoVuelo.indiceTermica,
        llegadaT: redondear(llegadaT, 3), modoReducido: reducido,
        ajustes: normalizarAjustes(estado.ajustes),
        flores: estado.jardin.floresVisitadas.slice(),
        completado: !!estado.progreso.capituloICompletado,
        modal: interfaz ? interfaz.modalActual() : null,
        pistaVisible: interfaz ? interfaz.pistaVisible() : false,
        hudVisible: !!(hudEl && !hudEl.hidden),
        finalVisible: !!(finalEl && !finalEl.hidden),
        portadaVisible: !!(portadaEl && !portadaEl.classList.contains('oculta')),
        camX: redondear(camX, 2), ancho: vista ? vista.ancho : 0, tiempo: redondear(tiempo, 2),
        activo: activoAleteo(), diarioLeido: !!estado.diario.leido
      };
    }

    function avanzar(segundos, activo) {
      var restante = Math.max(0, Number(segundos) || 0);
      entrada.forzada = activo === undefined || activo === null ? null : !!activo;
      var seguros = 0;
      while (restante > 0.0001 && seguros < 6000) {
        var dt = Math.min(1 / 60, restante);
        restante -= dt;
        actualizar(dt);
        seguros++;
      }
      entrada.forzada = null;
      dibujar();
      return instantanea();
    }

    function sembrar(ids) {
      var lista = Array.isArray(ids) ? ids : [];
      var validos = [];
      for (var i = 0; i < lista.length; i++) {
        var fl = M.mundo.florPorId(mundo, String(lista[i]));
        if (fl && validos.indexOf(fl.id) < 0) validos.push(fl.id);
      }
      estado.jardin.floresVisitadas = validos;
      if (validos.length >= mundo.flores.length) M.almacenamiento.completarCapituloI(estado);
      M.mundo.reiniciarFlores(mundo, estado.jardin.floresVisitadas, cfg);
      guardar();
      refrescarInterfaz();
      return instantanea();
    }

    function metricas() {
      return {
        ancho: vista ? vista.ancho : 0, alto: vista ? vista.alto : 0,
        escala: vista ? redondear(vista.escala, 3) : 0,
        cssAncho: vista ? vista.cssAncho : 0, cssAlto: vista ? vista.cssAlto : 0,
        lienzo: { ancho: lienzo.width, alto: lienzo.height },
        densidad: redondear(densidadRecursos, 2),
        particulas: M.particulas.contar(sis),
        cuadros: cuadros, msPromedio: redondear(msPromedio, 2), fps: redondear(fpsTemp, 1),
        flores: mundo.flores.length, termicas: mundo.termicas.length,
        reducido: reducido, tiempo: redondear(tiempo, 2),
        audio: audio.estado()
      };
    }

    // -----------------------------------------------------------------------
    // Bucle de animación
    // -----------------------------------------------------------------------
    function bucle(ms) {
      raf = win.requestAnimationFrame(bucle);
      if (!ultimoMs) ultimoMs = ms;
      var dt = (ms - ultimoMs) / 1000;
      ultimoMs = ms;
      if (!(dt > 0)) dt = 0;
      if (dt > 0.1) dt = 0.1;
      var t0 = (win.performance && typeof win.performance.now === 'function') ? win.performance.now() : 0;
      actualizar(dt);
      dibujar();
      if (t0) {
        msAcumulados += win.performance.now() - t0;
        cuadros++;
        if (cuadros % 30 === 0) { msPromedio = msAcumulados / 30; msAcumulados = 0; }
      }
    }

    function iniciarBucle() {
      if (arrancado) return;
      arrancado = true;
      ultimoMs = 0;
      raf = win.requestAnimationFrame(bucle);
    }

    // -----------------------------------------------------------------------
    // Arranque
    // -----------------------------------------------------------------------
    reducido = reducirEfectivo();
    ultimaReduccion = reducido;
    if (app) app.classList.toggle('movimiento-reducido', reducido);
    aplicarVista(true);
    alinearCamaraInicio();
    camTransicion = cfg.camara.transicionInicio;

    interfaz = M.interfaz.crear({
      cfg: cfg, documento: doc, ventana: win, acciones: acciones
    });

    refrescarInterfaz();
    aplicarAjustesAudio();
    if (interfaz) {
      interfaz.mostrarPortada(true);
      interfaz.mostrarFinal(false);
      interfaz.mostrarHud(false);
      interfaz.mostrarPista(false);
      interfaz.limpiarLlegada();
      interfaz.ocultarCapitulo();
    }
    if (app) app.setAttribute('data-modo', 'portada');

    escena.addEventListener('pointerdown', alPointerDown, { passive: false });
    win.addEventListener('pointerup', alPointerUp, true);
    win.addEventListener('pointercancel', alPointerUp, true);
    doc.addEventListener('keydown', alKeyDown);
    doc.addEventListener('keyup', alKeyUp);
    doc.addEventListener('pointerdown', despertarAudio, true);
    doc.addEventListener('keydown', despertarAudio, true);
    win.addEventListener('blur', alPerderFoco);
    doc.addEventListener('visibilitychange', alCambiarVisibilidad);
    win.addEventListener('resize', programarRedimension);
    win.addEventListener('orientationchange', programarRedimension);
    escena.addEventListener('contextmenu', function (ev) {
      if (modo === 'vuelo') ev.preventDefault();
    });
    try {
      var mq = win.matchMedia ? win.matchMedia('(prefers-reduced-motion: reduce)') : null;
      if (mq) {
        if (typeof mq.addEventListener === 'function') mq.addEventListener('change', function () { aplicarReduccion(); });
        else if (typeof mq.addListener === 'function') mq.addListener(function () { aplicarReduccion(); });
      }
    } catch (e5) { /* sin acción */ }

    var api = {
      instantanea: instantanea,
      irA: ejecutarIrA,
      avanzar: avanzar,
      sembrar: sembrar,
      metricas: metricas,
      iniciarVuelo: iniciarVuelo,
      irPortada: irPortada,
      pausar: pausar,
      reanudar: reanudar,
      estado: function () { return estado; },
      mundo: mundo,
      interfaz: function () { return interfaz; },
      audio: audio
    };
    J.instancia = api;

    iniciarBucle();

    if (esPrueba) {
      win.__monarcaPrueba = {
        instantanea: instantanea,
        irA: ejecutarIrA,
        avanzar: avanzar,
        sembrar: sembrar,
        metricas: metricas,
        colocar: function (x, y, vy) {
          posicionarVuelo(Number(x) || 0, Number(y) || 0, Number(vy) || 0);
          return instantanea();
        },
        estado: function () { return almacen.exportar(estado); },
        acciones: acciones
      };
    }
    if (escenaInicial) {
      try { ejecutarIrA(escenaInicial); } catch (e6) { /* sin acción */ }
    }
    return api;

  };

  // Arranque automático en el navegador (en Node no hay documento).
  if (typeof document !== 'undefined') {
    var auto = function () {
      if (document.getElementById('app') && !J.instancia) J.iniciar();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto);
    else auto();
  }

  // El arranque automático se define al final del archivo.
})(typeof window !== 'undefined' ? window : globalThis);
