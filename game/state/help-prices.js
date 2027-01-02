// What help and wrong guesses cost on this board: points of a level, or time of the daily. So the price is on the button before it is pressed.
import { counted } from '../lib/numbers.js';
import { levelPoints, penalty } from '../rules/points.js';
import { RULES, inWords } from '../rules/modes.js';

export function createPrices(game) {
  const spentOn = ({ losses = 0, treats = 3, hints = 0, finds = 0 }) => ({
    misses: 3 * losses + 3 - treats,
    hints,
    finds,
  });
  /** What the open board has cost so far: { misses, hints, finds }. */
  const spent = () => spentOn(game.board);

  /** Does this level bring points? Only the first time, and only when the server saw it being opened. */
  function bringsPoints() {
    const { board, people } = game;
    return (
      !!people.api &&
      !!board.log &&
      board.mode === 'j' &&
      board.slot === 'j' &&
      board.id < game.levels.total() &&
      people.scores(board.id)
    );
  }
  /** Only the first time of a day counts, so playing it again is free. */
  const isTimed = day => game.people.api && !game.progress.daily[day];

  /** What was added to the clock of today's daily so far, in milliseconds. kept: that board as it was left. Without it, the open one. */
  function added(kept) {
    if (kept) return isTimed(kept.id) ? penalty(kept.id, spentOn(kept)) : 0;
    const { board } = game;
    if (board?.mode !== 'd') return 0;
    return board.won ? board.added : added(board);
  }

  /** What the next hint or find costs, in words: { short, long }, or null when it is free. what: 'hints' or 'finds' */
  function priceOf(what) {
    if (game.boards.isOver() || !RULES[game.board.mode].help) return null;
    if (what === 'hints' && game.help.isHintFree()) return null;
    const { mode, id } = game.board;
    const before = spent();
    const after = { ...before, [what]: before[what] + 1 };
    if (bringsPoints()) {
      const lost = levelPoints(id, before) - levelPoints(id, after);
      if (!lost) return null;
      const words = counted(lost, 'point');
      return { short: `−${words}`, long: `costs ${words}` };
    }
    if (mode === 'd' && isTimed(id)) {
      const ms = penalty(id, after) - penalty(id, before);
      return { short: `adds ${inWords(ms, true)}`, long: `adds ${inWords(ms)}` };
    }
    return null; // nothing is counted here
  }

  return { spent, added, priceOf };
}
