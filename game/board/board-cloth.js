// The fabric under the squares: the printed patches, the lines and the color of the crosses. Put on once per board, and again when the style changes.
import { cards } from '../state/collection/collection.js';
import { night } from '../ui/night-mode.js';
import { outfitWorn } from '../parts/pepper-pictures.js';
import { printed, tints } from './board-drawing.js';
import { sewn } from './board-inks.js';
import { choosePrints } from './board-prints.js';
import { artEl, boardEl, linesEl, playScreen } from './board-markup.js';
import { boardStyle, hasPatterns, isRush, view } from './board-state.js';

// The outlines of a cross, in hundredths of a square. STITCH lies on UNDER, its dark edge.
const THIN = '38 32 50 44 62 32 68 38 56 50 68 62 62 68 50 56 38 68 32 62 44 50 32 38',
  SHAPE = { a: THIN, b: THIN, d: '31 21 50 40 69 21 79 31 60 50 79 69 69 79 50 60 31 79 21 69 40 50 21 31' },
  STITCH =
    '28.43 36.64 26.73 32.53 28.43 28.43 32.53 26.73 36.64 28.43 50 41.8 63.36 28.43 67.47 26.73 71.57 28.43 73.27 32.53 71.57 36.64 58.2 50 71.57 63.36 73.27 67.47 71.57 71.57 67.47 73.27 63.36 71.57 50 58.2 36.64 71.57 32.53 73.27 28.43 71.57 26.73 67.47 28.43 63.36 41.8 50',
  UNDER =
    '25.11 39.96 22.03 32.53 25.11 25.11 32.53 22.03 39.96 25.11 50 35.15 60.04 25.11 67.47 22.03 74.89 25.11 77.97 32.53 74.89 39.96 64.85 50 74.89 60.04 77.97 67.47 74.89 74.89 67.47 77.97 60.04 74.89 50 64.85 39.96 74.89 32.53 77.97 25.11 74.89 22.03 67.47 25.11 60.04 35.15 50';

/** The cross of a square, as a picture for its background. k: the style, m: its color, o: how strong it is. Patches of a sewn board share one, on the others it has the color of the patch. */
const crossOf = (k, m, o) =>
  k === 'c'
    ? `linear-gradient(${(m += o < 1 ? '4d' : '')},${m})`
    : `url("data:image/svg+xml,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none">${(sewn(k)
          ? [
              [UNDER, night() ? '#0d0b10' : '#2a1524'],
              [STITCH, m],
            ]
          : [[SHAPE[k], m]]
        )
          .map(([d, c]) => `<path d="M${d}z" fill="${c}" fill-opacity="${o}"/>`)
          .join('')}</svg>`,
      )}")`;

/** The teal a sewn board lay on in version 1. */
const TEAL_ROOM = '#35a3b5';
let papered = '';

/** Patches and lines: once per board, and again when the style changes. */
export function putClothOn() {
  const k = boardStyle(),
    is = `${k}${hasPatterns()}${night()}${view.patches}`;
  if (papered === is) return;
  papered = is;
  const names = choosePrints(view.size, view.patches, k),
    pic = printed(view.size, view.patches, k, names, hasPatterns());
  playScreen.dataset.b = k;
  playScreen.classList.toggle('sewn', sewn(k));
  for (const [e, d] of [
    [artEl, pic.art],
    [linesEl, pic.lines],
  ]) {
    e.setAttribute('viewBox', pic.box);
    e.innerHTML = d;
  }
  // on the board, not on the page around it: the words and buttons there would all be styled anew
  const put = (v, t) => boardEl.style.setProperty(v, t);
  if (sewn(k)) {
    put('--Xs', crossOf(k, '#fff', 1));
    put('--Ys', crossOf(k, '#fff', 0.3));
  }
  names.forEach(([ink], p) => {
    const t = tints(k, ink);
    for (const v in t) put(`--${v}${p}`, t[v]);
    if (sewn(k)) {
      boardEl.style.removeProperty(`--X${p}`);
      boardEl.style.removeProperty(`--Y${p}`);
    } else {
      put(`--X${p}`, crossOf(k, t.mark, 1));
      put(`--Y${p}`, crossOf(k, t.mark, 0.3));
    }
  });
}

/** The color around the board: each way to play has its own. */
export const roomColor = () =>
  isRush() ? 'marigold' : { d: 'cobalt', l: 'cobalt', e: 'pink', h: 'k' }[view.game.mode] || ownInk();

/** The room around a level takes the color of the outfit. Without one, a sewn board lies on the teal it had in version 1. */
export const ownInk = () => (sewn(boardStyle()) && outfitWorn() === 'none' ? TEAL_ROOM : cards.ink || 'tomato');
