// What packs cost today, what they bring, and what treats and stars buy.
import { PACK_CONTENTS, PACK_LIST } from '../../data/pack-list.js';
import { DAY_MS, utcDay } from '../../lib/dates.js';
import { FREE_PACKS_END, MORE_FREE_PACKS_END } from '../calendar.js';
import { FIRST_OUTFIT_KIND, isOutfitKind } from './rarity.js';

/** What every pack costs in treats, and the stars it brings. */
export const PACK_PRICE = 15,
  PACK_STARS = 1;
/** Every pack there ever was, and the family, by number: { id, price, stars, open }. open: sold today. What an old pack cost is in old-pack-list.js. */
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

/**
 * Presents of free packs: every account made before `end` has so many. An account's packs are always the sum of all of them, and the log tells how many are
 * opened, so nothing is ever handed out and nobody can get one twice. A new present is a new line. The old ones stay.
 */
const PRESENTS = [
  { end: FREE_PACKS_END, packs: 10 },
  { end: MORE_FREE_PACKS_END, packs: 10 },
  { end: MORE_FREE_PACKS_END, packs: 5 }, // with Far From Dinner, until the same moment: whoever joins reads one number and one day
];
/** More than this nobody has. */
export const MOST_FREE_PACKS = PRESENTS.reduce((sum, { packs }) => sum + packs, 0);
/** The free packs of an account, opened or not. at: when the account was made. */
export const freePacks = at =>
  PRESENTS.reduce((sum, { end, packs }) => sum + (Number.isFinite(at) && at < end ? packs : 0), 0);
/** What an account made now would get, { packs, lastDay }, or null. lastDay: as in lib/dates.js, by the clock in California. */
export function presentForJoining(now = Date.now()) {
  const packs = freePacks(now),
    ends = PRESENTS.map(({ end }) => end).filter(end => now < end);
  return packs ? { packs, lastDay: utcDay(Math.min(...ends) - DAY_MS) } : null;
}
