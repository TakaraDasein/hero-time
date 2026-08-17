import { useEffect, useRef } from 'react';
import data from '../data/eyes.json';

/**
 * Dos capas sobre un mismo canvas:
 *
 *   fondo    el prado y el arroyo, en bucle desde un <video> oculto
 *   bichito  un único fotograma recortado, quieto salvo los ojos
 *
 * Los ojos no llevan pupila pintada. Cada globo se trata como una esfera y se
 * remuestrean sus píxeles reales del recorte como si hubiera girado hacia el
 * cursor: el iris, el reflejo y el brillo son los del render, reproyectados.
 *
 * Cada ojo es [cx, cy, rx, ry] en coordenadas de la imagen.
 */
type Eye = [number, number, number, number];

const EYES = data.eyes as Eye[];
const [IW, IH] = data.image as [number, number];

const YAW = (13 * Math.PI) / 180; // giro horizontal máximo del globo
const PITCH = (9 * Math.PI) / 180; // vertical, menos recorrido: así son los ojos
const PAD = 1.35; // margen alrededor del globo, en radios
const STIFF = 11; // rigidez del muelle que suaviza el seguimiento

/** Todo lo que no depende de la mirada se precalcula una vez por ojo. */
type EyeCache = {
  x0: number; y0: number; w: number; h: number;
  u: Float32Array; v: Float32Array; z: Float32Array; a: Float32Array;
  srcData: Uint8ClampedArray;
  out: ImageData; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D;
};

type Props = { fg: string; bg: string; poster: string; alt: string };

