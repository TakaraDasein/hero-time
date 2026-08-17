import { useEffect, useRef } from 'react';

/**
 * Dos imágenes apiladas: la de arriba sólo se ve dentro de un foco blando que
 * persigue al cursor.
 *
 * El foco es una máscara radial con las paradas del spec (1 → 0.75 → 0.4 → 0.12
 * → 0 entre el 40 % y el 100 % del radio), aplicada a la capa de arriba. Se pinta
 * moviendo dos custom properties, así que el trabajo por fotograma es un compositor
 * de máscara y no un `toDataURL()` de la pantalla entera.
 *
 * El cursor se suaviza con el mismo lerp del spec (0.1 por fotograma): el foco
 * llega un poco tarde y arrastra, que es lo que le da el peso.
 */
type Props = {
  /** imagen base, la que se ve siempre */
  base: string;
  /** imagen que revela el foco */
  reveal: string;
  /** radio del foco, en px */
  radius?: number;
  alt: string;
};

const EASE = 0.1;

export default function LithosSpotlight({ base, reveal, radius = 260, alt }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current!;
    const layer = layerRef.current!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // fuera de pantalla: el foco arranca cerrado, como en el spec
    const mouse = { x: -999, y: -999 };
    const smooth = { x: -999, y: -999 };
    let raf = 0;
    let seen = false;

    const onMove = (ev: PointerEvent) => {
      mouse.x = ev.clientX;
      mouse.y = ev.clientY;
      if (!seen) {
        // el primer gesto no arrastra desde el limbo: el foco nace donde está
        seen = true;
        smooth.x = mouse.x;
        smooth.y = mouse.y;
      }
    };
    const onLeave = () => {
      seen = false;
      mouse.x = mouse.y = -999;
    };

    addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave, { passive: true });

    function frame() {
      raf = requestAnimationFrame(frame);
      smooth.x += (mouse.x - smooth.x) * EASE;
      smooth.y += (mouse.y - smooth.y) * EASE;
      const r = wrap.getBoundingClientRect();
      layer.style.setProperty('--x', `${smooth.x - r.left}px`);
      layer.style.setProperty('--y', `${smooth.y - r.top}px`);
    }
    raf = requestAnimationFrame(frame);

    // sin puntero (táctil) el foco se pasea solo: si no, la capa nunca se ve
    let drift = 0;
    if (matchMedia('(hover: none)').matches && !reduced) {
      const t0 = performance.now();
      const tick = () => {
        drift = requestAnimationFrame(tick);
        if (seen) return;
        const t = (performance.now() - t0) / 1000;
        const r = wrap.getBoundingClientRect();
        mouse.x = r.left + r.width * (0.5 + 0.3 * Math.sin(t * 0.5));
        mouse.y = r.top + r.height * (0.5 + 0.18 * Math.sin(t * 0.95));
      };
      drift = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(raf);
      if (drift) cancelAnimationFrame(drift);
      removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, [radius]);

  return (
    <div className="spot" ref={wrapRef} role="img" aria-label={alt}>
      <div
        className="spot__base hero-zoom"
        style={{ backgroundImage: `url('${base}')` }}
        aria-hidden="true"
      />
      <div
        className="spot__reveal"
        ref={layerRef}
        style={
          {
            backgroundImage: `url('${reveal}')`,
            '--r': `${radius}px`,
          } as React.CSSProperties
        }
        aria-hidden="true"
      />
    </div>
  );
}
