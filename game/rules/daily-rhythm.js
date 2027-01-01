// The week's rhythm of the dailies from the server. In a file of its own, so the home screen can say what today brings before the puzzle is dealt.
import { dayNumber } from '../lib/dates.js';
const FIRST = dayNumber('2026-01-05'); // a Monday
/** Size and kind of clue of a day, by its number, with a tiny or a jumbo quilt now and then: [size, kind]. */
export const plan = d => {
  const i = d - FIRST;
  return i % 28 === 13
    ? [10, 2]
    : i % 28 === 0
      ? [6, 1]
      : [
          [7, 2],
          [7, 2],
          [8, 2],
          [7, 3],
          [8, 3],
          [9, 2],
          [9, 3],
        ][i % 7];
};
/** What a kind of clue is called. */
export const KINDS = ['', 'easy', 'easy', 'medium', 'hard'];
