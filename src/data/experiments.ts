/**
 * Registro de los heros experimentales. Añadir uno nuevo = una entrada aquí más
 * su página en `src/pages/<slug>.astro`. Cada hero trae su propia marca y su
 * propio CSS: no hay chasis común, sólo el `<HeroNav />` que los enhebra.
 *
 * `ready: false` deja la plaza reservada: sale en el índice y en el control de
 * navegación, apagada y sin enlace, hasta que la página exista.
 */
export type Experiment = {
  /** también la ruta: 'lithos' -> /lithos */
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
    slug: 'lithos',
    n: 1,
    title: 'Lithos',
    technique: 'css · foco de máscara radial que sigue al cursor',
    blurb:
      'Dos fotos apiladas sobre estratos de roca. El cursor arrastra un foco blando y, sólo dentro de él, se ve la capa de abajo. Con marca propia: hero de portada de agencia.',
    poster: '/media/1-lithos/card.webp',
    ready: true,
  },
  {
    slug: 'jardin',
    n: 2,
    title: 'Lo que el campo recuerda',
    technique: 'capas recortadas · parallax de puntero + foco que revela',
    blurb:
      'La misma figura, dos veces: de piedra y de hoja. Cada escena va partida en tres capas que se mueven a distinta velocidad con el cursor, respiran solas, y el foco deja ver la versión viva.',
    poster: '/media/2-jardin/card.webp',
    ready: true,
  },
  {
    slug: 'mainframe',
    n: 3,
    title: 'Mainframe(R)',
    technique: 'secuencia de fotogramas indexada por la posición del cursor',
    blurb:
      'El personaje no es un vídeo: son 49 fotogramas de un giro de cabeza, indexados por dónde tengas el cursor. Mira a la izquierda, de frente o a la derecha según donde estés, con un poco de inercia. La pared es un degradado, así que sólo pesan las imágenes del personaje.',
    poster: '/media/3-mainframe/card.webp',
    ready: true,
  },
  {
    slug: 'boomerang',
    n: 4,
    title: 'Boomerang',
    technique: 'vídeo capturado a fotogramas y reproducido en ping-pong',
    blurb:
      'El fondo se reproduce una vez, se guarda fotograma a fotograma en lienzos y desde entonces va y viene sobre un canvas: adelante hasta el final, atrás hasta el principio. Ningún navegador reproduce un vídeo hacia atrás; con los fotogramas en memoria, sí.',
    poster: '/media/4-boomerang/card.webp',
    ready: true,
  },
  {
    slug: 'jack',
    n: 5,
    title: 'Jack — 3D creator',
    technique: 'imán de cursor · cintas movidas por el scroll · tarjetas apiladas',
    blurb:
      'Portfolio completo, y tres movimientos distintos en la misma página: el retrato se va detrás del cursor, dos cintas de imágenes corren en sentidos opuestos según bajas, y las tarjetas de proyecto se quedan pegadas arriba encogiendo como un mazo de cartas.',
    poster: '/media/5-jack/card.webp',
    ready: true,
  },
  {
    slug: 'mostar',
    n: 6,
    title: 'Mostar city',
    technique: 'scroll cinematográfico · escena pegada con capas en parallax',
    blurb:
      'Tres pantallas de guion sobre una escena que no se mueve: la sección mide 3700 px y lo que avanza al rodar la rueda es la escena. El puente se abre, las dos mitades del marco se separan y al final entra un carrusel infinito contraescalado.',
    poster: '/media/6-mostar/card.webp',
    ready: true,
  },
];

export const bySlug = (slug: string) => experiments.find((e) => e.slug === slug);
