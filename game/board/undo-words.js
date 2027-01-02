// What Undo took back or put back, for the line over the board.
import { counted } from '../lib/numbers.js';
import { CROSS, EMPTY, MAYBE, PEPPER } from '../rules/board-logic.js';

/** What one step back changes, in words. ev: [square, what it was before], st: the board as it is now. */
export function tookBack(ev, st) {
  const is = v => ev.every(([i]) => st[i] === v),
    was = v => ev.every(e => e[1] === v),
    k = ev.length;
  return ev.some(([i]) => st[i] === PEPPER)
    ? 'Took back Pepper.'
    : is(CROSS)
      ? `Took back ${counted(k, 'cross', 'crosses')}.`
      : is(MAYBE)
        ? `Took back ${counted(k, 'paw print')}.`
        : is(EMPTY) && was(CROSS)
          ? `Put back ${counted(k, 'cross', 'crosses')}.`
          : is(EMPTY) && was(MAYBE)
            ? `Put back ${counted(k, 'paw print')}.`
            : `Took back ${counted(k, 'square')}.`;
}
