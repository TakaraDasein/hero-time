# Heros experimentales

Colección de heros a pantalla completa, **uno por técnica**. Astro 7 + un island de
React por hero; el resto de cada página es HTML y CSS estáticos.

```bash
pnpm install
pnpm dev         # http://localhost:4321  → índice de experimentos
pnpm build
```

> El repo trae su propio `pnpm-workspace.yaml`. No es un monorepo: es para que pnpm
> no se vaya a buscar la raíz del workspace más arriba en el árbol de carpetas.

| # | Ruta | Técnica |
|---|------|---------|
| 01 | `/mirada` | canvas 2d · los ojos de un fotograma quieto giran hacia el cursor |
| 02 | `/lupa` | webgl · lente de vidrio que descubre el vídeo bajo una imagen congelada |
| 03 | `/lithos` | css · foco de máscara radial que revela una segunda imagen |
| 04 | `/jardin` | capas recortadas · parallax de puntero y foco que revela |
| 05 | `/mainframe` | secuencia de fotogramas indexada por la posición del cursor |
| 06 | `/letra` | css 3d · letras que voltean y se desvanecen al cambiar de palabra |
| 07 | `/boomerang` | vídeo capturado a fotogramas y reproducido en ping-pong |
| 08 | `/nova` | vídeo rebobinado por la posición del scroll |
| 09 | `/jack` | imán de cursor · cintas movidas por el scroll · tarjetas apiladas |
| 10 | `/mostar` | scroll cinematográfico · escena pegada con capas en parallax |

## Añadir un hero

1. Una entrada en `src/data/experiments.ts` — es la única fuente de verdad: de ahí
   salen el índice y el control de navegación. Con `ready: false` la plaza queda
   reservada, visible y sin enlace.
2. Una página `src/pages/<slug>.astro`. Si el hero comparte la tipografía de la
   colección, se envuelve en `src/layouts/Hero.astro` (props `slug`, `description`,
   `poster`; slots `head`, `copy`, `meta`), que ya trae el scrim, el texto y el
   `<HeroNav />`. Si trae marca propia — como Lithos — se escribe suelta y sólo se
   le añade `<HeroNav slug="…" />`.
3. El island con la técnica en `src/components/`.

El control de navegación (`src/components/HeroNav.astro`) son enlaces: funciona sin
JS, y un script corto añade ← / → como atajos.

---

## 01 · Bichito — la mirada sigue al cursor

Dos capas: **el prado corre en bucle por detrás** y el bichito es un fotograma quieto,
recortado, al que **sólo se le mueven los ojos**.

### Qué se puede y qué no con este clip

Vale la pena decirlo porque condiciona el enfoque: **en los 240 fotogramas el
bichito siempre mira a cámara.** Gira la cabeza hacia un lado, parpadea y mueve la
boca, pero no hay ningún fotograma en el que mire a la izquierda, arriba o abajo.
Sacar cada dirección de mirada de los fotogramas no es posible: esa información no
está en el material.

Lo que sí se puede es no inventarse el ojo. En vez de pintar una pupila encima
—que se nota postiza— se reproyectan los píxeles reales del render.

### Cómo funciona

Todo se compone en un mismo `<canvas>`, en este orden:

1. **Fondo** — `public/media/1-mirada/fondo.mp4`, en bucle desde un `<video>` oculto. Es el
   clip original con la zona del bicho emborronada: comprime mejor y, si alguna vez
   asomara un píxel por el borde, parece fondo desenfocado y no un agujero.
2. **Bichito** — `public/media/1-mirada/bichito.webp`, un fotograma recortado con alfa. El
   recorte cubre no sólo su silueta en ese fotograma, sino **todo lo que ocupa en
   cualquier otro**: si no, al correr el fondo asomaría por detrás el bicho original
   moviéndose. La silueta sale de un grabCut más el mapa de movimiento temporal del
   clip, que resulta ser un molde bastante exacto del bicho.
