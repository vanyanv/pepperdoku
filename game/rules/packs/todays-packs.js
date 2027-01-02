// What is in a pack of today and how likely it is. Five packs or more, one ladder, one table of odds. Packs are opened by these numbers and worked out again by them
// for good, so none of them changes once it is out. Other odds would need letters of their own in the log, the way old-pack-list.js has them.
import { PACK_CONTENTS } from '../../data/pack-list.js';
import { packNumber } from './prices.js';
import { RUNG, RUNGS } from './rarity.js';

/** The chance of each rung for the fourth and the fifth card. The first three are always regular, and whatever is left over is a rare. */
export const FOURTH_CARD_ODDS = [0, 0, 0.13, 0.055, 0.02, 0.011, 0.007, 0.0018],
  FIFTH_CARD_ODDS = [0, 0, 0.24, 0.12, 0.05, 0.029, 0.018, 0.0049];
/** One pack in so many is golden: five cards from full art up, by these odds. */
export const GOLDEN_ONE_IN = 300,
  GOLDEN_ODDS = [0, 0, 0, 0.6, 0, 0.25, 0.12, 0.03];
/** One pack in so many has an outfit, as a sixth thing. */
export const OUTFIT_ONE_IN = 90;
/** A legendary comes at the latest with so many packs, of whatever kind. A pack that has none yet leaves it to the next one that does. For outfits see OUTFIT_WITHIN. */
export const LEGENDARY_WITHIN = 30;

const stocked = new WeakMap(); // list of pieces -> line -> what is in it
/** What is in a pack, by its line in PACK_CONTENTS: for each rung a list, with the family in every pack. outfits: every outfit there is. */
export function stockOf(list, line) {
  let all = stocked.get(list);
  if (!all) stocked.set(list, (all = []));
  if (all[line]) return all[line];
  const { pack, things } = PACK_CONTENTS[line],
    number = packNumber(pack),
    known = list.slice(0, things),
    byRung = RUNGS.map(() => []);
  for (const piece of known) if (piece.rung === RUNG.FAMILY || piece.pack === number) byRung[piece.rung].push(piece);
  return (all[line] = { byRung, outfits: known.filter(piece => piece.rung === RUNG.OUTFIT) });
}
/** The rung itself if the pack has something there, else the next one down, or else up. -1: the pack is empty. */
export const filledRung = ({ byRung }, rung) => {
  for (let r = rung; r >= 0; r--) if (byRung[r].length) return r;
  for (let r = rung; r < RUNG.OUTFIT; r++) if (byRung[r].length) return r;
  return -1;
};

/** The line a pack is opened by now. -1: it isn't sold. */
const newestLine = number => PACK_CONTENTS.findLastIndex(line => packNumber(line.pack) === number);
/** The line that a step of today opens. */
export const lineOfStep = step => parseInt(step[1], 36);
/** The number of the pack that a step of today opens, or -1. */
export const packOfTodaysStep = step => packNumber(PACK_CONTENTS[lineOfStep(step)]?.pack);
/** The step that opens a pack now. Empty when it isn't sold. */
export const openStep = (id, free) => {
  const line = newestLine(packNumber(id));
  return line < 0 ? '' : (free ? 'J' : 'j') + line.toString(36);
};
/** Can a step still be done? Old ones are only read. */
export const canStillBeDone = step => {
  if (step[0] === 'k') return step.length === 3;
  if (!/^j.$/i.test(step)) return false;
  const number = packOfTodaysStep(step);
  return number >= 0 && newestLine(number) === lineOfStep(step);
};

/** For the page with the odds: the chance of one or more of each rung in a pack, [{ rung, name, chance }], golden packs left out. number: the pack's. */
export function oddsOfPack(list, number) {
  const stock = stockOf(list, newestLine(number)),
    chances = RUNGS.map(() => 0),
    withRares = odds => [0, 1 - odds.reduce((a, b) => a + b, 0), ...odds.slice(2)];
  chances[RUNG.REGULAR] = 1;
  withRares(FOURTH_CARD_ODDS).forEach((p, a) =>
    withRares(FIFTH_CARD_ODDS).forEach((q, b) => {
      // both cards together, because two of a rung with a single card in it can't be: the second one is from the next rung down
      const fourth = filledRung(stock, a);
      let fifth = filledRung(stock, b);
      if (fifth === fourth && stock.byRung[fourth].length < 2) fifth = filledRung(stock, fourth - 1);
      for (const rung of new Set([fourth, fifth])) if (rung) chances[rung] += p * q;
    }),
  );
  return RUNGS.slice(0, RUNG.OUTFIT)
    .map((name, rung) => ({ rung, name, chance: chances[rung] }))
    .filter(row => row.chance > 1e-9);
}
