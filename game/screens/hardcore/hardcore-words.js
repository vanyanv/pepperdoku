// What Hardcore says about runs, and what it shares of them.
import { counted, plural } from '../../lib/numbers.js';
import { formatClock } from '../../lib/dates.js';
import { signed } from '../../board/after-board.js';
import { pictureOnDemand } from '../../parts/mode-pieces.js';

/** "3 boards in 4:05". Whole seconds that have passed, like the clock on the board: rounded, a run was a second longer between two boards than on them. */
export const runInWords = ({ boards, ms }) => `${counted(boards, 'board')} in ${formatClock(ms)}`;

/** When the week ends, in the time of whoever reads it: "Sunday, midnight". */
export function weekEndInWords(ends) {
  const end = new Date(ends),
    weekday = new Date(ends - 1).toLocaleDateString('en-US', { weekday: 'long' }),
    isMidnight = !end.getHours() && !end.getMinutes();
  return `${weekday}, ${isMidnight ? 'midnight' : end.toLocaleTimeString('en-US', { hour: 'numeric' })}`;
}

/**
 * How far a run came, to share: the number and the time, never a board.
 * @param {number} boards how many were cleared
 * @param {boolean} isBest whether it is the best run of this week. Nobody boasts of a single board
 * @returns {{ picture: () => object, send: (ms: number) => void }} ms: how long the run took
 */
export function shareOfRun(boards, isBest) {
  const boasts = isBest && boards > 1;
  const picture = pictureOnDemand(() => ({
    ink: 'leaf',
    big: String(boards),
    title: `${plural(boards, 'Board')} on one life`,
    by: signed(boasts ? 'my best Hardcore run this week' : 'Hardcore'),
  }));
  const send = ms =>
    picture().send(
      `PepperDoku Hardcore: ${counted(boards, 'board')} on one life in ${formatClock(ms)}${boasts ? ', my best this week' : ''}. Can you get further?`,
      `hardcore#${boards}`,
    );
  return { picture, send };
}
