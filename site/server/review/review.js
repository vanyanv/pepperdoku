// Looking after the leaderboard: which overall scores wait for a look, and the private page where they are let in or taken off.
import { lookOf } from '../account/nickname.js';
import { Refuse, badRequest } from '../lib/errors.js';
import { addLastingMarks, lastingKey } from '../lib/marks.js';
import { addUpPoints } from '../players/scores.js';
import { LOOK_AT, pace } from './pace.js';
import { reviewList } from './review-list.js';

/** levels, depths: see review-list.js. */
export function review({ sql, levels, now, stamp, depths = [], salt = '' }) {
  const list = reviewList({ sql, now, stamp, levels, depths });
  /** Looks at a player's newest levels and holds the overall score when they look scripted. Levels from before an approval are never looked at again. */
  async function check(pid) {
    const all = await levels(),
      rows =
        await sql`select s.lvl, s.ms from solves s join players p on p.pid = s.pid where s.pid = ${pid} and p.odd is null and s.at > coalesce(p.okay, 'epoch') order by s.at desc, s.lvl desc limit ${LOOK_AT}::int`;
    const why = pace(rows.map(r => ({ ms: r.ms, n: all[r.lvl]?.length || 8 })));
    if (why) await sql`update players set odd = ${why} where pid = ${pid} and odd is null`;
    return why;
  }
  const only = account => {
    if (!account?.boss) throw badRequest();
  }; // nobody else learns that the page exists
  const nameChanged = () => new Refuse('That player has just picked another name. Please look again.', 409);
  /** Takes a nickname away for good, and the reported ones from before too. None of them comes back with another account of the same mailbox. name: the one on the screen. until: see act(). */
  async function takeName(id, name, until) {
    const [p] = await sql`select name from players where pid = ${id}`;
    if (typeof name === 'string' && name !== (p?.name ?? '')) throw nameChanged(); // a new one is never taken away for the old one
    if (
      p?.name &&
      !(
        await sql`update players set name = null, barred = barred || to_jsonb(${lookOf(p.name)}::text) where pid = ${id} and name = ${p.name} returning 1 as ok`
      ).length
    )
      throw nameChanged();
    const reported =
        await sql`select name from reports where pid = ${id} and what = 'name' and not done and at <= ${until}::timestamptz`,
      was = [...new Set(reported.map(r => lookOf(r.name)))];
    if (was.length)
      await sql`update players set barred = barred || coalesce((select jsonb_agg(value) from jsonb_array_elements(${JSON.stringify(was)}::jsonb) where not barred @> value), '[]') where pid = ${id}`;
    const looks = [...new Set([...was, ...(p?.name ? [lookOf(p.name)] : [])])],
      [a] = looks.length ? await sql`select email from accounts where pid = ${id}` : [];
    if (a)
      await addLastingMarks(
        sql,
        now(),
        looks.map(l => lastingKey(salt, a.email, 'barred', l)),
      );
  }
  return {
    check,
    actions: {
      async review({ account }) {
        only(account);
        return list();
      },
      /** act: 'done' throws away a note about the game. 'ok' lets a score in, 'hide' takes it off, 'name' takes the nickname away for good, 'seen' only settles the reports. With a day it is about that day's time, with a run about that hardcore run, without either about the player.
       *  seen: when the list on the screen was made. A report that came in later is still to be read. */
      async judge({ account, id, act, day, run, seen, name }) {
        only(account);
        if (typeof id !== 'string' || !/^[0-9a-f]{64}$/.test(id)) throw badRequest();
        if (seen != null && (typeof seen !== 'string' || !(Date.parse(seen) > 0))) throw badRequest();
        const until = () => stamp(seen ? Date.parse(seen) : now());
        if (act === 'done') {
          await sql`delete from troubles where id = ${id}`;
          return list();
        }
        if (run != null) {
          if (typeof run !== 'string' || !['ok', 'hide'].includes(act)) throw badRequest();
          await sql`update hardcore set odd = ${act === 'ok' ? null : 'hidden'} where pid = ${id} and id = ${run}`;
          return list();
        }
        if (day != null) {
          if (!/^\d{4}-\d\d-\d\d$/.test(day) || !['ok', 'hide'].includes(act)) throw badRequest();
          await sql`update scores set odd = ${act === 'ok' ? null : 'hidden'} where pid = ${id} and day::text = ${day}`;
          await addUpPoints(sql, id);
        } else if (act === 'ok')
          await sql`update players set odd = null, okay = ${stamp(now())}::timestamptz where pid = ${id}`;
        else if (act === 'hide') await sql`update players set odd = 'hidden' where pid = ${id}`;
        else if (act === 'name') await takeName(id, name, until());
        else if (act !== 'seen') throw badRequest();
        if (day == null && act !== 'ok')
          await sql`update reports set done = true where pid = ${id} and at <= ${until()}::timestamptz`;
        return list();
      },
    },
  };
}
