// What a poster or a button opens is asked for once the poster lies still in front, or while the finger is still down, in case it isn't here yet:
// on a slow line that is all a player waits for.
import { loadModule } from '../../ui/screen-loader.js';

const LIES_STILL_MS = 250;
/** By poster. */
const NEEDS = { daily: 'menus', modes: 'menus', cards: 'shop', outfits: 'wardrobe', friends: 'social' };
let timer = 0;

const fetchEarly = name => {
  loadModule(name).catch(() => {});
};
/** Fetches it when a finger touches the element. */
export const fetchOnTouch = (element, name) =>
  name && element.addEventListener('pointerdown', () => fetchEarly(name), { passive: true });
export const fetchOnTouchFor = (element, poster) => fetchOnTouch(element, NEEDS[poster]);
/** The poster that came to the front. */
export function fetchSoonFor(poster) {
  clearTimeout(timer);
  timer = NEEDS[poster] && setTimeout(() => fetchEarly(NEEDS[poster]), LIES_STILL_MS);
}
