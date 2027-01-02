// Small words, times and colors of 1v1. Nothing here changes anything.
import { HOUR_MS } from '../../lib/dates.js';
import { counted } from '../../lib/numbers.js';
import { clock } from '../../rules/points.js';
import { worn } from '../../ui/screens.js';

/** What a board's `tier` is called. */
export const DIFFICULTY = { 2: 'Easy', 3: 'Medium', 4: 'Hard' };

/** "8 by 8, Medium" */
export const boardInWords = (size, tier) => `${size} by ${size}, ${DIFFICULTY[tier]}`;

/** A race's time, to the nearest second: "1:42". The clock on the board cuts off instead, so the two can be a second apart. */
export const raceTime = ms => clock(Math.max(0, Math.round(ms / 1000)) * 1000);

/** How long a run still waits: "3 days to go". */
export function timeToGo(ms) {
  const hours = Math.max(1, Math.ceil(ms / HOUR_MS));
  return `${hours > 24 ? counted(Math.ceil(hours / 24), 'day') : counted(hours, 'hour')} to go`;
}

/** By how much a round was won, in milliseconds. 0 when one of the two never finished. */
export const roundGap = round => (round?.me && round?.them ? Math.abs(round.me - round.them) : 0);

/** The same for a sentence: "a whisker", "12 seconds", "2:05 minutes". */
export function gapInWords(ms) {
  if (ms < 1000) return 'a whisker';
  return ms < 99500 ? counted(Math.round(ms / 1000), 'second') : `${raceTime(ms)} minutes`;
}

/** What a friend's Pepper wears. */
export const outfitOf = friend => friend?.wear || 'none';

/** The color behind the other Pepper: another one when both wear the same. */
export const inkOf = friend => (worn() === outfitOf(friend) ? 'cobalt' : 'leaf');

/** How the races with a friend stand so far: " You lead 3 to 1." */
export function recordInWords({ won, lost }) {
  if (!won && !lost) return ' Your first 1v1.';
  if (won === lost) return ` ${won} all.`;
  return won > lost ? ` You lead ${won} to ${lost}.` : ` They lead ${lost} to ${won}.`;
}

/** Can this friend be raced now, in one way or the other? Not while they are on a board for us, or while our last run still waits for them. */
export const canRace = friend => friend.theirs || (!friend.racing && (friend.awake || !friend.mine));
