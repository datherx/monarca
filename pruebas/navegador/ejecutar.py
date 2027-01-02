#!/usr/bin/env python3
"""Suite de pruebas reales de MONARCA en Firefox headless vía Marionette.

Uso:
    python3 pruebas/navegador/ejecutar.py
    python3 pruebas/navegador/ejecutar.py --solo pausa
    python3 pruebas/navegador/ejecutar.py --conservar

No modifica la obra: copia index.html a un directorio temporal con un
pequeño script de captura de errores y enlaza js/, css/ y assets/.
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
import tempfile
import threading
import time
import traceback
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from marioneta import Cliente, ErrorMarioneta, preparar_app  # noqa: E402

PRUEBAS = []


def prueba(nombre):
    def deco(fn):
        PRUEBAS.append((nombre, fn))
        return fn
    return deco


class Contexto:
    def __init__(self, cliente: Cliente, url: str, tmp: Path):
        self.c = cliente
        self.url = url
        self.tmp = tmp
        self.descargas = cliente.descargas
        self.cargada = False

    # --- utilidades básicas -------------------------------------------------

    def js(self, script, *args):
        return self.c.js(script, *args)

    def js_async(self, script, *args):
        return self.c.js_async(script, *args)

    def sleep(self, segundos):
        time.sleep(segundos)

    def check(self, cond, mensaje="condición fallida"):
        if not cond:
            raise AssertionError(mensaje)

    def igual(self, real, esperado, mensaje=""):
        if real != esperado:
            raise AssertionError(f"{mensaje + ': ' if mensaje else ''}esperado {esperado!r}, obtenido {real!r}")

    def wait_js(self, expresion, timeout=6.0, mensaje=None):
        limite = time.monotonic() + timeout
        ultimo = None
        while time.monotonic() < limite:
            try:
                if self.js("return !!(" + expresion + ")"):
                    return True
            except Exception as exc:  # la página puede estar navegando
                ultimo = exc
            time.sleep(0.05)
        raise AssertionError(mensaje or f"tiempo agotado esperando: {expresion} ({ultimo})")

    def revisar_errores(self):
        errs = self.js("return (window.__erroresPrueba || []).slice()") or []
        if errs:
            raise AssertionError("errores de consola/página: " + " | ".join(str(e) for e in errs[:5]))

    def fresh(self, query="?pruebas=1", limpiar=True):
        if not self.cargada:
            self.c.navegar(self.url + "?pruebas=1")
            self.wait_js("window.__monarcaPrueba && document.readyState === 'complete'")
            self.cargada = True
        if limpiar:
            self.js("try { localStorage.clear(); } catch (e) {} return true;")
        self.c.navegar(self.url + query)
        self.wait_js("window.__monarcaPrueba && document.readyState === 'complete'", timeout=8)
        self.sleep(0.08)

    def recargar(self, query="?pruebas=1"):
        self.c.navegar(self.url + query)
        self.wait_js("window.__monarcaPrueba && document.readyState === 'complete'", timeout=8)
        self.sleep(0.08)

    def click(self, selector):
        sel = json.dumps(selector)
        ok = self.js(f"var e = document.querySelector({sel}); if (!e) return false; e.click(); return true;")
        self.check(ok, f"no existe el elemento {selector}")
        self.sleep(0.05)

    def inst(self):
        return self.js("return window.__monarcaPrueba.instantanea()")

    def metricas(self):
        return self.js("return window.__monarcaPrueba.metricas()")

    def estado_local(self):
        return self.js("""
          try {
            var t = localStorage.getItem('monarca.estado.v1');
            return t ? JSON.parse(t) : null;
          } catch (e) { return null; }
        """)

    def datos_mundo(self):
        return self.js("""
          var cfg = Monarca.config, w = Monarca.mundo.generar(cfg);
          var flores = {};
          w.flores.forEach(function (f) { flores[f.id] = { id: f.id, x: f.x, y: f.y, indice: f.indice }; });
          return {
            flores: flores, total: w.flores.length,
            termica: { x: w.termicas[0].x, ancho: w.termicas[0].ancho, id: w.termicas[0].id },
            termicas: w.termicas.length, longitud: w.longitud, sueloY: cfg.mundo.sueloY
          };
        """)

    def activo_id(self):
        return self.js("""
          var a = document.activeElement;
          if (!a) return '';
          return a.id || a.className || a.tagName;
        """)

    def anuncio(self):
        return self.js("return document.getElementById('anuncio').textContent")

    def iniciar_vuelo(self):
        self.click("#btn-comenzar")
        self.wait_js("window.__monarcaPrueba.instantanea().modo === 'vuelo'")
        self.sleep(0.25)

    def medir_objetivos(self, ambito="todo"):
        """Devuelve controles operables visibles menores a 44x44 px."""
        return self.js("""
          var ambito = arguments[0];
          var raiz = ambito === 'todo' ? document : document.querySelector(ambito);
          if (!raiz) return [{id: 'ambito-inexistente:' + ambito, w: 0, h: 0}];
          var els = raiz.querySelectorAll('button, a[href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"]):not(.escena)');
          var malos = [];
          var total = 0;
          for (var i = 0; i < els.length; i++) {
            var e = els[i];
            if (e.closest('[hidden]')) continue;
            if (e.disabled) continue;
            if (e.getAttribute('aria-hidden') === 'true' || e.tabIndex === -1) continue;
            var cs = getComputedStyle(e);
            if (cs.display === 'none' || cs.visibility === 'hidden') continue;
            var r = e.getBoundingClientRect();
            // Los switches y radios nativos se ocultan visualmente (1x1): el
            // área táctil real es su <label> contenedor o su label asociado.
            if (e.tagName === 'INPUT' && (r.width <= 2 || r.height <= 2 || cs.clip === 'rect(0px, 0px, 0px, 0px)' || cs.clipPath === 'inset(50%)')) {
              var lab = e.closest('label') || (e.id ? document.querySelector('label[for="' + e.id + '"]') : null);
              if (!lab) continue;
              var cs2 = getComputedStyle(lab);
              if (cs2.display === 'none' || cs2.visibility === 'hidden') continue;
              r = lab.getBoundingClientRect();
            } else if (r.width === 0 || r.height === 0) {
              var lab2 = e.closest('label');
              if (lab2) {
                var cs3 = getComputedStyle(lab2);
                if (cs3.display === 'none' || cs3.visibility === 'hidden') continue;
                r = lab2.getBoundingClientRect();
              } else {
                continue;
              }
            }
            if (r.width < 1 && r.height < 1) continue;
            total++;
            if (r.width < 44 || r.height < 44) {
              malos.push({
                id: e.id || e.className || e.tagName,
                w: Math.round(r.width * 10) / 10,
                h: Math.round(r.height * 10) / 10
              });
            }
          }
          return malos;
        """, ambito)

    def comprobar_objetivos(self, ambito, etiqueta):
        malos = self.medir_objetivos(ambito) or []
        self.check(not malos, f"objetivos menores a 44 px en {etiqueta}: {malos[:6]}")


# ---------------------------------------------------------------------------
# Pruebas
# ---------------------------------------------------------------------------

@prueba("arranque: portada, hook de pruebas y recursos solo locales")
def prueba_arranque(ctx):
    ctx.c.ventana(1280, 806)
    ctx.fresh()
    s = ctx.inst()
    ctx.igual(s["modo"], "portada")
    ctx.check(s["portadaVisible"] and not s["hudVisible"] and not s["finalVisible"], "estado inicial de capas")
    ctx.igual(s["modal"], None)
    ctx.igual(ctx.js("return document.title"), "MONARCA — El último horizonte")
    ctx.igual(ctx.js("return document.documentElement.lang"), "es-MX")
    # En file:// Firefox puede no exponer Resource Timing; validamos por DOM.
    info = ctx.js("""
      // Solo scripts con src: el harness inyecta un <script> inline de errores.
      var scripts = Array.prototype.filter.call(document.scripts, function (s) { return !!s.src; })
        .map(function (s) { return s.src; });
      var hojas = Array.prototype.map.call(document.styleSheets, function (h) { return h.href || ''; });
      // santuario.js se integra a Monarca.escenario (no crea namespace propio).
      var modulos = ['nucleo', 'config', 'almacenamiento', 'mundo', 'fisica', 'particulas',
        'mariposa', 'escenario', 'audio', 'interfaz', 'juego'].filter(function (n) { return !Monarca[n]; });
      var santuario = !!(Monarca.escenario && typeof Monarca.escenario.dibujarSantuario === 'function' &&
        typeof Monarca.escenario.crearRecursosSantuario === 'function');
      return {
        scripts: scripts, hojas: hojas, modulos: modulos, santuario: santuario,
        fuentes: document.fonts ? document.fonts.size : -1,
        fuentesListas: document.fonts ? document.fonts.status : 'ausente',
        timing: performance.getEntriesByType('resource').map(function (e) { return e.name; })
      };
    """)
    ctx.igual(len(info["scripts"]), 12, "scripts locales cargados")
    ctx.check(all(r.endswith(".js") and "/js/" in r for r in info["scripts"]), "solo scripts locales de js/")
    ctx.check(any(r.endswith("js/juego.js") for r in info["scripts"]), "juego.js debe estar cargado")
    for r in info["scripts"] + info["hojas"] + info["timing"]:
        if r:
            ctx.check(r.startswith("file://"), f"recurso no local: {r}")
    ctx.igual(info["modulos"], [], "todos los módulos de Monarca deben existir")
    ctx.check(info["santuario"] is True, "santuario.js debe integrarse a Monarca.escenario")
    ctx.check(len(info["hojas"]) >= 1, "hoja de estilos cargada")
    ctx.check(info["fuentes"] >= 1 and info["fuentesListas"] == "loaded", f"fuentes locales: {info['fuentes']}/{info['fuentesListas']}")
    ctx.comprobar_objetivos("#portada", "portada")


@prueba("vuelo: comenzar, mantener para aletear y soltar para planear (teclado y puntero)")
def prueba_controles(ctx):
    ctx.c.ventana(1280, 806)
    ctx.fresh()
    ctx.iniciar_vuelo()
    s0 = ctx.inst()
    ctx.check(s0["hudVisible"] and s0["pistaVisible"], "HUD y pista visibles en vuelo")
    ctx.check(not s0["portadaVisible"], "la portada debe ocultarse")
    ctx.check(s0["descanso"] and s0["descanso"]["tipo"] == "inicio", "debe iniciar posada en la flor inicial")

    ctx.js("document.dispatchEvent(new KeyboardEvent('keydown', {key: ' ', code: 'Space', bubbles: true, cancelable: true}));")
    ctx.sleep(0.5)
    s1 = ctx.inst()
    ctx.check(s1["activo"] is True, "Espacio mantenido debe activar el aleteo")
    ctx.check(s1["descanso"] is None, "el aleteo debe despegar de la flor")
    ctx.check(s1["vy"] < 0, f"debe ascender, vy={s1['vy']}")
    ctx.js("document.dispatchEvent(new KeyboardEvent('keyup', {key: ' ', code: 'Space', bubbles: true, cancelable: true}));")
    ctx.sleep(0.12)
    ctx.check(ctx.inst()["activo"] is False, "soltar Espacio debe desactivar el aleteo")

    ctx.js("""
      var e = document.getElementById('escena');
      e.dispatchEvent(new PointerEvent('pointerdown', {pointerType: 'mouse', button: 0, pointerId: 7, bubbles: true, cancelable: true}));
    """)
    ctx.sleep(0.12)
    ctx.check(ctx.inst()["activo"] is True, "puntero abajo debe activar el aleteo")
    ctx.js("window.dispatchEvent(new PointerEvent('pointerup', {pointerType: 'mouse', button: 0, pointerId: 7, bubbles: true}));")
    ctx.sleep(0.12)
    ctx.check(ctx.inst()["activo"] is False, "soltar el puntero debe planear")
    ctx.check(ctx.estado_local() is not None, "el vuelo en curso no debe exigir guardar hasta eventos")


@prueba("flores: posado en flor, jardín persistente, despegue y posado en suelo")
def prueba_flores(ctx):
    ctx.c.ventana(1280, 806)
    ctx.fresh()
    ctx.iniciar_vuelo()
    mundo = ctx.datos_mundo()
    f2 = mundo["flores"]["F2"]
    ctx.js("window.__monarcaPrueba.colocar(arguments[0], arguments[1], 0)", f2["x"] - 1, f2["y"] + 14)
    ctx.js("return window.__monarcaPrueba.avanzar(0.25, false)")
    s = ctx.inst()
    ctx.check(s["descanso"] and s["descanso"]["tipo"] == "flor", f"debía posarse en flor: {s['descanso']}")
    ctx.igual(s["descanso"]["florId"], "F2")
    ctx.check("F2" in s["flores"], "F2 debe quedar en el jardín")
    ctx.sleep(0.08)
    # La flor de inicio (F1) se registra al comenzar el vuelo; F2 la acompaña.
    ctx.check("Jardín: 2 de 23" in ctx.anuncio(), f"anuncio de jardín: {ctx.anuncio()!r}")
    guardado = ctx.estado_local()
    ctx.check(guardado is not None, "el estado debe estar en localStorage")
    ctx.igual(guardado["jardin"]["floresVisitadas"], ["F1", "F2"])
    ctx.igual(guardado["ajustes"]["volumen"], 0.6)

    ctx.js("window.__monarcaPrueba.avanzar(0.2, true)")
    s2 = ctx.inst()
    ctx.check(s2["descanso"] is None and s2["vy"] < 0, "el aleteo debe despegar de la flor")

    suelo = mundo["sueloY"]
    ctx.js("window.__monarcaPrueba.colocar(1000, arguments[0], 40)", suelo - 31)
    ctx.js("return window.__monarcaPrueba.avanzar(0.4, false)")
    s3 = ctx.inst()
    ctx.check(s3["descanso"] and s3["descanso"]["tipo"] == "suelo", f"debía posarse en el suelo: {s3['descanso']}")
    ctx.check(abs(s3["y"] - (suelo - 30)) < 0.01, f"altura de suelo: {s3['y']}")


@prueba("térmica, llegada y pantalla final")
def prueba_termica_llegada(ctx):
    ctx.c.ventana(1280, 806)
    ctx.fresh()
    ctx.iniciar_vuelo()
    mundo = ctx.datos_mundo()
    t = mundo["termica"]
    ctx.js("window.__monarcaPrueba.colocar(arguments[0], 400, 0)", t["x"] - 70)
    r = ctx.js("var s = window.__monarcaPrueba.avanzar(1.2, false); return {s: s, aviso: document.getElementById('aviso-vuelo').textContent};")
    s = r["s"]
    ctx.check(s["enTermica"] is True and s["indiceTermica"] == 0, f"debe estar en T1: {s['enTermica']}/{s['indiceTermica']}")
    ctx.check(s["vy"] <= -115.5, f"la térmica debe elevar, vy={s['vy']}")
    ctx.check(s["y"] < 400, "la altura debe disminuir dentro de la térmica")
    ctx.check("Corriente térmica" in (r["aviso"] or ""), f"aviso de térmica: {r['aviso']!r}")

    ctx.js("window.__monarcaPrueba.colocar(arguments[0], 300, 0)", mundo["longitud"] - 8)
    ctx.js("return window.__monarcaPrueba.avanzar(0.3, false)")
    s2 = ctx.inst()
    ctx.igual(s2["modo"], "llegada")
    ctx.check(s2["completado"] is True, "el capítulo debe completarse al llegar")
    guardado = ctx.estado_local()
    ctx.check(guardado and guardado["progreso"]["capituloICompletado"] is True, "persistencia de capítulo completado")

    ctx.js("return window.__monarcaPrueba.avanzar(8, false)")
    s3 = ctx.inst()
    ctx.igual(s3["modo"], "final")
    ctx.check(s3["finalVisible"] and not s3["hudVisible"], "capa final visible sin HUD")
    ctx.sleep(0.05)
    ctx.igual(ctx.activo_id(), "final")
    ctx.check(ctx.js("return document.getElementById('final').hidden") is False, "#final visible")
    ctx.check("1 de 23" in ctx.js("return document.getElementById('final-flores').textContent"), "conteo en pantalla final")


@prueba("pausa: Escape congela, inert, pila de modales, trampa de foco y reanudar")
def prueba_pausa(ctx):
    ctx.c.ventana(1280, 806)
    ctx.fresh()
    ctx.iniciar_vuelo()
    ctx.sleep(0.4)
    ctx.js("document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', code: 'Escape', bubbles: true, cancelable: true}));")
    ctx.sleep(0.4)
    s = ctx.inst()
    ctx.igual(s["modo"], "pausa")
    ctx.igual(s["modal"], "pausa")
    ctx.check(ctx.js("return document.getElementById('modal-pausa').hidden") is False, "modal pausa visible")
    ctx.check(ctx.js("return document.getElementById('escena').inert") is True, "escena inerte durante pausa")
    ctx.check(ctx.js("return document.getElementById('portada').inert") is True, "portada inerte durante pausa")
    ctx.check(ctx.js("return document.getElementById('modal-pausa').inert") is False, "modal activo no inerte")
    ctx.check(ctx.js("return !!document.activeElement.closest('#modal-pausa')"), "foco debe estar dentro del modal")
    ctx.sleep(0.1)
    ctx.check("Vuelo en pausa" in ctx.anuncio(), f"anuncio de pausa: {ctx.anuncio()!r}")

    t0 = ctx.inst()["tiempo"]
    ctx.sleep(0.45)
    ctx.igual(ctx.inst()["tiempo"], t0, "el tiempo debe congelarse en pausa")

    # Trampa de foco: Shift+Tab desde el panel va al último; Tab desde el último va al primero.
    ctx.js("document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', shiftKey: true, bubbles: true, cancelable: true}));")
    ctx.sleep(0.05)
    ctx.igual(ctx.activo_id(), "btn-pausa-portada")
    ctx.js("document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', bubbles: true, cancelable: true}));")
    ctx.sleep(0.05)
    ctx.check(ctx.js("return !!document.activeElement.closest('#modal-pausa') && document.activeElement.classList.contains('boton-cerrar')"), "Tab debe envolver al primer control")

    # Modal anidado de ajustes: pausa queda inerte, Escape cierra solo ajustes.
    ctx.click("#btn-pausa-ajustes")
    ctx.sleep(0.4)
    s2 = ctx.inst()
    ctx.igual(s2["modal"], "ajustes")
    ctx.igual(s2["modo"], "pausa")
    ctx.check(ctx.js("return document.getElementById('modal-ajustes').hidden") is False, "ajustes visible")
    ctx.check(ctx.js("return document.getElementById('modal-pausa').inert") is True, "pausa inerte bajo ajustes")
    ctx.check(ctx.js("return document.getElementById('modal-ajustes').inert") is False, "ajustes activo")
    ctx.check(ctx.js("return !!document.activeElement.closest('#modal-ajustes')"), "foco en ajustes")
    ctx.js("document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', code: 'Escape', bubbles: true, cancelable: true}));")
    ctx.sleep(0.4)
    s3 = ctx.inst()
    ctx.igual(s3["modal"], "pausa")
    ctx.igual(s3["modo"], "pausa")
    ctx.check(ctx.js("return document.getElementById('modal-pausa').hidden") is False, "pausa sigue abierta")
    ctx.check(ctx.js("return !!document.activeElement.closest('#modal-pausa')"), "foco vuelve a pausa")

    ctx.click("#btn-continuar")
    ctx.sleep(0.3)
    s4 = ctx.inst()
    ctx.igual(s4["modal"], None)
    ctx.igual(s4["modo"], "vuelo")
    ctx.check(ctx.js("return document.getElementById('escena').inert") is False, "escena deja de ser inerte")
    t1 = s4["tiempo"]
    ctx.sleep(0.3)
    ctx.check(ctx.inst()["tiempo"] > t1, "el tiempo debe correr de nuevo")
    ctx.igual(ctx.activo_id(), "escena")


@prueba("ajustes: aleteo alternado, volumen, movimiento reducido y persistencia tras recargar")
def prueba_ajustes(ctx):
    ctx.c.ventana(1280, 806)
    ctx.fresh()
    ctx.click("#btn-ajustes")
    ctx.sleep(0.4)
    ctx.igual(ctx.inst()["modal"], "ajustes")
    ctx.check(ctx.js("return !!document.activeElement.closest('#modal-ajustes')"), "foco inicial en ajustes")
    ctx.click('label[for="ajuste-alternado"]')
    ctx.js("""
      var r = document.getElementById('ajuste-volumen');
      r.value = '25';
      r.dispatchEvent(new Event('input', {bubbles: true}));
    """)
    ctx.click('.segmento input[value="si"]')
    ctx.sleep(0.1)
    ajustes = ctx.inst()["ajustes"]
    ctx.igual(ajustes["aleteoAlternado"], True)
    ctx.igual(ajustes["volumen"], 0.25)
    ctx.igual(ajustes["reducirMovimiento"], "si")
    ctx.check(ctx.inst()["modoReducido"] is True, "movimiento reducido activo")
    ctx.check(ctx.js("return document.getElementById('app').classList.contains('movimiento-reducido')") is True, "clase de movimiento reducido")
    m = ctx.metricas()
    ctx.igual(m["particulas"]["capacidad"], 90)
    ctx.igual(m["particulas"]["luciernagas"], 10)
    ctx.igual(m["particulas"]["polen"], 10)
    ctx.click("#btn-ajustes-cerrar")
    ctx.sleep(0.4)
    ctx.igual(ctx.inst()["modal"], None)
    ctx.igual(ctx.activo_id(), "btn-ajustes", "el foco debe volver al disparador")

    ctx.iniciar_vuelo()
    ctx.js("document.dispatchEvent(new KeyboardEvent('keydown', {key: ' ', code: 'Space', bubbles: true, cancelable: true}));")
    ctx.sleep(0.15)
    ctx.check(ctx.inst()["activo"] is True, "primer toque activa aleteo alternado")
    ctx.js("document.dispatchEvent(new KeyboardEvent('keyup', {key: ' ', code: 'Space', bubbles: true, cancelable: true}));")
    ctx.sleep(0.2)
    ctx.check(ctx.inst()["activo"] is True, "soltar no desactiva en modo alternado")
    ctx.js("document.dispatchEvent(new KeyboardEvent('keydown', {key: ' ', code: 'Space', bubbles: true, cancelable: true}));")
    ctx.sleep(0.15)
    ctx.check(ctx.inst()["activo"] is False, "segundo toque desactiva aleteo alternado")
    ctx.js("document.dispatchEvent(new KeyboardEvent('keyup', {key: ' ', code: 'Space', bubbles: true, cancelable: true}));")
    ctx.sleep(0.1)
    ctx.check(ctx.inst()["activo"] is False, "sigue inactivo tras soltar")

    ctx.revisar_errores()
    ctx.recargar()
    s = ctx.inst()
    ctx.igual(s["modo"], "portada")
    ctx.igual(s["ajustes"]["aleteoAlternado"], True)
    ctx.igual(s["ajustes"]["volumen"], 0.25)
    ctx.igual(s["ajustes"]["reducirMovimiento"], "si")
    ctx.check(s["modoReducido"] is True, "modo reducido persiste")
    m2 = ctx.metricas()
    ctx.igual(m2["particulas"]["capacidad"], 90)
    ctx.igual(m2["particulas"]["luciernagas"], 10)
    ctx.click("#btn-ajustes")
    ctx.sleep(0.4)
    ctx.check(ctx.js("return document.querySelector('.segmento input[value=\"si\"]').checked") is True, "radio persistido")
    ctx.check(ctx.js("return document.getElementById('ajuste-alternado').checked") is True, "switch persistido")
    ctx.igual(ctx.js("return document.getElementById('ajuste-volumen').value"), "25")


@prueba("final: diario, portada, jardín y recarga con todo el progreso")
def prueba_final_diario(ctx):
    ctx.c.ventana(1280, 806)
    ctx.fresh()
    ctx.iniciar_vuelo()
    mundo = ctx.datos_mundo()
    f2 = mundo["flores"]["F2"]
    ctx.js("window.__monarcaPrueba.colocar(arguments[0], arguments[1], 0)", f2["x"] - 1, f2["y"] + 14)
    ctx.js("return window.__monarcaPrueba.avanzar(0.25, false)")
    ctx.js("window.__monarcaPrueba.colocar(arguments[0], 300, 0)", mundo["longitud"] - 8)
    ctx.js("return window.__monarcaPrueba.avanzar(0.3, false)")
    ctx.js("return window.__monarcaPrueba.avanzar(8, false)")
    s = ctx.inst()
    ctx.igual(s["modo"], "final")
    ctx.check(s["finalVisible"], "final visible")
    ctx.check(ctx.js("return document.getElementById('final').hidden") is False, "#final visible")
    ctx.sleep(0.05)
    ctx.check("2 de 23" in ctx.js("return document.getElementById('final-flores').textContent"),
              f"flores en final: {ctx.js('return document.getElementById(\"final-flores\").textContent')!r}")
    ctx.igual(ctx.inst()["diarioLeido"], False)

    ctx.click("#btn-final-diario")
    ctx.sleep(0.4)
    s2 = ctx.inst()
    ctx.igual(s2["modal"], "diario")
    ctx.check(s2["diarioLeido"] is True, "abrir diario lo marca leído")
    ctx.check(ctx.js("return document.getElementById('modal-diario').hidden") is False, "modal diario visible")
    ctx.check(ctx.js("return document.getElementById('escena').inert") is True, "escena inerte con diario")
    ctx.check(ctx.js("return document.getElementById('final').inert") is True, "final inerte con diario")
    ctx.click("#modal-diario .modal-pie [data-cerrar-modal]")
    ctx.sleep(0.4)
    ctx.igual(ctx.inst()["modal"], None)
    ctx.igual(ctx.activo_id(), "btn-final-diario", "foco vuelve al botón del diario")
    ctx.check((ctx.estado_local() or {}).get("diario", {}).get("leido") is True, "diario leído persistido")

    ctx.click("#btn-final-portada")
    ctx.sleep(0.4)
    s3 = ctx.inst()
    ctx.igual(s3["modo"], "portada")
    ctx.check(s3["portadaVisible"] and not s3["finalVisible"], "de vuelta a portada")
    ctx.check(ctx.js("return document.getElementById('btn-diario').disabled") is False, "diario habilitado tras completar")
    ctx.igual(ctx.js("return document.getElementById('portada-jardin-conteo').textContent.trim()"), "2 / 23")
    ctx.check(ctx.js("return document.getElementById('portada-estado').hidden") is False, "estado de portada visible")
    ctx.check("Capítulo I completado" in ctx.js("return document.getElementById('portada-estado').textContent"), "texto de capítulo completado")

    ctx.revisar_errores()
    ctx.recargar()
    s4 = ctx.inst()
    ctx.igual(s4["modo"], "portada")
    ctx.check("F2" in s4["flores"], "flor persistida tras recargar")
    ctx.check(s4["completado"] is True, "capítulo persistido tras recargar")
    ctx.check(s4["diarioLeido"] is True, "diario persistido tras recargar")
    ctx.check(ctx.js("return document.getElementById('btn-diario').disabled") is False, "diario sigue habilitado")
    ctx.igual(ctx.js("return document.getElementById('portada-jardin-conteo').textContent.trim()"), "2 / 23")


@prueba("datos: exportar a archivo/texto, borrar conservando ajustes, importar y rechazar copias inválidas")
def prueba_datos(ctx):
    ctx.c.ventana(1280, 806)
    ctx.fresh()
    ctx.click("#btn-ajustes")
    ctx.sleep(0.4)
    importado = {
        "version": 1,
        "ajustes": {"sonido": True, "volumen": 0.25, "reducirMovimiento": "si", "aleteoAlternado": True},
        "progreso": {"capituloICompletado": True},
        "jardin": {"floresVisitadas": ["F2", "F3"]},
        "diario": {"leido": True},
    }
    ctx.js("""
      var t = document.getElementById('ajustes-importar-texto');
      t.value = arguments[0];
      t.dispatchEvent(new Event('input', {bubbles: true}));
    """, json.dumps(importado))
    ctx.click("#btn-importar-texto")
    ctx.sleep(0.15)
    s = ctx.inst()
    ctx.check("F2" in s["flores"] and "F3" in s["flores"], f"flores importadas: {s['flores']}")
    ctx.check(s["completado"] and s["diarioLeido"], "progreso importado")
    ctx.igual(s["ajustes"]["reducirMovimiento"], "si")
    ctx.check(s["modoReducido"] is True, "importar aplica movimiento reducido")
    msg = ctx.js("return {t: document.getElementById('ajustes-mensaje').textContent, c: document.getElementById('ajustes-mensaje').className};")
    ctx.check("Copia importada" in msg["t"] and "exito" in msg["c"], f"mensaje de importación: {msg}")
    ctx.igual(ctx.js("return document.getElementById('ajustes-importar-texto').value"), "")

    # Exportar: archivo descargado y textarea visible.
    ctx.click("#btn-exportar")
    archivo = ctx.descargas / "monarca-progreso.json"
    limite = time.monotonic() + 4
    while not archivo.exists() and time.monotonic() < limite:
        time.sleep(0.05)
    ctx.check(archivo.exists(), f"no se descargó {archivo}")
    datos_archivo = json.loads(archivo.read_text(encoding="utf-8"))
    ctx.check("F2" in datos_archivo["jardin"]["floresVisitadas"], "archivo exportado con jardín")
    ctx.check(datos_archivo["progreso"]["capituloICompletado"] is True, "archivo exportado con progreso")
    exportado = ctx.js("return {hidden: document.getElementById('campo-exportado').hidden, texto: document.getElementById('ajustes-exportado').value};")
    ctx.check(exportado["hidden"] is False, "campo de exportación visible")
    texto_export = exportado["texto"]
    ctx.check(json.loads(texto_export)["version"] == 1, "textarea con JSON válido")
    ctx.check(json.loads(texto_export)["diario"]["leido"] is True, "textarea con diario")

    # Borrar: cancelar no cambia nada; confirmar limpia progreso y conserva ajustes.
    ctx.click("#btn-borrar")
    ctx.check(ctx.js("return document.getElementById('borrar-confirmacion').hidden") is False, "confirmación visible")
    ctx.click("#btn-borrar-cancelar")
    ctx.check(ctx.js("return document.getElementById('borrar-confirmacion').hidden") is True, "cancelar oculta confirmación")
    ctx.check(len(ctx.inst()["flores"]) == 2, "cancelar no borra")
    ctx.click("#btn-borrar")
    ctx.click("#btn-borrar-confirmar")
    ctx.sleep(0.15)
    s2 = ctx.inst()
    ctx.igual(s2["flores"], [])
    ctx.igual(s2["completado"], False)
    ctx.igual(s2["diarioLeido"], False)
    ctx.igual(s2["ajustes"]["aleteoAlternado"], True, "ajustes conservados al borrar")
    ctx.igual(s2["ajustes"]["volumen"], 0.25)
    ctx.igual(s2["ajustes"]["reducirMovimiento"], "si")
    msg2 = ctx.js("return document.getElementById('ajustes-mensaje').textContent")
    ctx.check("Progreso borrado" in msg2, f"mensaje de borrado: {msg2!r}")
    guardado = ctx.estado_local()
    ctx.check(guardado and guardado["jardin"]["floresVisitadas"] == [] and guardado["progreso"]["capituloICompletado"] is False, "estado limpio persistido")
    ctx.igual(guardado["ajustes"]["aleteoAlternado"], True)

    # Importar el texto exportado restaura todo.
    ctx.js("document.getElementById('ajustes-importar-texto').value = arguments[0];", texto_export)
    ctx.click("#btn-importar-texto")
    ctx.sleep(0.15)
    s3 = ctx.inst()
    ctx.check(s3["completado"] and s3["diarioLeido"] and "F2" in s3["flores"] and "F3" in s3["flores"], "copia restaurada")
    ctx.check("Copia importada" in ctx.js("return document.getElementById('ajustes-mensaje').textContent"), "mensaje de restauración")

    # JSON inválido, vacío y demasiado grande: error y estado intacto.
    for etiqueta, texto in (
        ("json roto", "{no es json"),
        ("vacío", "   "),
        ("demasiado grande", "x" * 24001),
    ):
        ctx.js("var t = document.getElementById('ajustes-importar-texto'); t.value = arguments[0];", texto)
        ctx.click("#btn-importar-texto")
        ctx.sleep(0.08)
        msg3 = ctx.js("return {t: document.getElementById('ajustes-mensaje').textContent, c: document.getElementById('ajustes-mensaje').className};")
        ctx.check(("No se pudo importar" in msg3["t"] or "Pega primero" in msg3["t"]) and "error" in msg3["c"], f"{etiqueta}: mensaje {msg3}")
        s4 = ctx.inst()
        ctx.check("F2" in s4["flores"] and s4["completado"], f"{etiqueta} no debe alterar el estado")


@prueba("accesibilidad: objetivos táctiles, diálogos, foco y etiquetas en escritorio y 500 px")
def prueba_accesibilidad(ctx):
    ctx.c.ventana(1280, 806)
    ctx.fresh()
    ctx.comprobar_objetivos("#portada", "portada escritorio")
    ctx.click("#btn-ajustes")
    ctx.sleep(0.4)
    ctx.comprobar_objetivos("#modal-ajustes", "ajustes escritorio")
    ctx.igual(ctx.js("return document.querySelector('#modal-ajustes .modal-panel').getAttribute('role')"), "dialog")
    ctx.igual(ctx.js("return document.querySelector('#modal-ajustes .modal-panel').getAttribute('aria-modal')"), "true")
    ctx.check(ctx.js("return document.querySelector('#modal-ajustes .modal-panel').getAttribute('aria-labelledby')") == "ajustes-titulo", "aria-labelledby")
    ctx.click("#btn-ajustes-cerrar")
    ctx.sleep(0.3)
    ctx.click("#btn-jardin")
    ctx.sleep(0.4)
    ctx.comprobar_objetivos("#modal-jardin", "jardín escritorio")
    ctx.click("#modal-jardin [data-cerrar-modal]")
    ctx.sleep(0.3)
    ctx.click("#btn-creditos")
    ctx.sleep(0.4)
    ctx.comprobar_objetivos("#modal-creditos", "créditos escritorio")
    ctx.click("#modal-creditos [data-cerrar-modal]")
    ctx.sleep(0.3)
    ctx.check(ctx.js("return !!document.getElementById('anuncio') && document.getElementById('anuncio').getAttribute('aria-live') === 'polite'"), "región aria-live")
    ctx.check(ctx.js("return document.getElementById('instrucciones-vuelo').classList.contains('sr-only')"), "instrucciones accesibles")

    # Enfoque visible y operable por teclado en el control principal.
    ctx.js("document.getElementById('btn-comenzar').focus()")
    ctx.igual(ctx.activo_id(), "btn-comenzar")
    ctx.iniciar_vuelo()
    ctx.sleep(0.4)
    ctx.comprobar_objetivos("#hud", "HUD en vuelo")
    ctx.js("document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', code: 'Escape', bubbles: true, cancelable: true}));")
    ctx.sleep(0.4)
    ctx.comprobar_objetivos("#modal-pausa", "pausa escritorio")
    ctx.click("#btn-continuar")
    ctx.sleep(0.3)

    # Ventana angosta tipo teléfono (Firefox limita el ancho mínimo a 500 px).
    ctx.c.ventana(500, 930)
    ctx.sleep(0.4)
    ctx.fresh()
    ctx.igual(ctx.js("return innerWidth"), 500)
    ctx.comprobar_objetivos("#portada", "portada 500 px")
    ctx.click("#btn-ajustes")
    ctx.sleep(0.4)
    ctx.comprobar_objetivos("#modal-ajustes", "ajustes 500 px")
    ctx.click("#btn-ajustes-cerrar")
    ctx.sleep(0.3)
    ctx.click("#btn-jardin")
    ctx.sleep(0.4)
    ctx.comprobar_objetivos("#modal-jardin", "jardín 500 px")
    ctx.click("#modal-jardin [data-cerrar-modal]")
    ctx.sleep(0.3)
    ctx.check(ctx.js("return document.documentElement.scrollWidth <= innerWidth + 1"), "sin desbordamiento horizontal en portada")
    ctx.iniciar_vuelo()
    ctx.sleep(0.35)
    ctx.comprobar_objetivos("#hud", "HUD 500 px")
    ctx.js("document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', code: 'Escape', bubbles: true, cancelable: true}));")
    ctx.sleep(0.4)
    ctx.comprobar_objetivos("#modal-pausa", "pausa 500 px")
    ctx.check(ctx.js("return document.documentElement.scrollWidth <= innerWidth + 1"), "sin desbordamiento horizontal con modal")


@prueba("movimiento reducido por URL: menos partículas, llegada corta y animaciones atenuadas")
def prueba_reducido(ctx):
    ctx.c.ventana(1280, 806)
    ctx.fresh("?pruebas=1&reducir=1")
    s = ctx.inst()
    ctx.check(s["modoReducido"] is True, "modo reducido activo")
    ctx.check(ctx.js("return document.getElementById('app').classList.contains('movimiento-reducido')") is True, "clase movimiento-reducido")
    m = ctx.metricas()
    ctx.igual(m["particulas"]["capacidad"], 90)
    ctx.igual(m["particulas"]["luciernagas"], 10)
    ctx.igual(m["particulas"]["polen"], 10)
    ctx.iniciar_vuelo()
    mundo = ctx.datos_mundo()
    ctx.js("window.__monarcaPrueba.colocar(arguments[0], 300, 0)", mundo["longitud"] - 8)
    ctx.js("return window.__monarcaPrueba.avanzar(0.3, false)")
    ctx.igual(ctx.inst()["modo"], "llegada")
    ctx.js("return window.__monarcaPrueba.avanzar(2.75, false)")
    s2 = ctx.inst()
    ctx.igual(s2["modo"], "final")
    ctx.check(s2["finalVisible"], "la llegada reducida termina en 2.6 s")
    ctx.click("#btn-final-portada")
    ctx.sleep(0.4)
    ctx.click("#btn-ajustes")
    ctx.sleep(0.25)
    dur = ctx.js("return getComputedStyle(document.querySelector('#modal-ajustes .modal-panel')).animationDuration")
    ctx.check(float(str(dur).replace("s", "")) <= 0.05, f"animación de modal atenuada: {dur}")
    ctx.click("#btn-ajustes-cerrar")


@prueba("rendimiento: métricas, canvas dentro de presupuesto, avance simulativo y redimensionado")
def prueba_metricas(ctx):
    ctx.c.ventana(1280, 806)
    ctx.fresh()
    ctx.sleep(0.4)
    m = ctx.metricas()
    ctx.igual(m["flores"], 23)
    ctx.igual(m["termicas"], 8)
    ctx.igual(m["particulas"]["capacidad"], 220)
    ctx.check(m["cuadros"] > 0, "debe haber cuadros dibujados")
    ctx.check(m["lienzo"]["ancho"] * m["lienzo"]["alto"] <= 2400000, f"presupuesto de píxeles excedido: {m['lienzo']}")
    ctx.check(m["msPromedio"] >= 0 and m["fps"] >= 0, "métricas de tiempo finitas")
    ctx.check(m["cssAncho"] == ctx.js("return innerWidth"), "ancho CSS sincronizado")
    ctx.check(isinstance(m["audio"], dict) and "soportado" in m["audio"], "estado de audio presente")

    ctx.iniciar_vuelo()
    tiempo = ctx.js("""
      var t0 = performance.now();
      window.__monarcaPrueba.avanzar(4, true);
      return performance.now() - t0;
    """)
    ctx.check(0 <= tiempo < 2000, f"avanzar 4 s simulados tardó {tiempo} ms")
    s = ctx.inst()
    ctx.check(s["y"] < 500, "la simulación con aleteo debe ascender")
    ctx.check(s["progreso"] > 0, "debe avanzar horizontalmente")

    ctx.revisar_errores()
    ctx.c.ventana(900, 700)
    ctx.sleep(0.5)
    m2 = ctx.metricas()
    ctx.check(m2["cssAncho"] != m["cssAncho"], "el redimensionado debe reflejarse")
    ctx.check(m2["lienzo"]["ancho"] * m2["lienzo"]["alto"] <= 2400000, "presupuesto tras redimensionar")
    ctx.igual(m2["flores"], 23)
    ctx.igual(m2["particulas"]["capacidad"], 220)
    ctx.c.ventana(1280, 806)
    ctx.sleep(0.4)
    ctx.igual(ctx.inst()["modo"], "vuelo")


# ---------------------------------------------------------------------------
# Servidor local para la página 404 (GitHub Pages sirve 404.html con HTTP 404)
# ---------------------------------------------------------------------------

class ManejadorMonarca(SimpleHTTPRequestHandler):
    """Sirve el repositorio bajo /monarca/ e imita la 404.html de GitHub Pages."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(RAIZ), **kwargs)

    def translate_path(self, path):
        limpio = path.split("?", 1)[0].split("#", 1)[0]
        if limpio == "/monarca" or limpio.startswith("/monarca/"):
            path = limpio[len("/monarca"):] or "/"
        else:
            path = limpio
        return super().translate_path(path)

    def log_message(self, *args):
        pass

    def send_response(self, code, message=None):
        super().send_response(code, message)
        self.server.registro.append((self.command, self.path, code))

    def send_head(self):
        ruta = self.translate_path(self.path)
        if not Path(ruta).exists():
            return self._servir_404()
        return super().send_head()

    def _servir_404(self):
        cuerpo = (RAIZ / "404.html").read_bytes()
        self.send_response(404, "File not found")
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(cuerpo)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(cuerpo)
        return None


