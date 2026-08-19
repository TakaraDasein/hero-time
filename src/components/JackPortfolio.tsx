import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import {
  AnimatedText,
  ContactButton,
  FadeIn,
  LiveProjectButton,
  Magnet,
} from './JackPrimitives';

/**
 * Hero 09 — Jack, 3D creator. Landing completa de portfolio: hero con retrato
 * imantado, dos cintas de baldosas que corren con el scroll, un «sobre mí» que se
 * enciende letra a letra, la lista de servicios en blanco y tres tarjetas de
 * proyecto que se apilan encogiendo.
 *
 * Las tres técnicas de movimiento son distintas a propósito:
 *   · la cinta lee `scrollY` a mano y escribe un `translateX` (barato, no necesita
 *     interpolación: es una correspondencia directa);
 *   · el texto y las tarjetas van con `useScroll` de Framer Motion, que da el
 *     progreso de un elemento respecto a la ventana;
 *   · el retrato no depende del scroll sino del ratón (`Magnet`).
 */

const INK = '#D7E2EA';
const BG = '#0C0C0C';

const NAV = ['About', 'Price', 'Projects', 'Contact'];

const MEDIA = '/media/5-jack';
const PORTRAIT = `${MEDIA}/jack.webp`;

/**
 * Las baldosas de la cinta eran 21 GIFs de 800x588 —168 MB entre todos— para
 * pintarse a 420x270. Aquí van recodificadas a WebM (VP9, 15 fps, ya recortadas
 * al tamaño final): 2,4 MB en total, y por eso son `<video>` y no `<img>`.
 * Son 20 y no 21: el `hero-celestia` del diseño original ya daba 404 en origen.
 */
const MARQUEE = [
  'space-voyage',
  'codenest',
  'vex-ventures',
  'stellar-ai-v2',
  'asme',
  'transform-data',
  'vitara',
  'terra',
  'skyelite',
  'aethera',
  'designpro',
  'stellar-ai',
  'xportfolio',
  'orbit-web3',
  'nexora',
  'evr-ventures',
  'planet-orbit',
  'new-era',
  'wealth',
  'luminex',
].map((name) => `${MEDIA}/tira/${name}.webm`);

const SERVICES = [
  {
    number: '01',
    name: '3D Modeling',
    description:
      'Creation of detailed objects, characters, or environments tailored to specific client needs, ideal for games, products, and visualizations.',
  },
  {
    number: '02',
    name: 'Rendering',
    description:
      'High-quality, photorealistic renders that showcase designs with custom lighting, textures, and materials to bring concepts to life.',
  },
  {
    number: '03',
    name: 'Motion Design',
    description:
      'Dynamic animations and motion graphics that add energy and storytelling to brands, products, and digital experiences.',
  },
  {
    number: '04',
    name: 'Branding',
    description:
      'Crafting cohesive visual identities — from logos to full brand systems — that communicate a clear and memorable presence.',
  },
  {
    number: '05',
    name: 'Web Design',
    description:
      'Designing clean, modern, and conversion-focused websites with attention to layout, typography, and user experience.',
  },
];

/** las tres de cada proyecto: `p<proyecto>-<posición>` */
const shots = (project: number) =>
  [1, 2, 3].map((i) => `${MEDIA}/proyectos/p${project}-${i}.webp`);

const PROJECTS = [
  { number: '01', name: 'Nextlevel Studio', category: 'Client', images: shots(1) },
  { number: '02', name: 'Aura Brand Identity', category: 'Personal', images: shots(2) },
  { number: '03', name: 'Solaris Digital', category: 'Client', images: shots(3) },
];

const HEADING_SIZE: CSSProperties = { fontSize: 'clamp(3rem, 12vw, 160px)' };
const NUMBER_SIZE: CSSProperties = { fontSize: 'clamp(3rem, 10vw, 140px)' };
const ROUNDED = 'rounded-[40px] sm:rounded-[50px] md:rounded-[60px]';

