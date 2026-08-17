import { useEffect, useRef, useState } from 'react';

/**
 * Fondo a sangre gobernado por el scroll: la posición de la página es el
 * cronómetro del vídeo. No hay reproducción automática ni bucle; si no te mueves,
 * el fotograma no cambia.
 *
 * Tres capas apiladas, cada una releva a la anterior con un fundido de 500 ms:
 *
 *   1. el póster, que sostiene el hero hasta que el vídeo decodifica algo;
 *   2. el `<video>`, al que se le mueve `currentTime` mientras no haya caché;
 *   3. el `<canvas>`, que pinta fotogramas ya descodificados en memoria.
 *
 * Por qué la caché: mover `currentTime` es un seek asíncrono, sin cola y con
 * saltos descartados, así que scrubbing puro va a tirones. Un segundo vídeo,
 * fuera de pantalla, recorre la película saltando de fotograma en fotograma y
 * guarda hasta 90 `ImageBitmap` de 960 px de ancho (~30 MB); a partir de ahí
 * cada cuadro es un `drawImage` y el scroll manda de verdad.
 *
 * El progreso se suavizada con un lerp (0.12 por fotograma) para que la rueda del
 * ratón, que llega a golpes, no se note en la imagen.
 */
const VIDEO_URL = '/media/8-nova/hero.mp4';
const POSTER_URL = '/media/8-nova/poster.jpg';

const MAX_FRAMES = 90;
const MIN_FRAMES = 24;
const FRAMES_PER_SECOND = 12;
const FRAME_WIDTH = 960;
const SMOOTHING = 0.12;
/** por debajo de esto un seek nuevo no compensa: el vídeo aún va al anterior */
const SEEK_EPSILON = 0.04;

export default function NovaScrollVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frames = useRef<ImageBitmap[]>([]);
  const progress = useRef(0);
  const smoothed = useRef(0);
  const [hasFrame, setHasFrame] = useState(false);
  const [cacheReady, setCacheReady] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let alive = true;
    let raf = 0;
    let lastSeek = -1;
    let lastIndex = -1;
    let cached = false;

    // --- lienzo a la medida de la ventana ---------------------------------
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      lastIndex = -1; // fuerza un repintado con el tamaño nuevo
    };
    resize();
    window.addEventListener('resize', resize);

    /** `object-fit: cover` a mano: escala por el lado que falte y centra el recorte */
    const drawCover = (source: CanvasImageSource, width: number, height: number) => {
      const scale = Math.max(canvas.width / width, canvas.height / height);
      const w = width * scale;
      const h = height * scale;
      ctx.drawImage(source, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    };

    // --- el scroll es el cronómetro ---------------------------------------
    const readScroll = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      progress.current = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
    };
    readScroll();
    smoothed.current = progress.current;
    window.addEventListener('scroll', readScroll, { passive: true });

    const tick = () => {
      if (!alive) return;
      raf = requestAnimationFrame(tick);

      smoothed.current += (progress.current - smoothed.current) * SMOOTHING;
      const t = smoothed.current;

      if (cached && frames.current.length) {
        const i = Math.min(frames.current.length - 1, Math.round(t * (frames.current.length - 1)));
        if (i === lastIndex) return;
        lastIndex = i;
        const frame = frames.current[i];
        drawCover(frame, frame.width, frame.height);
        return;
      }

      // plan B mientras no hay caché: llevar el propio vídeo al segundo que toca
      const duration = video.duration;
      if (!duration || Number.isNaN(duration)) return;
      const time = t * (duration - 0.05);
      if (Math.abs(time - lastSeek) > SEEK_EPSILON) {
        lastSeek = time;
        video.currentTime = time;
      }
    };
    raf = requestAnimationFrame(tick);

    // --- caché de fotogramas ----------------------------------------------
    const buildCache = async () => {
      if (typeof createImageBitmap !== 'function') return;

      const source = document.createElement('video');
      source.src = VIDEO_URL;
      source.muted = true;
      source.playsInline = true;
      source.preload = 'auto';

      await new Promise<void>((resolve, reject) => {
        source.addEventListener('loadeddata', () => resolve(), { once: true });
        source.addEventListener('error', () => reject(new Error('vídeo')), { once: true });
      });
      if (!alive) return;

      const duration = source.duration;
      const count = Math.max(MIN_FRAMES, Math.min(MAX_FRAMES, Math.round(duration * FRAMES_PER_SECOND)));
      const width = Math.min(FRAME_WIDTH, source.videoWidth);
      const height = Math.round((width * source.videoHeight) / source.videoWidth);

      for (let i = 0; i < count; i++) {
        if (!alive) return;
        const time = (i / (count - 1)) * (duration - 0.05);
        await new Promise<void>((resolve) => {
          source.addEventListener('seeked', () => resolve(), { once: true });
          source.currentTime = time;
        });
        if (!alive) return;
        frames.current.push(await createImageBitmap(source, { resizeWidth: width, resizeHeight: height }));
      }

      cached = true;
      lastIndex = -1;
      setCacheReady(true);
    };

    // la extracción compite por el decodificador con el vídeo visible: se espera a
    // que éste tenga imagen y se le deja un respiro antes de empezar
    const start = () => {
      setHasFrame(true);
      setTimeout(() => {
        if (alive) buildCache().catch(() => {});
      }, 300);
    };
    if (video.readyState >= 2) start();
    else video.addEventListener('loadeddata', start, { once: true });

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', readScroll);
      video.removeEventListener('loadeddata', start);
      frames.current.forEach((f) => f.close());
      frames.current = [];
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0a0a0a]"
      aria-hidden="true"
    >
      <img
        src={POSTER_URL}
        alt=""
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
          hasFrame || cacheReady ? 'opacity-0' : 'opacity-100'
        }`}
      />
      <video
        ref={videoRef}
        src={VIDEO_URL}
        muted
        playsInline
        preload="auto"
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
          hasFrame && !cacheReady ? 'opacity-100' : 'opacity-0'
        }`}
      />
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
          cacheReady ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