@prueba("404: página propia de MONARCA con recursos locales, enlaces y móvil")
def prueba_404(ctx):
    servidor = ThreadingHTTPServer(("127.0.0.1", 0), ManejadorMonarca)
    servidor.registro = []
    threading.Thread(target=servidor.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{servidor.server_address[1]}/monarca/"
    try:
        ctx.c.ventana(1280, 806)
        ctx.c.navegar(base + "no-existe-x")
        ctx.wait_js("document.readyState === 'complete' && document.title === 'Página no encontrada — MONARCA'")
        info = ctx.js("""
          return {
            titulo: document.title,
            lang: document.documentElement.lang,
            h1: document.querySelectorAll('h1').length,
            textoH1: (document.querySelector('h1') || {}).textContent || '',
            main: !!document.querySelector('main#contenido'),
            robots: (document.querySelector('meta[name="robots"]') || {}).content || '',
            icono: (document.querySelector('.error-404-icono') || {}).naturalWidth || 0,
            imgsOk: Array.from(document.images).length > 0 && Array.from(document.images).every(i => i.complete && i.naturalWidth > 0),
            desborde: getComputedStyle(document.body).overflowY,
            fondo: getComputedStyle(document.body).backgroundImage,
            fuente: getComputedStyle(document.querySelector('h1')).fontFamily,
            enlaces: Array.from(document.querySelectorAll('.error-404-ecosistema a')).map(a => a.getAttribute('href')),
            portada: !!document.querySelector('a.boton[href="/monarca/"]'),
            scrollW: document.documentElement.scrollWidth,
            innerW: window.innerWidth
          };
        """)
        ctx.igual(info["titulo"], "Página no encontrada — MONARCA")
        ctx.igual(info["lang"], "es-MX")
        ctx.igual(info["h1"], 1)
        ctx.check("no existe" in info["textoH1"].lower(), f"h1 inesperado: {info['textoH1']}")
        ctx.check(info["main"], "falta main#contenido")
        ctx.check("noindex" in info["robots"], f"robots inesperado: {info['robots']}")
        ctx.check(info["icono"] > 0 and info["imgsOk"], "el icono de la 404 no cargó")
        ctx.igual(info["desborde"], "auto", "la página 404 debe poder desplazarse")
        ctx.check("radial-gradient" in info["fondo"], "la hoja monarca.css no se aplicó a la 404")
        ctx.check("Space Grotesk" in info["fuente"], f"fuente inesperada en la 404: {info['fuente']}")
        ctx.check(info["portada"], "falta el enlace a la portada de MONARCA")
        ctx.igual(sorted(info["enlaces"]), sorted([
            "https://datherx.github.io/",
            "https://datherx.github.io/datherx/",
            "https://datherx.github.io/datherx/academia/",
        ]))
        ctx.check(info["scrollW"] <= info["innerW"] + 1, "desborde horizontal en la 404 de escritorio")
        ctx.check(
            any(p.startswith("/monarca/no-existe-x") and c == 404 for _, p, c in servidor.registro),
            "la ruta inexistente debe responder HTTP 404",
        )
        fallos = [r for r in servidor.registro if r[2] >= 400 and "no-existe" not in r[1]]
        ctx.igual(fallos, [], "recursos con error en la 404")
        ctx.check(
            any(p.startswith("/monarca/css/monarca.css") and c == 200 for _, p, c in servidor.registro),
            "la hoja de estilos local no se solicitó",
        )

        # Ruta anidada con consulta y ancla: las rutas absolutas /monarca/ siguen resolviendo.
        servidor.registro.clear()
        ctx.c.navegar(base + "no/existe/mas?origen=1#detalle")
        ctx.wait_js("document.readyState === 'complete' && document.title === 'Página no encontrada — MONARCA'")
        anidada = ctx.js("""
          return {
            ruta: location.pathname,
            query: location.search,
            hash: location.hash,
            icono: (document.querySelector('.error-404-icono') || {}).naturalWidth || 0,
            fondo: getComputedStyle(document.body).backgroundImage,
            fuente: getComputedStyle(document.querySelector('h1')).fontFamily,
            scrollW: document.documentElement.scrollWidth,
            innerW: window.innerWidth
          };
        """)
        ctx.igual(anidada["ruta"], "/monarca/no/existe/mas")
        ctx.igual(anidada["query"], "?origen=1")
        ctx.igual(anidada["hash"], "#detalle")
        ctx.check(anidada["icono"] > 0, "el icono no carga en una ruta anidada")
        ctx.check(
            "radial-gradient" in anidada["fondo"] and "Space Grotesk" in anidada["fuente"],
            "CSS o tipografías no cargan en una ruta anidada",
        )
        ctx.check(anidada["scrollW"] <= anidada["innerW"] + 1, "desborde horizontal en ruta anidada")
        ctx.check(
            any(p.startswith("/monarca/no/existe/mas") and c == 404 for _, p, c in servidor.registro),
            "la ruta anidada debe responder HTTP 404",
        )
        fallos = [r for r in servidor.registro if r[2] >= 400 and "/no/existe/mas" not in r[1]]
        ctx.igual(fallos, [], "recursos con error en ruta anidada")

        # Móvil 500 px y 320 px en marco: sin desborde y objetivos táctiles ≥44 px.
        ctx.c.ventana(500, 930)
        ctx.c.navegar(base + "no-existe-x")
        ctx.wait_js("document.readyState === 'complete'")
        ctx.check(
            ctx.js("return document.documentElement.scrollWidth <= window.innerWidth + 1"),
            "desborde horizontal en la 404 a 500 px",
        )
        minimos = ctx.js("""
          const malos = [];
          document.querySelectorAll('a[href], button').forEach(function (el) {
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44)) {
              malos.push((el.textContent || '').trim().slice(0, 30));
            }
          });
          return malos;
        """)
        ctx.igual(minimos, [], "objetivos táctiles menores de 44 px en la 404")
        marco = ctx.js_async("""
          const done = arguments[arguments.length - 1];
          const previo = document.getElementById('__marco_404');
          if (previo) previo.remove();
          const f = document.createElement('iframe');
          f.id = '__marco_404';
          f.style.cssText = 'width:320px;height:800px;border:0;position:absolute;left:-9999px;top:0';
          f.src = arguments[0];
          f.onload = function () {
            try {
              const d = f.contentDocument;
              const w = Math.max(d.documentElement.scrollWidth, d.body ? d.body.scrollWidth : 0);
              done({ w: w, c: f.clientWidth, ok: w <= f.clientWidth + 1 });
            } catch (e) { done({ error: String(e) }); }
          };
          document.body.appendChild(f);
        """, base + "no-existe-x")
        ctx.check(not marco.get("error") and marco.get("ok"), f"desborde horizontal en la 404 a 320 px: {marco}")
    finally:
        servidor.shutdown()
        servidor.server_close()
        ctx.c.ventana(1280, 806)


# ---------------------------------------------------------------------------
# Ejecutor
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(description="Pruebas de navegador de MONARCA")
    parser.add_argument("--solo", default="", help="ejecuta solo pruebas cuyo nombre contenga este texto")
    parser.add_argument("--conservar", action="store_true", help="conserva el directorio temporal y el perfil")
    args = parser.parse_args()

    tmp = Path(tempfile.mkdtemp(prefix="monarca-navegador-"))
    url = preparar_app(RAIZ, tmp)
    cliente = None
    fallos = 0
    ejecutadas = 0
    inicio = time.monotonic()
    try:
        cliente = Cliente()
        ctx = Contexto(cliente, url, tmp)
        seleccion = [(n, f) for n, f in PRUEBAS if args.solo.lower() in n.lower()]
        if not seleccion:
            print("No hay pruebas que coincidan con --solo.")
            return 2
        for nombre, fn in seleccion:
            ejecutadas += 1
            t0 = time.monotonic()
            try:
                fn(ctx)
            except AssertionError as exc:
                fallos += 1
                print(f"FALLO {ejecutadas:02d} — {nombre} ({time.monotonic() - t0:.2f}s)")
                print(f"       {exc}")
            except Exception as exc:  # error inesperado del harness
                fallos += 1
                print(f"ERROR {ejecutadas:02d} — {nombre} ({time.monotonic() - t0:.2f}s): {exc}")
                traceback.print_exc()
            else:
                try:
                    ctx.revisar_errores()
                except AssertionError as exc:
                    fallos += 1
                    print(f"FALLO {ejecutadas:02d} — {nombre} ({time.monotonic() - t0:.2f}s)")
                    print(f"       {exc}")
                else:
                    print(f"ok    {ejecutadas:02d} — {nombre} ({time.monotonic() - t0:.2f}s)")
    finally:
        if cliente:
            cliente.cerrar()
        if args.conservar:
            print(f"Temporal conservado: {tmp}")
        else:
            shutil.rmtree(tmp, ignore_errors=True)
            if cliente:
                cliente.limpiar()
    print(f"\n{ejecutadas - fallos}/{ejecutadas} pruebas de navegador OK en {time.monotonic() - inicio:.1f}s")
    return 1 if fallos else 0


if __name__ == "__main__":
    sys.exit(main())
