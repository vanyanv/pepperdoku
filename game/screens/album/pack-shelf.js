// The packs of the album on one screen, and what else the album of the player and that of a friend share.
import { packOnShelf } from '../../art.js';
import { CARDS_BY_PACK } from '../../parts/card/card-lists.js';
import { ALBUM_PAGES, PACK_LOOKS } from '../../rules/piece-catalog.js';
import { inkColor } from '../../ui/app-element.js';
import { pepperInPose, poseAddress } from '../../parts/pepper-pictures.js';

/** Stands for a pack: the cards that were won by playing. It comes after the last pack. */
export const EARNED = CARDS_BY_PACK.length;

/** A pack's name and color, and those of what was earned. */
export const packName = pack => (pack === EARNED ? 'Earned' : PACK_LOOKS[pack].name);
export const packInk = pack => (pack === EARNED ? 'paper' : PACK_LOOKS[pack].ink);
/** The numbers of what stands on the shelf: the newest pack on top, what was earned at the end. */
export const shelfOrder = hasEarned => (hasEarned ? [...ALBUM_PAGES, EARNED] : ALBUM_PAGES);

const packButton = ({ pack, says, share }) => {
  const picture = pack === EARNED ? poseAddress('party') : packOnShelf(PACK_LOOKS[pack].file);
  return `<button data-pack="${pack}" style="--c:${inkColor(packInk(pack))}"><img decoding="async" src="${picture}" alt=""><b>${packName(pack)}</b><small>${says}</small><i class="pg-bar"><i style="width:${Math.round(share * 100)}%"></i></i></button>`;
};
/** rows: [{ pack, says, share }]. share: how much of it is there, 0 to 1 */
export const packShelf = rows =>
  `<div class="pg-shelf${rows.length % 2 ? '' : ' even'}">${rows.map(packButton).join('')}</div>`;

/** Instead of cards: one large word and Pepper. pose: as for pepperInPose() in parts/pepper-pictures.js */
export const emptyPage = (word, pose) =>
  `<div class="nothing"><span class="fit"><span>${word}</span></span>${pepperInPose(...pose)}</div>`;
export const EMPTY_POSE = ['box', 100, 0],
  ALL_FOUND_POSE = ['party', 84, 2];

/** The orders of the cards: [id, what its button says]. */
export const ORDERS = [
  ['new', 'All'],
  ['rare', 'Rarest'],
  ['pack', 'Packs'],
];
export const orderButtons = (orders, open) =>
  `<div class="seg sorts" role="group" aria-label="Order">${orders.map(([id, words]) => `<button data-k="${id}" aria-pressed="${id === open}">${words}</button>`).join('')}</div>`;

/** The frame of a page of cards: what lies above it, and the page on its color. */
export const pageBox = (ink, page, above = '') =>
  `<div class="pg-box">${above}<div class="pg" style="--c:${inkColor(ink)}">${page}</div></div>`;
