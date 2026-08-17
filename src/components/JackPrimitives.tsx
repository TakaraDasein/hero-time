import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';

/**
 * Hero 09 — las piezas que se repiten por toda la página de Jack: el bloque que
 * entra al asomarse, el imán del retrato, el párrafo que se enciende letra a
 * letra y los dos botones.
 */

/* --- FadeIn ------------------------------------------------------------- */
/** entra una sola vez, desde `x`/`y`, al asomarse por el borde de la ventana */
export function FadeIn({
  as = 'div',
  delay = 0,
  duration = 0.7,
  x = 0,
  y = 30,
  className,
  style,
  children,
}: {
  as?: keyof HTMLElementTagNameMap;
  delay?: number;
  duration?: number;
  x?: number;
  y?: number;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  // `motion.create` fabrica el componente animado del tag que toque; sin memo se
  // rehace en cada render y React desmonta y vuelve a montar el hijo
  const Component = useMemo(() => motion.create(as), [as]);

  return (
    <Component
      initial={{ opacity: 0, x, y }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, margin: '50px', amount: 0 }}
      transition={{ duration, delay, ease: [0.25, 0.1, 0.25, 1] }}
      className={className}
      style={style}
    >
      {children}
    </Component>
  );
}

/* --- Magnet ------------------------------------------------------------- */
const MAGNET_PADDING = 150;
const MAGNET_STRENGTH = 3;

/**
 * Imán: mientras el cursor esté a menos de `padding` del borde, el hijo se
 * desplaza hacia él una fracción `1/strength` de la distancia al centro. Al
 * salir vuelve, más despacio de lo que fue.
 */
export function Magnet({
  padding = MAGNET_PADDING,
  strength = MAGNET_STRENGTH,
  activeTransition = 'transform 0.3s ease-out',
  inactiveTransition = 'transform 0.6s ease-in-out',
  className,
  children,
}: {
  padding?: number;
  strength?: number;
  activeTransition?: string;
  inactiveTransition?: string;
  className?: string;
  children: ReactNode;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const active = useRef(false);

  useEffect(() => {
    const el = wrapper.current;
    const target = inner.current;
    if (!el || !target) return;

    const onMove = (ev: MouseEvent) => {
      const box = el.getBoundingClientRect();
      const cx = box.left + box.width / 2;
      const cy = box.top + box.height / 2;
      const dx = ev.clientX - cx;
      const dy = ev.clientY - cy;

      const near =
        Math.abs(dx) < box.width / 2 + padding && Math.abs(dy) < box.height / 2 + padding;

      if (near) {
        if (!active.current) {
          active.current = true;
          target.style.transition = activeTransition;
        }
        target.style.transform = `translate3d(${dx / strength}px, ${dy / strength}px, 0)`;
      } else if (active.current) {
        active.current = false;
        target.style.transition = inactiveTransition;
        target.style.transform = 'translate3d(0, 0, 0)';
      }
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [padding, strength, activeTransition, inactiveTransition]);

  return (
    <div ref={wrapper} className={className}>
      <div ref={inner} style={{ willChange: 'transform', transition: inactiveTransition }}>
        {children}
      </div>
    </div>
  );
}

/* --- AnimatedText ------------------------------------------------------- */
/** una letra: pasa de 0,2 a 1 de opacidad cuando el scroll llega a su turno */
function Char({
  char,
  progress,
  range,
}: {
  char: string;
  progress: ReturnType<typeof useScroll>['scrollYProgress'];
  range: [number, number];
}) {
  const opacity = useTransform(progress, range, [0.2, 1]);
  return (
    <span className="relative inline-block">
      {/* el hueco lo mide la letra invisible; la animada va encima, sin ocupar */}
      <span className="opacity-0">{char}</span>
      <motion.span className="absolute top-0 left-0" style={{ opacity }}>
        {char}
      </motion.span>
    </span>
  );
}

/** el párrafo se enciende letra a letra según lo cruza la ventana */
export function AnimatedText({
  text,
  className,
  style,
}: {
  text: string;
  className?: string;
  style?: CSSProperties;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.8', 'end 0.2'] });

  // se parte por palabras para que el salto de línea siga cayendo donde debe
  const words = text.split(' ');
  const total = text.length;
  let cursor = 0;

  return (
    <p ref={ref} className={className} style={style}>
      {words.map((word, w) => {
        const chars = [...word, ...(w < words.length - 1 ? [' '] : [])];
        const start = cursor;
        cursor += chars.length;
        return (
          <span key={`${word}-${w}`} className="inline-block whitespace-pre">
            {chars.map((char, i) => (
              <Char
                key={i}
                char={char}
                progress={scrollYProgress}
                range={[(start + i) / total, (start + i + 1) / total]}
              />
            ))}
          </span>
        );
      })}
    </p>
  );
}

/* --- botones ------------------------------------------------------------ */
export function ContactButton({ className = '' }: { className?: string }) {
  return (
    <button
      type="button"
      className={`rounded-full px-8 py-3 text-xs font-medium tracking-widest text-white uppercase sm:px-10 sm:py-3.5 sm:text-sm md:px-12 md:py-4 md:text-base ${className}`}
      style={{
        background: 'linear-gradient(123deg, #18011F 7%, #B600A8 37%, #7621B0 72%, #BE4C00 100%)',
        boxShadow: '0px 4px 4px rgba(181, 1, 167, 0.25), 4px 4px 12px #7721B1 inset',
        outline: '2px solid #fff',
        outlineOffset: '-3px',
      }}
    >
      Contact Me
    </button>
  );
}

export function LiveProjectButton({ className = '' }: { className?: string }) {
  return (
    <button
      type="button"
      className={`rounded-full border-2 border-[#D7E2EA] px-8 py-3 text-sm font-medium tracking-widest text-[#D7E2EA] uppercase transition-colors duration-200 hover:bg-[#D7E2EA]/10 sm:px-10 sm:py-3.5 sm:text-base ${className}`}
    >
      Live Project
    </button>
  );
}