3. **Ojos** — cada globo se trata como una **esfera**: para cada píxel del disco
   visible se calcula su punto sobre la esfera, se le aplica la rotación inversa
   hacia el cursor y se muestrea (bilineal) el píxel de origen. El iris, el reflejo
   del paisaje y el brillo son los del render; sólo cambian de sitio, con la
   compresión en perspectiva correcta hacia los bordes.

Los puntos que al girar caerían en la cara oculta de la esfera se pegan al borde del
disco, y el recorte va con borde suave para que la costura la tapen el párpado y las
pestañas.

### Detalles de implementación

- Sólo se recalculan las dos cajas de ojo (~140×110 px de origen cada una). Todo lo
  que no depende de la mirada —coordenadas de esfera, máscara de borde, píxeles de
  origen— se precalcula una vez en `Float32Array`s. 61 fps en el equipo de prueba.
- Giro máximo 13° en horizontal y 9° en vertical: pasado eso el borde estirado se
  empieza a notar. Muelle exponencial independiente del framerate, y con el cursor
  pegado al ojo la desviación baja, como en un ojo real.
- El vídeo se pausa con `IntersectionObserver` (hero fuera de pantalla) y con
  `visibilitychange` (pestaña oculta).
- Con `prefers-reduced-motion` el fondo no arranca: queda quieto, y la mirada —que
  es respuesta directa al gesto del usuario— sigue funcionando.
- El recorte `cover` usa punto focal: la cara nunca se sale del encuadre, y en
  vertical sube para dejar sitio al texto.
- Sin JS el hero es el póster compuesto de fondo con el texto encima.

### Regenerar las capas

Sólo si cambia el clip o el fotograma elegido:

```bash
pip install opencv-python-headless numpy
python tools/build_layers.py ../bichito.mp4 227     # ~2 min
```

Las elipses de los ojos (`EYES`, dentro del script) van **medidas a mano**: es un
solo fotograma, y el ajuste automático por blob oscuro se come la ceja y las
pestañas, lo que descentra el giro. Para volver a medirlas con una rejilla:

```bash
python -c "import cv2;i=cv2.imread('public/media/1-mirada/bichito.webp')[220:370,290:610];\
           cv2.imwrite('/tmp/g.png',cv2.resize(i,None,fx=2.3,fy=2.3))"
```

Si cambia el encuadre del bicho, hay que ajustar también `ROI` y los rectángulos de
inicialización del grabCut.

---

## 02 · Lupa — el vídeo debajo de la imagen congelada

`src/components/LensReveal.tsx`. Una imagen fija cubre el hero; alrededor del cursor
se abre un disco y ahí dentro está el vídeo, vivo.

Las dos capas se componen **en un único fragment shader**, y ésa es la razón de usar
WebGL: con una máscara CSS la capa de abajo se recorta, pero no se puede curvar el
muestreo. Aquí, para cada píxel dentro del radio, el disco se trata como una esfera de
vidrio: se calcula el ángulo de incidencia, se refracta con el índice `ior` y se
muestrea el vídeo en el punto desplazado. El centro magnifica limpio (`zoom`) y el
borde estira, con el aro especular pintado en el mismo shader. Los últimos ~3 % del
radio funden con la imagen fija para que no haya escalón.

- Cursor con muelle exponencial independiente del framerate; el disco abre y cierra al
  entrar y salir el puntero.
- Hasta el primer gesto la lente se pasea sola: en táctil es lo único que hay, y en
  escritorio enseña de qué va el hero.
- El vídeo se pausa fuera de pantalla (`IntersectionObserver`) y con la pestaña oculta.
  Con `prefers-reduced-motion` sólo corre mientras la lente está abierta.
- Si la imagen fija no carga, se usa el primer fotograma del propio vídeo.
- Sin WebGL2 queda el póster de fondo con el texto encima.

Assets en `public/media/2-lupa/`: `planeta-life.mp4` (vivo) y `planet-dead.jpeg`
(congelado). Se cambian por props en `src/pages/lupa.astro`.

---

