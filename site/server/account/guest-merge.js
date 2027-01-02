// What a guest did before signing in moves to the account: times, guesses, packs, reports and the nickname. The account's own always win.
// Each step is written so that it can't count twice, or land in two accounts when somebody signs in on two devices at once.
import { HELP_COSTS_MORE_FROM } from '../../../game/rules/calendar.js';
import { FIND, HINT, SLIP } from '../../../game/rules/points.js';
import { keptBatches } from '../collection/seeds.js';
import { guestId } from '../lib/hash.js';
import { hasMark, playedKey } from '../lib/marks.js';
import { addUpPoints } from '../players/scores.js';

/** The daily puzzles. salt, email: a mailbox that already had its go at a day's puzzle, on an account that is gone, gets no second one. */
async function moveDailies(sql, { salt, email, dev, pid }) {
  for (const { day } of await sql`select day::text as day from scores where pid = ${dev}`)
    if (await hasMark(sql, playedKey(salt, email, day)))
      await sql`delete from scores where pid = ${dev} and day = ${day}::date`;
  // moved in one step, so it can't land in two accounts. If the account had already opened that day, the time runs from then
  await sql`with o as (delete from runs where pid = ${dev} returning *), s as (delete from scores where pid = ${dev} returning *), moved as (insert into runs (pid, day, at, turn, trail) select ${pid}, day, at, turn, trail from o on conflict do nothing) insert into scores (pid, day, ms, misses, hints, finds, total, at, odd, way)
                  select ${pid}, s.day, s.ms, s.misses, s.hints, s.finds, case when r.at < o.at then greatest(s.total, s.ms + case when s.day >= ${HELP_COSTS_MORE_FROM}::date then ${HINT}::int * (s.misses + s.hints) + ${FIND}::int * s.finds else ${SLIP}::int * (s.misses + s.hints + s.finds) end + least(300000, greatest(0, extract(epoch from s.at - r.at) * 1000 - s.ms - 10000))::int) else s.total end, s.at, s.odd, s.way from s left join runs r on r.pid = ${pid} and r.day = s.day left join o on o.day = s.day
                  where r.at is null or r.at = o.at or jsonb_array_length(r.trail) = 0 on conflict do nothing`; // guesses the account already made that day stand: a fresh start as a guest can't replace them
}
/** The chests and packs a guest opened move along, once in an account's life and only if it had none. body: of the request. Older pages don't say how many packs that were. */
async function movePacks(sql, { body, dev, pid, now }) {
  const said = Number.isInteger(body.packs) ? Math.max(0, body.packs) : null,
    [d] =
      said === 0 && body.cards !== true
        ? []
        : await sql`select levels, extract(epoch from at)::float8 * 1000 as at from players where pid = ${dev} and luck is not null`;
  if (d)
    await sql`update players p set luck = d.luck, old = d.old, steps = d.steps, snow = d.snow, kept = ${keptBatches(said ?? 1, d, now())}::int, opened = true from players d where p.pid = ${pid} and d.pid = ${dev} and d.luck is not null and not p.opened and not exists (select 1 from accounts where pid = ${pid} and (coalesce(save->'cards'->>'log', '') <> '' or coalesce(save->'packs'->>'log', '') <> '')) and not exists (select 1 from books where pid = ${pid} and log <> '')`;
}
/** body: of the request, with the guest's key. email: the one that was just typed. pid: the account's player. */
export async function mergeGuest({ sql, salt, now }, { body, email, pid }) {
  const dev = guestId(body.key);
  await sql`insert into plays (pid, lvl, at) select ${pid}, lvl, at from plays where pid = ${dev} on conflict do nothing`;
  await moveDailies(sql, { salt, email, dev, pid });
  await sql`update players p set at = least(p.at, d.at) from players d where p.pid = ${pid} and d.pid = ${dev}`;
  await movePacks(sql, { body, dev, pid, now });
  await sql`insert into reports (pid, by, what, name, at, done) select pid, ${pid}, what, name, at, done from reports where by = ${dev} and pid <> ${pid} on conflict (pid, by) do update set what = excluded.what, name = excluded.name, at = excluded.at, done = excluded.done where reports.name <> excluded.name and reports.at <= excluded.at`;
  await sql`update players set name = coalesce(name, (select name from players where pid = ${dev})) where pid = ${pid}`;
  await sql`delete from players where pid = ${dev}`;
  await addUpPoints(sql, pid);
}
