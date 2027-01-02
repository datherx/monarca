# MONARCA — Pruebas y evidencia

Ejecución real del **1-ene-2027** en el host de desarrollo (Arch Linux, 12 núcleos, 7.4 GiB de RAM; Node `v26.15.1`, Firefox `162.0.1`, Python `3.14.10`). Sin dependencias externas ni instalaciones adicionales. La cifra base del 20-dic-2026 era 52/52 Node y 11/11 navegador; el 1-ene-2027 se añadió la página 404 propia y su cobertura (53/53 y 12/12).

## Resultados

| Suite | Comando | Resultado |
|---|---|---|
| Node (módulos, contrato, auditoría estática) | `node --test pruebas/node/*.test.js` | **53/53 OK** (0 fallos) |
| Navegador real (Firefox headless vía Marionette) | `python3 pruebas/navegador/ejecutar.py` | **12/12 OK** en 29.3 s |
| Auditoría estática (incluida en la suite Node) | `node --test pruebas/node/estatica.test.js` | **10/10 OK** |

## Suite Node (53 pruebas)

Archivos en `pruebas/node/`:

- `nucleo.test.js` — limitar, interpolar, suavizar, mezcla exponencial independiente de la tasa de cuadros, rango suave, módulo, PRNG mulberry32 determinista, hash, romanos, formato de tiempo y valores congelados de `config`.
- `almacenamiento.test.js` — estado inicial, rechazo de formas y tipos inválidos, normalización y descarte de campos desconocidos, sin contaminación de prototipos, límite de 64 flores con deduplicación, registro de flores/capítulo/diario, guardar/cargar con `Storage` inyectado (no se pisa lo guardado con datos inválidos), archivo corrupto o inválido, modo memoria si falla el almacenamiento, exportar/importar y borrado total.
- `mundo.test.js` — determinismo por semilla, 23 flores y 8 térmicas ordenadas en sus bandas, semillas distintas producen mundos distintos, búsqueda por id, reinicio y animación de flores con jardín visitado.
- `fisica.test.js` — estado inicial posado en F1, despegue con inmunidad, planeo con gravedad limitada, aleteo sostenido con techo y velocidad máxima, entrada/salida de térmica con eventos, posado en flor y en suelo solo al descender, llegada al cruzar la longitud, pasos inválidos que no alteran el estado, `simular` equivalente a pasos manuales.
- `particulas.test.js` — pool fijo de 220, configuración normal/reducida/densidad, límites y estabilidad tras 300 pasos, estallidos que nunca exceden la capacidad, caducidad de destellos y reinicio de ambiente.
- `audio.test.js` — sin `AudioContext` la obra sigue en silencio sin lanzar errores; un `AudioContext` que falla se degrada sin excepción.
- `estatica.test.js` — HTML de `index.html` y `404.html`: `lang="es-MX"`, metadatos, sin scripts inline ni manejadores `on*`; recursos HTML/CSS locales y existentes; la 404 con un solo `main`/`h1`, sin canonical, `noindex`, solo rutas `/monarca/...` o enlaces a las tres URLs del ecosistema, alt en imágenes y estilos propios en la hoja compartida; JS sin red, rastreo, `eval`, `new Function`, `import()` ni `require()`; `localStorage` solo en `almacenamiento.js`; botones tipados y con nombre accesible; ids únicos; referencias ARIA y `for` existentes; licencia GPL y fuentes OFL/WOFF2 válidas; contraste de la paleta; sin `package.json` ni `node_modules`.

La suite usa `node:test` y `assert/strict`. La carga se hace con `pruebas/apoyo/cargar.js` sobre `globalThis`.

## Suite de navegador (12 pruebas)

Comando: `python3 pruebas/navegador/ejecutar.py`. El cliente (`marioneta.py`) abre Firefox headless con un perfil temporal, prefs de privacidad/descargas y `security.fileuri.strict_origin_policy=false`; se conecta por TCP al protocolo Marionette sin geckodriver. La app se sirve desde una copia temporal de `index.html` con un script inline de captura de errores (`window.__erroresPrueba`); `js/`, `css/` y `assets/` se enlazan simbólicamente. Cada prueba falla si queda cualquier error de página, recurso o `console.error`.

