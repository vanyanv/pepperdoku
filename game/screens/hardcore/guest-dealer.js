// Hardcore without an account: the same run, dealt and kept on this device only, and not on the list.
// It answers the three calls the way the server does (site/server/hardcore/), so the rest of Hardcore can't tell the two apart.
import { answerColumn } from '../../rules/board-logic.js';
import { solve } from '../../rules/board-solver.js';
import { hardcoreWeek, hardcoreWeekEnd } from '../../rules/calendar.js';
import { byRun, step } from '../../rules/hardcore-ladder.js';
import { E } from '../../state/game.js';

const LOAD_MS = 100; // before the clock of a board starts

/** Hardcore in the saved game: { run, week, ever, ... }. */
const saved = () => E.S.hard;

/** The board after so many cleared ones. */
const dealBoard = cleared => E.quilt({ ...step(cleared), seed: 'hard' + Math.random() });

let dealtAhead = null; // { cleared, board }: the next board as a promise, made while the player looks at the last one
function dealAhead(cleared) {
  const board = dealBoard(cleared);
  dealtAhead = { cleared, board };
  board.catch(() => {
    dealtAhead = null;
  });
}

/** How it stands, in the words of the server. */
function standing() {
  const { run, week, ever } = saved(),
    thisWeek = hardcoreWeek();
  return {
    week: week.no === thisWeek && week.boards ? week : null,
    ever: ever.boards ? ever : null,
    ends: hardcoreWeekEnd(thisWeek),
    run: run.id
      ? {
          id: run.id,
          boards: run.boards,
          ms: run.ms,
          n: step(run.boards).n,
          ...(run.r && { r: run.r, left: run.start - Date.now(), have: run.trail.length, trail: run.trail }),
        }
      : null,
  };
}

/** A run ends with its week. */
function endOldRun() {
  const { run } = saved();
  if (run.id && run.no !== hardcoreWeek()) saved().run = {};
}

/** A board is cleared: the run grows, and may be the best one now. */
function countBoard(run) {
  const hardcore = saved();
  Object.assign(run, { boards: run.boards + 1, ms: run.ms + run.trail.at(-1)[0], r: '', trail: [] });
  const result = { boards: run.boards, ms: run.ms };
  if (hardcore.week.no !== hardcoreWeek() || byRun(result, hardcore.week) < 0)
    hardcore.week = { ...result, no: hardcoreWeek() };
  if (!hardcore.ever.boards || byRun(result, hardcore.ever) < 0) hardcore.ever = result;
  dealAhead(run.boards);
}

export const guestDealer = {
  /** How it stands. */
  async look() {
    endOldRun();
    return standing();
  },

  /** The next board, and the start of its clock. startOver: in a new run, also when there is one. */
  async go(startOver) {
    endOldRun();
    const hardcore = saved();
    if (startOver || !hardcore.run.id)
      hardcore.run = { id: 'own' + Date.now().toString(36), no: hardcoreWeek(), boards: 0, ms: 0, trail: [] };
    const { run } = hardcore;
    if (!run.r) {
      const board = await (dealtAhead?.cleared === run.boards ? dealtAhead.board : dealBoard(run.boards));
      dealtAhead = null;
      if (saved().run !== run) return standing();
      Object.assign(run, { r: board.r, start: Date.now() + LOAD_MS, trail: [] });
    }
    E.save();
    return standing();
  },

  /** Guesses, each [ms, square]. at: which board of the run. from: how many guesses came before these. */
  async guess({ run: id, at, from, moves }) {
    endOldRun();
    const { run } = saved();
    if (run.id !== id || run.boards !== at || !run.r) return standing();
    const { n: size } = step(at),
      solution = solve(size, run.r);
    for (const [ms, square] of moves.slice(run.trail.length - from)) {
      const isRight = answerColumn(solution, Math.floor(square / size)) === square % size;
      run.trail.push([ms, square, isRight]);
      if (!isRight) {
        saved().run = {};
        E.save();
        return standing();
      }
    }
    if (run.trail.length === size) countBoard(run);
    E.save();
    return standing();
  },
};
