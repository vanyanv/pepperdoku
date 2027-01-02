// A daily that is being played: when it was opened here, and every guess with the moment it came in.
import { MOVES_MOST } from '../../../game/rules/limits.js';
import { Refuse, badRun, busy } from '../lib/errors.js';
import { CLOCK_SLACK, isSameMove } from './judge.js';

export function dailyRuns({ sql, now }) {
  const runOf = async (pid, day) =>
    (
      await sql`select extract(epoch from at)::float8 * 1000 as at, turn, trail from runs where pid = ${pid} and day = ${day}::date`
    )[0];
  /** Adds moves to a run's trail. What has arrived can't be changed or taken back. may: a promise that has to come true before anything is written. was: the run with its whole trail, when it has just been read. */
  async function follow(pid, day, from, moves, { may, was } = {}) {
    for (let tries = 0; tries < 4; tries++) {
      const [[run]] =
        !tries && was
          ? [
              [
                {
                  ...was,
                  have: was.trail.length,
                  last: was.trail.at(-1),
                  part: was.trail.slice(from, from + moves.length),
                },
              ],
            ]
          : await Promise.all([
              sql`select extract(epoch from at)::float8 * 1000 as at, turn, jsonb_array_length(trail) as have, trail->-1 as last, (select coalesce(jsonb_agg(e order by i), '[]') from jsonb_array_elements(trail) with ordinality x(e, i) where i > ${from}::int and i <= ${from + moves.length}::int) as part from runs where pid = ${pid} and day = ${day}::date`,
              may,
            ]); // only what is needed: a whole trail is long, and the database gives away only so much
      if (!run) throw new Refuse('not started');
      const { have, part } = run;
      if (from > have) return run;
      const more = moves.slice(have - from);
      if (!part.every((e, i) => isSameMove(moves[i], e))) throw new Refuse('changed');
      if (!more.length) return run;
      if (have + more.length > MOVES_MOST) throw badRun();
      let last = run.last?.[0] ?? 0;
      for (const e of more) {
        if (e[0] < last || e[0] > now() - run.at + CLOCK_SLACK) throw new Refuse('clock');
        last = e[0];
      }
      const add = more.map(([t, k, c]) => [t, k, c ?? null, now()]);
      if (
        (
          await sql`update runs set trail = trail || ${JSON.stringify(add)}::jsonb where pid = ${pid} and day = ${day}::date and jsonb_array_length(trail) = ${have} returning 1 as ok`
        ).length
      )
        return { ...run, have: have + add.length, last: add.at(-1) };
    }
    throw busy();
  }
  return { runOf, follow };
}