| # | Prueba | Qué verifica |
|---|---|---|
| 1 | arranque | Portada visible, HUD y final ocultos, título, `lang=es-MX`, 12 scripts locales `file://`, todos los módulos y `santuario` integrado, fuentes cargadas, objetivos ≥44 px, sin recursos externos. |
| 2 | vuelo | Comenzar, HUD y pista, posado inicial en F1, Espacio mantenido activa y suelta desactiva, puntero abajo/arriba, guardado local. |
| 3 | flores | Posado en F2, anuncio «Jardín: 2 de 23» (F1 + F2), persistencia `["F1","F2"]`, despegue y posado en el suelo a 622. |
| 4 | térmica, llegada y final | Entrada en T1 con `vy ≤ -115.5`, ascenso y aviso; cruce de longitud; capítulo completado persistido; salto a pantalla final con foco en `#final` y conteo de flores. |
| 5 | pausa | `Escape` pausa y congela el tiempo, `inert` en escena y portada, foco dentro del modal, anuncio de pausa, trampa de foco (`Shift+Tab`/`Tab`), pila de modales con ajustes encima, `Escape` cierra solo el superior y devuelve foco, reanudar reanuda el tiempo. |
| 6 | ajustes | Aleteo alternado (un toque activa, otro apaga), volumen 0.25, movimiento reducido (`si`) con clase en `#app` y partículas reducidas, foco devuelto al disparador, persistencia tras recargar. |
| 7 | final, diario y portada | Llegada con F1+F2, final «2 de 23», diario desbloqueado y marcado leído, cierre devuelve foco, vuelta a portada con «2 / 23» y estado «Capítulo I completado», persistencia tras recargar. |
| 8 | datos | Importar JSON pegado, exportar a archivo descargado (`monarca-progreso.json`) y textarea visible, borrar con confirmación cancelada y aceptada (conserva ajustes), restaurar desde la exportación y rechazar JSON roto, vacío o de más de 24 000 caracteres. |
| 9 | accesibilidad | Objetivos ≥44 px en portada, ajustes, jardín, créditos, HUD y pausa; `role="dialog"`, `aria-modal`, `aria-labelledby`; `aria-live`; `.sr-only`; foco por teclado; repetición en ventana de 500×930 exterior (500×844 interior) sin desbordamiento horizontal. |
| 10 | movimiento reducido por URL | `?pruebas=1&reducir=1`: clase activa, partículas 90/10/10, llegada en 2.6 s, duración de animación de modal ≤0.05 s. |
| 11 | rendimiento y redimensionado | 23 flores, 8 térmicas, capacidad 220, canvas dentro de 2.4 M de píxeles, métricas finitas, 4 s simulados en menos de 2 s reales, avance y ascenso, sin errores; redimensionar a 900×700 actualiza el canvas y mantiene el estado. |
| 12 | 404 | Servidor HTTP local que sirve el repo bajo `/monarca/` e imita GitHub Pages (cuerpo de `404.html` con HTTP 404): título, `lang`, `main`/`h1` únicos, `noindex`, icono y fuentes locales, fondo y tipografía de `monarca.css`, enlaces al ecosistema y a `/monarca/`, ruta anidada con query y ancla conservados, 0 recursos con error, objetivos ≥44 px y sin desborde a 500 px y 320 px en marco. |

### Muestra de rendimiento (Firefox headless, software)

Medición con `window.__monarcaPrueba.metricas()` tras 1.5 s en portada y ~2.5 s de vuelo con aleteo, ventana 1280×806 (canvas 1280×720), 20-dic-2026:

| Estado | Cuadros | msPromedio | FPS | Partículas vivas |
|---|---|---|---|---|
| Portada | 51 | 25.93 | 25.8 | 68 (31 luciérnagas + 37 polen) |
| Vuelo | 140 | 26.47 | 41.1 | 68 (31 luciérnagas + 37 polen) |

Son cifras de un Firefox headless con render por software; no representan hardware real ni otros navegadores. No hubo errores de consola. El presupuesto de píxeles (2.4 M) y el DPR limitado a 2 están verificados en la prueba 11.

## Evidencia visual revisada

Capturas reales en `/tmp/opencode/capturas/` (temporales, no forman parte de la obra): 12 escenas de escritorio (portada, inicio, vuelo, flor, térmica, llegada, final, jardín, diario, ajustes, créditos, pausa) y 9 móviles (ventana 500×930), más hojas de contacto `hoja-limpia.jpg` y `hoja-movil.jpg`. Se revisaron legibilidad de llegada/final, scroll interno del jardín (`scrollH 1113` frente a `clientH 632`) y superposición de capas. En móvil se detectó un solape menor del pie de portada con la ilustración de una flor; queda como pulido visual opcional, no bloquea la experiencia ni las pruebas.

## Límites y pruebas pendientes

- **WebKitGTK de DatherX OS 0.5:** no probado todavía. El build de WebKitGTK 2.52.5 en la VM de Etapa 3 sigue compilando (sin `libwebkit2gtk-4.1.so` al cierre de esta fecha); se compiló con `ENABLE_WEB_AUDIO=OFF`, `USE_GSTREAMER=OFF`, sin WebGL/GPU process, objetivo X11. Al terminar, ejecutar los scripts 09 y 10 desde `~/Proyectos/datherx/os`: validar carga en el visor, `localStorage` bajo `file://` y modo silencioso.
- **Android/Play Store:** no construido ni probado; no hay SDK/JDK/Gradle en el host, ni cuenta ni firma. Pendiente de aprobación de la slice y de definir el entorno. El manifest previsto no pedirá `INTERNET`.
- **Audio:** las pruebas verifican estados y degradación silenciosa; no se validó escucha humana ni salida de audio en hardware real. En headless el `AudioContext` figura soportado y disponible tras el gesto.
- **Táctil y pantallas reales:** los eventos de puntero son sintéticos; no se probó en teléfono físico ni a 390 px de ancho (Firefox headless limita la ventana a 500 px).
- **Lectores de pantalla:** se verifican atributos ARIA, foco y `inert`, pero no se hizo prueba con NVDA, Orca ni VoiceOver.
- **Otros motores:** Chrome/Chromium, Safari y Firefox de escritorio con ventana visible no se ejecutaron en esta suite (solo Firefox headless).
- **Rendimiento:** la medición headless es indicativa; falta medir en hardware de bajos recursos y en DatherX OS 0.5.

## Reproducir

```sh
cd ~/Proyectos/datherx/monarca

# Suite completa de Node (53 pruebas, ~0.1 s)
node --test pruebas/node/*.test.js

# Suite de navegador completa (12 pruebas, ~30 s)
python3 pruebas/navegador/ejecutar.py

# Solo una prueba de navegador
python3 pruebas/navegador/ejecutar.py --solo pausa

# Conservar el directorio temporal y el perfil para depurar
python3 pruebas/navegador/ejecutar.py --conservar --solo arranque
```

Requisitos: Node (probado con v26.15.1), Python 3 (probado con 3.14.10) y Firefox (probado con 162.0.1). No se instala nada adicional.