## 03 · Lithos — foco que revela una segunda imagen

`src/components/LithosSpotlight.tsx`. Dos fotos apiladas; la de arriba sólo se ve
dentro de un foco blando que persigue al cursor con el mismo lerp de siempre (0.1 por
fotograma), así que llega un poco tarde y arrastra.

El foco es una **máscara radial** con las paradas del diseño (opaca hasta el 40 % del
radio y luego 0.75 → 0.4 → 0.12 → 0), aplicada a la capa de arriba y movida con dos
custom properties. La alternativa —repintar la máscara en un `<canvas>` y pasarla como
`toDataURL()` cada fotograma— da el mismo borde y cuesta un serializado de la pantalla
entera por frame, así que aquí el trabajo lo hace el compositor.

Es el único hero con marca propia (nav fija, wordmark en Playfair itálica, botón
naranja). Assets en `public/media/3-lithos/`: `capa-1.webp` y `capa-2.webp`, los dos
PNG originales de 4 y 5 MB recomprimidos a webp de 1440 px (79 y 116 KB). Antes
venían de un proxy remoto que las servía a 1280 px por 99 y 138 KB y ~1 s de espera;
ahora pesan menos y no dependen de un tercero.

---

## 04 · Jardín — capas recortadas, parallax y foco

`src/components/GardenParallax.tsx`. La misma figura dos veces —de piedra y de hoja—
y el foco del cursor deja ver la viva. Lo que lo separa del 03 es que la escena **no
es una foto plana**: cada versión va partida en capas con alfa que se mueven a
distinta velocidad.

Detrás **no hay foto de fondo**. Si la hubiera se vería su rectángulo recortado contra
el negro de la página y la figura parecería pegada encima; el fondo son degradados y
dos bancos de partículas a distinta profundidad.

El corte entre capas va **por la cintura, no por los pies**: la loma y la pradera
tienen que ir juntas o el terreno se parte y la loma queda flotando. Lo que se parte
es la figura, y por eso las dos capas se solapan en una banda ancha que las funde. El
terreno se prolonga a los lados repitiendo un **parche de pradera limpia** —recortado
de la esquina de la foto, sin figura— a su tamaño real y escalonado según la
pendiente, para que la línea del suelo siga bajando hacia la derecha como en el
original.

Entre las flores, hacia donde señala la mano abierta, asoma una aparición según lo
cerca que ande el cursor: no es un hover con umbral, es una distancia, así que entra y
sale sin escalón.

```bash
pip install pillow numpy scipy          # y ffmpeg en el PATH
python tools/build_3hero_layers.py      # capas con alfa desde las dos fotos
python tools/build_apparition.py        # el GIF -> WebP animado con alfa de verdad
python tools/build_theme.py             # el bucle chiptune del fondo
```

El tema es **sintetizado, no muestreado**: dos ondas de pulso, una triangular
escalonada a 16 pasos y ruido filtrado, a 76 bpm y en modo lidio. Suena sólo si se
pulsa el interruptor —los navegadores bloquean el autoplay, y con razón.

---

## 05 · Mainframe — el personaje mira hacia el cursor

`src/components/MainframeHero.tsx`. Portada de agencia con un personaje que gira la
cabeza hacia donde está el cursor: a la izquierda de la pantalla mira a la izquierda,
a la derecha mira a la derecha y por el centro —donde está su cuerpo— se queda de
frente.

Manda la **posición** del cursor, no su recorrido: la horizontal se lleva a `-1..1`,
se le aplica `x^1.45` para achatar la curva por el centro (así alrededor del cuerpo se
queda de frente en vez de bailar) y sale el fotograma. Con acumulación de deltas —una
manivela— la cabeza se queda descolocada después de un barrido rápido; así no puede.
El índice no salta al objetivo: lo persigue con un lerp de 0,16 por fotograma, que es
de donde sale la inercia, y el bucle se apaga solo al llegar.

