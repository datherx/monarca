# MONARCA — Arquitectura

## Resumen

MONARCA es una aplicación web estática de un solo documento. No usa módulos ES, bundler, framework, dependencias npm ni peticiones de red: doce scripts clásicos se cargan en orden y se cuelgan del espacio global `Monarca`, lo que permite abrirla directamente con `file://` y también cargar cada módulo en Node con `node:vm` para pruebas.

```
index.html
  ├── css/monarca.css (fuentes locales @font-face, variables CSS, estilos de impresión)
  └── js/ (en orden)
        nucleo → config → almacenamiento → mundo → fisica → particulas
        → mariposa → escenario → santuario → audio → interfaz → juego
```

Las pruebas Node cargan los módulos en un contexto global sin `window`; los módulos detectan `window` o `globalThis`. `santuario.js` no crea un namespace propio: amplía `Monarca.escenario` con la escena de llegada.

## Módulos

| Módulo | Responsabilidad | API principal |
|---|---|---|
| `nucleo.js` | Matemáticas y utilidades puras | `limitar`, `interpolar`, `suavizar`, `suavizarSuave`, `mezcla`, `mezclaExp`, `suave`, `mod`, `rng` (mulberry32), `entre`, `elegir`, `hashTexto`, `romano`, `formatoTiempo` |
| `config.js` | Configuración congelada | `Monarca.config`: versión `0.1.0`, clave de almacén, semilla, mundo, vuelo, térmica, cámara, partículas, llegada, resolución, colores, ajustes por defecto, textos |
| `almacenamiento.js` | Esquema y persistencia | `crearEstado`, `validar`, `crear`, `exportar`, `importar`, `borrar`, `registrarFlorVisitada`, `completarCapituloI`, `marcarDiarioLeido` |
| `mundo.js` | Generación determinista | `generar(cfg, semilla)`, `florPorId`, `reiniciarFlores`, `animarFlores`, `variantes` |
| `fisica.js` | Física del vuelo | `crearEstado`, `paso`, `simular`, `indiceTermica`, `florParaPosar` |
| `particulas.js` | Partículas en pool fijo | `crear`, `configurar`, `actualizar`, `dibujar`, `estallido`, `desactivarDestellos`, `contar`, `reiniciarAmbiente` |
| `mariposa.js` | Mariposa vectorial | Dibujo y animación de alas/cuerpo/estela |
| `escenario.js` | Escena de vuelo | Recursos, fondo, flora, térmicas, utilidades de dibujo |
| `santuario.js` | Escena de llegada | `crearRecursosSantuario`, `dibujarSantuario` sobre `Monarca.escenario` |
| `audio.js` | Audio opcional | `crear`, `activar`, `aplicar`, `actualizar`, `evento`, `soportado`, `disponible`, `activo`, `estado`, `cerrar` |
| `interfaz.js` | DOM, modales y accesibilidad | `abrirModal`, `cerrarModalActual`, `pintarJardin`, `sincronizarAjustes`, HUD, avisos, `aria-live` |
| `juego.js` | Orquestación | Bucle `requestAnimationFrame`, máquina de estados, entrada, guardado, autoarranque y `?pruebas=1` |

## Estados y bucle

- **Estados:** `portada`, `vuelo`, `pausa` (superpuesta a vuelo o llegada), `llegada` y `final`.
- **Bucle:** `requestAnimationFrame` con delta limitado; la física usa pasos fijos de `1/120 s`; la cámara se interpola exponencialmente; el tiempo simulado se congela en pausa.
- **Llegada:** al cruzar la longitud del mundo se inicia la secuencia de llegada (7.6 s; 2.6 s en movimiento reducido); al terminar se muestra la pantalla final. La escena del santuario se dibuja durante `llegada` y `final`.
- **Autoarranque:** `juego.js` arranca en `DOMContentLoaded` o de inmediato si el documento ya cargó; guarda la instancia en `J.instancia`.
- **Canvas:** altura virtual fija de 720; ancho `720 × cssAncho / cssAlto`. Presupuesto de 2.4 M de píxeles, DPR máximo 2 y calidad mínima 0.62.
- **Hook de pruebas:** con `?pruebas=1`, `window.__monarcaPrueba` expone `instantanea`, `irA(nombre, avance)`, `avanzar`, `sembrar`, `metricas`, `colocar`, `estado` y `acciones` (incluye `alBorrarProgreso`, que conserva ajustes). Sin ese parámetro no se expone.

## Datos y persistencia

Esquema del estado (`monarca.estado.v1`):

```json
{
  "version": 1,
  "ajustes": { "sonido": true, "volumen": 0.6, "reducirMovimiento": "auto", "aleteoAlternado": false },
  "progreso": { "capituloICompletado": false },
  "jardin": { "floresVisitadas": [] },
  "diario": { "leido": false }
}
```

- `validar` exige `version: 1` y tipos/rangos correctos; descarta campos desconocidos, rechaza versiones distintas, no contamina prototipos y aplica límites: hasta 64 entradas de flores en un archivo (se deduplican) y 24 000 caracteres al importar texto.
- Un archivo corrupto o un esquema inválido se descarta al cargar y se informa el error; si `localStorage` falla o no existe, se trabaja en memoria (`persistente: false`) sin romper la experiencia.
- Exportar produce JSON; importar acepta archivo (máx. 64 KB) o texto pegado; borrar desde el juego limpia jardín, capítulo y diario pero conserva los ajustes. La API `almacenamiento.borrar` reinicia todo el estado.
- La flor inicial (F1) se registra como iluminada al comenzar el vuelo; por eso el jardín mínimo tras el primer despegue es «1 de 23».

