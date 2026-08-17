import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/**
 * Cicla una lista de palabras volteando las letras: entran girando sobre su eje
 * horizontal, desenfocadas, escalonadas una tras otra; y salen girando al otro
 * lado. Es la mecánica del «flip fade text» de VengenceUI, pero sin Framer
 * Motion: aquí la animación es CSS y lo único que hace React es decidir qué
 * palabra toca y en qué fase está.
 *
 * Cada letra lleva su índice en `--i`, y el `animation-delay` sale de ahí. Así
 * el escalonado no cuesta ni un temporizador: son dos keyframes y una
 * multiplicación que resuelve el compositor.
 *
 * Los tiempos de salida se calculan desde la propia palabra —la última letra
 * marca el final—, así que una palabra larga tarda más en irse y ninguna se
 * pisa con la siguiente.
 */
type Props = {
  words: string[];
  /** ms que se queda cada palabra, ya montada */
  hold?: number;
  /** se llama al cambiar de palabra: el índice nuevo */
  onChange?: (index: number) => void;
};

// los mismos números del componente original
const IN_DUR = 600;
const IN_STAG = 100;
const OUT_DUR = 450;
const OUT_STAG = 50;

export default function FlipFadeText({ words, hold = 2500, onChange }: Props) {
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<'in' | 'out'>('in');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const paused = useRef(false);

  const word = words[i] ?? '';
  const letters = useMemo(() => Array.from(word), [word]);

  // lo que tarda la palabra actual en desaparecer del todo: la última letra
  // empieza tarde y aún tiene que terminar su giro
  const exitMs = OUT_DUR + OUT_STAG * Math.max(0, letters.length - 1);

  const advance = useCallback(() => {
    clearTimeout(timer.current);
    setPhase('out');
  }, []);

  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (phase === 'in') {
      timer.current = setTimeout(() => {
        if (!paused.current) setPhase('out');
        else timer.current = setTimeout(() => setPhase('out'), 400);
      }, hold);
    } else {
      timer.current = setTimeout(
        () => {
          setI((n) => {
            const next = (n + 1) % words.length;
            onChange?.(next);
            return next;
          });
          setPhase('in');
        },
        reduced ? 200 : exitMs,
      );
    }
    return () => clearTimeout(timer.current);
  }, [phase, i, hold, exitMs, words.length, onChange]);

  return (
    <span
      className="ff"
      data-phase={phase}
      // el temporizador se detiene mientras el cursor está encima: si estás
      // leyendo una palabra, que no se te vaya
      onPointerEnter={() => (paused.current = true)}
      onPointerLeave={() => (paused.current = false)}
      onClick={advance}
      style={{
        ['--in' as string]: `${IN_DUR}ms`,
        ['--in-stag' as string]: `${IN_STAG}ms`,
        ['--out' as string]: `${OUT_DUR}ms`,
        ['--out-stag' as string]: `${OUT_STAG}ms`,
      }}
    >
      {/* el texto real, para quien lee con lector de pantalla o sin JS: las
          letras sueltas de abajo no se leen como palabra */}
      <span className="ff__reader">{word}</span>

      <span className="ff__letters" aria-hidden="true">
        {letters.map((c, k) => (
          <span className="ff__c" key={`${i}-${k}`} style={{ ['--i' as string]: k }}>
            {c}
          </span>
        ))}
      </span>
    </span>
  );
}
