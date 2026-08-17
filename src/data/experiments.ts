/**
 * Registro de los heros experimentales. Añadir uno nuevo = una entrada aquí más
 * su página en `src/pages/<slug>.astro` usando el layout `Hero.astro`.
 *
 * `ready: false` deja la plaza reservada: sale en el índice y en el control de
 * navegación, apagada y sin enlace, hasta que la página exista.
 */
export type Experiment = {
  /** también la ruta: 'mirada' -> /mirada */
  slug: string;
  /** número del experimento, en orden de creación */
  n: number;
  title: string;
  /** la técnica, en una línea */
  technique: string;
  /** una o dos frases para la tarjeta del índice */
  blurb: string;
  /** imagen de la tarjeta */
  poster: string;
  ready: boolean;
};

export const experiments: Experiment[] = [
  {
    slug: 'mirada',
    n: 1,
    title: 'Te está mirando',
    technique: 'canvas 2d · reproyección esférica de los ojos',
    blurb:
      'El prado corre en bucle por detrás y el bichito es un fotograma quieto. Sólo se le mueven los ojos: cada globo es una esfera que remuestrea sus píxeles reales hacia el cursor.',
    poster: '/media/poster.jpg',
    ready: true,
  },
  {
    slug: 'lupa',
    n: 2,
    title: 'Lo que hay debajo',
    technique: 'webgl · lente esférica sobre imagen congelada',
    blurb:
      'Una imagen fija cubre el hero. Alrededor del cursor se abre un círculo de vidrio: dentro está el vídeo vivo, magnificado y curvado como bajo una lupa.',
    poster: '/media/2-hero/planet-dead.jpeg',
    ready: true,
  },
  {
    slug: 'lithos',
    n: 3,
    title: 'Lithos',
    technique: 'css · foco de máscara radial que sigue al cursor',
    blurb:
      'Dos fotos apiladas sobre estratos de roca. El cursor arrastra un foco blando y, sólo dentro de él, se ve la capa de abajo. Con marca propia: hero de portada de agencia.',
    poster:
      'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260609_195923_b0ba8ace-1d1d-4f2c-9a28-1ab84b330680.png&w=1280&q=85',
    ready: true,
  },
  {
    slug: 'jardin',
    n: 4,
    title: 'Lo que el campo recuerda',
    technique: 'capas recortadas · parallax de puntero + foco que revela',
    blurb:
      'La misma figura, dos veces: de piedra y de hoja. Cada escena va partida en tres capas que se mueven a distinta velocidad con el cursor, respiran solas, y el foco deja ver la versión viva.',
    poster: '/media/3-hero/perso-sin.jpeg',
    ready: true,
  },
  {
    slug: 'mainframe',
    n: 5,
    title: 'Mainframe(R)',
    technique: 'vídeo rebobinado con el movimiento horizontal del ratón',
    blurb:
      'El fondo es un vídeo que no se reproduce: avanza y retrocede como una manivela, según muevas el ratón a un lado o a otro. Encima, la portada de una agencia con su agente escribiendo a máquina.',
    poster: '/media/5-hero/mainframe.jpg',
    ready: true,
  },
  {
    slug: 'letra',
    n: 6,
    title: 'El bosque respira',
    technique: 'css 3d · letras que voltean y se desvanecen al cambiar de palabra',
    blurb:
      'Sin foto: aquí el hero es la tipografía. Una palabra sustituye a otra volteando letra a letra, con desenfoque y escalonado. La mecánica del «flip fade text» de VengenceUI, resuelta con dos keyframes y el índice de cada letra.',
    poster: '/media/5-hero/poster.jpg',
    ready: true,
  },
];

export const bySlug = (slug: string) => experiments.find((e) => e.slug === slug);