Empezó siendo un MP4 remoto de 4,4 MB al que se le movía el `currentTime`. Buscar en
un vídeo es asíncrono y no admite cola: si se pide un `currentTime` nuevo mientras el
anterior no ha terminado, el navegador descarta saltos y la imagen se atasca. Ahora no
hay vídeo: son **49 fotogramas webp** de un giro de cabeza en `public/media/5-mainframe/frames/` (1,5 MB en
total) que se pintan en un `<canvas>` con `drawImage`, así que el arrastre no tiene
latencia ni se traga saltos.

Los fotogramas **no llevan la pared**: van recortados a la caja del personaje —la
unión de sus posiciones en los 97 fotogramas del original— y el fondo lo rehace un
degradado radial con los grises muestreados del plató (centro `#a09e9f`, esquinas
`#858481`). Los bordes del recorte se plumean con `mask-image` para que la caja no se
vea contra el degradado. Así el personaje va **centrado y completo** a cualquier
tamaño de ventana, en vez de recortado por un `object-fit: cover`.

La secuencia entera no se descarga de entrada: sólo el fotograma de reposo (~30 KB),
y el resto entra al primer `pointermove` de tipo `mouse`. Un móvil no paga los 1,5 MB
—y no hace falta adivinar el dispositivo con `(hover: hover)`, que los navegadores
headless declaran mal.

El original vive fuera de `public/`, en `assets/src/5-mainframe/mainframe.mp4`, para
que no se sirva:

```bash
pip install pillow                      # y ffmpeg en el PATH
python tools/build_mainframe_frames.py  # los 49 fotogramas + la miniatura
```

Va con Tailwind —como el 07— porque venía especificado en clases de utilidad. Entra
sólo donde se importa `src/styles/mainframe.css`; el resto de la colección sigue con
su CSS a mano.

---

## 06 · Letra — la palabra que voltea

`src/components/FlipFadeText.tsx`. Sin foto: aquí el hero es la tipografía. Una
palabra sustituye a otra volteando letra a letra —entran girando sobre el eje
horizontal, desenfocadas y escalonadas; salen girando al otro lado.

