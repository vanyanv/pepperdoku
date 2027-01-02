// What the board on the screen is, for every file in this folder. One object, so that there is one place to look.
//
// view.game is not the same as E.G: it stays on the finished board while the engine has already moved on to the next one. That is why so much here asks
// isOver(), and why an answer that comes late compares the two.
import { PEPPER } from '../rules/board-logic.js';
import { E } from '../state/game.js';
import { LOOKS } from './board-inks.js';

/** The board on the screen: what every file in board/ reads and writes. */
export const view = {
  /** The game that is drawn, one of the engine's (see state/open-board.js), or null */
  game: null,
  /** Squares in a row */
  size: 0,
  /** Number of the patch each square belongs to */
  patches: [],
  /** The elements of the squares */
  cells: [],
  /** The class each square has now, so an unchanged one is never touched */
  shown: [],
  /** Where the board lies on the page: see measure() */
  place: { x: 0, y: 0, w: 1 },
  /** What a tap does: 'cross', 'maybe' or 'pepper' */
  tool: 'cross',
  /** The square the arrow keys are on */
  cursor: 0,
  /** The last thing that happened was a wrong guess, which Undo can't take back */
  slipped: false,
  /** No finger counts before this moment: the next board of a rush comes by itself */
  readyAt: 0,
  /** The finger on the board: see board-touch.js */
  hand: null,
  /** When a finger was last on the board. Clicks right after it are the browser's own */
  touchedAt: -1e4,
  /** The kind of board that is being laid out before anybody opened it: see layOut() */
  laying: '',
};

/** Nothing can be done on this board any more. */
export const isOver = () => !view.game || view.game !== E.G || !!view.game.won || !!view.game.lost;
/** Nothing can be done right now: it is over, or Pepper sits in the yarn for a while. */
export const isLocked = () => isOver() || E.stuck() > 0;
/** Is this a board of a rush? */
export const isRush = () => !!E.R || view.laying === 'x';
/** Is this a race against somebody? */
export const isDuel = () => view.game?.mode === 'v';
/** Is this a hardcore run? */
export const isHardcore = () => view.game?.mode === 'h';

/** Row and column of a square, counted from 0. */
export const rowAt = i => (i / view.size) | 0;
/** The column of square i, from 0. */
export const columnAt = i => i % view.size;
/** "Row 3, column 4" */
export const squareName = i => `Row ${rowAt(i) + 1}, column ${columnAt(i) + 1}`;
/** Every square that `test` is true for. */
export const squaresWhere = test => [...Array(view.size * view.size).keys()].filter(test);
/** The first square with a Pepper in it. */
export const firstFound = () => squaresWhere(k => view.game.st[k] === PEPPER)[0];

/** The player's board style. */
export const boardStyle = () => (LOOKS.some(l => l[0] === E.S.set.look) ? E.S.set.look : 'q');
/** Are there patterns on the colors? The switch is new in 2.0: they are on for everybody until they are switched off. */
export const hasPatterns = () => E.S.plain !== true;
