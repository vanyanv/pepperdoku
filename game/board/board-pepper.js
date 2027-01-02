// Pepper over the board: what she wears, how she reacts, and the pictures of her that must be there before they are needed.
import {
  outfitWorn,
  poseAddress,
  outfitAddress,
  pepperChangedClothes,
  pepperInOutfit,
} from '../parts/pepper-pictures.js';
import { moves } from '../ui/motion-slot.js';
import { calm } from '../ui/display-mode.js';
import { pepperEl, playScreen } from './board-markup.js';

let wearing = '';

const kept = new Map(); // holding on to them keeps them decoded

/** Fetches and decodes a picture before it is needed. */
export const loadEarly = src => {
  if (kept.has(src)) return;
  const i = new Image();
  i.decoding = 'async';
  i.src = src;
  kept.set(src, i);
  i.decode?.().catch(() => {
    kept.delete(src);
  });
};

/** The picture on the poster after a win. */
export const winnerPicture = () => (outfitWorn() === 'none' ? poseAddress('party') : outfitAddress());

const TALL = new Set(['witch', 'pirate', 'cowgirl', 'frostqueen', 'raincoat', 'mermaid']); // wide hats: the words move over

/** Puts Pepper over the board in what she wears now. */
export function dressPepper() {
  const w = outfitWorn();
  if (wearing === w && pepperEl.firstChild) return;
  wearing = w;
  pepperChangedClothes();
  pepperEl.innerHTML = pepperInOutfit();
  playScreen.classList.toggle('wide', TALL.has(w));
}

/** She jumps ('hop') or ducks ('duck'). With motion/ on she does it better by herself. */
export const movePepper = k => {
  const e = pepperEl.firstChild;
  if (moves.on || calm.matches || !e?.animate) return;
  const y = k === 'duck' ? ['0', '14%', '14%', '0'] : ['0', '-5%', '-6%', '0'];
  e.animate(
    y.map(v => ({ transform: `translateY(${v})` })),
    { duration: k === 'duck' ? 900 : 300, easing: k === 'duck' ? 'steps(6)' : 'steps(4)' },
  );
};
