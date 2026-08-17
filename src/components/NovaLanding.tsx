import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronRight, Hexagon } from 'lucide-react';
import NovaScrollVideo from './NovaScrollVideo';

/**
 * Hero 08 — NovaAI. La página entera del original: barra fija de vidrio, hero,
 * un hueco de 80vh y una segunda sección. El hueco no es decorativo: es el
 * recorrido que necesita el scroll para pasar el vídeo de fondo del principio al
 * final (ver `NovaScrollVideo`).
 *
 * Todo lo que entra en pantalla lo hace subiendo 2rem y apareciendo, con retardos
 * escalonados; de ahí `<Reveal>`, que no es más que un IntersectionObserver por
 * bloque.
 */

const PORTRAIT_URL = '/media/8-nova/mitha.webp';

/** un bloque que sube y aparece la primera vez que se asoma */
function Reveal({
  delay = 0,
  className = '',
  children,
}: {
  delay?: number;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`will-change-transform transition-all duration-700 ease-out ${
        shown ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'
      } ${className}`}
    >
      {children}
    </div>
  );
}

/** la etiqueta de vidrio con el filete blanco a la izquierda */
function Badge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block border-l-2 border-white bg-white/15 px-3 py-1.5 font-mono text-[11px] tracking-[0.15em] text-white uppercase backdrop-blur-md">
      {children}
    </span>
  );
}

const SERVICES = ['/ AI AUTOMATION', '/ AI INTEGRATION', '/ AI AGENT DEVELOPMENT'];

const NAV_LINKS = [
  { label: 'Projects', sup: '6' },
  { label: 'About' },
  { label: 'Blog' },
  { label: 'Contact' },
];

const CAPABILITIES = [
  {
    index: '01',
    title: 'Real-time vision',
    body: 'Reads context as it happens and surfaces what matters before you ask.',
  },
  {
    index: '02',
    title: 'Layered insight',
    body: 'Moves from rough outline to sharp output without losing the thread.',
  },
  {
    index: '03',
    title: 'Adaptive speed',
    body: 'Learns your cadence and tightens every pass as you work.',
  },
];

const SECTION =
  'flex min-h-screen supports-[height:100svh]:min-h-[100svh] flex-col justify-between px-5 pt-24 pb-12 sm:px-8 sm:pt-28 md:px-12 md:pb-16';

