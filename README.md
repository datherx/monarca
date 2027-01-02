# MONARCA — El último horizonte

> **A DATHERX ORIGINAL EXPERIENCE**

Experiencia audiovisual interactiva original de DatherX: acompaña a una mariposa monarca en su vuelo nocturno hacia el santuario de los oyameles. Es una obra estática y sin backend, sin anuncios, sin compras, sin cuentas y sin telemetría. La web publicada necesita internet para abrirse; durante la partida no hace peticiones de red y puede jugarse sin conexión con una copia local (descarga el repositorio y abre `index.html`).

**Estado (1-ene-2027):** vertical slice del **Capítulo I — El despertar** jugable en el navegador (escritorio y pantalla angosta), **aprobada por el usuario** tras probarla en Firefox de escritorio, con **página 404 propia** en `404.html` (identidad ónix/ámbar, rutas absolutas `/monarca/`, sin JavaScript y con enlaces al ecosistema). **53 pruebas Node** y **12 pruebas reales de navegador** en verde, más auditoría estática de privacidad, accesibilidad y licencias. Documentación completa. Repositorio público en GitHub: [`datherx/monarca`](https://github.com/datherx/monarca) (rama `main`) y versión web jugable en **[https://datherx.github.io/monarca/](https://datherx.github.io/monarca/)** (GitHub Pages). Siguen pendientes de decisión/gates: los capítulos II–IV, el empaquetado Android/Play Store y la integración opcional en DatherX OS 0.5, que son productos separados.

## Cómo abrir

Abre `index.html` directamente en un navegador moderno (`file://`). No requiere servidor, instalación ni conexión. La página `404.html` usa rutas absolutas bajo `/monarca/`, pensadas para GitHub Pages (en `file://` un servidor local bajo `/monarca/` evita perder estilos y recursos).

- `?reducir=1` fuerza el modo de movimiento reducido (también se puede elegir en Ajustes o desde la preferencia del sistema).
- `?pruebas=1` expone `window.__monarcaPrueba` y es solo para la suite automatizada; jugar no lo necesita.

## Cómo se juega

| Acción | Ratón / táctil | Teclado |
|---|---|---|
| Aletear y subir | Mantener pulsado | Mantener `Espacio`, `↑` o `W` |
| Planear | Soltar | Soltar |
| Pausa | Botón de pausa | `Escape` o `P` |
| Aleteo alternado (Ajustes) | Un toque enciende o apaga el aleteo | Una pulsación enciende o apaga |

- Las **corrientes térmicas** son columnas tenues de aire cálido: elévalas sin aletear.
- Puedes **descansar** en las flores iluminadas o en el suelo; el mismo control de aleteo te hace despegar.
- El objetivo del Capítulo I es cruzar la noche hasta el **santuario de los oyameles**. En el camino hay 23 flores y 8 corrientes térmicas.
- El juego se pausa solo al ocultar la pestaña y congela el tiempo mientras el modal de pausa está abierto.

## Qué incluye el Capítulo I

- Portada, vuelo, pausa, llegada y pantalla final con la firma discreta «A DATHERX ORIGINAL EXPERIENCE».
- Escenario nocturno dibujado por completo en Canvas 2D: 23 flores, 8 térmicas, flora, montañas, partículas y un santuario de oyameles al amanecer.
- Mariposa monarca vectorial original y animada (aleteo, planeo, posado, estela).
- Jardín de flores iluminadas, diario de campo desbloqueable y pantalla final con conteo de flores.
- Ajustes: ambiente sonoro, volumen, movimiento reducido y aleteo alternado.
- Guardado local con exportar/importar (archivo o texto pegado), borrar progreso conservando ajustes y restauración de foco en modales.
- Accesibilidad desde el diseño: movimiento reducido por sistema, URL o ajustes; foco visible; pila de modales con `inert`, trampa de foco y `Escape`; región `aria-live`; instrucciones `sr-only`; objetivos táctiles de al menos 44 px (controles de rango a 46 px).
- Audio sintetizado con Web Audio (viento, pad nocturno, campanas de flor, aleteo). Si no hay `AudioContext` o falla, la obra sigue en silencio sin lanzar errores.

## Principios de la obra

- **Sin retención manipulativa:** no hay monedas, tiendas, energía artificial, rachas, cajas, anuncios, compras, temporizadores obligatorios ni castigos. Solo el vuelo y el paisaje.
- **Privacidad:** sin peticiones de red durante la partida, sin rastreadores, sin cookies, sin cuentas, sin telemetría, sin `eval` ni recursos externos. La única URL con `http` permitida en el código es el namespace SVG estándar.
- **Original:** código, arte vectorial, textos y audio son propios, bajo GPL-3.0-or-later. Las fuentes Space Grotesk e Inter están bajo SIL OFL 1.1 con sus licencias incluidas.
- **Datos locales:** el progreso y los ajustes viven solo en el `localStorage` del navegador (`monarca.estado.v1`) y pueden exportarse, importarse o borrarse desde Ajustes. Si el almacenamiento no está disponible, la obra funciona en modo memoria.

## Estructura

```
monarca/
├── index.html              documento único (430 líneas)
├── 404.html                página de error propia para GitHub Pages (47 líneas)
├── css/monarca.css         estilos (1645 líneas)
├── js/                     12 módulos clásicos, sin build
│   ├── nucleo.js           utilidades, PRNG, hash, tiempo
│   ├── config.js           paleta, física, mundo, textos (congelado)
│   ├── almacenamiento.js   esquema, validación, localStorage, import/export
│   ├── mundo.js            mundo determinista (flores y térmicas)
│   ├── fisica.js           vuelo, térmicas, posado y llegada
│   ├── particulas.js       pool fijo de luciérnagas, polen y destellos
│   ├── mariposa.js         mariposa monarca vectorial
│   ├── escenario.js        escena de vuelo y utilidades
│   ├── santuario.js        escena de llegada (extiende escenario)
│   ├── audio.js            Web Audio sintetizado y opcional
│   ├── interfaz.js         HUD, modales, foco, jardín y diario
│   └── juego.js            bucle, estados, guardado y ganchos de prueba
├── assets/
│   ├── icono.svg
│   └── fuentes/            6 WOFF2 + OFL-Inter.txt + OFL-SpaceGrotesk.txt
├── pruebas/
│   ├── apoyo/cargar.js     cargador de módulos para Node
│   ├── node/               7 archivos de pruebas (53 pruebas)
│   └── navegador/          cliente Marionette y suite en Firefox real (12 pruebas)
├── docs/                   PLAN, ARQUITECTURA, LICENCIAS, FUENTES, PRUEBAS
├── LICENSE                 GPL-3.0-or-later
└── README.md
```

## Pruebas

Sin dependencias: solo Node y Python/Firefox presentes en el sistema.

```sh
# Pruebas de módulos, contrato y auditoría estática (53)
node --test pruebas/node/*.test.js

# Pruebas reales en Firefox headless vía Marionette (12, ~30 s)
python3 pruebas/navegador/ejecutar.py

# Una sola prueba de navegador por texto del nombre
python3 pruebas/navegador/ejecutar.py --solo pausa
```

La suite de navegador copia `index.html` a un directorio temporal con un oyente de errores inyectado y enlaza `js/`, `css/` y `assets/`; no modifica la obra. Usa un perfil temporal aislado y un puerto Marionette libre.

Rendimiento medido en Firefox headless (software, 1280×806): 25.8 FPS en portada y 41.1 FPS en vuelo; presupuesto de canvas 2.4 M de píxeles. Son valores indicativos de headless, no una garantía en hardware real.

Detalles, lista de pruebas y límites en [`docs/PRUEBAS.md`](docs/PRUEBAS.md).

## Documentación

- [`docs/PLAN.md`](docs/PLAN.md) — propósito, alcance aprobado, hoja de ruta y gates.
- [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md) — módulos, estados, datos, accesibilidad y pruebas.
- [`docs/LICENCIAS.md`](docs/LICENCIAS.md) — GPL-3.0-or-later, OFL 1.1 y créditos.
- [`docs/FUENTES.md`](docs/FUENTES.md) — base factual del diario y de la migración.
- [`docs/PRUEBAS.md`](docs/PRUEBAS.md) — resultados reales, comandos y límites.

## Licencia

Código, arte, textos y audio originales: **GNU General Public License v3.0 o posterior** (`GPL-3.0-or-later`), ver [`LICENSE`](LICENSE). Fuentes: **SIL Open Font License 1.1**, ver `assets/fuentes/OFL-*.txt`.