/* --- 1 · hero ----------------------------------------------------------- */
function HeroSection() {
  return (
    <section className="relative flex h-screen flex-col" style={{ overflowX: 'clip' }}>
      <FadeIn
        as="nav"
        delay={0}
        y={-20}
        className="flex justify-between px-6 pt-6 text-sm font-medium tracking-wider uppercase md:px-10 md:pt-8 md:text-lg lg:text-[1.4rem]"
        style={{ color: INK }}
      >
        {NAV.map((item) => (
          <a key={item} href="#" className="transition-opacity duration-200 hover:opacity-70">
            {item}
          </a>
        ))}
      </FadeIn>

      <div className="overflow-hidden">
        <FadeIn delay={0.15} y={40}>
          <h1 className="hero-heading mt-6 w-full text-center text-[14vw] leading-none font-black tracking-tight whitespace-nowrap uppercase sm:mt-4 sm:text-[15vw] md:-mt-5 md:text-[16vw] lg:text-[17.5vw]">
            Hi, i&apos;m jack
          </h1>
        </FadeIn>
      </div>

      <div className="relative mt-auto flex items-end justify-between px-6 pb-7 sm:pb-8 md:px-10 md:pb-10">
        <FadeIn delay={0.35} y={20}>
          <p
            className="max-w-[160px] font-light tracking-wide uppercase sm:max-w-[220px] md:max-w-[260px]"
            style={{ color: INK, fontSize: 'clamp(0.75rem, 1.4vw, 1.5rem)', lineHeight: 1.375 }}
          >
            a 3d creator driven by crafting striking and unforgettable projects
          </p>
        </FadeIn>

        <FadeIn delay={0.5} y={20}>
          <ContactButton />
        </FadeIn>
      </div>

      <FadeIn
        delay={0.6}
        y={30}
        className="absolute top-1/2 left-1/2 z-10 w-[280px] -translate-x-1/2 -translate-y-1/2 sm:top-auto sm:bottom-0 sm:w-[360px] sm:translate-y-0 md:w-[440px] lg:w-[520px]"
      >
        <Magnet padding={150} strength={3}>
          <img src={PORTRAIT} alt="Jack" className="w-full" />
        </Magnet>
      </FadeIn>
    </section>
  );
}

/* --- 2 · cinta ---------------------------------------------------------- */
/**
 * Dos filas de baldosas que no corren solas: su `translateX` es la posición del
 * scroll. Cada fila lleva su lista repetida tres veces para que el corte no se
 * vea, y tiran en sentidos opuestos.
 */
function MarqueeSection() {
  const ref = useRef<HTMLElement>(null);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const el = ref.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top + window.scrollY;
      setOffset((window.scrollY - top + window.innerHeight) * 0.3);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const row = (images: string[], x: number) => (
    <div
      className="flex gap-3"
      style={{ transform: `translateX(${x}px)`, willChange: 'transform' }}
    >
      {[...images, ...images, ...images].map((src, i) => (
        <video
          key={i}
          src={src}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          className="rounded-2xl object-cover"
          style={{ width: 420, height: 270, flex: '0 0 auto' }}
        />
      ))}
    </div>
  );

  return (
    <section
      ref={ref}
      className="flex flex-col gap-3 overflow-hidden pt-24 pb-10 sm:pt-32 md:pt-40"
      style={{ background: BG }}
    >
      {row(MARQUEE.slice(0, 11), offset - 200)}
      {row(MARQUEE.slice(11), -(offset - 200))}
    </section>
  );
}

/* --- 3 · sobre mí ------------------------------------------------------- */
const ABOUT_TEXT =
  "With more than five years of experience in design, i focus on branding, web design, and user experience, i truly enjoy working with businesses that aim to stand out and present their best image. Let's build something incredible together!";

