// Boards that somebody else keeps the clock of: a round of a 1v1, and a board of a hardcore run.
// duel.js and hardcore.js talk to the server, and know the rest.
import { localDay } from '../lib/dates.js';
import { solve } from '../rules/board-solver.js';
import { stuckAfter } from '../rules/modes.js';

const RIGHT = '2'; // in the text of a kept board: a found Pepper,
const WRONG = '3'; // a cross where a guess was wrong,
const NOTHING = '0'; // and an empty square
const now = () => performance.now();

export function createMatches(game) {
  const { isRace } = game.boards;

  /** How long nobody may guess after a wrong one, in milliseconds. Only in a 1v1. */
  const stuckTime = () => (isRace() ? Math.max(0, game.board.stuck - now()) : 0);
  /** How many wrong guesses this board has seen. */
  const slips = () => (game.board ? game.board.bad.reduce((sum, wrong) => sum + wrong, 0) : 0);

  /** Puts guesses already made on the squares of a board. trail: [ms, square, right?] */
  function withTrail(squares, trail) {
    for (const [, square, isRight] of trail) squares[square] = isRight ? RIGHT : WRONG;
    return squares.join('');
  }

  /** One round of a 1v1. tier: how hard its board is. zero: when it started, on this page's clock. trail: guesses already made, after a reload. */
  function startRound({ n, r, tier = 3, round, zero, trail = [] }) {
    if (!game.boards.settle()) return false;
    const st = withTrail(Array(n * n).fill(NOTHING), trail);
    const wait = stuckAfter(
      trail.map(guess => guess[2]),
      tier,
    );
    game.loading.moveOn();
    const stuck = wait && zero + trail.at(-1)[0] + wait;
    game.boards.start('v', round, { n, r, s: solve(n, r), t: tier }, { st, log: null, zero, stuck });
    return !!game.board;
  }

  /**
   * A board of a hardcore run. id: the run and how many boards it has cleared, "3f…9.4". zero: when its clock began, on this page's clock.
   * trail: the guesses the server knows of. The crosses are kept on this device.
   */
  function startHardcore({ id, n, r, zero, trail = [] }) {
    if (!game.boards.settle()) return false;
    const board = { n, r, s: solve(n, r) };
    const old = game.boards.keptIn('h', id, board);
    const squares = old
      ? [...old.st].map(digit => (digit === RIGHT || digit === WRONG ? NOTHING : digit))
      : Array(n * n).fill(NOTHING);
    game.loading.moveOn();
    return game.boards.start('h', id, board, {
      ...(old && { hist: old.hist, tool: old.tool }),
      st: withTrail(squares, trail),
      log: null,
      treats: trail.some(guess => !guess[2]) ? 0 : 1,
      zero,
    });
  }

  /** The two clocks are matched again with every answer. A quicker answer is a better match, so the start only ever moves back. */
  function matchClock(zero) {
    const { board } = game;
    if (!isRace() || board.won || zero >= board.zero) return;
    if (board.stuck) board.stuck -= board.zero - zero;
    board.zero = zero;
  }

  /** A race that was won pays, and so does a cleared hardcore board, inside what boards pay a day. */
  function prize(what = 'race') {
    const treats = game.ending.pay(what, 1, localDay());
    game.people.changed();
    game.save.writeSoon();
    return treats;
  }

  return { stuckTime, slips, startRound, startHardcore, matchClock, prize };
}
