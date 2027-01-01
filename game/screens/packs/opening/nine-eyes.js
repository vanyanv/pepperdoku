// The Nine Lives pack: the other eight pairs of eyes in the dark.
import { elements } from './opening-page.js';
import { opening, view } from './opening-state.js';

const PACK = 'nine';
/* across, down, size, tilt, how far open */
const EYES = [
  [0.15, 0.143, 0.32, -9, 1],
  [0.86, 0.134, 0.26, 8, 0.6],
  [0.064, 0.33, 0.2, 6, 1],
  [0.936, 0.3, 0.22, -6, 1],
  [0.064, 0.57, 0.23, 7, 0.65],
  [0.936, 0.52, 0.19, -8, 1],
  [0.2, 0.832, 0.34, -5, 1],
  [0.82, 0.815, 0.28, 9, 0.8],
];

function makePair([across, down, size, tilt, open], i) {
  const pair = document.createElement('div'),
    left = view.isSideways && i > 6 ? 0.64 : across; // on its side the last pair would lie under the buttons
  pair.style.cssText = [
    `left:${left * 100}%`,
    `top:${down * 100}%`,
    `--s:calc(min(118vw,64vh,720px)*${size})`,
    `--a:${tilt}deg`,
    `--open:${open}`,
    `--far:${(size * 22).toFixed(1)}`,
    // each opens, shuts and blinks at a time of its own
    `--in:${(0.25 + ((i * 5) % 8) * 0.13).toFixed(2)}s`,
    `--out:${((i * 3) % 8) * 25}ms`,
    `--every:${(3.1 + i * 0.77).toFixed(2)}s`,
  ].join(';');
  pair.innerHTML = '<span><i class="eye"><b></b></i><i class="eye two"><b></b></i></span>';
  return pair;
}

/** Opens or shuts them. Any other pack has none. */
export function showNineEyes(on) {
  const { nine } = elements,
    isNine = opening.pack.file === PACK;
  if (!isNine) return nine.replaceChildren();
  if (on && !nine.firstChild) nine.replaceChildren(...EYES.map(makePair));
  void nine.offsetWidth; // so that they start from shut
  nine.classList.toggle('on', on);
}

/** They look at this place on the screen. */
export function lookAt(x, y) {
  if (opening.pack?.file !== PACK) return;
  const { style } = elements.nine;
  style.setProperty('--lx', ((x / view.width) * 2 - 1).toFixed(2));
  style.setProperty('--ly', ((y / view.height) * 2 - 1).toFixed(2));
}
