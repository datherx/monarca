/*
 * MONARCA — El último horizonte
 * A DATHERX ORIGINAL EXPERIENCE
 * Licencia: GPL-3.0-or-later.
 *
 * interfaz.js — capa de interfaz y accesibilidad: portada, HUD, modales con
 * pila e inert, trampa de foco, restauración de foco, jardín, diario, ajustes,
 * exportación/importación y avisos. No conoce la física ni el bucle de juego.
 */
(function (global) {
  'use strict';

  var M = global.Monarca = global.Monarca || {};
  var U = M.nucleo;
  var I = M.interfaz = {};

  var NOMBRES_MODAL = ['pausa', 'jardin', 'diario', 'ajustes', 'creditos'];
  var VARIANTES = ['Marfil', 'Rosa', 'Ámbar', 'Oro'];
  var PALETAS_FLOR = [
    ['#F2E8D6', '#D8C8AE', '#D9A93B', '#FFE7A8'],
    ['#E7BDC4', '#C997A2', '#E6B450', '#FFE9B0'],
    ['#EFB053', '#C9872A', '#F8E2AE', '#FFF4D8'],
    ['#F1CC6C', '#D1A33F', '#8B531A', '#E8B450']
  ];
  var SVG_NS = 'http://www.w3.org/2000/svg';

  /**
   * opciones: { cfg, documento, ventana, acciones }
   * acciones: alComenzar, alReiniciarVuelo, alIrPortada, alPausar,
   *           alModalAbierto(nombre), alModalCerrado(nombre),
   *           alCambiarAjustes(ajustes), alExportar(), alImportarTexto(texto),
   *           alBorrarProgreso()
   */
  I.crear = function (opciones) {
    opciones = opciones || {};
    var doc = opciones.documento || global.document;
    var win = opciones.ventana || global;
    var cfg = opciones.cfg || M.config;
    var acciones = opciones.acciones || {};

    function $(id) { return doc.getElementById(id); }
    function invocar(nombre, a, b, c) {
      if (typeof acciones[nombre] === 'function') return acciones[nombre](a, b, c);
      return undefined;
    }

    var app = $('app');
    var escena = $('escena');
    var portada = $('portada');
    var finalEl = $('final');
    var hud = $('hud');
    var pista = $('pista-vuelo');
    var pistaSpanEscritorio = pista ? pista.querySelector('.pista-escritorio') : null;
    var pistaSpanTactil = pista ? pista.querySelector('.pista-tactil') : null;
    var avisoEl = $('aviso-vuelo');
    var anuncio = $('anuncio');
    var barra = $('barra-progreso');
    var barraRelleno = $('barra-progreso-relleno');
    var capaCapitulo = $('capa-capitulo');
    var capaLlegada = $('capa-llegada');
    var llegadaTitulo = $('llegada-titulo');
    var btnComenzar = $('btn-comenzar');
    var btnJardin = $('btn-jardin');
    var btnDiario = $('btn-diario');
    var btnCredito = $('btn-creditos');
    var btnAjustes = $('btn-ajustes');
    var btnFinalVolver = $('btn-final-volver');
    var btnFinalJardin = $('btn-final-jardin');
    var btnFinalDiario = $('btn-final-diario');
    var btnFinalPortada = $('btn-final-portada');
    var btnPausa = $('btn-pausa');
    var btnPausaAjustes = $('btn-pausa-ajustes');
    var btnPausaReiniciar = $('btn-pausa-reiniciar');
    var btnPausaPortada = $('btn-pausa-portada');
    var conteoJardin = $('portada-jardin-conteo');
    var estadoPortada = $('portada-estado');
    var candadoDiario = $('diario-candado');
    var finalFlores = $('final-flores');
    var jardinGrilla = $('jardin-grilla');
    var jardinResumen = $('jardin-resumen');
    var guiaCapitulo = capaCapitulo ? capaCapitulo.querySelector('.capa-capitulo-kicker') : null;

    var modales = {};
    for (var m = 0; m < NOMBRES_MODAL.length; m++) {
      var elModal = $('modal-' + NOMBRES_MODAL[m]);
      if (elModal) {
        modales[NOMBRES_MODAL[m]] = {
          nombre: NOMBRES_MODAL[m],
          raiz: elModal,
          panel: elModal.querySelector('.modal-panel')
        };
      }
    }

    // Ajustes (controles)
    var elSonido = $('ajuste-sonido');
    var elVolumen = $('ajuste-volumen');
    var elVolumenValor = $('ajuste-volumen-valor');
    var elAlternado = $('ajuste-alternado');
    var elAudioNota = $('ajustes-audio-nota');
    var elAlmacenNota = $('ajustes-almacen-nota');
    var radiosMovimiento = doc.querySelectorAll('input[name="reducir-movimiento"]');
    var elExportar = $('btn-exportar');
    var elImportarArchivoBtn = $('btn-importar-archivo');
    var elArchivo = $('ajuste-archivo');
    var elCampoExportado = $('campo-exportado');
    var elExportado = $('ajustes-exportado');
    var elImportarTexto = $('ajustes-importar-texto');
    var elImportarTextoBtn = $('btn-importar-texto');
    var elMensaje = $('ajustes-mensaje');
    var elBorrar = $('btn-borrar');
    var elConfirmacion = $('borrar-confirmacion');
    var elBorrarConfirmar = $('btn-borrar-confirmar');
    var elBorrarCancelar = $('btn-borrar-cancelar');
    var campoVolumen = elVolumen ? elVolumen.closest('.campo-volumen') : null;

    var pila = [];
    var portadaVisible = true;
    var finalVisible = false;
    var temporizadorPista = null;
    var temporizadorAviso = null;
    var temporizadorCapitulo = null;
    var temporizadorAnuncio = null;
    var ultimosAjustes = null;
    var ultimaInfo = { audioSoportado: true, almacenDisponible: true };
    var pistaVisible = false;

    var hijosApp = [];
    if (app) {
      for (var h = 0; h < app.children.length; h++) hijosApp.push(app.children[h]);
    }

    // -----------------------------------------------------------------------
    // Utilidades de foco y hovers
    // -----------------------------------------------------------------------

    var SELECTOR_ENFOCABLES = [
      'a[href]', 'button:not([disabled])',
      'input:not([disabled]):not([type="hidden"])',
      'textarea:not([disabled])', 'select:not([disabled])',
      '[tabindex]:not([tabindex="-1"])'
    ].join(',');

    function esVisible(el) {
      if (!el || !el.isConnected) return false;
      if (el.hidden) return false;
      return el.offsetParent !== null || el === doc.activeElement;
    }

    function enfocablesDe(contenedor) {
      if (!contenedor) return [];
      var nodos = contenedor.querySelectorAll(SELECTOR_ENFOCABLES);
      var lista = [];
      for (var i = 0; i < nodos.length; i++) {
        var n = nodos[i];
        if (n.getAttribute('aria-hidden') === 'true') continue;
        if (n.tabIndex < 0) continue;
        if (n.hidden) continue;
        if (n.offsetParent === null) continue;
        lista.push(n);
      }
      return lista;
    }

    function enfocar(el) {
      if (!el || typeof el.focus !== 'function') return;
      try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) { /* sin acción */ } }
    }

    function aplicarInert() {
      var top = pila.length ? pila[pila.length - 1].modal : null;
      for (var i = 0; i < hijosApp.length; i++) {
        var el = hijosApp[i];
        if (!el || el.id === 'anuncio') { if (el) el.inert = false; continue; }
        if (pila.length) {
          el.inert = el !== top.raiz;
        } else {
          el.inert = false;
        }
      }
      if (!pila.length) {
        if (portada) portada.inert = !portadaVisible;
        if (finalEl) finalEl.inert = !finalVisible;
      }
    }

    // -----------------------------------------------------------------------
    // Anuncios y avisos visuales
    // -----------------------------------------------------------------------

    function anunciar(texto) {
      if (!anuncio) return;
      texto = String(texto || '');
      if (temporizadorAnuncio) { win.clearTimeout(temporizadorAnuncio); temporizadorAnuncio = null; }
      anuncio.textContent = '';
      temporizadorAnuncio = win.setTimeout(function () {
        anuncio.textContent = texto;
        temporizadorAnuncio = null;
      }, 30);
    }

    function aviso(texto, duracion) {
      if (!avisoEl) return;
      if (temporizadorAviso) { win.clearTimeout(temporizadorAviso); temporizadorAviso = null; }
      if (!texto) {
        avisoEl.classList.remove('visible');
        avisoEl.textContent = '';
        return;
      }
      avisoEl.textContent = texto;
      avisoEl.classList.add('visible');
      temporizadorAviso = win.setTimeout(function () {
        avisoEl.classList.remove('visible');
        temporizadorAviso = null;
      }, duracion || 2300);
    }

    // -----------------------------------------------------------------------
    // Pista de control
    // -----------------------------------------------------------------------

    function actualizarPista(alternado) {
      var texto = alternado
        ? 'Toca una vez para aletear · Toca de nuevo para planear'
        : 'Mantén pulsado para aletear · Suelta para planear';
      if (pistaSpanEscritorio) pistaSpanEscritorio.textContent = texto;
      if (pistaSpanTactil) pistaSpanTactil.textContent = texto;
    }

    function mostrarPista(visible) {
      if (!pista) return;
      if (temporizadorPista) { win.clearTimeout(temporizadorPista); temporizadorPista = null; }
      pistaVisible = !!visible;
      if (visible) {
        pista.hidden = false;
        // Fuerza un cuadro antes de quitar la clase para que la transición se vea.
        pista.classList.remove('oculta');
      } else {
        pista.hidden = true;
        pista.classList.add('oculta');
      }
    }

    function atenuarPista(retardo) {
      if (!pista || pista.hidden) return;
      if (temporizadorPista) { win.clearTimeout(temporizadorPista); temporizadorPista = null; }
      retardo = retardo === undefined ? 600 : retardo;
      temporizadorPista = win.setTimeout(function () {
        pista.classList.add('oculta');
        temporizadorPista = win.setTimeout(function () {
          if (!pistaVisible) return;
          pista.hidden = true;
          temporizadorPista = null;
        }, 900);
      }, retardo);
    }

    function pistaEstaVisible() { return !!pista && !pista.hidden && !pista.classList.contains('oculta'); }

    // -----------------------------------------------------------------------
    // Capítulo y llegada
    // -----------------------------------------------------------------------

    function mostrarCapitulo(titulo, linea) {
      if (!capaCapitulo) return;
      if (temporizadorCapitulo) { win.clearTimeout(temporizadorCapitulo); temporizadorCapitulo = null; }
      var t = capaCapitulo.querySelector('.capa-capitulo-titulo');
      var l = capaCapitulo.querySelector('.capa-capitulo-linea');
      if (t && titulo) t.textContent = titulo;
      if (l && linea) l.textContent = linea;
      capaCapitulo.classList.remove('activa');
      // Reinicia la animación CSS.
      void capaCapitulo.offsetWidth;
      capaCapitulo.classList.add('activa');
      temporizadorCapitulo = win.setTimeout(function () {
        capaCapitulo.classList.remove('activa');
        temporizadorCapitulo = null;
      }, 3700);
    }

    function ocultarCapitulo() {
      if (!capaCapitulo) return;
      if (temporizadorCapitulo) { win.clearTimeout(temporizadorCapitulo); temporizadorCapitulo = null; }
      capaCapitulo.classList.remove('activa');
    }

    function mostrarLlegada(activa) {
      if (capaLlegada) capaLlegada.classList.toggle('llegada-activa', !!activa);
    }

    function mostrarTituloLlegada(visible) {
      if (llegadaTitulo) llegadaTitulo.classList.toggle('visible', !!visible);
    }

    function limpiarLlegada() {
      if (capaLlegada) capaLlegada.classList.remove('llegada-activa');
      if (llegadaTitulo) llegadaTitulo.classList.remove('visible');
    }

    // -----------------------------------------------------------------------
    // HUD, portada y pantalla final
    // -----------------------------------------------------------------------

    function mostrarHud(visible) {
      if (hud) hud.hidden = !visible;
    }

    function actualizarHud(progreso) {
      var p = U.limitar(Number(progreso) || 0, 0, 1);
      if (barraRelleno) barraRelleno.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      if (barra) {
        var pct = Math.round(p * 100);
        barra.setAttribute('aria-valuenow', String(pct));
        barra.setAttribute('aria-valuetext', pct + ' % del vuelo hacia el santuario');
      }
    }

    function mostrarPortada(visible) {
      portadaVisible = !!visible;
      if (!portada) return;
      portada.classList.toggle('oculta', !visible);
      portada.setAttribute('aria-hidden', visible ? 'false' : 'true');
      aplicarInert();
    }

    function mostrarFinal(visible) {
      finalVisible = !!visible;
      if (!finalEl) return;
      finalEl.hidden = !visible;
      finalEl.setAttribute('aria-hidden', visible ? 'false' : 'true');
      aplicarInert();
      if (visible && app) app.setAttribute('data-modo', 'final');
    }

    function contarVisitadas(estado, mundo) {
      var vistas = (estado && estado.jardin && estado.jardin.floresVisitadas) || [];
      var total = mundo && mundo.flores ? mundo.flores.length : 23;
      var n = 0;
      for (var i = 0; i < vistas.length; i++) {
        if (!mundo || M.mundo.florPorId(mundo, vistas[i])) n++;
      }
      return { n: n, total: total, vistas: vistas };
    }

    function actualizarPortada(estado, mundo) {
      var c = contarVisitadas(estado, mundo);
      var completado = !!(estado && estado.progreso && estado.progreso.capituloICompletado);
      if (conteoJardin) conteoJardin.textContent = c.n + ' / ' + c.total;
      if (btnJardin) {
        btnJardin.setAttribute('aria-label', 'Jardín: ' + c.n + ' de ' + c.total + ' flores iluminadas');
      }
      if (btnComenzar) btnComenzar.textContent = completado ? 'Volver a volar' : 'Comenzar';
      if (btnDiario) {
        btnDiario.disabled = !completado;
        if (completado) {
          btnDiario.removeAttribute('aria-describedby');
          btnDiario.setAttribute('aria-label', 'Diario de campo');
        } else {
          btnDiario.setAttribute('aria-describedby', 'diario-candado');
        }
      }
      if (candadoDiario) candadoDiario.hidden = completado;
      if (estadoPortada) {
        if (completado) {
          estadoPortada.hidden = false;
          estadoPortada.textContent = 'Capítulo I completado · ' + c.n + ' de ' + c.total + ' flores iluminadas.';
        } else if (c.n > 0) {
          estadoPortada.hidden = false;
          estadoPortada.textContent = 'Vuelo en curso · ' + c.n + ' de ' + c.total + ' flores iluminadas.';
        } else {
          estadoPortada.hidden = true;
          estadoPortada.textContent = '';
        }
      }
    }

    function actualizarFinal(estado, mundo) {
      if (!finalFlores) return;
      var c = contarVisitadas(estado, mundo);
      var texto = c.n + ' de ' + c.total + ' flores iluminadas en tu jardín.';
      if (c.n >= c.total) texto = 'Has iluminado las ' + c.total + ' flores del capítulo.';
      finalFlores.textContent = texto;
      if (btnFinalDiario) btnFinalDiario.disabled = false;
    }

    // -----------------------------------------------------------------------
    // Jardín
    // -----------------------------------------------------------------------

    function crearIconoFlor(variante, iluminada) {
      var pal = PALETAS_FLOR[variante % PALETAS_FLOR.length];
      var svg = doc.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('viewBox', '0 0 48 48');
      svg.setAttribute('class', 'jardin-icono');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('focusable', 'false');
      var angulos = [-90, -18, 54, 126, 198];
      for (var i = 0; i < angulos.length; i++) {
        var el = doc.createElementNS(SVG_NS, 'ellipse');
        var rad = angulos[i] * Math.PI / 180;
        el.setAttribute('cx', (24 + Math.cos(rad) * 10.5).toFixed(2));
        el.setAttribute('cy', (24 + Math.sin(rad) * 10.5).toFixed(2));
        el.setAttribute('rx', '8.4');
        el.setAttribute('ry', '6.4');
        el.setAttribute('transform', 'rotate(' + angulos[i] + ' ' + el.getAttribute('cx') + ' ' + el.getAttribute('cy') + ')');
        el.setAttribute('fill', i % 2 === 0 ? pal[0] : pal[1]);
        el.setAttribute('stroke', 'rgba(20,14,10,0.35)');
        el.setAttribute('stroke-width', '0.8');
        svg.appendChild(el);
      }
      var centro = doc.createElementNS(SVG_NS, 'circle');
      centro.setAttribute('cx', '24');
      centro.setAttribute('cy', '24');
      centro.setAttribute('r', '5.4');
      centro.setAttribute('fill', pal[2]);
      svg.appendChild(centro);
      var luz = doc.createElementNS(SVG_NS, 'circle');
      luz.setAttribute('cx', '22.4');
      luz.setAttribute('cy', '22.4');
      luz.setAttribute('r', '1.9');
      luz.setAttribute('fill', pal[3]);
      svg.appendChild(luz);
      if (iluminada) {
        var halo = doc.createElementNS(SVG_NS, 'circle');
        halo.setAttribute('cx', '24');
        halo.setAttribute('cy', '24');
        halo.setAttribute('r', '22');
        halo.setAttribute('fill', 'none');
        halo.setAttribute('stroke', 'rgba(240,213,138,0.34)');
        halo.setAttribute('stroke-width', '1.2');
        svg.appendChild(halo);
      }
      return svg;
    }

    function pintarJardin(estado, mundo) {
      if (!jardinGrilla) return;
      var c = contarVisitadas(estado, mundo);
      var vistos = c.vistas;
      while (jardinGrilla.firstChild) jardinGrilla.removeChild(jardinGrilla.firstChild);
      var flores = mundo && mundo.flores ? mundo.flores : [];
      for (var i = 0; i < flores.length; i++) {
        var f = flores[i];
        var vista = vistos.indexOf(f.id) >= 0;
        var nombreVar = VARIANTES[f.variante % VARIANTES.length];
        var li = doc.createElement('li');
        li.className = 'jardin-flor' + (vista ? ' visitada' : '');
        li.setAttribute('data-flor', f.id);
        li.setAttribute('aria-label', 'Flor ' + (i + 1) + ', ' + nombreVar + ': ' + (vista ? 'iluminada' : 'aún dormida'));
        li.appendChild(crearIconoFlor(f.variante, vista));
        var nom = doc.createElement('span');
        nom.className = 'jardin-nombre';
        nom.textContent = 'Flor ' + (i + 1) + ' · ' + nombreVar;
        li.appendChild(nom);
        var est = doc.createElement('span');
        est.className = 'jardin-estado';
        est.textContent = vista ? 'Iluminada' : 'Aún dormida';
        li.appendChild(est);
        jardinGrilla.appendChild(li);
      }
      if (jardinResumen) {
        if (c.n === 0) jardinResumen.textContent = 'Aún no has iluminado ninguna flor. Descansa en una flor de algodoncillo durante el vuelo.';
        else if (c.n >= c.total) jardinResumen.textContent = 'Has iluminado las ' + c.total + ' flores del Capítulo I.';
        else jardinResumen.textContent = 'Has iluminado ' + c.n + ' de ' + c.total + ' flores.';
      }
    }

    // -----------------------------------------------------------------------
    // Modales: pila, inert, foco y Escape
    // -----------------------------------------------------------------------

    function modalActual() {
      return pila.length ? pila[pila.length - 1].nombre : null;
    }

    function modalAbierto() { return pila.length > 0; }

    function abrirModal(nombre, op) {
      var info = modales[nombre];
      if (!info || info.raiz.hidden === false) return false;
      op = op || {};
      var entrada = {
        nombre: nombre,
        modal: info,
        disparador: op.disparador || doc.activeElement || null
      };
      info.raiz.hidden = false;
      pila.push(entrada);
      aplicarInert();
      // Enfoca el panel para que el lector de pantalla lea título y descripción.
      enfocar(info.panel);
      invocar('alModalAbierto', nombre);
      return true;
    }

    function cerrarModalActual() {
      if (!pila.length) return false;
      var entrada = pila.pop();
      entrada.modal.raiz.hidden = true;
      aplicarInert();
      var top = pila.length ? pila[pila.length - 1] : null;
      if (top) {
        enfocar(top.modal.panel);
      } else {
        var destino = entrada.disparador;
        if (destino && destino.isConnected && !destino.disabled && destino.offsetParent !== null && !destino.closest('[hidden]') && !destino.closest('.oculta')) {
          enfocar(destino);
        } else if (escena) {
          enfocar(escena);
        }
      }
      invocar('alModalCerrado', entrada.nombre);
      return true;
    }

    function cerrarTodos() {
      while (pila.length) {
        var entrada = pila.pop();
        entrada.modal.raiz.hidden = true;
      }
      aplicarInert();
    }

    // -----------------------------------------------------------------------
    // Ajustes
    // -----------------------------------------------------------------------

    function leerAjustesFormulario() {
      var base = ultimosAjustes || cfg.ajustes.porDefecto;
      var sonido = elSonido && !elSonido.disabled ? !!elSonido.checked : !!base.sonido;
      var volumen = elVolumen && !elVolumen.disabled ? U.limitar(Number(elVolumen.value) / 100, 0, 1) : Number(base.volumen);
      if (!isFinite(volumen)) volumen = 0.6;
      var mov = base.reducirMovimiento;
      for (var i = 0; i < radiosMovimiento.length; i++) {
        if (radiosMovimiento[i].checked) { mov = radiosMovimiento[i].value; break; }
      }
      var alternado = elAlternado ? !!elAlternado.checked : false;
      return {
        sonido: sonido,
        volumen: Math.round(volumen * 100) / 100,
        reducirMovimiento: mov,
        aleteoAlternado: alternado
      };
    }

    function actualizarVolumenUI() {
      if (!elVolumen || !elVolumenValor) return;
      var v = Number(elVolumen.value);
      if (!isFinite(v)) v = 60;
      elVolumenValor.textContent = Math.round(v) + ' %';
      if (campoVolumen) campoVolumen.classList.toggle('desactivado', !!(elVolumen.disabled || (elSonido && !elSonido.checked)));
    }

    function aplicarAjustesAlFormulario(ajustes, info) {
      ajustes = ajustes || cfg.ajustes.porDefecto;
      info = info || ultimaInfo;
      if (elSonido) {
        elSonido.checked = !!ajustes.sonido;
        elSonido.disabled = !info.audioSoportado;
      }
      if (elVolumen) {
        elVolumen.value = String(Math.round(U.limitar(Number(ajustes.volumen), 0, 1) * 100));
        elVolumen.disabled = !info.audioSoportado;
      }
      for (var i = 0; i < radiosMovimiento.length; i++) {
        radiosMovimiento[i].checked = radiosMovimiento[i].value === ajustes.reducirMovimiento;
      }
      if (elAlternado) elAlternado.checked = !!ajustes.aleteoAlternado;
      if (elAudioNota) elAudioNota.hidden = !!info.audioSoportado;
      if (elAlmacenNota) {
        elAlmacenNota.hidden = !!info.almacenDisponible;
        if (!info.almacenDisponible) {
          elAlmacenNota.textContent = 'Este navegador no permite guardar datos locales: el avance de esta sesión se perderá al cerrar. Puedes exportarlo a un archivo o texto.';
        }
      }
      actualizarVolumenUI();
    }

    function sincronizarAjustes(ajustes, info) {
      ultimosAjustes = {
        sonido: !!(ajustes && ajustes.sonido),
        volumen: ajustes ? Number(ajustes.volumen) : 0.6,
        reducirMovimiento: ajustes ? ajustes.reducirMovimiento : 'auto',
        aleteoAlternado: !!(ajustes && ajustes.aleteoAlternado)
      };
      if (info) ultimaInfo = info;
      aplicarAjustesAlFormulario(ultimosAjustes, ultimaInfo);
    }

    function mensajeAjustes(texto, tipo) {
      if (!elMensaje) return;
      elMensaje.textContent = texto || '';
      elMensaje.classList.remove('exito', 'error');
      if (tipo) elMensaje.classList.add(tipo);
    }

    function emitirCambioAjustes() {
      var nuevos = leerAjustesFormulario();
      ultimosAjustes = nuevos;
      actualizarVolumenUI();
      invocar('alCambiarAjustes', nuevos);
    }

    function importarTexto(texto) {
      var res = invocar('alImportarTexto', texto);
      if (!res) return;
      if (res.ok) {
        mensajeAjustes('Copia importada. Tu jardín, tu avance y tus ajustes se actualizaron.', 'exito');
        if (elImportarTexto) elImportarTexto.value = '';
        anunciar('Copia importada correctamente.');
      } else {
        var errores = res.errores && res.errores.length ? res.errores.join(' ') : 'Los datos no son válidos.';
        mensajeAjustes('No se pudo importar: ' + errores, 'error');
        anunciar('No se pudo importar la copia. Revisa el mensaje.');
      }
    }

    function exportar() {
      var res = invocar('alExportar');
      if (!res || !res.ok) {
        mensajeAjustes('No se pudo preparar la copia. Inténtalo de nuevo.', 'error');
        return;
      }
      var texto = res.texto;
      if (elExportado) elExportado.value = texto;
      if (elCampoExportado) elCampoExportado.hidden = false;
      var descargado = false;
      try {
        if (typeof Blob !== 'undefined' && win.URL && typeof win.URL.createObjectURL === 'function') {
          var blob = new Blob([texto], { type: 'application/json;charset=utf-8' });
          var url = win.URL.createObjectURL(blob);
          var a = doc.createElement('a');
          a.href = url;
          a.download = res.nombre || 'monarca-progreso.json';
          a.rel = 'noopener';
          a.style.display = 'none';
          doc.body.appendChild(a);
          a.click();
          doc.body.removeChild(a);
          win.setTimeout(function () { try { win.URL.revokeObjectURL(url); } catch (e) { /* sin acción */ } }, 2000);
          descargado = true;
        }
      } catch (e2) { descargado = false; }
      if (descargado) {
        mensajeAjustes('Copia lista: se intentó descargar monarca-progreso.json y también puedes copiar el texto de abajo.', 'exito');
      } else {
        mensajeAjustes('Copia lista abajo. Selecciona y copia el texto para guardarlo.', 'exito');
      }
      anunciar('Copia de progreso preparada.');
      if (elExportado) {
        try { elExportado.focus(); elExportado.select(); } catch (e3) { /* sin acción */ }
      }
    }

    // -----------------------------------------------------------------------
    // Eventos
    // -----------------------------------------------------------------------

    function alClic(id, fn) {
      var el = $(id);
      if (el) el.addEventListener('click', fn);
    }

    alClic('btn-comenzar', function () { invocar('alComenzar'); });
    alClic('btn-final-volver', function () { invocar('alComenzar'); });
    alClic('btn-final-portada', function () { invocar('alIrPortada'); });
    alClic('btn-jardin', function () { abrirModal('jardin', { disparador: btnJardin }); });
    alClic('btn-final-jardin', function () { abrirModal('jardin', { disparador: btnFinalJardin }); });
    alClic('btn-diario', function () { if (btnDiario && !btnDiario.disabled) abrirModal('diario', { disparador: btnDiario }); });
    alClic('btn-final-diario', function () { abrirModal('diario', { disparador: btnFinalDiario }); });
    alClic('btn-ajustes', function () { abrirModal('ajustes', { disparador: btnAjustes }); });
    alClic('btn-creditos', function () { abrirModal('creditos', { disparador: btnCredito }); });
    alClic('btn-pausa', function () { invocar('alPausar'); });
    alClic('btn-pausa-ajustes', function () { abrirModal('ajustes', { disparador: btnPausaAjustes }); });
    alClic('btn-pausa-reiniciar', function () {
      invocar('alReiniciarVuelo');
      cerrarModalActual();
    });
    alClic('btn-pausa-portada', function () {
      invocar('alIrPortada');
      cerrarModalActual();
    });

    // Cierre genérico de modales
    function manejarClicModal(ev) {
      var objetivo = ev.target;
      if (!objetivo || typeof objetivo.closest !== 'function') return;
      if (objetivo.closest('[data-cerrar-fondo]')) {
        cerrarModalActual();
        return;
      }
      var cerrar = objetivo.closest('[data-cerrar-modal]');
      if (cerrar) {
        var raiz = cerrar.closest('.modal');
        if (!raiz) return;
        // Sólo cierra el modal superior si el botón pertenece a ese modal.
        if (pila.length && pila[pila.length - 1].modal.raiz === raiz) {
          ev.preventDefault();
          cerrarModalActual();
        }
      }
    }
    for (var n = 0; n < NOMBRES_MODAL.length; n++) {
      var mod = modales[NOMBRES_MODAL[n]];
      if (mod) mod.raiz.addEventListener('click', manejarClicModal);
    }

    // Teclado global de modales: Escape, trampa de Tab y guardia de foco
    doc.addEventListener('keydown', function (ev) {
      if (!pila.length) return;
      var top = pila[pila.length - 1];
      if (ev.key === 'Escape' || ev.key === 'Esc') {
        ev.preventDefault();
        ev.stopPropagation();
        cerrarModalActual();
        return;
      }
      if (ev.key === 'Tab') {
        var lista = enfocablesDe(top.modal.panel);
        if (!lista.length) {
          ev.preventDefault();
          enfocar(top.modal.panel);
          return;
        }
        var actual = doc.activeElement;
        var idx = lista.indexOf(actual);
        if (ev.shiftKey) {
          if (idx <= 0) {
            ev.preventDefault();
            enfocar(lista[lista.length - 1]);
          }
        } else if (idx === -1 || idx === lista.length - 1) {
          ev.preventDefault();
          enfocar(lista[0]);
        }
      }
    }, true);

    doc.addEventListener('focusin', function (ev) {
      if (!pila.length) return;
      var top = pila[pila.length - 1];
      if (!top.modal.raiz.contains(ev.target)) {
        enfocar(top.modal.panel);
      }
    });

    // Controles de ajustes
    if (elSonido) {
      elSonido.addEventListener('change', function () {
        if (elSonido.checked && invocar('alActivarAudio')) { /* activa audio en gesto */ }
        emitirCambioAjustes();
      });
    }
    if (elVolumen) {
      elVolumen.addEventListener('input', function () {
        actualizarVolumenUI();
        emitirCambioAjustes();
      });
      elVolumen.addEventListener('change', emitirCambioAjustes);
    }
    for (var r = 0; r < radiosMovimiento.length; r++) {
      radiosMovimiento[r].addEventListener('change', emitirCambioAjustes);
    }
    if (elAlternado) elAlternado.addEventListener('change', emitirCambioAjustes);

    if (elExportar) elExportar.addEventListener('click', exportar);
    if (elImportarArchivoBtn && elArchivo) {
      elImportarArchivoBtn.addEventListener('click', function () {
        try { elArchivo.value = ''; elArchivo.click(); } catch (e) { mensajeAjustes('No se pudo abrir el selector de archivos. Pega la copia en el campo de texto.', 'error'); }
      });
      elArchivo.addEventListener('change', function () {
        var archivo = elArchivo.files && elArchivo.files[0];
        if (!archivo) return;
        if (archivo.size > 64000) {
          mensajeAjustes('No se pudo importar: el archivo es demasiado grande para ser una copia de MONARCA.', 'error');
          return;
        }
        if (typeof win.FileReader === 'undefined') {
          mensajeAjustes('No se pudo importar: este navegador no permite leer archivos. Pega la copia en el campo de texto.', 'error');
          return;
        }
        var lector = new win.FileReader();
        lector.onload = function () {
          importarTexto(String(lector.result || ''));
          elArchivo.value = '';
        };
        lector.onerror = function () {
          mensajeAjustes('No se pudo importar: no se pudo leer el archivo.', 'error');
          elArchivo.value = '';
        };
        try { lector.readAsText(archivo); } catch (e2) {
          mensajeAjustes('No se pudo importar: no se pudo leer el archivo.', 'error');
        }
      });
    }
    if (elImportarTextoBtn && elImportarTexto) {
      elImportarTextoBtn.addEventListener('click', function () {
        var texto = elImportarTexto.value || '';
        if (!texto.trim()) {
          mensajeAjustes('Pega primero el contenido de una copia de MONARCA.', 'error');
          enfocar(elImportarTexto);
          return;
        }
        importarTexto(texto);
      });
    }

    if (elBorrar) {
      elBorrar.addEventListener('click', function () {
        if (elConfirmacion) {
          elConfirmacion.hidden = false;
          if (elBorrarCancelar) enfocar(elBorrarCancelar);
          anunciar('Confirmación para borrar el progreso. Elige sí borrar todo o cancelar.');
        }
      });
    }
    if (elBorrarCancelar) {
      elBorrarCancelar.addEventListener('click', function () {
        if (elConfirmacion) elConfirmacion.hidden = true;
        enfocar(elBorrar);
      });
    }
    if (elBorrarConfirmar) {
      elBorrarConfirmar.addEventListener('click', function () {
        var res = invocar('alBorrarProgreso');
        if (elConfirmacion) elConfirmacion.hidden = true;
        if (res && res.ok) {
          mensajeAjustes('Progreso borrado. Tus ajustes se conservan.', 'exito');
          anunciar('Progreso borrado. Tus ajustes se conservan.');
        } else {
          mensajeAjustes('No se pudo borrar el progreso.', 'error');
        }
        enfocar(elBorrar);
      });
    }

    // -----------------------------------------------------------------------
    // API
    // -----------------------------------------------------------------------

    return {
      elementos: {
        app: app, escena: escena, portada: portada, final: finalEl,
        hud: hud, pista: pista, anuncio: anuncio
      },
      anunciar: anunciar,
      aviso: aviso,
      actualizarPista: actualizarPista,
      mostrarPista: mostrarPista,
      atenuarPista: atenuarPista,
      pistaVisible: pistaEstaVisible,
      mostrarCapitulo: mostrarCapitulo,
      ocultarCapitulo: ocultarCapitulo,
      mostrarLlegada: mostrarLlegada,
      mostrarTituloLlegada: mostrarTituloLlegada,
      limpiarLlegada: limpiarLlegada,
      mostrarHud: mostrarHud,
      actualizarHud: actualizarHud,
      mostrarPortada: mostrarPortada,
      mostrarFinal: mostrarFinal,
      actualizarPortada: actualizarPortada,
      actualizarFinal: actualizarFinal,
      pintarJardin: pintarJardin,
      sincronizarAjustes: sincronizarAjustes,
      mensajeAjustes: mensajeAjustes,
      modalActual: modalActual,
      modalAbierto: modalAbierto,
      abrirModal: abrirModal,
      cerrarModalActual: cerrarModalActual,
      cerrarTodos: cerrarTodos,
      enfocar: enfocar,
      enfocarEscena: function () { enfocar(escena); },
      enfocarFinal: function () { enfocar(finalEl); },
      guiaCapitulo: guiaCapitulo
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
