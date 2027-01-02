// Does a row of levels look like a person played it?
import { relativeSpread } from '../../../game/lib/math.js';

/** Levels it takes to see a pace. */
export const LOOK_AT = 30;
/** Each level: { ms, n } with n the board's size. Returns why it does not look like a person, or null. */
export function pace(list) {
  if (list.length < LOOK_AT) return null;
  const perRow = list.map(v => v.ms / v.n).sort((a, b) => a - b);
  if (perRow[perRow.length >> 1] < 1200) return 'fast'; // half of them quicker than anybody reads a board
  if (relativeSpread(perRow) < 0.15) return 'even'; // people speed up and slow down
  return null;
}
