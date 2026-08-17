import { useEffect, useMemo, useRef } from 'react';

/**
 * Dos escenas apiladas; la de arriba sólo se ve dentro de un foco blando que
 * persigue al cursor —el mismo truco de máscara radial del hero 03—, pero aquí
 * la escena no es una foto: es un montaje.
 *
 * Detrás no hay fondo fotográfico. Si lo hubiera se vería la columna rectangular
 * de la foto original recortada contra el negro de la página, que era justo lo
 * que delataba el pegote. Lo que hay es ambiente generado —degradados y tres
 * bancos de partículas a distinta profundidad— y, encima, sólo los recortes con
 * alfa: la figura y la pradera.
 *
 * El terreno se prolonga a los lados con parches de pradera limpia —un pedazo
 * de hierba recortado de la esquina de la foto—, colocados siguiendo la
 * pendiente: la línea del suelo sigue bajando hacia la derecha como en la foto y
 * la figura conserva su inclinación. Repetir la banda entera no valía: arrastra
 * el hábito y aparecen personajes de más a los lados.
 *
 * El trabajo por fotograma son cuatro custom properties (`--px`, `--py` para el
 * parallax; `--x`, `--y` para el foco). Cada capa multiplica el parallax por su
 * propia `--d`, así que lo resuelve el compositor con una sola escritura.
 *
 * El vaivén —lo que hace que la escena parezca respirar— no pasa por JS: son
 * keyframes sobre el <img> de dentro, mientras el <div> de fuera lleva el
 * desplazamiento del puntero. Dos transforms anidadas, ninguna pelea.
 */
type Scene = {
  /** figura recortada, con alfa */
  fig: string;
  /** el terreno entero recortado, con alfa */
  near: string;
  /** pedazo de pradera limpia con que se prolonga el terreno a los lados */
  tile: string;
};

type Props = {
  /** escena visible siempre */
  base: Scene;
  /** escena que revela el foco */
  reveal: Scene;
  /** radio del foco, en px */
  radius?: number;
  /** aparición entre las flores, hacia donde señala la figura */
  apparition?: string;
  alt: string;
};

const EASE = 0.09;        // suavizado del foco: llega tarde y arrastra
const TILT = 0.055;       // suavizado del parallax: más lento aún, pesa más
const AMPLITUDE = 26;     // px de recorrido de la capa de la figura, a fondo
const APPARITION = { x: 0.17, y: 0.62, reach: 0.42 };  // centro y alcance, en fracciones del hero
const PATCHES = 4;        // parches de hierba por lado; con 3 sobra en 16:9, el cuarto es para pantallas anchas

/** ruido determinista: el mismo campo de partículas en el servidor y en el cliente */
function mote(seed: number, i: number) {
  const r = (k: number) => {
    const v = Math.sin((seed * 97.3 + i * 12.9898 + k * 78.233) * 43758.5453);
    return v - Math.floor(v);
  };
  return {
    x: r(1) * 100,
    y: r(2) * 100,
    size: 1 + r(3) * 2.6,
    dur: 9 + r(4) * 18,
    delay: -r(5) * 20,
    drift: (r(6) - 0.5) * 90,
    dim: 0.25 + r(7) * 0.65,
  };
}

function Dust({ seed, count, className }: { seed: number; count: number; className: string }) {
  const motes = useMemo(() => Array.from({ length: count }, (_, i) => mote(seed, i)), [seed, count]);
  return (
    <div className={`gp__dust ${className}`} aria-hidden="true">
      {motes.map((m, i) => (
        <span
          key={i}
          style={{
            left: `${m.x}%`,
            top: `${m.y}%`,
            width: `${m.size}px`,
            height: `${m.size}px`,
            opacity: m.dim,
            animationDuration: `${m.dur}s`,
            animationDelay: `${m.delay}s`,
            ['--drift' as string]: `${m.drift}px`,
          }}
        />
      ))}
    </div>
  );
}

