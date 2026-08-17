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
| 05 | `/mainframe` | vídeo rebobinado con el movimiento horizontal del ratón |
| 06 | `/letra` | css 3d · letras que voltean y se desvanecen al cambiar de palabra |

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

1. **Fondo** — `public/media/fondo.mp4`, en bucle desde un `<video>` oculto. Es el
   clip original con la zona del bicho emborronada: comprime mejor y, si alguna vez
   asomara un píxel por el borde, parece fondo desenfocado y no un agujero.
2. **Bichito** — `public/media/bichito.webp`, un fotograma recortado con alfa. El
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
python -c "import cv2;i=cv2.imread('public/media/bichito.webp')[220:370,290:610];\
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

Assets en `public/media/2-hero/`: `planeta-life.mp4` (vivo) y `planet-dead.jpeg`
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
naranja) y usa imágenes remotas; el resto de la colección es local.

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

## 05 · Mainframe — el vídeo se rebobina con el ratón

`src/components/MainframeHero.tsx`. Portada de agencia sobre un vídeo que **no se
reproduce**: avanza y retrocede como una manivela, según el movimiento horizontal del
ratón.

Buscar en un vídeo es asíncrono y no admite cola: si se pide un `currentTime` nuevo
mientras el anterior no ha terminado, el navegador descarta saltos y la imagen se
atasca. Por eso sólo hay **un salto en vuelo**: el `mousemove` acumula el destino en
una referencia y el siguiente se pide desde el `seeked`.

Es el único hero con Tailwind, porque venía especificado en clases de utilidad. Entra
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
