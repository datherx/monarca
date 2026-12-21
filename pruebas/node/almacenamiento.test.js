'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cargar } = require('../apoyo/cargar');

const M = cargar('nucleo', 'config', 'almacenamiento');
const A = M.almacenamiento;
const cfg = M.config;

function almacenFalso() {
  const datos = Object.create(null);
  let fallar = false;
  return {
    getItem(k) { if (fallar) throw new Error('bloqueado'); return Object.prototype.hasOwnProperty.call(datos, k) ? datos[k] : null; },
    setItem(k, v) { if (fallar) throw new Error('bloqueado'); datos[k] = String(v); },
    removeItem(k) { if (fallar) throw new Error('bloqueado'); delete datos[k]; },
    datos,
    fallar(valor) { fallar = valor; }
  };
}

test('almacenamiento: estado inicial limpio', () => {
  const e = A.crearEstado(cfg);
  assert.deepEqual(e, {
    version: 1,
    ajustes: { sonido: true, volumen: 0.6, reducirMovimiento: 'auto', aleteoAlternado: false },
    progreso: { capituloICompletado: false },
    jardin: { floresVisitadas: [] },
    diario: { leido: false }
  });
  assert.equal(A.VERSION, 1);
  assert.equal(A.MAX_FLORES, 64);
  assert.equal(A.MAX_TEXTO, 24000);
});

test('almacenamiento: validar rechaza formas y tipos incorrectos', () => {
  for (const malo of [null, [], 'texto', 42, true]) {
    const r = A.validar(malo, cfg);
    assert.equal(r.ok, false);
    assert.ok(r.errores.length >= 1);
    assert.deepEqual(r.estado, A.crearEstado(cfg));
  }
  assert.equal(A.validar({}, cfg).ok, false, 'versión ausente');
  assert.equal(A.validar({ version: 2 }, cfg).ok, false, 'versión incorrecta');
  const casos = [
    { ajustes: [] },
    { ajustes: { sonido: 'si' } },
    { ajustes: { volumen: -0.1 } },
    { ajustes: { volumen: 1.1 } },
    { ajustes: { volumen: NaN } },
    { ajustes: { volumen: Infinity } },
    { ajustes: { reducirMovimiento: 'quizas' } },
    { ajustes: { aleteoAlternado: 1 } },
    { progreso: [] },
    { progreso: { capituloICompletado: 'true' } },
    { jardin: null },
    { jardin: { floresVisitadas: 'F2' } },
    { jardin: { floresVisitadas: ['f2'] } },
    { jardin: { floresVisitadas: ['F0'] } },
    { jardin: { floresVisitadas: ['F1', 'X2'] } },
    { diario: 'si' },
    { diario: { leido: 1 } }
  ];
  for (const extra of casos) {
    const r = A.validar(Object.assign({ version: 1 }, extra), cfg);
    assert.equal(r.ok, false, JSON.stringify(extra));
    assert.ok(r.errores.length >= 1, JSON.stringify(extra));
  }
});

test('almacenamiento: normaliza valores válidos y descarta campos desconocidos', () => {
  const r = A.validar({
    version: 1,
    ajustes: { sonido: false, volumen: 0.25, reducirMovimiento: 'si', aleteoAlternado: true, extra: 'x' },
    progreso: { capituloICompletado: true, otro: 1 },
    jardin: { floresVisitadas: ['F2', 'F2', 'F10'], sorpresa: true },
    diario: { leido: true, nota: 'x' },
    campoDesconocido: 'no debe pasar'
  }, cfg);
  assert.equal(r.ok, true);
  assert.deepEqual(r.errores, []);
  assert.deepEqual(r.estado, {
    version: 1,
    ajustes: { sonido: false, volumen: 0.25, reducirMovimiento: 'si', aleteoAlternado: true },
    progreso: { capituloICompletado: true },
    jardin: { floresVisitadas: ['F2', 'F10'] },
    diario: { leido: true }
  });
  assert.equal('ajustes' in A.validar({ version: 1, ajustes: [] }, cfg).estado, true);
});

