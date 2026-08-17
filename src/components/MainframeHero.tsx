import { useEffect, useRef, useState } from 'react';

/**
 * Hero 05 — Mainframe. El fondo es un vídeo que no se reproduce solo: se
 * rebobina y avanza con el movimiento horizontal del ratón, como una manivela.
 *
 * Buscar en un vídeo es asíncrono y no admite cola: si se pide un `currentTime`
 * nuevo mientras el anterior no ha terminado, el navegador descarta saltos y la
 * imagen se atasca. Por eso aquí sólo hay un salto en vuelo: el `mousemove`
 * acumula el destino en una referencia y, cuando llega `seeked`, se pide el
 * siguiente si el destino se ha movido.
 */
const SENSITIVITY = 0.8;
const VIDEO =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260530_042513_df96a13b-6155-4f6e-8b93-c9dee66fba08.mp4';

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
  const videoRef = useRef<HTMLVideoElement>(null);
  const target = useRef(0);
  const seeking = useRef(false);
  const prevX = useRef<number | null>(null);

  const [menu, setMenu] = useState(false);
  const [ready, setReady] = useState(false);
  const [copied, setCopied] = useState(false);
  const { displayed, done } = useTypewriter(TYPED);

  // las píldoras entran solas a los 400 ms: no esperan al teletipo, que tarda
  // lo suyo, y así hay dónde pulsar desde el principio
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 400);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const step = () => {
      if (!video.duration) return;
      if (Math.abs(video.currentTime - target.current) < 0.01) {
        seeking.current = false;
        return;
      }
      seeking.current = true;
      video.currentTime = target.current;
    };

    const onMove = (ev: MouseEvent) => {
      if (!video.duration) return;
      if (prevX.current === null) {
        prevX.current = ev.clientX;
        return;
      }
      const delta = ev.clientX - prevX.current;
      prevX.current = ev.clientX;

      const offset = (delta / window.innerWidth) * SENSITIVITY * video.duration;
      target.current = Math.min(video.duration, Math.max(0, target.current + offset));
      if (!seeking.current) step();
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    video.addEventListener('seeked', step);
    return () => {
      window.removeEventListener('mousemove', onMove);
      video.removeEventListener('seeked', step);
    };
  }, []);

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
      <video
        ref={videoRef}
        className="fixed inset-0 z-0 h-full w-full object-cover"
        style={{ objectPosition: '70% center' }}
        src={VIDEO}
        muted
        playsInline
        preload="auto"
      />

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
