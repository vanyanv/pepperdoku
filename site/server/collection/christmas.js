// Packs and chests from Christmas, which are only there for a while.
import { CARDS } from '../../../game/rules/old-chests.js';
import { OLD_PACKS, oldPackOf } from '../../../game/rules/packs/old-pack-list.js';

/** From this day on, no more Christmas chests arrive, not even ones opened in time without a connection. */
export const SEALED = '2027-01-20';
/** Is it the time of the year when packs from Christmas may still arrive? It begins on December 1. day: 2026-12-24. */
export const inChristmasSeason = day => day.slice(5) >= '12-01' || day.slice(5) < SEALED.slice(5);
/** Does this step of a chest log hold something from Christmas? */
export const isFestiveChest = s => s === 'x' || (s[0] === 'm' && CARDS[parseInt(s.slice(1), 36)]?.ed === 'x');
/** The same for the log of the packs. */
export const isFestivePack = s => s.length === 1 && !!OLD_PACKS[oldPackOf(s)]?.season;
/** The place of the last step that is one, counted from 1. 0 when there is none. */
export function lastPlace(steps, is) {
  for (let i = steps.length; i > 0; i--) if (is(steps[i - 1])) return i;
  return 0;
}
