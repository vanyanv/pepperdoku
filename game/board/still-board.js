// A board that only lies there to look at, as a picture in this player's own style.
import { E } from '../state/game.js';
import { LOOKS } from './board-inks.js';
import { choosePrints, patchesOf } from './board-prints.js';
import { printed } from './board-drawing.js';

/** The style this player picked, or the usual one. */
export const pickedLook = () => (LOOKS.some(([id]) => id === E.S.set.look) ? E.S.set.look : 'q');

/**
 * @param {number} size squares in a row
 * @param {string} regions a letter for every square, the same letter for the same color
 * @param {string} prefix its own names for the prints, because the real board has them too. Another one for each picture on a page.
 */
export function stillBoard(size, regions, prefix) {
  const look = pickedLook(),
    patches = patchesOf(regions),
    picture = printed(size, patches, look, choosePrints(size, patches, look), E.S.plain !== true),
    art = picture.art.replace(/(id="|url\(#)t/g, `$1${prefix}t`);
  return `<svg viewBox="${picture.box}" aria-hidden="true">${art}${picture.lines}</svg>`;
}
