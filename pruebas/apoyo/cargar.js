'use strict';

/*
 * Carga los módulos clásicos de MONARCA en el contexto global de Node,
 * igual que los carga el navegador mediante <script src>. Los módulos
 * son IIFE que se cuelgan de globalThis.Monarca cuando no hay window.
 */

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const RAIZ = path.resolve(__dirname, '..', '..');

function cargar(...modulos) {
  delete globalThis.Monarca;
  for (const nombre of modulos) {
    const archivo = path.join(RAIZ, 'js', nombre + '.js');
    const codigo = fs.readFileSync(archivo, 'utf8');
    vm.runInThisContext(codigo, { filename: archivo });
  }
  if (!globalThis.Monarca) throw new Error('Monarca no quedó definido');
  return globalThis.Monarca;
}

function leer(relativo) {
  return fs.readFileSync(path.join(RAIZ, relativo), 'utf8');
}

module.exports = { RAIZ, cargar, leer };
