// What kind of display this is, and whether things may move on it.
import { E } from '../state/game.js';

const phoneAsks = matchMedia('(prefers-reduced-motion:reduce)'),
  listeners = new Set();

/** A phone on its side: the picture on the left, the words and buttons on the right. The same query as in the style sheets. */
export const landscape = matchMedia('(max-height:540px) and (min-aspect-ratio:1/1)');
/** A computer, with room around the game. */
export const wideWindow = matchMedia('(min-width:640px) and (min-height:541px)');

/** Less motion: the phone asks for it, or the player switched it on in Settings. Used like the answer of matchMedia(). Style sheets have the class .calm for it. */
export const calm = {
  get matches() {
    return phoneAsks.matches || E.S.set.calm === true;
  },
  addEventListener: (_, listener) => listeners.add(listener),
};

let wasCalm;
/** Looks at the setting again, and tells the style sheets and whoever listens to `calm` when it is another one. */
export function applyCalm() {
  const isCalm = calm.matches;
  if (isCalm === wasCalm) return;
  wasCalm = isCalm;
  document.documentElement.classList.toggle('calm', isCalm);
  listeners.forEach(listener => listener());
}
phoneAsks.addEventListener?.('change', applyCalm);
