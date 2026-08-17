import { useEffect, useRef, useState } from 'react';

/**
 * Hero 07 — Boomerang. Fondo a sangre que se reproduce una vez, se guarda
 * fotograma a fotograma y luego va y viene sobre un `<canvas>`: adelante hasta el
 * último, atrás hasta el primero, para siempre.
 *
 * Por qué capturar en vez de invertir el vídeo con `playbackRate = -1`: ningún
 * navegador reproduce hacia atrás, y hacerlo a base de mover `currentTime` es un
 * seek por fotograma —asíncrono, sin cola y con saltos descartados (es lo que
 * padecía el hero 05). Con los fotogramas ya en memoria, ir hacia atrás cuesta
 * exactamente lo mismo que ir hacia adelante: un `drawImage`.
 *
 * La captura va enganchada a `requestVideoFrameCallback`, que avisa una vez por
 * fotograma presentado; donde no exista, un `requestAnimationFrame` con el
 * `currentTime` como testigo para no guardar el mismo fotograma dos veces.
 *
 * Coste: son 241 fotogramas de 960x540, unos 500 MB de lienzos. Es mucho, y es
 * inherente a la técnica —cachear un vídeo descomprimido—, no a esta
 * implementación. Bajar `CAPTURE_WIDTH` es lo que lo mueve: a 640 px son ~220 MB.
 */
const VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260715_090628_7052d8a6-a094-4341-a4a2-ad58493a67a9.mp4';

const CAPTURE_WIDTH = 960;
const FPS = 30;

export default function BoomerangVideoBg() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frames = useRef<HTMLCanvasElement[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let stopped = false;
    let lastTime = -1;
    let rvfc = 0;
    let raf = 0;
    let timer: ReturnType<typeof setInterval> | undefined;

    const grab = () => {
      // el mismo fotograma dos veces no aporta nada y cuesta otro lienzo
      if (video.currentTime === lastTime || !video.videoWidth) return;
      lastTime = video.currentTime;

      const width = Math.min(CAPTURE_WIDTH, video.videoWidth);
      const height = Math.round((width * video.videoHeight) / video.videoWidth);
      const frame = document.createElement('canvas');
      frame.width = width;
      frame.height = height;
      frame.getContext('2d')?.drawImage(video, 0, 0, width, height);
      frames.current.push(frame);
    };

    // rVFC avisa una vez por fotograma presentado; el rAF es el plan B y puede
    // llamar más (o menos) veces, de ahí el testigo de `currentTime`
    const hasRvfc = 'requestVideoFrameCallback' in video;
    const captureLoop = () => {
      if (stopped) return;
      grab();
      if (hasRvfc) rvfc = video.requestVideoFrameCallback(captureLoop);
      else raf = requestAnimationFrame(captureLoop);
    };

    const play = () => {
      video.play().catch(() => {});
      captureLoop();
    };

    // el ping-pong: adelante hasta el final, atrás hasta el principio, sin parar
    const onEnded = () => {
      stopped = true;
      if (hasRvfc) video.cancelVideoFrameCallback(rvfc);
      else cancelAnimationFrame(raf);
      if (frames.current.length < 2) return;

      setReady(true);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;

      const [first] = frames.current;
      canvas.width = first.width;
      canvas.height = first.height;

      let i = 0;
      let dir = 1;
      timer = setInterval(() => {
        ctx.drawImage(frames.current[i], 0, 0);
        if (i >= frames.current.length - 1) dir = -1;
        else if (i <= 0) dir = 1;
        i += dir;
      }, 1000 / FPS);
    };

    video.addEventListener('ended', onEnded);
    if (video.readyState >= 2) play();
    else video.addEventListener('loadeddata', play, { once: true });

    return () => {
      stopped = true;
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('loadeddata', play);
      if (hasRvfc && rvfc) video.cancelVideoFrameCallback(rvfc);
      cancelAnimationFrame(raf);
      clearInterval(timer);
      frames.current = [];
    };
  }, []);

  return (
    <div className="absolute inset-0 z-0" aria-hidden="true">
      <div className="h-full w-full origin-top scale-[1.15] overflow-hidden">
        <video
          ref={videoRef}
          src={VIDEO_URL}
          muted
          playsInline
          preload="auto"
          crossOrigin="anonymous"
          className="h-full w-full object-cover object-top"
          style={{ display: ready ? 'none' : undefined }}
        />
        <canvas
          ref={canvasRef}
          className="h-full w-full object-cover object-top"
          style={{ display: ready ? undefined : 'none' }}
        />
      </div>
    </div>
  );
}
