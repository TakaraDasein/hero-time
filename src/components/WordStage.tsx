import { useState } from 'react';

import FlipFadeText from './FlipFadeText';

/**
 * El escenario del hero 05: la línea fija, la palabra que voltea, el contador y
 * el raíl que mide cuánto le queda a la palabra en pantalla.
 *
 * Vive en React sólo porque el contador y el raíl tienen que enterarse del
 * cambio de palabra; el volteo en sí es CSS. El raíl se reinicia con `key`: un
 * elemento nuevo por palabra es la forma más corta de rearrancar una animación.
 */
type Props = {
  /** lo que no cambia, delante de la palabra */
  lead: string;
  words: string[];
  hold?: number;
};

const pad = (n: number) => String(n).padStart(2, '0');

export default function WordStage({ lead, words, hold = 2500 }: Props) {
  const [i, setI] = useState(0);

  return (
    <div className="stage">
      <p className="stage__count">
        <span className="stage__n">{pad(i + 1)}</span>
        <span className="stage__slash">/</span>
        <span>{pad(words.length)}</span>
      </p>

      <h1 className="stage__line">
        <span className="stage__lead font-playfair">{lead}</span>
        <FlipFadeText words={words} hold={hold} onChange={setI} />
      </h1>

      <div className="stage__rail" aria-hidden="true">
        <span key={i} style={{ ['--hold' as string]: `${hold}ms` }} />
      </div>
    </div>
  );
}
