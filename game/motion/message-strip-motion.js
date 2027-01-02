// The strip over the board: a new line that comes by itself comes up into its place.
// Not after a touch: there the board answers (a hint, a mistake, an undo), one thing moves at a time, and every motion costs pictures.
// And not when they follow each other faster than anybody reads.
import { $ } from '../lib/dom.js';
import { E } from '../state/game.js';
import { moves } from '../ui/motion-slot.js';
import { currentScreen } from '../ui/current-screen.js';
import { EASE } from './easings.js';
import { animate } from './springs.js';

// ms
const AFTER_TOUCH = 200,
  TOO_FAST = 260,
  COMES_UP = 200;
let strip = null,
  words = '',
  saidAt = 0,
  touchedAt = -1e4,
  coming = null;

for (const type of ['pointerdown', 'pointerup'])
  addEventListener(
    type,
    () => {
      touchedAt = performance.now();
    },
    { capture: true, passive: true },
  );

const listener = new MutationObserver(() => {
  const text = $('#msg')?.textContent,
    now = performance.now();
  if (!text || text === words) return;
  const isTooFast = now - saidAt < TOO_FAST;
  words = text;
  saidAt = now;
  if (isTooFast || now - touchedAt < AFTER_TOUCH || !moves.on || currentScreen.id !== 'play' || E.G?.won) return;
  coming?.cancel();
  coming = animate(
    $('#msg'),
    [
      { transform: 'translateY(9px)', opacity: 0 },
      { transform: 'none', opacity: 1 },
    ],
    COMES_UP,
    EASE.out,
  );
});
/** The strip can be made anew, so it is looked for at every start. */
function findStrip() {
  const found = $('#msg');
  if (!found || found === strip) return;
  strip = found;
  words = found.textContent;
  listener.observe(found, { childList: true, characterData: true, subtree: true });
}
findStrip();
E.on('start', () => {
  findStrip();
  saidAt = performance.now(); // the first line comes with its board
});
