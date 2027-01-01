// The puzzle of a day. It is made here when somebody first asks for it, so nobody can read it ahead of time.
import { dailyPlace } from '../../../game/rules/calendar.js';
import { plan } from '../../../game/rules/daily-rhythm.js';
import { newBoard } from '../lib/new-board.js';
import { numberOfDay } from '../lib/iso-time.js';

/** The answer of a day from before the server dealt the puzzles: they came from a list that starts again at its end. */
export const answer = (list, day) => list[dailyPlace(day, list.length)];

export function createPuzzles({ sql }) {
  const puzzles = new Map(); // a day's puzzle never changes, so each is read once
  const puzzleOf = async day => {
    if (!puzzles.has(day)) {
      const [p] = await sql`select n, r, s, t from dailies where day = ${day}::date`;
      if (!p) return null;
      if (puzzles.size > 20) puzzles.clear();
      puzzles.set(day, p);
    }
    return puzzles.get(day);
  };
  /** The same, and makes it if need be. */
  async function puzzle(day) {
    const had = await puzzleOf(day);
    if (had) return had;
    const [n, tier] = plan(numberOfDay(day));
    const p = newBoard({ n, tier, goes: 40 });
    await sql`insert into dailies (day, n, r, s, t) values (${day}::date, ${p.n}, ${p.r}, ${String(p.s)}, ${p.t}) on conflict do nothing`;
    return puzzleOf(day); // two first requests: one of them won
  }
  return { puzzleOf, puzzle };
}