export default function GardenParallax({ base, reveal, radius = 300, apparition, alt }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = matchMedia('(hover: none)').matches;

    // el foco arranca fuera de pantalla, cerrado
    const mouse = { x: -999, y: -999 };
    const smooth = { x: -999, y: -999 };
    const tilt = { x: 0, y: 0 };       // -1..1 desde el centro
    const tiltSmooth = { x: 0, y: 0 };
    let raf = 0;
    let seen = false;

    const onMove = (ev: PointerEvent) => {
      const r = wrap.getBoundingClientRect();
      mouse.x = ev.clientX - r.left;
      mouse.y = ev.clientY - r.top;
      tilt.x = (mouse.x / r.width) * 2 - 1;
      tilt.y = (mouse.y / r.height) * 2 - 1;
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
      tilt.x = tilt.y = 0;
    };

    addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave, { passive: true });

    // sin puntero fino no hay hover: el foco se pasea solo para que en un móvil
    // la escena viva se siga viendo (y el dedo, si toca, manda igual)
    const t0 = performance.now();

    function frame(now: number) {
      raf = requestAnimationFrame(frame);

      if (coarse && !seen) {
        const r = wrap.getBoundingClientRect();
        const t = (now - t0) / 1000;
        mouse.x = r.width * (0.5 + 0.26 * Math.sin(t * 0.42));
        mouse.y = r.height * (0.52 + 0.16 * Math.sin(t * 0.31 + 1.1));
        tilt.x = Math.sin(t * 0.42) * 0.5;
        tilt.y = Math.sin(t * 0.31 + 1.1) * 0.35;
        if (smooth.x < 0) {
          smooth.x = mouse.x;
          smooth.y = mouse.y;
        }
      }

      smooth.x += (mouse.x - smooth.x) * EASE;
      smooth.y += (mouse.y - smooth.y) * EASE;
      tiltSmooth.x += (tilt.x - tiltSmooth.x) * TILT;
      tiltSmooth.y += (tilt.y - tiltSmooth.y) * TILT;

      wrap.style.setProperty('--x', `${smooth.x}px`);
      wrap.style.setProperty('--y', `${smooth.y}px`);
      wrap.style.setProperty('--px', `${(-tiltSmooth.x * AMPLITUDE).toFixed(2)}px`);
      wrap.style.setProperty('--py', `${(-tiltSmooth.y * AMPLITUDE * 0.55).toFixed(2)}px`);

      // la aparición asoma según lo cerca que ande el cursor de ella: no es un
      // hover con umbral, es una distancia, así que entra y sale sin escalón
      const r = wrap.getBoundingClientRect();
      const dx = smooth.x - r.width * APPARITION.x;
      const dy = smooth.y - r.height * APPARITION.y;
      const reach = r.width * APPARITION.reach;
      const near = Math.max(0, 1 - Math.hypot(dx, dy) / reach);
      wrap.style.setProperty('--ap', (near * near).toFixed(3));
    }

    // sin animación no hay cursor que seguir: la aparición se queda a media luz
    if (!reduced) raf = requestAnimationFrame(frame);
    else wrap.style.setProperty('--ap', '0.5');

    return () => {
      cancelAnimationFrame(raf);
      removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  const stack = (scene: Scene, kind: 'base' | 'reveal') => (
    <div className={`gp__stack gp__stack--${kind}`}>
      <div className="gp__sky" aria-hidden="true" />
      <div className="gp__haze" aria-hidden="true" />

      {/* polvo del fondo: lejano, lento, casi quieto */}
      <div className="gp__lay gp__lay--dust-back">
        <Dust seed={kind === 'base' ? 3 : 11} count={40} className="gp__dust--back" />
      </div>

      <div className="gp__stage">
        <div className="gp__lay gp__lay--fig">
          <img
            src={scene.fig}
            alt={kind === 'base' ? alt : ''}
            aria-hidden={kind === 'base' ? undefined : true}
            draggable={false}
          />
        </div>

        {/* el terreno se prolonga repitiendo el parche de hierba a su tamaño
            real —ampliarlo se notaba—, escalonado según la pendiente y volteado
            en las copias pares para que no cante la repetición. En medio, el
            terreno de verdad: el único que lleva figura */}
        <div className="gp__lay gp__lay--near">
          {(['l', 'r'] as const).map((side) =>
            Array.from({ length: PATCHES }, (_, k) => (
              <img
                key={`${side}${k}`}
                className={`gp__patch gp__patch--${side}${k % 2 ? ' gp__patch--flip' : ''}`}
                style={{ ['--i' as string]: k + 1 }}
                src={scene.tile}
                alt=""
                aria-hidden="true"
                draggable={false}
              />
            )),
          )}
          <img src={scene.near} alt="" aria-hidden="true" draggable={false} />
        </div>
      </div>

      {/* polvo de delante: grande, rápido, desenfocado */}
      <div className="gp__lay gp__lay--dust-front">
        <Dust seed={kind === 'base' ? 7 : 23} count={26} className="gp__dust--front" />
      </div>
    </div>
  );

  return (
    <div className="gp" ref={wrapRef} style={{ ['--r' as string]: `${radius}px` }}>
      {stack(base, 'base')}
      {stack(reveal, 'reveal')}

      {apparition && (
        /* Entre las flores, a la izquierda, hacia donde señala la mano abierta.
           Es el WebP animado con alfa que saca `tools/build_apparition.py` del
           GIF original: sin fondo, así que no necesita modo de fusión */
        <div className="gp__lay gp__lay--apparition">
          <img src={apparition} alt="" aria-hidden="true" draggable={false} />
        </div>
      )}

      {/* el grano vive fuera de la máscara: es del soporte, no de la escena.
          Sin halo alrededor del cursor: la lente se nota por lo que revela, no
          porque le echen luz encima */}
      <div className="gp__grain" aria-hidden="true" />
      <div className="gp__vignette" aria-hidden="true" />
    </div>
  );
}
