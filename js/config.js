/*
 * MONARCA — El último horizonte
 * A DATHERX ORIGINAL EXPERIENCE
 * Licencia: GPL-3.0-or-later.
 *
 * config.js — paleta, física, mundo, cámara, textos y valores por defecto.
 * Todo el contenido es original de la obra; las fuentes OFL se acreditan
 * en docs/LICENCIAS.md y assets/fuentes/.
 */
(function (global) {
  'use strict';

  var M = global.Monarca = global.Monarca || {};

  M.config = Object.freeze({
    version: '0.1.0',
    claveAlmacen: 'monarca.estado.v1',
    semillaMundo: 0x4D4F4E41, // "MONA"

    mundo: {
      alto: 720,
      sueloY: 652,
      inicioX: 72,
      longitud: 15600,
      velocidadBase: 92,
      margenTecho: 58,
      flores: {
        primeraX: 668,
        separacionMin: 520,
        separacionMax: 760,
        finMargen: 780,
        bandas: [
          [452, 492],
          [508, 548],
          [560, 596]
        ]
      },
      termicas: {
        primeraX: 1880,
        separacionMin: 1280,
        separacionMax: 1780,
        finMargen: 1350
      }
    },

    vuelo: {
      gravedad: 190,
      impulso: -1060,
      velMaxSubida: -178,
      velMaxCaida: 112,
      termicaVelMax: -116,
      inmunidadPosado: 0.85,
      posadoFlorY: 12,
      posadoSueloY: 30,
      radioFlorX: 34,
      ventanaFlorMin: -12,
      ventanaFlorMax: 30,
      vyMaxPosado: -46,
      pasoFisica: 1 / 120,
      impulsoDespegue: -96
    },

    termica: {
      ancho: 176,
      aceleracion: -610
    },

    camara: {
      posicionVuelo: 0.30,
      posicionInicio: 0.68,
      posicionLlegada: 0.44,
      transicionInicio: 1.6,
      desplazamientoLlegada: 120,
      destinoY: 384
    },

    particulas: {
      luciernagas: 32,
      polen: 38,
      luciernagasReducido: 10,
      polenReducido: 10,
      capacidad: 220,
      capacidadReducido: 90
    },

    llegada: {
      duracion: 7.6,
      duracionReducida: 2.6,
      avanceX: 120,
      destinoY: 384,
      tituloEntrada: 0.18,
      tituloSalida: 0.74,
      cortina: 0.9
    },

    resolucion: {
      presupuestoPixeles: 2400000,
      dprMax: 2,
      calidadMinima: 0.62
    },

    colores: {
      obsidiana: '#0B0B0C',
      negroOrganico: '#050607',
      indigo: '#0B1324',
      indigoMedio: '#141C33',
      azulNoche: '#1E2A44',
      ambar: '#C9A227',
      ambarLuz: '#E6B450',
      oroPalido: '#F0D58A',
      marfil: '#F2F0EB',
      verdeBosque: '#1D3329',
      verdeMedio: '#2F5744',
      tierra: '#4A3A2A',
      niebla: '#8A93A6',
      rosa: '#D6A7AE',
      textoSuave: '#C8C3B8',
      textoApagado: '#A9A399'
    },

    ajustes: {
      porDefecto: {
        sonido: true,
        volumen: 0.6,
        reducirMovimiento: 'auto',
        aleteoAlternado: false
      }
    },

    textos: {
      capitulo: 'Capítulo I',
      capituloTitulo: 'El despertar',
      capituloLinea: 'El último horizonte',
      diarioTitulo: 'La generación que cruza el continente'
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
