import { useEffect, useRef, useState } from 'react';

/**
 * Hero 05 — Mainframe. El personaje mira hacia donde está el cursor: a la
 * izquierda de la pantalla gira a la izquierda, a la derecha gira a la derecha y
 * por el centro —donde está su cuerpo— se queda de frente. Manda la posición del
 * cursor, no su recorrido, así que la cabeza no se queda descolocada después de
 * un barrido rápido.
 *
 * Antes esto era un MP4 remoto de 4,4 MB al que se le movía el `currentTime`.
 * Buscar en un vídeo es asíncrono y no admite cola: si se pide un `currentTime`
 * nuevo mientras el anterior no ha terminado, el navegador descarta saltos y la
 * imagen se atasca. Aquí ya no hay vídeo: son 49 fotogramas webp locales
 * (1,5 MB en total) recortados a la caja del personaje, que se pintan en un
 * `<canvas>`. Cambiar de fotograma es un `drawImage`, así que el arrastre no
 * tiene latencia ni se traga saltos.
 *
 * La pared de fondo no viaja en las imágenes: es el degradado radial de la
 * página, con los mismos grises del plató. Los fotogramas llevan los bordes
 * plumeados con una máscara para que la caja del recorte no se vea.
 *
 * Sin ratón (móvil, tableta) o con `prefers-reduced-motion` no se descarga la
 * secuencia entera: sólo el fotograma de reposo, ~30 KB. El resto entra al
 * primer `pointermove` de tipo `mouse`, no antes.
 */
const FRAMES = 49;
const STILL = 25; // el fotograma de frente, el que se usa como reposo
const CENTER = STILL - 1; // el mismo, como índice del array
const EASE = 0.16; // suavizado por fotograma: la cabeza llega con un poco de retraso
const PLATEAU = 1.45; // >1 achata la curva por el centro: alrededor del cuerpo mira de frente
const src = (n: number) => `/media/3-mainframe/frames/${String(n).padStart(2, '0')}.webp`;

const NAV = ['Labs', 'Studio', 'Openings', 'Shop'];
const EMAIL = 'hello@mainframe.co';
const PILLS = ['Pitch us an idea', 'Come work here', 'Send a brief hello', 'See how we operate'];

const TYPED = 'Glad you stopped in. Good taste tends to find us. Now, what are we building?';

/** Revela el texto carácter a carácter, tras una espera inicial. */
function useTypewriter(text: string, speed = 38, startDelay = 600) {
  const [displayed, setDisplayed] = useState('');

  useEffect(() => {
    setDisplayed('');
    let interval: ReturnType<typeof setInterval>;
    const start = setTimeout(() => {
      let i = 0;
      interval = setInterval(() => {
        i += 1;
        setDisplayed(text.slice(0, i));
        if (i >= text.length) clearInterval(interval);
      }, speed);
    }, startDelay);

    return () => {
      clearTimeout(start);
      clearInterval(interval);
    };
  }, [text, speed, startDelay]);

  return { displayed, done: displayed.length >= text.length };
}

function CopyIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.2" stroke="currentColor" />
      <path d="M8.5 1.5H2.2A1.2 1.2 0 0 0 1 2.7V9" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}

