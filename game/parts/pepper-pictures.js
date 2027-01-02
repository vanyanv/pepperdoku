// Pepper's pictures as HTML: in what she wears, or in one of her poses.
import { outfitPicture, posePicture } from '../art.js';
import { cards } from '../state/collection/collection.js';
import { app } from '../ui/app-element.js';
import { dressHome } from '../ui/home-slot.js';

/** The id of the outfit she wears, 'none' without one. */
export const outfitWorn = () => cards.wear || 'none';
/** The address of a pose: curl, sit, sit2, run, run2, party, yarn, wave, box, mail, puzzled, shy. */
export const poseAddress = pose => posePicture(pose);
/** The address of her in an outfit: the big picture. */
export const outfitAddress = (id = outfitWorn()) => outfitPicture(id);
/** And of her head, for lists, the calendar and the board. */
export const headAddress = (id = outfitWorn()) => outfitPicture(id, 'h');

/** After she changed clothes: her head on the board and the calendar, and the posters on home. */
export const pepperChangedClothes = () => {
  app.style.setProperty('--hd', `url("${new URL(headAddress(), document.baseURI).href}")`);
  dressHome();
};

/** Pepper in an outfit. Her eyes are in the same place in every picture. className: more classes */
export const pepperInOutfit = (id = outfitWorn(), className = '') => {
  const shutEyes = id === 'none' ? `<img class="shut" src="${outfitPicture('none2')}" alt="">` : '';
  return `<span class="pep ${className}" data-pep><img src="${outfitAddress(id)}" alt="">${shutEyes}</span>`;
};
/** A picture at a place of its own. ratio: '1000/1093'. width, left and bottom: CSS lengths */
export const placedPicture = (address, ratio, width, left, bottom) =>
  `<span class="cat" style="--w:${width};--a:${ratio};--l:${left};--b:${bottom}"><img src="${address}" alt=""></span>`;
/** A pose at the top of a page. width in cqw, y: how far down, x: where across, in percent */
export const pepperInPose = (pose, width, y, x = 50) =>
  `<img class="who" src="${poseAddress(pose)}" alt="" style="--w:${width};--y:${y};--x:${x}%">`;
/** The picture at the top of a page: her in what she wears, or in a pose (see pepperInPose) while she wears nothing. */
export const pepperOnTop = (...pose) =>
  outfitWorn() === 'none'
    ? pepperInPose(...pose)
    : `<span class="pep hat" data-pep><img src="${outfitAddress()}" alt=""></span>`;

/* ---------- on the poster after a board, see end-poster.js ---------- */
/** What the number on such a poster needs at the top: a sixth of the picture. On a short phone she is smaller for it, on a tall one there is room for both. */
const UNDER_THE_NUMBER = '(100cqh - var(--slab) - var(--lift,0px))*.84 - var(--st) - 8px';

const partyPose = () =>
  placedPicture(
    poseAddress('party'),
    '1000/1093',
    `min(132cqw,66cqh - var(--lift,0px),${UNDER_THE_NUMBER})`,
    'calc(50cqw - var(--w)*.447)',
    'calc(var(--slab) + var(--lift,0px) - var(--w)*.09)',
  );
/** She cheers. up: px she stands higher in an outfit */
export function pepperCheering(up = 52) {
  if (outfitWorn() === 'none') return partyPose();
  const width = `min(205cqw,104cqh - var(--lift,0px)*1.6,(${UNDER_THE_NUMBER} - ${up}px)/.6)`,
    bottom = `calc(var(--slab) + var(--lift,0px) + ${up}px - var(--w)*.5)`;
  return `<span class="cat" style="--w:100%;--a:auto;--l:0;--b:0;height:100%"><span class="pep" style="--w:${width};--b:${bottom}"><img src="${outfitAddress()}" alt=""></span></span>`;
}
/** How high the number stands over her: `numb` of endPoster(). */
export const ABOVE_CHEERING = `calc(var(--slab) + var(--lift,0px) + min(118cqw,60cqh - var(--lift,0px),${UNDER_THE_NUMBER}))`;