function AboutSection() {
  return (
    <section
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-5 py-20 sm:px-8 md:px-10"
      style={{ background: BG }}
    >
      {/* los cuatro objetos de las esquinas entran cada uno desde su lado */}
      <FadeIn
        delay={0.1}
        x={-80}
        y={0}
        duration={0.9}
        className="pointer-events-none absolute top-[4%] left-[1%] w-[120px] sm:left-[2%] sm:w-[160px] md:left-[4%] md:w-[210px]"
      >
        <img src={`${MEDIA}/moon.webp`} alt="" loading="lazy" className="w-full" />
      </FadeIn>
      <FadeIn
        delay={0.25}
        x={-80}
        y={0}
        duration={0.9}
        className="pointer-events-none absolute bottom-[8%] left-[3%] w-[100px] sm:left-[6%] sm:w-[140px] md:left-[10%] md:w-[180px]"
      >
        <img src={`${MEDIA}/p59.webp`} alt="" loading="lazy" className="w-full" />
      </FadeIn>
      <FadeIn
        delay={0.15}
        x={80}
        y={0}
        duration={0.9}
        className="pointer-events-none absolute top-[4%] right-[1%] w-[120px] sm:right-[2%] sm:w-[160px] md:right-[4%] md:w-[210px]"
      >
        <img src={`${MEDIA}/lego.webp`} alt="" loading="lazy" className="w-full" />
      </FadeIn>
      <FadeIn
        delay={0.3}
        x={80}
        y={0}
        duration={0.9}
        className="pointer-events-none absolute right-[3%] bottom-[8%] w-[130px] sm:right-[6%] sm:w-[170px] md:right-[10%] md:w-[220px]"
      >
        <img src={`${MEDIA}/group.webp`} alt="" loading="lazy" className="w-full" />
      </FadeIn>

      <div className="relative z-10 flex flex-col items-center gap-16 sm:gap-20 md:gap-24">
        <div className="flex flex-col items-center gap-10 sm:gap-14 md:gap-16">
          <FadeIn delay={0} y={40}>
            <h2
              className="hero-heading text-center leading-none font-black tracking-tight uppercase"
              style={HEADING_SIZE}
            >
              About me
            </h2>
          </FadeIn>

          <AnimatedText
            text={ABOUT_TEXT}
            className="max-w-[560px] text-center leading-relaxed font-medium"
            style={{ color: INK, fontSize: 'clamp(1rem, 2vw, 1.35rem)' }}
          />
        </div>

        <ContactButton />
      </div>
    </section>
  );
}

/* --- 4 · servicios ------------------------------------------------------ */
function ServicesSection() {
  return (
    <section
      className="rounded-t-[40px] px-5 py-20 sm:rounded-t-[50px] sm:px-8 sm:py-24 md:rounded-t-[60px] md:px-10 md:py-32"
      style={{ background: '#FFFFFF', color: BG }}
    >
      <h2
        className="mb-16 text-center leading-none font-black tracking-tight uppercase sm:mb-20 md:mb-28"
        style={{ ...HEADING_SIZE, color: BG }}
      >
        Services
      </h2>

      <div className="mx-auto max-w-5xl">
        {SERVICES.map((service, i) => (
          <FadeIn
            key={service.number}
            delay={i * 0.1}
            className="flex items-start gap-5 py-8 sm:gap-8 sm:py-10 md:py-12"
            style={{
              borderTop: i === 0 ? '1px solid rgba(12, 12, 12, 0.15)' : undefined,
              borderBottom: '1px solid rgba(12, 12, 12, 0.15)',
            }}
          >
            <span className="leading-none font-black" style={{ ...NUMBER_SIZE, color: BG }}>
              {service.number}
            </span>
            <div className="flex flex-col gap-2">
              <h3
                className="font-medium uppercase"
                style={{ fontSize: 'clamp(1rem, 2.2vw, 2.1rem)' }}
              >
                {service.name}
              </h3>
              <p
                className="max-w-2xl leading-relaxed font-light"
                style={{ fontSize: 'clamp(0.85rem, 1.6vw, 1.25rem)', opacity: 0.6 }}
              >
                {service.description}
              </p>
            </div>
          </FadeIn>
        ))}
      </div>
    </section>
  );
}

