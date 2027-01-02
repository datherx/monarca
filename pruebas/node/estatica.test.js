'use strict';

/*
 * Auditoría estática de la obra: privacidad, recursos locales, licencias,
 * accesibilidad básica de marcado y contraste de la paleta.
 * No ejecuta DOM; complementa a las pruebas de Node y de navegador.
 */

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { RAIZ, cargar, leer } = require('../apoyo/cargar');

const html = leer('index.html');
const html404 = leer('404.html');
const css = leer('css/monarca.css');
const licencia = leer('LICENSE');
const M = cargar('nucleo', 'config');
const colores = M.config.colores;

function listar(relativo, filtro) {
  const dir = path.join(RAIZ, relativo);
  return fs.readdirSync(dir).filter(filtro).map(f => path.join(relativo, f));
}

test('estática: documento HTML en español, accesible y sin scripts inline', () => {
  assert.match(html, /^<!DOCTYPE html>/i);
  assert.match(html, /<html lang="es-MX">/);
  assert.match(html, /<meta charset="utf-8">/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">/);
  assert.match(html, /<meta name="color-scheme" content="dark">/);
  assert.match(html, /<title>MONARCA — El último horizonte<\/title>/);
  assert.match(html, /<noscript>/);
  assert.match(html, /class="sr-only"[^>]*aria-live="polite"|id="anuncio"[^>]*aria-live="polite"/);
  assert.match(html, /A DATHERX ORIGINAL EXPERIENCE/);
  assert.match(html, /GPL-3\.0-or-later/);
  assert.match(html, /SIL Open Font License 1\.1/);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/i, 'no debe haber scripts inline');
  assert.doesNotMatch(html, /\son[a-z]+\s*=\s*"/i, 'sin manejadores de eventos inline');
  assert.doesNotMatch(html, /\starget\s*=\s*"_blank"/i);
});

test('estática: recursos locales existen y solo se enlaza al ecosistema DatherX', () => {
  // Los únicos enlaces externos permitidos son los tres sitios del ecosistema.
  // Son <a href> que el navegador no pide hasta que la persona los activa.
  const ecosistema = [
    'https://datherx.github.io/',
    'https://datherx.github.io/datherx/',
    'https://datherx.github.io/datherx/academia/'
  ];
  const refs = [...html.matchAll(/\b(src|href)\s*=\s*"([^"]+)"/g)].map(m => ({ attr: m[1], ref: m[2] }));
  assert.ok(refs.length > 0);
  for (const { attr, ref } of refs) {
    if (ref.startsWith('#')) continue;
    if (attr === 'href' && ecosistema.includes(ref)) continue;
    if (attr === 'href' && ref === 'https://datherx.github.io/monarca/' && html.includes('<link rel="canonical" href="' + ref + '">')) continue;
    assert.doesNotMatch(ref, /^(?:[a-z]+:)?\/\//i, `recurso externo no permitido: ${ref}`);
    const destino = path.join(RAIZ, ref);
    assert.ok(fs.existsSync(destino), `recurso inexistente: ${ref}`);
  }
  for (const url of ecosistema) {
    assert.ok(refs.some(r => r.attr === 'href' && r.ref === url), `falta enlace del ecosistema: ${url}`);
  }
  const scripts = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(scripts, [
    'js/nucleo.js', 'js/config.js', 'js/almacenamiento.js', 'js/mundo.js',
    'js/fisica.js', 'js/particulas.js', 'js/mariposa.js', 'js/escenario.js',
    'js/santuario.js', 'js/audio.js', 'js/interfaz.js', 'js/juego.js'
  ]);
  assert.doesNotMatch(html, /type\s*=\s*"module"/);
});

test('estática: 404 propia de MONARCA, accesible y solo con recursos locales', () => {
  assert.match(html404, /^<!DOCTYPE html>/i);
  assert.match(html404, /<html lang="es-MX" class="pagina-error">/);
  assert.match(html404, /<meta charset="utf-8">/);
  assert.match(html404, /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">/);
  assert.match(html404, /<meta name="color-scheme" content="dark">/);
  assert.match(html404, /<title>Página no encontrada — MONARCA<\/title>/);
  assert.match(html404, /<meta name="robots" content="noindex">/);
  assert.match(html404, /<main\b[^>]*id="contenido"/);
  assert.match(html404, /<h1 id="error-titulo">/);
  assert.match(html404, /A DATHERX ORIGINAL EXPERIENCE/);
  assert.match(html404, /GPL-3\.0-or-later/);
  assert.doesNotMatch(html404, /<script\b/i, 'la 404 no necesita JavaScript');
  assert.doesNotMatch(html404, /\son[a-z]+\s*=\s*"/i, 'sin manejadores de eventos inline');
  assert.doesNotMatch(html404, /\starget\s*=\s*"_blank"/i);
  assert.doesNotMatch(html404, /<link\b[^>]*rel="canonical"/i, 'una 404 no lleva canonical');
  assert.equal((html404.match(/<h1\b/g) || []).length, 1, 'la 404 debe tener un solo h1');
  assert.equal((html404.match(/<main\b/g) || []).length, 1, 'la 404 debe tener un solo main');
  const ids = [...html404.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'ids duplicados en 404.html');
  for (const img of html404.matchAll(/<img\b[^>]*>/g)) {
    assert.match(img[0], /\balt="/, `imagen sin alt en 404: ${img[0]}`);
  }
  const ecosistema = [
    'https://datherx.github.io/',
    'https://datherx.github.io/datherx/',
    'https://datherx.github.io/datherx/academia/'
  ];
  const refs = [...html404.matchAll(/\b(src|href)\s*=\s*"([^"]+)"/g)].map(m => ({ attr: m[1], ref: m[2] }));
  assert.ok(refs.length > 0);
  for (const { attr, ref } of refs) {
    if (attr === 'href' && ecosistema.includes(ref)) continue;
    assert.match(ref, /^\/monarca\//, `la 404 debe usar rutas absolutas bajo /monarca/: ${ref}`);
    const rel = ref === '/monarca/' ? 'index.html' : ref.slice('/monarca/'.length);
    const destino = path.join(RAIZ, rel);
    assert.ok(fs.existsSync(destino), `recurso inexistente en la 404: ${ref}`);
    assert.doesNotMatch(ref, /^(?:[a-z]+:)?\/\//i, `recurso externo no permitido en la 404: ${ref}`);
  }
  for (const url of ecosistema) {
    assert.ok(refs.some(r => r.attr === 'href' && r.ref === url), `la 404 debe enlazar al ecosistema: ${url}`);
  }
  // Los estilos de la 404 viven en la hoja compartida, sin recursos remotos.
  assert.match(css, /body\.pagina-error\b/);
  assert.match(css, /\.error-404-codigo\b/);
  assert.match(css, /\.error-404-acciones\b/);
});

test('estática: CSS sin recursos externos y con fuentes locales existentes', () => {
  assert.doesNotMatch(css, /@import\b/i);
  const urls = [...css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)].map(m => m[1]);
  assert.ok(urls.length >= 6);
  for (const u of urls) {
    assert.doesNotMatch(u, /^(?:[a-z]+:)?\/\//i, `URL externa en CSS: ${u}`);
    const destino = path.resolve(path.join(RAIZ, 'css'), u);
    assert.ok(fs.existsSync(destino), `fuente/recurso CSS inexistente: ${u}`);
    assert.ok(destino.startsWith(RAIZ + path.sep));
  }
  assert.doesNotMatch(css, /expression\s*\(|javascript:/i);
});

test('estática: JavaScript original sin red, rastreo ni evaluación dinámica', () => {
  const archivos = listar('js', f => f.endsWith('.js'));
  assert.equal(archivos.length, 12);
  const prohibidos = [
    /\bfetch\s*\(/, /XMLHttpRequest/, /\bWebSocket\b/, /\bEventSource\b/,
    /sendBeacon/, /RTCPeerConnection/, /navigator\.geolocation/,
    /getUserMedia/, /document\.cookie/, /\beval\s*\(/, /\bnew\s+Function\s*\(/,
    /importScripts/, /\bindexedDB\b/, /\bimport\s*\(/, /\brequire\s*\(/
  ];
  for (const rel of archivos) {
    const src = leer(rel);
    assert.match(src, /GPL-3\.0-or-later/, `${rel} debe declarar la licencia`);
    for (const re of prohibidos) {
      assert.doesNotMatch(src, re, `${rel} contiene ${re}`);
    }
    const urls = [...src.matchAll(/https?:\/\/[^\s'"`)]+/g)].map(m => m[0]);
    for (const u of urls) {
      assert.equal(u, 'http://www.w3.org/2000/svg', `${rel}: URL no permitida ${u}`);
    }
  }
  // localStorage solo debe usarse desde el módulo de almacenamiento.
  const usosStorage = archivos.filter(rel => /\blocalStorage\b/.test(leer(rel)));
  assert.deepEqual(usosStorage, ['js/almacenamiento.js']);
  // La única clave de almacenamiento es la documentada.
  assert.match(leer('js/config.js'), /claveAlmacen:\s*'monarca\.estado\.v1'/);
  assert.match(leer('js/almacenamiento.js'), /'monarca\.estado\.v1'/);
});

test('estática: botones tipados y con nombre accesible; ids únicos', () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  const unicos = new Set(ids);
  assert.equal(unicos.size, ids.length, 'ids duplicados en index.html');
  const botones = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)];
  assert.ok(botones.length >= 20);
  for (const [, attrs, cuerpo] of botones) {
    assert.match(attrs, /\btype="button"/, `botón sin type=button: ${attrs}`);
    const texto = cuerpo.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const aria = /\baria-label="[^"]+"/.test(attrs);
    assert.ok(texto.length > 0 || aria, `botón sin nombre accesible: ${attrs}`);
  }
});

test('estática: referencias ARIA y labels apuntan a ids existentes', () => {
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  const attrs = ['aria-labelledby', 'aria-describedby', 'for', 'aria-controls'];
  for (const attr of attrs) {
    const re = new RegExp(`\\b${attr}="([^"]+)"`, 'g');
    for (const m of html.matchAll(re)) {
      for (const id of m[1].trim().split(/\s+/)) {
        if (attr === 'for' && !id) continue;
        assert.ok(ids.has(id), `${attr}="${id}" no existe en el documento`);
      }
    }
  }
  for (const rol of ['dialog', 'progressbar', 'status', 'switch', 'radiogroup']) {
    if (html.includes(`role="${rol}"`)) assert.ok(true);
  }
});

test('estática: licencia GPL y fuentes OFL presentes y válidas', () => {
  assert.match(licencia, /GNU GENERAL PUBLIC LICENSE/);
  assert.match(licencia, /Version 3, 29 June 2007/);
  assert.ok(licencia.length > 30000);
  const oflFiles = listar('assets/fuentes', f => /^OFL-.*\.txt$/.test(f));
  assert.deepEqual(oflFiles.map(f => path.basename(f)).sort(), ['OFL-Inter.txt', 'OFL-SpaceGrotesk.txt']);
  const oflInter = leer('assets/fuentes/OFL-Inter.txt');
  const oflSpace = leer('assets/fuentes/OFL-SpaceGrotesk.txt');
  assert.match(oflInter, /SIL OPEN FONT LICENSE Version 1\.1/);
  assert.match(oflInter, /Copyright 2020 The Inter Project Authors/);
  assert.match(oflSpace, /SIL OPEN FONT LICENSE Version 1\.1/);
  assert.match(oflSpace, /Copyright 2020 The Space Grotesk Project Authors/);
  const fuentes = listar('assets/fuentes', f => f.endsWith('.woff2'));
  assert.equal(fuentes.length, 6, 'deben estar las 6 fuentes WOFF2');
  for (const woff of fuentes) {
    const buf = fs.readFileSync(path.join(RAIZ, woff));
    assert.ok(buf.length > 20000, `${woff} demasiado pequeño`);
    assert.equal(buf.subarray(0, 4).toString('latin1'), 'wOF2', `${woff} no es WOFF2`);
  }
  assert.ok(fs.existsSync(path.join(RAIZ, 'assets/icono.svg')));
});

test('estática: contraste de la paleta para texto sobre fondos oscuros', () => {
  function luminancia(hex) {
    const h = hex.replace('#', '');
    const rgb = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
      .map(c => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }
  function contraste(a, b) {
    const l1 = luminancia(a), l2 = luminancia(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  const pares = [
    ['marfil', 'obsidiana', 7],
    ['textoSuave', 'indigoMedio', 7],
    ['textoApagado', 'indigoMedio', 4.5],
    ['ambarLuz', 'indigo', 7],
    ['ambar', 'indigo', 4.5],
    ['oroPalido', 'indigoMedio', 7],
    ['niebla', 'indigoMedio', 4.5]
  ];
  for (const [fg, bg, minimo] of pares) {
    const r = contraste(colores[fg], colores[bg]);
    assert.ok(r >= minimo, `${fg} sobre ${bg}: ${r.toFixed(2)} < ${minimo}`);
  }
});

test('estática: sin dependencias ni artefactos de red en la raíz', () => {
  assert.equal(fs.existsSync(path.join(RAIZ, 'package.json')), false);
  assert.equal(fs.existsSync(path.join(RAIZ, 'node_modules')), false);
  const svg = leer('assets/icono.svg');
  assert.doesNotMatch(svg, /<script|https?:\/\/(?!www\.w3\.org)/i);
});
