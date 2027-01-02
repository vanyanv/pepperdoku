// The week's rhythm of the dailies from the server. In a file of its own, so the home screen can say what today brings before the puzzle is dealt.
/** The day the rhythm starts from, as a day number: a Monday. */
const FIRST_DAY = Date.UTC(2026, 0, 5) / 864e5;
/** From Monday to Sunday: [size, kind of clue]. */
const WEEK = [
  [7, 2],
  [7, 2],
  [8, 2],
  [7, 3],
  [8, 3],
  [9, 2],
  [9, 3],
];
/** Once in four weeks each: a tiny quilt on a Monday, a jumbo one on a Sunday. */
const FOUR_WEEKS = 28,
  TINY = { on: 0, board: [6, 1] },
  JUMBO = { on: 13, board: [10, 2] };
/** Size and kind of clue of a day, by its day number: [size, kind]. */
export const plan = day => {
  const i = day - FIRST_DAY;
  if (i % FOUR_WEEKS === JUMBO.on) return JUMBO.board;
  if (i % FOUR_WEEKS === TINY.on) return TINY.board;
  return WEEK[i % 7];
};
/** What a kind of clue is called. */
export const KINDS = ['', 'easy', 'easy', 'medium', 'hard'];
