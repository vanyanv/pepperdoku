// The facts of a puzzle board, for everybody: the game, the server, the level tools and the tests.
//
// Board: n x n squares, numbered row by row. r[i] is the patch letter ('a', 'b', ...) of square i.
// Rules: one Pepper per row, column and patch; no two Peppers touch, even diagonally.
// Answer: text, one character per row: the column of that row's Pepper as 0-9, then a for column 10.

/** What a square of a board in play holds. MAYBE is a note to yourself and is never checked. These numbers are in saved games. */
export const EMPTY = 0;
export const CROSS = 1;
export const PEPPER = 2;
export const MAYBE = 4;

/** Row and column of a square, counted from 0. */
export const rowOf = (n, square) => Math.floor(square / n);
export const columnOf = (n, square) => square % n;

/** The column of the Pepper in a row, read from an answer. */
export const answerColumn = (answer, row) => parseInt(answer[row], 36);
/** Columns, one per row, as an answer's text. */
export const answerText = columns => Array.from(columns, c => c.toString(36)).join('');
/** Is a Pepper napping in this square? */
export const isHome = (answer, n, square) => answerColumn(answer, rowOf(n, square)) === columnOf(n, square);

/** Do two squares touch, at a side or a corner? A square touches itself. */
export const touches = (n, a, b) =>
  Math.abs(rowOf(n, a) - rowOf(n, b)) <= 1 && Math.abs(columnOf(n, a) - columnOf(n, b)) <= 1;
/** Would a Pepper in square a keep one out of square b? patches: the patch of every square, as text or as numbers. */
export const rulesOut = (n, patches, a, b) =>
  a % n === b % n || rowOf(n, a) === rowOf(n, b) || patches[a] === patches[b] || touches(n, a, b);

/** The patch letters as numbers from 0, which the solver counts with. */
export const patchNumbers = letters => Uint8Array.from(letters, letter => letter.charCodeAt(0) - 97);

/* ---------- temporary: everything that used to be in this file, until all of its users import from the right one ---------- */
export { answerColumn as colOf };
export { seededRandom as rng } from './seeded-random.js';
export { countSolutions, solve } from './board-solver.js';
export { TECHNIQUES, grade } from './board-rating.js';
export { applyStep, nextStep } from './board-hints.js';
export { generate } from './board-generator.js';