export default function MainframeHero() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frames = useRef<HTMLImageElement[]>([]);
  const index = useRef(CENTER);
  const target = useRef(CENTER);
  const raf = useRef(0);

  const [menu, setMenu] = useState(false);
  const [ready, setReady] = useState(false);
  const { displayed, done } = useTypewriter(TYPED);

  // las píldoras entran solas a los 400 ms: no esperan al teletipo, que tarda
  // lo suyo, y así hay dónde pulsar desde el principio
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 400);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // el canvas se dimensiona con el primer fotograma y luego lo escala el CSS,
    // igual que haría con un <img>: así no hay que llevar cuentas de DPR
    let painted = -1;
    const paint = () => {
      const n = Math.round(index.current);
      const img = frames.current[n];
      if (!img?.complete || !img.naturalWidth) return;
      if (canvas.width !== img.naturalWidth) {
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
      }
      if (n === painted) return;
      ctx.drawImage(img, 0, 0);
      painted = n;
    };

    // el bucle persigue el objetivo con un lerp y se apaga solo al llegar: la
    // cabeza gira con algo de inercia en vez de saltar al fotograma exacto
    const tick = () => {
      const gap = target.current - index.current;
      if (Math.abs(gap) < 0.01) {
        index.current = target.current;
        raf.current = 0;
        paint();
        return;
      }
      index.current += gap * EASE;
      paint();
      raf.current = requestAnimationFrame(tick);
    };
    const schedule = () => {
      if (!raf.current) raf.current = requestAnimationFrame(tick);
    };

    const load = (n: number, onLoad?: () => void) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = src(n);
      if (onLoad) img.addEventListener('load', onLoad, { once: true });
      frames.current[n - 1] = img;
      return img;
    };

    // el de reposo primero, para tener algo en pantalla cuanto antes
    load(STILL, schedule);

    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return () => cancelAnimationFrame(raf.current);
    }

    // El resto de la secuencia no se pide hasta que se mueve un ratón de verdad:
    // así un móvil se queda en los ~30 KB del fotograma de reposo, y no hay que
    // adivinar el dispositivo con `(hover: hover)` — que además los navegadores
    // headless declaran mal.
    let loaded = false;
    const loadRest = () => {
      if (loaded) return;
      loaded = true;
      // desde el centro hacia fuera: los vecinos del reposo son los primeros que hacen falta
      const rest = Array.from({ length: FRAMES }, (_, i) => i + 1)
        .filter((n) => n !== STILL)
        .sort((a, b) => Math.abs(a - STILL) - Math.abs(b - STILL));
      const idle = (cb: () => void) =>
        'requestIdleCallback' in window ? requestIdleCallback(cb) : setTimeout(cb, 1);
      idle(() => rest.forEach((n) => load(n)));
    };

    // La posición del cursor manda, no su recorrido: a la izquierda de la
    // pantalla mira a la izquierda, a la derecha mira a la derecha y por el
    // centro —donde está el cuerpo— se queda de frente.
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerType !== 'mouse') return;
      loadRest();

      const t = (ev.clientX / window.innerWidth) * 2 - 1; // -1 izquierda, +1 derecha
      const eased = Math.sign(t) * Math.abs(t) ** PLATEAU;
      target.current = Math.min(
        FRAMES - 1,
        Math.max(0, CENTER + eased * ((FRAMES - 1) / 2)),
      );
      schedule();
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(raf.current);
    };
  }, []);

  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(EMAIL).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1600);
      },
      () => {},
    );
  };

  return (
    <>
      {/* el personaje: centrado, pegado al borde inferior y sin recortar nunca */}
      <canvas ref={canvasRef} className="mainframe-figure" aria-hidden="true" />
      <p className="sr-only">
        Un hombre con un monitor de ordenador antiguo por cabeza, de frente sobre una pared gris; al
        mover el ratón a un lado o a otro, la cabeza gira.
      </p>

      {/* --- barra --------------------------------------------------------- */}
      <nav className="fixed inset-x-0 top-0 z-10 flex items-center justify-between px-5 py-4 sm:px-8 sm:py-5">
        <a href="/" className="flex items-center gap-3 text-black no-underline">
          <span
            className="text-[21px] tracking-tight sm:text-[26px]"
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Mainframe(R)
          </span>
          <span
            className="select-none text-[25px] sm:text-[30px]"
            style={{ letterSpacing: '-0.02em' }}
            aria-hidden="true"
          >
            ✳︎
          </span>
        </a>

        <div className="hidden text-[23px] text-black md:flex">
          {NAV.map((label, i) => (
            <span key={label}>
              <a href="#" className="transition-opacity hover:opacity-60">
                {label}
              </a>
              {i < NAV.length - 1 && <span>,&nbsp;</span>}
            </span>
          ))}
        </div>

        <a
          href={`mailto:${EMAIL}`}
          className="hidden text-[23px] text-black underline underline-offset-2 transition-opacity hover:opacity-60 md:block"
        >
          Get in touch
        </a>

        <button
          type="button"
          className="flex flex-col gap-[5px] md:hidden"
          aria-expanded={menu}
          aria-label={menu ? 'Cerrar el menú' : 'Abrir el menú'}
          onClick={() => setMenu((v) => !v)}
        >
          <span
            className="h-[2px] w-6 bg-black transition-transform duration-300"
            style={{ transform: menu ? 'translateY(7px) rotate(45deg)' : undefined }}
          />
          <span
            className="h-[2px] w-6 bg-black transition-opacity duration-300"
            style={{ opacity: menu ? 0 : 1 }}
          />
          <span
            className="h-[2px] w-6 bg-black transition-transform duration-300"
            style={{ transform: menu ? 'translateY(-7px) rotate(-45deg)' : undefined }}
          />
        </button>
      </nav>

      <div
        className="fixed inset-0 z-[9] flex flex-col justify-center gap-8 bg-white/95 px-8 backdrop-blur-sm transition-opacity duration-300 md:hidden"
        style={{ opacity: menu ? 1 : 0, pointerEvents: menu ? 'auto' : 'none' }}
      >
        {NAV.map((label) => (
          <a key={label} href="#" className="text-[32px] font-medium text-black">
            {label}
          </a>
        ))}
        <a href={`mailto:${EMAIL}`} className="text-[32px] font-medium text-black underline">
          Get in touch
        </a>
      </div>

      {/* --- hero ---------------------------------------------------------- */}
      <section className="relative z-[1] flex h-screen flex-col justify-end overflow-hidden px-5 pb-12 sm:px-8 md:justify-center md:px-10 md:pb-0">
        <div className="relative z-10 max-w-xl">
          <p
            className="pointer-events-none mb-5 select-none sm:mb-6"
            style={{
              fontSize: 'clamp(18px, 4vw, 26px)',
              lineHeight: 1.3,
              fontWeight: 400,
              color: '#000',
              filter: 'blur(4px)',
            }}
          >
            Hey there, meet A.R.I.A,
            <br />
            Mainframe&apos;s Adaptive Response Interface Agent
          </p>

          <p
            className="mb-5 text-black sm:mb-6"
            style={{
              fontSize: 'clamp(18px, 4vw, 26px)',
              lineHeight: 1.35,
              fontWeight: 400,
              minHeight: 54,
            }}
          >
            {displayed}
            {!done && (
              <span
                className="ml-[2px] inline-block h-[1.1em] w-[2px] bg-black align-middle"
                style={{ animation: 'blink 1s step-end infinite' }}
              />
            )}
          </p>

          <div
            className="flex flex-wrap gap-y-1"
            style={{
              opacity: ready ? 1 : 0,
              transform: ready ? 'translateY(0)' : 'translateY(8px)',
              transition: 'opacity 0.4s ease, transform 0.4s ease',
            }}
          >
            {PILLS.map((label) => (
              <button
                key={label}
                type="button"
                className="mx-[0.2em] mb-[0.4em] inline-flex items-center justify-center whitespace-nowrap rounded-full border border-black/10 bg-white px-4 py-[0.3em] text-[13px] text-black transition-colors duration-200 hover:bg-black hover:text-white sm:px-5 sm:text-[15px]"
              >
                {label}
              </button>
            ))}

            <button
              type="button"
              onClick={copy}
              className="mx-[0.2em] mb-[0.4em] inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white bg-transparent px-4 py-[0.3em] text-[13px] text-white transition-colors duration-200 hover:bg-white hover:text-black sm:gap-3 sm:px-5 sm:text-[15px]"
            >
              <span>
                {copied ? 'Copied:' : 'Reach us:'}{' '}
                <span className="underline underline-offset-1">{EMAIL}</span>
              </span>
              <CopyIcon />
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
