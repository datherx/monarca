# MONARCA — Plan de la obra

## Propósito

MONARCA — El último horizonte es una experiencia audiovisual interactiva premium de DatherX, tercer producto junto a DatherX OS y DatherX Academia. Se inspira en la migración de la mariposa monarca hacia los santuarios de oyameles de Michoacán y el Estado de México. No es un juego educativo, un dashboard ni una app de productividad: es una obra breve y sensorial, con narrativa mínima y firma discreta **«A DATHERX ORIGINAL EXPERIENCE»** en portada y créditos.

## Decisiones aprobadas (20-dic-2026)

- Licencia **GPL-3.0-or-later**; fuentes Space Grotesk e Inter bajo **SIL OFL 1.1**.
- Gratuita, sin anuncios, sin compras, sin cuentas, sin backend y sin telemetría. La web publicada necesita internet para abrirse, pero no hace peticiones de red durante la partida y puede jugarse sin conexión con una copia local; el APK previsto no llevará permiso `INTERNET`.
- Paquete Android previsto: `org.datherx.monarca`.
- Independiente de DatherX Academia: sin quizzes ni enlaces a Academia dentro del vuelo. El diario de campo es opcional y cita fuentes institucionales sin enlaces clicables.
- Modo silencioso aceptado en el WebKitGTK de DatherX OS 0.5 (compilado sin Web Audio); el audio es opcional y se degrada sin errores.

## Pilares de experiencia

- **Paleta:** obsidiana, índigo, ámbar y marfil; papel recortado con profundidad cinematográfica; mariposa vectorial propia.
- **Controles:** mantener pulsado para aletear y subir; soltar para planear. Funciona con táctil, ratón y teclado (`Espacio`, `↑`, `W`). Alternativa «aleteo alternado» en Ajustes.
- **Mundo:** corrientes térmicas que elevan sin esfuerzo; descanso en flores o en el suelo; llegada al santuario de oyameles.
- **Narrativa mínima:** portada, una línea de capítulo, pista de vuelo breve, llegada y cierre. Sin diálogos invasivos ni texto sobreimpreso innecesario.
- **Sin retención manipulativa:** nada de monedas, tiendas, energía artificial, rachas, cajas, anuncios, compras, temporizadores obligatorios, castigo por ausencia ni mecánicas de culpa.
- **Accesibilidad desde el diseño:** movimiento reducido (sistema, `?reducir=1` o Ajustes), foco visible, pausa accesible, objetivos ≥44 px, operación por teclado, región `aria-live`, instrucciones `sr-only`, modales con `aria-modal`, `inert`, trampa de foco, cierre con `Escape` y restauración de foco.

## Alcance de esta entrega (vertical slice)

Solo el **Capítulo I — El despertar**:

- Mundo determinista de 23 flores y 8 corrientes térmicas a lo largo de 15 600 unidades virtuales.
- Vuelo con física propia (subida/planeo/posado/térmica), cámara con transición, partículas en pool fijo y presupuesto de píxeles.
- Escena de vuelo y escena de llegada al santuario; pantalla final con conteo de flores.
- Jardín local, diario de campo desbloqueable al completar el capítulo, ajustes y persistencia local con exportar/importar/borrar.
- Audio Web Audio sintetizado, opcional y con modo silencioso.
- Pruebas automatizadas y documentación.

**Fuera de alcance hasta nueva aprobación:** capítulos II–IV, modo fotografía y jardín ampliado, empaquetado Android/Play Store, firma, cuenta de tienda, compras o cualquier gasto, y publicación en DatherX OS 0.5.

## Hoja de ruta y gates

1. **Gate 1 — Módulos y contrato (superado 20-dic-2026):** `node --test pruebas/node/*.test.js` → 52/52.
2. **Gate 2 — Navegador real (superado 20-dic-2026):** suite Marionette en Firefox headless → 11/11, sin errores de consola, recursos solo `file://`.
3. **Gate 3 — Revisión visual y de accesibilidad (superado 20-dic-2026):** capturas de escritorio y ventana de 500 px revisadas; objetivos táctiles medidos; pendiente prueba con lector de pantalla real y dispositivo táctil físico.
4. **Aprobación del usuario (superado 20-dic-2026):** el usuario probó la vertical slice en Firefox de escritorio y dio su visto bueno («me parece bien el juego»). Con ello se desbloquean las decisiones sobre capítulos II–IV, integración en OS 0.5 y empaquetado, pero no se autoriza por sí sola ningún commit, push ni publicación.
5. **Gate 4 — DatherX OS 0.5 (pendiente):** cuando WebKitGTK termine de compilar y el gate gráfico de Etapa 3 pase, integrar el visor junto a la copia local de MONARCA; validar `localStorage` bajo `file://` y el modo silencioso (`ENABLE_WEB_AUDIO=OFF`). No publicar mientras la Etapa 3 siga en curso.
6. **Gate 5 — Android/Play Store (pendiente y condicionado):** definir SDK/JDK/Gradle y entorno de build, firma, cuenta de Play Store y política de privacidad; el manifest no solicitará `INTERNET`. Cualquier gasto o cuenta requiere autorización expresa del usuario.
7. **Gate 6 — Hardware real (pendiente):** medir rendimiento y táctil en equipo físico; el host actual no sustituye esa prueba.

## Reglas de trabajo

- No hacer commits, push, publicaciones ni cambios remotos sin autorización expresa.
- No mezclar MONARCA con `academia/` ni con `os/`: cada producto tiene su carpeta y su documentación.
- No instalar dependencias ni herramientas pesadas sin pedirlo.
- Las decisiones de diseño se registran aquí y en `docs/FUENTES.md` cuando afectan contenido factual.