test('almacenamiento: sin contaminación de prototipos ni campos heredados', () => {
  const datos = JSON.parse('{"version":1,"__proto__":{"contaminado":true},"jardin":{"floresVisitadas":["F3"]}}');
  const r = A.validar(datos, cfg);
  assert.equal(r.ok, true);
  assert.equal({}.contaminado, undefined);
  assert.equal(r.estado.contaminado, undefined);
  assert.deepEqual(r.estado.jardin.floresVisitadas, ['F3']);
  const r2 = A.validar({ version: 1, jardin: { floresVisitadas: ['F1'] } }, cfg);
  assert.equal(r2.estado.jardin.floresVisitadas.length, 1);
});

test('almacenamiento: límites de flores (64 entradas, deduplicación)', () => {
  const muchas = Array.from({ length: 64 }, (_, i) => 'F' + (i + 1));
  const ok = A.validar({ version: 1, jardin: { floresVisitadas: muchas } }, cfg);
  assert.equal(ok.ok, true);
  assert.equal(ok.estado.jardin.floresVisitadas.length, 64);
  // El límite se aplica a las entradas del archivo, antes de deduplicar.
  const conDuplicados = A.validar({ version: 1, jardin: { floresVisitadas: muchas.concat('F1', 'F2') } }, cfg);
  assert.equal(conDuplicados.ok, false);
  const dentro = A.validar({ version: 1, jardin: { floresVisitadas: muchas.slice(0, 63).concat('F1') } }, cfg);
  assert.equal(dentro.ok, true);
  assert.equal(dentro.estado.jardin.floresVisitadas.length, 63);
  const exceso = A.validar({ version: 1, jardin: { floresVisitadas: muchas.concat('F65') } }, cfg);
  assert.equal(exceso.ok, false);
  assert.match(exceso.errores.join(' '), /demasiadas/);
});

test('almacenamiento: registro de flores, capítulo y diario', () => {
  const e = A.crearEstado(cfg);
  assert.equal(A.registrarFlorVisitada(e, 'F2'), true);
  assert.equal(A.registrarFlorVisitada(e, 'F2'), false);
  assert.equal(A.registrarFlorVisitada(e, 'F03'), false);
  assert.equal(A.registrarFlorVisitada(e, 5), false);
  assert.equal(A.registrarFlorVisitada(null, 'F1'), false);
  assert.deepEqual(e.jardin.floresVisitadas, ['F2']);
  const lleno = A.crearEstado(cfg);
  lleno.jardin.floresVisitadas = Array.from({ length: 64 }, (_, i) => 'F' + (i + 1));
  assert.equal(A.registrarFlorVisitada(lleno, 'F99'), false);
  assert.equal(A.completarCapituloI(e), true);
  assert.equal(e.progreso.capituloICompletado, true);
  assert.equal(A.completarCapituloI(null), false);
  assert.equal(A.marcarDiarioLeido(e), true);
  assert.equal(e.diario.leido, true);
  assert.equal(A.marcarDiarioLeido(null), false);
});

test('almacenamiento: guardar y cargar con Storage inyectado', () => {
  const storage = almacenFalso();
  const a = A.crear({ almacen: storage, cfg, clave: 'prueba.clave' });
  assert.equal(a.clave, 'prueba.clave');
  assert.equal(a.disponible(), true);
  const e = A.crearEstado(cfg);
  A.registrarFlorVisitada(e, 'F7');
  A.completarCapituloI(e);
  e.ajustes.volumen = 0.35;
  assert.deepEqual(a.guardar(e), { ok: true, persistente: true });
  assert.ok(storage.datos['prueba.clave']);
  const b = A.crear({ almacen: storage, cfg, clave: 'prueba.clave' });
  const leido = b.cargar();
  assert.deepEqual(leido.jardin.floresVisitadas, ['F7']);
  assert.equal(leido.progreso.capituloICompletado, true);
  assert.equal(leido.ajustes.volumen, 0.35);
  assert.equal(a.ultimoError(), '');

  // Guardar datos inválidos no pisa lo persistido.
  const malo = a.guardar({ version: 9 });
  assert.equal(malo.ok, false);
  assert.ok(malo.errores.length >= 1);
  assert.equal(JSON.parse(storage.datos['prueba.clave']).version, 1);
});