export default function NovaLanding() {
  return (
    <div className="relative">
      <NovaScrollVideo />

      <div className="relative z-10">
        {/* --- barra fija --------------------------------------------------- */}
        <header className="fixed top-0 right-0 left-0 z-50 border-b border-white/15">
          <div className="flex items-center justify-between px-5 py-4 sm:px-8 md:px-12">
            <Reveal>
              <a href="#" className="flex items-center gap-2 text-white">
                <Hexagon size={24} strokeWidth={1.5} />
                <span className="text-lg font-medium tracking-tight sm:text-xl">novaai</span>
              </a>
            </Reveal>

            <nav className="hidden items-center gap-8 md:flex lg:gap-10">
              {NAV_LINKS.map((link, i) => (
                <Reveal key={link.label} delay={100 + i * 100}>
                  <a
                    href="#"
                    className="text-sm text-white/85 transition-colors duration-300 hover:text-white"
                  >
                    {link.label}
                    {link.sup && (
                      <sup className="ml-0.5 font-mono text-[10px] text-white/60">{link.sup}</sup>
                    )}
                  </a>
                </Reveal>
              ))}
            </nav>

            <Reveal delay={500}>
              <a
                href="#"
                className="rounded-md border border-white/20 bg-white/15 px-4 py-2 text-xs text-white backdrop-blur-md transition-colors duration-300 hover:bg-white/25 sm:px-5 sm:text-sm"
              >
                Get Free Consultation
              </a>
            </Reveal>
          </div>
        </header>

        <main>
          {/* --- sección uno: el hero -------------------------------------- */}
          <section className={SECTION}>
            <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex flex-col gap-2">
                {SERVICES.map((service, i) => (
                  <Reveal key={service} delay={150 + i * 120}>
                    <p className="font-mono text-xs tracking-[0.15em] text-white/90 uppercase drop-shadow-md">
                      {service}
                    </p>
                  </Reveal>
                ))}
              </div>

              <Reveal delay={300} className="max-w-xs sm:text-right">
                <p className="text-lg leading-relaxed text-white drop-shadow-md sm:text-xl">
                  We design automation that brings clarity, precision, and efficiency to the way your
                  company operates.
                </p>
              </Reveal>
            </div>

            <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
              <div>
                <Reveal delay={150} className="mb-5">
                  <Badge>We Automate 100+ Businesses</Badge>
                </Reveal>
                <Reveal delay={280}>
                  <h1 className="text-5xl leading-[1.05] font-normal tracking-tight text-white drop-shadow-lg sm:text-6xl lg:text-7xl">
                    Clear. Precise.
                    <br />
                    Automated.
                  </h1>
                </Reveal>
              </div>

              <Reveal delay={420}>
                <div className="flex items-center gap-4 rounded-xl bg-white/15 p-3 backdrop-blur-md">
                  <img
                    src={PORTRAIT_URL}
                    alt="Mitha, co-founder of NovaAI"
                    className="h-24 w-20 rounded-lg object-cover"
                  />
                  <div className="flex flex-col gap-1.5 pr-2">
                    <p className="text-sm font-medium text-white">Talk with Mitha</p>
                    <p className="font-mono text-[10px] tracking-[0.15em] text-white/60 uppercase">
                      Co-founder of NovaAI
                    </p>
                    <a
                      href="#"
                      className="mt-1.5 inline-flex items-center gap-1 self-start rounded-full bg-white px-4 py-2 text-xs font-medium text-black transition-colors duration-300 hover:bg-white/85"
                    >
                      Book 15-mins call
                      <ChevronRight size={14} />
                    </a>
                  </div>
                </div>
              </Reveal>
            </div>
          </section>

          {/* el recorrido que le hace falta al vídeo entre una sección y otra */}
          <div className="h-[80vh]" aria-hidden="true"></div>

          {/* --- sección dos: la capacidad --------------------------------- */}
          <section className={SECTION}>
            <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
              <Reveal delay={120}>
                <Badge>Insight On Demand</Badge>
              </Reveal>

              <Reveal delay={220} className="max-w-sm sm:text-right">
                <p className="text-lg leading-relaxed text-white drop-shadow-md sm:text-xl">
                  Our AI doesn't just respond — it interprets, sharpens, and delivers the signal you
                  need.
                </p>
              </Reveal>
            </div>

            <div className="flex flex-1 flex-col justify-end gap-12 md:flex-row md:items-end md:justify-between md:gap-16">
              <div className="max-w-xl">
                <Reveal delay={180}>
                  <h2 className="text-5xl leading-[1.05] font-normal tracking-tight text-white drop-shadow-lg sm:text-6xl lg:text-7xl">
                    Learn to see
                    <br />
                    brilliantly.
                  </h2>
                </Reveal>

                <Reveal delay={320}>
                  <p className="mt-6 max-w-md text-sm text-white/80 drop-shadow-md sm:text-base">
                    From the first sketch to the final render, Nova turns raw intent into decisions
                    your team can act on — quietly, precisely, at speed.
                  </p>
                </Reveal>

                <Reveal delay={420}>
                  <div className="mt-8 flex flex-wrap gap-3">
                    <a
                      href="#"
                      className="inline-flex items-center gap-1 rounded-full bg-white px-5 py-2.5 text-xs font-medium text-black transition-colors duration-300 hover:bg-white/85 sm:text-sm"
                    >
                      Run the demo
                      <ChevronRight size={14} />
                    </a>
                    <a
                      href="#"
                      className="inline-flex items-center rounded-full border border-white/25 bg-white/10 px-5 py-2.5 text-xs font-medium text-white backdrop-blur-md transition-colors duration-300 hover:bg-white/20 sm:text-sm"
                    >
                      Free consultation
                    </a>
                  </div>
                </Reveal>
              </div>

              <div className="w-full max-w-md rounded-2xl border border-white/15 bg-white/10 px-5 backdrop-blur-md sm:px-6">
                {CAPABILITIES.map((item, i) => (
                  <Reveal
                    key={item.index}
                    delay={300 + i * 110}
                    className={i < CAPABILITIES.length - 1 ? 'border-b border-white/15' : ''}
                  >
                    <div className="group flex gap-5 py-5">
                      <span className="font-mono text-[11px] tracking-[0.15em] text-white/55">
                        {item.index}
                      </span>
                      <div>
                        <h3 className="flex items-center gap-1 text-base font-medium text-white sm:text-lg">
                          {item.title}
                          <ChevronRight
                            size={16}
                            className="text-white/40 transition-all duration-300 group-hover:translate-x-0.5 group-hover:text-white"
                          />
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-white/70">{item.body}</p>
                      </div>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