## Física y mundo

- Mundo determinista con semilla `0x4D4F4E41` («MONA»): 23 flores (F1…F23) y 8 térmicas (T1…T8) en 15 600 unidades.
- El despegue aplica `impulsoDespegue = -96` y una inmunidad de posado de 0.85 s; el aleteo sostenido aplica `impulso = -1060` con velocidad máxima de subida `-178`; la gravedad es `190` y la velocidad máxima de caída `112`.
- Las térmicas son franjas de 176 unidades de ancho con aceleración `-610` y velocidad máxima `-116`; emiten eventos de entrada, salida y posado.
- Posado en flor: ventana vertical `[-12, 30]` respecto a la flor, radio horizontal `34`, solo descendiendo por debajo de `vy = -46`; posado en suelo a altura `sueloY - 30 = 622`.

## Partículas, arte y audio

- Pool fijo de 220 partículas (90 en movimiento reducido): 32 luciérnagas y 38 de polen (10 y 10 en reducido), más destellos de flor y llegada; los destellos caducan solos y nunca hacen crecer el pool.
- Todo el arte se dibuja en Canvas 2D con código original; `assets/icono.svg` es el icono vectorial. Las fuentes se sirven localmente desde `assets/fuentes/` con `@font-face`.
- El audio se sintetiza con `AudioContext`/`OscillatorNode` (viento, pad, campanas, aleteo) tras la primera interacción. Sin `AudioContext` o si la creación falla, `activar()` devuelve `false`, se marca `fallo` y la obra continúa en silencio.

## Interfaz y accesibilidad

- Modales estáticos en `index.html` (`pausa`, `ajustes`, `jardin`, `diario`, `creditos`), cada uno con panel `role="dialog"`, `aria-modal="true"` y `aria-labelledby`.
- Pila de modales: al abrir se aplica `inert` a todo lo demás (incluidos modales anteriores), se enfoca el panel y se registra el disparador; al cerrar se enfoca el siguiente modal o se restaura el foco al disparador.
- `Escape` cierra el modal superior; `Tab`/`Shift+Tab` reciclan el foco dentro del panel (`trampa de foco`). Con un modal abierto, las teclas de vuelo se ignoran.
- Región `#anuncio` con `aria-live="polite"` para avisos (jardín, pausa, llegada, ajustes). Instrucciones de vuelo en `.sr-only`. Enlace «Saltar al contenido».
- Movimiento reducido: clase `.movimiento-reducido` en `#app`; atenuación de cámara, partículas reducidas, duración de llegada de 2.6 s y animaciones de modal ≤0.05 s. Se activa por `prefers-reduced-motion`, por `?reducir=1` o por ajuste `si`.
- Objetivos táctiles medidos: botones y controles ≥44×44 px (el deslizador de volumen usa 46 px). Los `input` de interruptor y radio están ocultos visualmente y su área operable es el `<label>` circundante; el selector de archivo `sr-only` se activa desde su botón visible.

## Privacidad y seguridad

- Sin `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, `RTCPeerConnection`, geolocalización, cámara, cookies, `indexedDB`, `eval`, `new Function`, `setTimeout` con cadenas, scripts inline ni manejadores `on*`. La única cadena `http://` en JS es `http://www.w3.org/2000/svg`.
- La auditoría estática verifica además que `localStorage` solo se usa en `almacenamiento.js`, que no existen `package.json` ni `node_modules`, y que los recursos referidos por HTML y CSS existen y son locales.
- El contenido se pinta con DOM/Canvas sin interpolar HTML de usuario; la importación se valida y se normaliza.

## Pruebas

- **Node (`pruebas/node/*.test.js`):** `nucleo`, `config`, `almacenamiento`, `mundo`, `fisica`, `particulas`, `audio` y auditoría estática (`estatica.test.js`), usando `node:test` y `assert/strict`.
- **Apoyo:** `pruebas/apoyo/cargar.js` lee los módulos y los ejecuta con `vm.runInThisContext` en `globalThis`.
- **Navegador (`pruebas/navegador/`):** cliente Marionette propio por TCP (`marioneta.py`) que lanza Firefox headless con perfil temporal y prefs de privacidad/descargas; `ejecutar.py` prepara una copia temporal de `index.html` con un `<script>` inline que recoge `error`, `unhandledrejection` y `console.error`, enlaza `js/`, `css/` y `assets/` y ejecuta 11 pruebas.
- **Evidencia:** cada prueba falla si al terminar `window.__erroresPrueba` no está vacío.

## Limitaciones conocidas

- No se ha probado aún el motor WebKitGTK 2.52.5 de DatherX OS 0.5 (sin Web Audio, objetivo X11) ni el empaquetado Android.
- La suite de navegador corre en Firefox headless con `file://`; otros motores (Chrome/Chromium, Safari) no se probaron.
- El ancho mínimo de ventana de Firefox headless es 500 px; la prueba móvil usa 500×930 exterior (≈500×844 interior), no un teléfono de 390 px real.
- El rendimiento medido es de software headless y sirve solo como referencia.