test('almacenamiento: archivo corrupto o inválido se ignora al cargar', () => {
  const storage = almacenFalso();
  storage.datos[cfg.claveAlmacen] = '{roto';
  const a = A.crear({ almacen: storage, cfg });
  const leido = a.cargar();
  assert.deepEqual(leido, A.crearEstado(cfg));
  assert.notEqual(a.ultimoError(), '');
  // Un JSON ilegible se ignora (no se borra); un JSON válido con esquema inválido sí se descarta.
  assert.equal(storage.datos[cfg.claveAlmacen], '{roto');
  storage.datos[cfg.claveAlmacen] = JSON.stringify({ version: 1, ajustes: { volumen: 5 } });
  const c = A.crear({ almacen: storage, cfg });
  assert.deepEqual(c.cargar(), A.crearEstado(cfg));
  assert.equal(storage.datos[cfg.claveAlmacen], undefined);

  storage.datos[cfg.claveAlmacen] = JSON.stringify({ version: 7, jardin: { floresVisitadas: ['F2'] } });
  const b = A.crear({ almacen: storage, cfg });
  assert.deepEqual(b.cargar(), A.crearEstado(cfg));
  assert.equal(storage.datos[cfg.claveAlmacen], undefined);
});

test('almacenamiento: modo memoria si Storage falla', () => {
  const storage = almacenFalso();
  storage.fallar(true);
  const a = A.crear({ almacen: storage, cfg });
  assert.equal(a.disponible(), false);
  const e = A.crearEstado(cfg);
  A.registrarFlorVisitada(e, 'F4');
  const res = a.guardar(e);
  assert.equal(res.ok, true);
  assert.equal(res.persistente, false);
  // cargar() en modo no persistente reconstruye el estado limpio.
  assert.deepEqual(a.cargar(), A.crearEstado(cfg));

  const sinStorage = A.crear({ almacen: null, cfg });
  assert.equal(sinStorage.disponible(), false);
  assert.deepEqual(sinStorage.cargar(), A.crearEstado(cfg));
});

test('almacenamiento: exportar e importar JSON', () => {
  const storage = almacenFalso();
  const a = A.crear({ almacen: storage, cfg });
  const e = A.crearEstado(cfg);
  A.registrarFlorVisitada(e, 'F9');
  e.ajustes.aleteoAlternado = true;
  const texto = a.exportar(e);
  assert.equal(typeof texto, 'string');
  assert.equal(JSON.parse(texto).version, 1);
  assert.deepEqual(JSON.parse(texto).jardin.floresVisitadas, ['F9']);

  const importado = a.importar(texto);
  assert.equal(importado.ok, true);
  assert.deepEqual(importado.estado.jardin.floresVisitadas, ['F9']);
  assert.equal(importado.estado.ajustes.aleteoAlternado, true);

  assert.equal(a.importar('{roto').ok, false);
  assert.equal(a.importar('[]').ok, false);
  assert.equal(a.importar(JSON.stringify({ version: 2 })).ok, false);
  assert.equal(a.importar(123).ok, false);
  assert.equal(a.importar('x'.repeat(A.MAX_TEXTO + 1)).ok, false);
  assert.equal(a.importar('x'.repeat(A.MAX_TEXTO)).ok, false, 'texto sin JSON');
});

test('almacenamiento: importar acepta estado mínimo y rellena defaults', () => {
  const a = A.crear({ almacen: almacenFalso(), cfg });
  const res = a.importar('{"version":1,"jardin":{"floresVisitadas":["F5"]}}');
  assert.equal(res.ok, true);
  assert.deepEqual(res.estado, {
    version: 1,
    ajustes: { sonido: true, volumen: 0.6, reducirMovimiento: 'auto', aleteoAlternado: false },
    progreso: { capituloICompletado: false },
    jardin: { floresVisitadas: ['F5'] },
    diario: { leido: false }
  });
});

test('almacenamiento: borrar limpia memoria y Storage', () => {
  const storage = almacenFalso();
  const a = A.crear({ almacen: storage, cfg });
  const e = A.crearEstado(cfg);
  A.registrarFlorVisitada(e, 'F2');
  a.guardar(e);
  assert.ok(storage.datos[cfg.claveAlmacen]);
  const limpio = a.borrar();
  assert.deepEqual(limpio, A.crearEstado(cfg));
  assert.equal(storage.datos[cfg.claveAlmacen], undefined);
  assert.deepEqual(a.cargar(), A.crearEstado(cfg));
});