/* --- 5 · proyectos ------------------------------------------------------ */
/**
 * Las tarjetas se quedan pegadas arriba y encogen conforme llegan las de
 * detrás: la última queda a escala 1 y cada anterior 0,03 más pequeña, así que
 * el borde de todas asoma como un mazo de cartas.
 */
function ProjectCard({
  project,
  index,
  total,
  progress,
}: {
  project: (typeof PROJECTS)[number];
  index: number;
  total: number;
  progress: MotionValue<number>;
}) {
  const targetScale = 1 - (total - 1 - index) * 0.03;
  const scale = useTransform(progress, [index / total, 1], [1, targetScale]);

  return (
    <div className="sticky top-24 flex h-[85vh] items-start justify-center md:top-32">
      <motion.article
        style={{ scale, top: `${index * 28}px`, background: BG }}
        className={`relative w-full border-2 border-[#D7E2EA] p-4 sm:p-6 md:p-8 ${ROUNDED}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 md:pb-6">
          <div className="flex items-center gap-4 sm:gap-6">
            <span
              className="hero-heading leading-none font-black"
              style={NUMBER_SIZE}
            >
              {project.number}
            </span>
            <div className="flex flex-col gap-1">
              <span
                className="text-xs font-light tracking-widest uppercase sm:text-sm"
                style={{ color: INK, opacity: 0.6 }}
              >
                {project.category}
              </span>
              <h3
                className="font-medium uppercase"
                style={{ color: INK, fontSize: 'clamp(1rem, 2.2vw, 2.1rem)' }}
              >
                {project.name}
              </h3>
            </div>
          </div>

          <LiveProjectButton />
        </div>

        <div className="flex gap-3 sm:gap-4">
          <div className="flex basis-[40%] flex-col gap-3 sm:gap-4">
            <img
              src={project.images[0]}
              alt=""
              loading="lazy"
              className={`w-full object-cover ${ROUNDED}`}
              style={{ height: 'clamp(130px, 16vw, 230px)' }}
            />
            <img
              src={project.images[1]}
              alt=""
              loading="lazy"
              className={`w-full object-cover ${ROUNDED}`}
              style={{ height: 'clamp(160px, 22vw, 340px)' }}
            />
          </div>
          <div className="basis-[60%]">
            <img
              src={project.images[2]}
              alt=""
              loading="lazy"
              className={`h-full w-full object-cover ${ROUNDED}`}
            />
          </div>
        </div>
      </motion.article>
    </div>
  );
}

function ProjectsSection() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });

  return (
    <section
      ref={ref}
      className="relative z-10 -mt-10 rounded-t-[40px] px-5 py-20 sm:-mt-12 sm:rounded-t-[50px] sm:px-8 md:-mt-14 md:rounded-t-[60px] md:px-10"
      style={{ background: BG }}
    >
      <h2
        className="hero-heading mb-16 text-center leading-none font-black tracking-tight uppercase sm:mb-20 md:mb-28"
        style={HEADING_SIZE}
      >
        Project
      </h2>

      <div className="mx-auto max-w-6xl">
        {PROJECTS.map((project, i) => (
          <ProjectCard
            key={project.number}
            project={project}
            index={i}
            total={PROJECTS.length}
            progress={scrollYProgress}
          />
        ))}
      </div>
    </section>
  );
}

export default function JackPortfolio() {
  return (
    <div style={{ background: BG, overflowX: 'clip' }}>
      <HeroSection />
      <MarqueeSection />
      <AboutSection />
      <ServicesSection />
      <ProjectsSection />
    </div>
  );
}
