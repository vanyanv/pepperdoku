// What packs cost today, what they bring, and what treats and stars buy.
import { PACK_CONTENTS, PACK_LIST } from '../../data/pack-list.js';
import { FIRST_OUTFIT_KIND, isOutfitKind } from './rarity.js';

/** What every pack costs in treats, and the stars it brings. */
export const PACK_PRICE = 15,
  PACK_STARS = 1;
/** Every pack there ever was, and the family, by number: { id, price, stars, open }. open: sold today. What an old pack cost is in old-packs.js. */
export const PACKS = PACK_LIST.map(({ id }) => ({
  id,
  price: PACK_PRICE,
  stars: PACK_STARS,
  open: PACK_CONTENTS.some(line => line.pack === id),
}));
/** The number of a pack, by its id. -1: there is none. */
export const packNumber = id => PACK_LIST.findIndex(pack => pack.id === id);
/** The "pack" that stands for the family. */
export const FAMILY_PACK = packNumber('family');

/** Stars to choose a card, by rung, and an outfit, by kind from the regular ones up. */
export const CARD_STARS = [5, 10, 20, 25, 40, 50, 75, 150],
  OUTFIT_STARS = [30, 50, 75, 100, 150, 150];
/** What a thing costs in stars. 0: it can't be chosen. */
export const starsFor = piece =>
  isOutfitKind(piece.kind) ? OUTFIT_STARS[piece.kind - FIRST_OUTFIT_KIND] : CARD_STARS[piece.rung] || 0;
/** Treats a repeat gives back, by rung. All of a pack together never give back more than it cost. */
export const REPEAT_TREATS = [1, 2, 4, 4, 8, 10, 15, 15, 15];

export const FREE_PACKS = 10;
/** Everyone with an account by the end of January 1, 2027 in California gets ten free packs. The time is when the next day begins there. */
export const FREE_PACKS_UNTIL = Date.UTC(2027, 0, 2, 8);
/** at: when the account was made. */
export const freePacks = at => (Number.isFinite(at) && at < FREE_PACKS_UNTIL ? FREE_PACKS : 0);