Es la mecánica del [flip fade text](https://www.vengenceui.com/components/flip-fade-text)
de VengenceUI, pero sin Framer Motion: la animación son dos keyframes, y **cada letra
lleva su índice en `--i`**, de donde sale su `animation-delay`. El escalonado no
cuesta ni un temporizador. React sólo decide qué palabra toca y en qué fase está; los
tiempos de salida se calculan desde la propia palabra, así que una larga tarda más en
irse y ninguna se pisa con la siguiente.

---

## 07 · Boomerang — el vídeo que va y vuelve

`src/components/BoomerangVideoBg.tsx`. Portada de una plataforma de IA
conversacional: marca, titular, una frase, un botón y vídeo a sangre, con el panel
«what do we do?» anclado al pie de la primera pantalla.

El fondo se reproduce **una sola vez**. Mientras corre, cada fotograma presentado se
copia a un lienzo propio; al terminar, el vídeo se oculta y el mando pasa a un
`<canvas>` que recorre los fotogramas a 30 fps hacia adelante hasta el último y hacia
atrás hasta el primero, sin parar.

Por qué capturar en vez de invertir el vídeo: ningún navegador reproduce hacia atrás,
y simularlo moviendo `currentTime` es un seek por fotograma —asíncrono, sin cola, con
saltos descartados: exactamente lo que padecía el hero 05. Con los fotogramas ya en
memoria, ir hacia atrás cuesta lo mismo que ir hacia adelante: un `drawImage`. La
captura se engancha a `requestVideoFrameCallback`, que avisa una vez por fotograma
presentado; donde no exista, un `requestAnimationFrame` con el `currentTime` como
testigo para no guardar el mismo fotograma dos veces.

El precio es la memoria, y es inherente a la técnica: 241 fotogramas de 960x540 son
unos 490 MB de píxeles en crudo (medido, el renderer crece del orden de 1 GB). El
mando para bajarlo es `CAPTURE_WIDTH`: a 640 px son ~220 MB. El vídeo es el único
asset remoto de la colección —viene de CloudFront, 10,5 MB— porque el diseño lo pedía
así; localizarlo sería el mismo camino que el hero 05.

Es, con el 05, el otro hero con Tailwind; trae su propia hoja
(`src/styles/boomerang.css`) con las dos familias registradas en `@theme` —en
Tailwind 4 la configuración es CSS, no un `tailwind.config.js`. El único paquete nuevo
es `lucide-react`, y sólo por el icono `ArrowRight` de las tres filas.

---

## 08 · NovaAI — el scroll como cronómetro

`src/components/NovaLanding.tsx` y `src/components/NovaScrollVideo.tsx`. El único de
la colección que **no cabe en una pantalla**: aquí la técnica es el scroll, así que el
hero es sólo la primera sección de una landing de agencia —barra fija de vidrio,
titular, tarjeta de contacto— y después viene una segunda sección con el panel de
capacidades.

El fondo no se reproduce ni hace bucle: su cronómetro es la barra de scroll.
`scrollY / (scrollHeight - innerHeight)` da un progreso de 0 a 1, se suaviza con un
lerp de 0,12 por fotograma —la rueda del ratón llega a golpes y sin eso se nota— y ese
número es el fotograma que toca.

Llevarlo con `currentTime` va a tirones, por lo mismo que en los heros 05 y 07: el
seek es asíncrono, sin cola y descarta saltos. Así que un segundo vídeo, fuera de
pantalla, recorre la película saltando de fotograma en fotograma y guarda hasta 90
`ImageBitmap` de 960 px de ancho (~30 MB, dos órdenes de magnitud menos que el 07
porque aquí se muestrea a 12 fps en vez de guardarlo entero). Hasta que esa caché
está, el `<video>` visible hace de plan B con seeks; cuando llega, el mando pasa al
`<canvas>` y cada cuadro es un `drawImage`. Tres capas —póster, vídeo, lienzo— que se
relevan con fundidos de 500 ms, y el `object-fit: cover` del lienzo va a mano
(escalar por el lado que falte, centrar el recorte).

El `div` de `80vh` entre las dos secciones no es aire de diseño: es el recorrido que
necesita el scroll para llevar el vídeo del principio al final. Sin él, la película
entera pasa en el salto de una sección a otra.

Los bloques de texto entran subiendo 2rem con un `IntersectionObserver` por bloque
(`<Reveal>`, umbral 0,15) y retardos escalonados. Con Tailwind, como el 05 y el 07:
hoja propia (`src/styles/nova.css`) con Inter registrada en `@theme` para
`--font-sans` y `--font-mono` —el diseño usa `font-mono` como etiqueta de estilo, no
para pedir monoespaciada—. El vídeo va en el repo (`public/media/8-nova/`, 10,3 MB), junto al póster y al
retrato; nada de esta página sale a la red salvo la fuente.

---

## 09 · Jack — tres movimientos en una página

`src/components/JackPortfolio.tsx` y `src/components/JackPrimitives.tsx`. Portfolio
de creador 3D, cinco secciones, y a diferencia del resto de la colección no hay
**una** técnica sino tres, cada una resuelta como pide su naturaleza:

- **El retrato** no depende del scroll sino del ratón. `Magnet` mide la distancia del
  cursor al centro del elemento y, mientras esté a menos de 150 px del borde, escribe
  un `translate3d` con un tercio de esa distancia. Entra en 0,3 s y sale en 0,6: se va
  rápido detrás del cursor y vuelve despacio.
- **Las cintas de GIFs** leen `scrollY` a mano y escriben un `translateX`. No hay
  interpolación ni animación: es una correspondencia directa —`(scrollY - top +
  innerHeight) * 0.3`—, las dos filas tiran en sentidos opuestos y cada lista va
  repetida tres veces para que el corte no se vea. Listener pasivo y `will-change`.
- **Las tarjetas de proyecto** se quedan pegadas arriba (`position: sticky`) y encogen
  conforme llegan las de detrás: la última queda a escala 1 y cada anterior 0,03 más
  pequeña, así que el mazo enseña todos los bordes. La escala sale de `useTransform`
  sobre el progreso de scroll de la sección.

El párrafo del «about» se enciende **letra a letra**: `useScroll` sobre el propio
párrafo con offset `['start 0.8', 'end 0.2']` y, por carácter, un `useTransform` de su
tramo del progreso a la opacidad. Cada letra es un hueco invisible que la mide más un
`span` absoluto encima que se anima, para que el reflujo no baile; el troceado va por
palabras para no romper los saltos de línea.

Es el único hero con **Framer Motion** (`FadeIn`, `useScroll`, `useTransform`): aquí
sale a cuenta porque el mismo puñado de primitivas lo usan las cinco secciones. Con
Tailwind, como el 05, el 07 y el 08, y hoja propia (`src/styles/jack.css`) con Kanit
en `@theme` y el `.hero-heading` —los titulares no son de un color, son un degradado
recortado por la letra con `background-clip: text`—.

Los assets van todos en el repo. Los 21 GIFs del diseño original pesaban **168 MB**
para pintarse a 420x270, así que las baldosas de la cinta están recodificadas a WebM
(VP9, 15 fps, ya recortadas al tamaño final): 2,4 MB en total. Por eso son `<video
autoplay muted loop playsinline>` y no `<img>` —es la única desviación del diseño de
partida—. Son 20 y no 21: el `hero-celestia` de la lista ya daba 404 en origen. El
retrato y los cuatro objetos van a WebP al doble de su tamaño de pantalla (2,5 MB →
226 KB) conservando el alfa. Con la fuente, y sólo con ella, sale a la red.

---

## 10 · Mostar — el guion está en el scroll

`src/pages/mostar.astro`. Tres pantallas de historia sobre una escena que **no se
mueve**: la sección mide `100vh + 3700px` y el plató va en `position: sticky`, así
que lo que avanza al rodar la rueda no es la página, es la escena.

Sin islas: aquí no hay React. El motor es una función por fotograma que resuelve el
guion entero desde una sola magnitud —los píxeles rodados dentro de la sección— y lo
deja escrito en **custom properties** sobre `<html>`; el CSS sólo las consume. Nada
toca el layout: sólo `transform`, `opacity` y `filter`.

Toda la coreografía sale de un mismo patrón, `segmentInOut(s, a, b, c, d)`, que
devuelve cuánto ha entrado un tramo, cuánto ha salido y cuánto está activo. De ahí
salen el puente abriéndose de 67,2vw a 105vw, las dos mitades del marco separándose a
∓46vw con un `enter^1.5`, el desenfoque subiendo a 14px y los dos paneles de texto
entrando y saliendo. El scroll se suaviza con un lerp de 0,14 y el puntero con otro de
0,12; con `prefers-reduced-motion` ambos se puentean y `--mx`/`--my` se fuerzan a 0.

El carrusel final es el detalle fino: vive **dentro** del `.back-stack`, que sigue
escalando con el scroll, así que se contraescala con `1 / backScale` y su `top` se
resuelve en JS para que las tarjetas caigan en un punto fijo de la pantalla mientras
el fondo se acerca. El bucle infinito son tres juegos idénticos de tarjetas y un salto
sin transición cuando el activo se sale del juego central.

Los assets son locales: las siete fotos de escena y los tres iconos venían en PNG de
3840 px desde dos CDN —**42 MB** entre todos— y aquí son webp con alfa a 2400 px (los
iconos a 192 px, que se pintan a 67): **1,3 MB**, más la Ogg Medium.

Aviso de coste: el tramo con `filter: blur(14px)` sobre capas de pantalla completa más
el `mix-blend-mode: screen` del `back-four` es caro. Medido en un Chromium sin GPU, el
bucle baja a ~8 fotogramas por segundo en ese tramo; con composición por GPU va
holgado, pero es el sitio donde mirar si alguna máquina se atraganta.
