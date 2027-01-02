// The four bands of the Modes poster. Each says what the mode is, or how the player is doing there.
import { WAYS } from '../../parts/mode-list.js';
import { feel } from '../../ui/touch-feel.js';
import { elementsOf, setText } from './poster-elements.js';
import { fetchOnTouch } from './preload.js';

const bands = [...elementsOf('modes').poster.querySelectorAll('.bd')];
/** What a mode needs before its screen can open. */
const NEEDS = { duel: 'duel', hard: 'hardcore' };

/** Today's facts on all of them. */
export function updateBands() {
  WAYS.forEach((way, i) => {
    const band = bands[i],
      text = way.fact() || way.what;
    if (setText(band.lastChild, text)) band.setAttribute('aria-label', `${way.name}. ${text}`);
    band.classList.toggle('lit', !!way.lit?.());
    band.hidden = !!way.on && !way.on();
  });
}

bands.forEach((band, i) => {
  const way = WAYS[i];
  let isOpening = false;
  fetchOnTouch(band, NEEDS[way.id]);
  band.onclick = async () => {
    if (isOpening) return;
    isOpening = true;
    feel('light', 1);
    try {
      await way.go();
    } finally {
      isOpening = false;
    }
  };
});
