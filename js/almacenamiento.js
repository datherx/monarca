/*
 * MONARCA — El último horizonte
 * A DATHERX ORIGINAL EXPERIENCE
 * Licencia: GPL-3.0-or-later.
 *
 * almacenamiento.js — persistencia local, validación y exportación/importación.
 * Sin red, sin cuentas, sin datos personales. Si localStorage no está
 * disponible, se conserva el estado en memoria y la exportación sigue activa.
 */
(function (global) {
  'use strict';

  var M = global.Monarca = global.Monarca || {};
  var A = M.almacenamiento = {};

  A.VERSION = 1;
  A.MAX_FLORES = 64;
  A.MAX_TEXTO = 24000;
  var RE_FLOR = /^F(?:[1-9]\d{0,2})$/;
  var REDUCIR_VALIDOS = ['auto', 'si', 'no'];

  function esObjetoSimple(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function esBooleano(v) {
    return typeof v === 'boolean';
  }

  function esNumeroFinito(v) {
    return typeof v === 'number' && isFinite(v);
  }

  function tiene(obj, clave) {
    return Object.prototype.hasOwnProperty.call(obj, clave);
  }

  function copiarAjustes(base, cfg) {
    var p = (cfg && cfg.ajustes && cfg.ajustes.porDefecto) || {
      sonido: true, volumen: 0.6, reducirMovimiento: 'auto', aleteoAlternado: false
    };
    return {
      sonido: !!p.sonido,
      volumen: esNumeroFinito(p.volumen) ? p.volumen : 0.6,
      reducirMovimiento: REDUCIR_VALIDOS.indexOf(p.reducirMovimiento) >= 0 ? p.reducirMovimiento : 'auto',
      aleteoAlternado: !!p.aleteoAlternado
    };
  }

  /** Estado inicial limpio. */
  A.crearEstado = function (cfg) {
    cfg = cfg || M.config;
    var base = copiarAjustes(null, cfg);
    return {
      version: A.VERSION,
      ajustes: base,
      progreso: { capituloICompletado: false },
      jardin: { floresVisitadas: [] },
      diario: { leido: false }
    };
  };

  /**
   * Valida y normaliza un objeto de estado.
   * Devuelve { ok, estado, errores } y nunca lanza excepciones.
   * Sólo se aceptan campos conocidos; los tipos y rangos incorrectos se rechazan.
   */
  A.validar = function (datos, cfg) {
    cfg = cfg || M.config;
    var errores = [];
    var estado = A.crearEstado(cfg);

    if (!esObjetoSimple(datos)) {
      return { ok: false, estado: estado, errores: ['Los datos deben ser un objeto JSON.'] };
    }
    if (datos.version !== A.VERSION) {
      errores.push('La versión de los datos debe ser ' + A.VERSION + '.');
    }

    if (tiene(datos, 'ajustes')) {
      var aj = datos.ajustes;
      if (!esObjetoSimple(aj)) {
        errores.push('«ajustes» debe ser un objeto.');
      } else {
        if (tiene(aj, 'sonido')) {
          if (esBooleano(aj.sonido)) estado.ajustes.sonido = aj.sonido;
          else errores.push('«ajustes.sonido» debe ser booleano.');
        }
        if (tiene(aj, 'volumen')) {
          if (esNumeroFinito(aj.volumen) && aj.volumen >= 0 && aj.volumen <= 1) {
            estado.ajustes.volumen = aj.volumen;
          } else {
            errores.push('«ajustes.volumen» debe estar entre 0 y 1.');
          }
        }
        if (tiene(aj, 'reducirMovimiento')) {
          if (typeof aj.reducirMovimiento === 'string' && REDUCIR_VALIDOS.indexOf(aj.reducirMovimiento) >= 0) {
            estado.ajustes.reducirMovimiento = aj.reducirMovimiento;
          } else {
            errores.push('«ajustes.reducirMovimiento» debe ser auto, si o no.');
          }
        }
        if (tiene(aj, 'aleteoAlternado')) {
          if (esBooleano(aj.aleteoAlternado)) estado.ajustes.aleteoAlternado = aj.aleteoAlternado;
          else errores.push('«ajustes.aleteoAlternado» debe ser booleano.');
        }
      }
    }

    if (tiene(datos, 'progreso')) {
      var pr = datos.progreso;
      if (!esObjetoSimple(pr)) {
        errores.push('«progreso» debe ser un objeto.');
      } else if (tiene(pr, 'capituloICompletado')) {
        if (esBooleano(pr.capituloICompletado)) estado.progreso.capituloICompletado = pr.capituloICompletado;
        else errores.push('«progreso.capituloICompletado» debe ser booleano.');
      }
    }

    if (tiene(datos, 'jardin')) {
      var ja = datos.jardin;
      if (!esObjetoSimple(ja)) {
        errores.push('«jardin» debe ser un objeto.');
      } else if (tiene(ja, 'floresVisitadas')) {
        if (!Array.isArray(ja.floresVisitadas)) {
          errores.push('«jardin.floresVisitadas» debe ser una lista.');
        } else if (ja.floresVisitadas.length > A.MAX_FLORES) {
          errores.push('«jardin.floresVisitadas» tiene demasiadas entradas.');
        } else {
          var vistas = [];
          for (var i = 0; i < ja.floresVisitadas.length; i++) {
            var id = ja.floresVisitadas[i];
            if (typeof id !== 'string' || !RE_FLOR.test(id)) {
              errores.push('Identificador de flor no válido en «jardin.floresVisitadas».');
              break;
            }
            if (vistas.indexOf(id) < 0) vistas.push(id);
          }
          estado.jardin.floresVisitadas = vistas;
        }
      }
    }

    if (tiene(datos, 'diario')) {
      var di = datos.diario;
      if (!esObjetoSimple(di)) {
        errores.push('«diario» debe ser un objeto.');
      } else if (tiene(di, 'leido')) {
        if (esBooleano(di.leido)) estado.diario.leido = di.leido;
        else errores.push('«diario.leido» debe ser booleano.');
      }
    }

    return { ok: errores.length === 0, estado: estado, errores: errores };
  };

  A.clonar = function (estado, cfg) {
    return A.validar(estado, cfg).estado;
  };

  /** Registra una flor visitada en el jardín; devuelve true si era nueva. */
  A.registrarFlorVisitada = function (estado, id) {
    if (!estado || !estado.jardin || !Array.isArray(estado.jardin.floresVisitadas)) return false;
    if (typeof id !== 'string' || !RE_FLOR.test(id)) return false;
    if (estado.jardin.floresVisitadas.indexOf(id) >= 0) return false;
    if (estado.jardin.floresVisitadas.length >= A.MAX_FLORES) return false;
    estado.jardin.floresVisitadas.push(id);
    return true;
  };

  A.completarCapituloI = function (estado) {
    if (!estado || !estado.progreso) return false;
    estado.progreso.capituloICompletado = true;
    return true;
  };

  A.marcarDiarioLeido = function (estado) {
    if (!estado || !estado.diario) return false;
    estado.diario.leido = true;
    return true;
  };

  /**
   * Crea el almacén local.
   * opciones.almacen permite inyectar un Storage (útil en pruebas);
   * opciones.almacen = null fuerza el modo en memoria.
   */
  A.crear = function (opciones) {
    opciones = opciones || {};
    var cfg = opciones.cfg || M.config;
    var clave = opciones.clave || (cfg && cfg.claveAlmacen) || 'monarca.estado.v1';

    var respaldo = null;
    if (tiene(opciones, 'almacen')) {
      respaldo = opciones.almacen;
    } else {
      try {
        respaldo = global.localStorage || null;
      } catch (e) {
        respaldo = null;
      }
    }

    var persistente = false;
    if (respaldo && typeof respaldo.getItem === 'function' && typeof respaldo.setItem === 'function') {
      try {
        var prueba = '__monarca_prueba__';
        respaldo.setItem(prueba, '1');
        respaldo.removeItem(prueba);
        persistente = true;
      } catch (e2) {
        persistente = false;
      }
    }

    var memoria = A.crearEstado(cfg);
    var ultimoError = '';

    function cargar() {
      memoria = A.crearEstado(cfg);
      if (!persistente) return A.clonar(memoria, cfg);
      try {
        var bruto = respaldo.getItem(clave);
        if (!bruto) return A.clonar(memoria, cfg);
        var datos = JSON.parse(bruto);
        var resultado = A.validar(datos, cfg);
        if (resultado.ok) {
          memoria = resultado.estado;
        } else {
          ultimoError = resultado.errores.join(' ');
          try { respaldo.removeItem(clave); } catch (e3) { /* sin acción */ }
        }
      } catch (e4) {
        ultimoError = 'No se pudieron leer los datos locales guardados.';
      }
      return A.clonar(memoria, cfg);
    }

    function guardar(estado) {
      var resultado = A.validar(estado, cfg);
      if (!resultado.ok) {
        ultimoError = resultado.errores.join(' ');
        return { ok: false, errores: resultado.errores.slice() };
      }
      memoria = resultado.estado;
      if (!persistente) return { ok: true, persistente: false };
      try {
        respaldo.setItem(clave, JSON.stringify(resultado.estado));
        return { ok: true, persistente: true };
      } catch (e5) {
        ultimoError = 'El navegador no permitió guardar datos locales.';
        return { ok: true, persistente: false, aviso: ultimoError };
      }
    }

    function exportar(estado) {
      var resultado = A.validar(estado, cfg);
      return JSON.stringify(resultado.estado, null, 2);
    }

    function importar(texto) {
      if (typeof texto !== 'string' || texto.length > A.MAX_TEXTO) {
        return { ok: false, estado: A.crearEstado(cfg), errores: ['El archivo no tiene un tamaño o formato válido.'] };
      }
      var datos;
      try {
        datos = JSON.parse(texto);
      } catch (e6) {
        return { ok: false, estado: A.crearEstado(cfg), errores: ['El archivo no contiene JSON válido.'] };
      }
      return A.validar(datos, cfg);
    }

    function borrar() {
      memoria = A.crearEstado(cfg);
      if (persistente) {
        try { respaldo.removeItem(clave); } catch (e7) { /* sin acción */ }
      }
      return A.clonar(memoria, cfg);
    }

    return {
      clave: clave,
      cargar: cargar,
      guardar: guardar,
      exportar: exportar,
      importar: importar,
      borrar: borrar,
      disponible: function () { return persistente; },
      ultimoError: function () { return ultimoError; }
    };
  };
})(typeof window !== 'undefined' ? window : globalThis);