export default function BichitoGaze({ fg, bg, poster, alt }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current!;
    const canvas = canvasRef.current!;
    const video = videoRef.current!;
    const ctx = canvas.getContext('2d', { alpha: false })!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const img = new Image();
    img.decoding = 'async';

    const aim = { x: IW / 2, y: IH * 0.1 };
    const gaze = EYES.map(() => ({ x: 0, y: 0 }));
    let cover = { s: 1, dx: 0, dy: 0 };
    let cache: EyeCache[] = [];
    let onScreen = true;
    let raf = 0;
    let last = 0;

    // ---- preparación -----------------------------------------------------
    function buildCache() {
      const full = document.createElement('canvas');
      full.width = IW;
      full.height = IH;
      const fctx = full.getContext('2d', { willReadFrequently: true })!;
      fctx.drawImage(img, 0, 0);

      cache = EYES.map(([cx, cy, rx, ry]) => {
        const pad = Math.ceil(Math.max(rx, ry) * PAD);
        const x0 = Math.round(cx - pad);
        const y0 = Math.round(cy - pad);
        const w = pad * 2;
        const h = pad * 2;
        const src = fctx.getImageData(x0, y0, w, h);

        const n = w * h;
        const u = new Float32Array(n);
        const v = new Float32Array(n);
        const z = new Float32Array(n);
        const a = new Float32Array(n);
        for (let j = 0, i = 0; j < h; j++) {
          for (let k = 0; k < w; k++, i++) {
            const uu = (k - (cx - x0)) / rx;
            const vv = (j - (cy - y0)) / ry;
            const r2 = uu * uu + vv * vv;
            u[i] = uu;
            v[i] = vv;
            z[i] = Math.sqrt(Math.max(0, 1 - r2));
            // borde suave: la costura la tapan el párpado y las pestañas
            a[i] = Math.min(1, Math.max(0, (1 - Math.sqrt(r2)) / 0.07));
          }
        }

        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        return {
          x0, y0, w, h, u, v, z, a,
          srcData: src.data,
          out: new ImageData(w, h),
          canvas: c,
          ctx: c.getContext('2d')!,
        };
      });
    }

    // ---- encuadre --------------------------------------------------------
    function resize() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      // cover con punto focal en la cara: al recortar, nunca se sale del encuadre
      const s = Math.max(canvas.width / IW, canvas.height / IH);
      const portrait = canvas.height > canvas.width;
      const fx = (EYES[0][0] + EYES[1][0]) / 2;
      const fy = (EYES[0][1] + EYES[1][1]) / 2;
      const clamp = (v: number, lo: number) => Math.min(0, Math.max(lo, v));
      cover = {
        s,
        dx: clamp(canvas.width * (portrait ? 0.5 : 0.4) - fx * s, canvas.width - IW * s),
        dy: clamp(canvas.height * (portrait ? 0.3 : 0.4) - fy * s, canvas.height - IH * s),
      };
      draw();
    }

    // ---- rotación de la esfera -------------------------------------------
    function warpEye(e: EyeCache, [cx, cy, rx, ry]: Eye, yaw: number, pitch: number) {
      const { u, v, z, a, srcData, out, w, h, x0, y0 } = e;
      const dst = out.data;
      const cyw = Math.cos(-yaw), syw = Math.sin(-yaw);
      const cp = Math.cos(-pitch), sp = Math.sin(-pitch);
      const ox = cx - x0;
      const oy = cy - y0;

      for (let i = 0, n = w * h; i < n; i++) {
        const alpha = a[i];
        if (alpha <= 0) {
          dst[i * 4 + 3] = 0;
          continue;
        }
        // rotación inversa: de dónde viene este píxel de destino
        let x1 = cyw * u[i] + syw * z[i];
        const z1 = -syw * u[i] + cyw * z[i];
        let y2 = cp * v[i] - sp * z1;
        const z2 = sp * v[i] + cp * z1;
        if (z2 <= 0.02) {
          // cayó en la cara oculta de la esfera: lo pegamos al borde del disco
          const d = Math.hypot(x1, y2) || 1e-6;
          x1 = (x1 / d) * 0.995;
          y2 = (y2 / d) * 0.995;
        }

        // muestreo bilineal sobre el recorte de origen
        const fx = Math.min(w - 1.001, Math.max(0, x1 * rx + ox));
        const fy = Math.min(h - 1.001, Math.max(0, y2 * ry + oy));
        const ix = fx | 0, iy = fy | 0;
        const tx = fx - ix, ty = fy - iy;
        const p00 = (iy * w + ix) * 4;
        const p10 = p00 + 4;
        const p01 = p00 + w * 4;
        const p11 = p01 + 4;
        const w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty);
        const w01 = (1 - tx) * ty, w11 = tx * ty;
        const o = i * 4;
        for (let ch = 0; ch < 3; ch++) {
          dst[o + ch] =
            srcData[p00 + ch] * w00 + srcData[p10 + ch] * w10 +
            srcData[p01 + ch] * w01 + srcData[p11 + ch] * w11;
        }
        dst[o + 3] = alpha * 255;
      }

      e.ctx.putImageData(out, 0, 0);
      const { s, dx, dy } = cover;
      ctx.drawImage(e.canvas, dx + x0 * s, dy + y0 * s, w * s, h * s);
    }

    function draw() {
      if (!cache.length) return;
      const { s, dx, dy } = cover;
      if (video.readyState >= 2) {
        ctx.drawImage(video, dx, dy, IW * s, IH * s);
      }
      ctx.drawImage(img, dx, dy, IW * s, IH * s);
      EYES.forEach((eye, i) => warpEye(cache[i], eye, gaze[i].x * YAW, gaze[i].y * PITCH));
    }

    // ---- bucle -----------------------------------------------------------
    function tick(now: number) {
      raf = requestAnimationFrame(tick);
      if (!onScreen) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      EYES.forEach(([cx, cy], i) => {
        const ddx = aim.x - cx;
        const ddy = aim.y - cy;
        const d = Math.hypot(ddx, ddy) || 1;
        // rampa: con el cursor pegado al ojo la desviación es menor, como en un ojo real
        const pull = Math.min(1, d / (IH * 0.34));
        const k = 1 - Math.exp(-STIFF * dt);
        gaze[i].x += ((ddx / d) * pull - gaze[i].x) * k;
        gaze[i].y += ((ddy / d) * pull - gaze[i].y) * k;
      });

      draw();
    }

    // ---- entrada ---------------------------------------------------------
    const onPointer = (ev: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      const dpr = canvas.width / r.width;
      aim.x = ((ev.clientX - r.left) * dpr - cover.dx) / cover.s;
      aim.y = ((ev.clientY - r.top) * dpr - cover.dy) / cover.s;
    };
    addEventListener('pointermove', onPointer, { passive: true });

    const play = () => {
      if (!reduced && onScreen && !document.hidden) void video.play().catch(() => {});
      else video.pause();
    };
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      play();
    }, { threshold: 0.01 });
    io.observe(wrap);
    document.addEventListener('visibilitychange', play);

    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    img.onload = () => {
      buildCache();
      wrap.dataset.ready = 'true';
      resize();
    };
    img.src = fg;
    video.addEventListener('loadeddata', play, { once: true });

    last = performance.now();
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', play);
    };
  }, [fg, bg]);

  return (
    <div className="gaze" ref={wrapRef}>
      <canvas ref={canvasRef} className="gaze__canvas" role="img" aria-label={alt} />
      {/* alimenta el canvas; nunca se ve, pero sigue en el layout para que no se
          estrangule la decodificación */}
      <video
        ref={videoRef}
        className="gaze__source"
        src={bg}
        poster={poster}
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
      />
    </div>
  );
}
