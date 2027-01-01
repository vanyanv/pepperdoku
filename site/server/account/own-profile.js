// What the account's own page shows, and the nickname.
import { DAY_MS } from '../../../game/lib/dates.js';
import { countFriends } from '../friends/friend-counts.js';
import { Refuse } from '../lib/errors.js';
import { hasMark, lastingKey } from '../lib/marks.js';
import { howSolved } from '../players/scores.js';
import { lookOf, nickname, playersCalled } from './nickname.js';

/** tops: the leaderboards. whole: see saved-game.js. rude(text): does it hold a bad word? Returns profile, for signing in, and the actions. */
export function ownProfile({ sql, salt, limit, tops, rude, whole, sessions }) {
  /** a: the account. rev: the number of the saved game that the phone has. When it is the newest one, the game itself stays here. */
  async function profile(a, rev) {
    // all at once: nothing in here waits for anything else
    const [[t], [p], ever, k, how, circle] = await Promise.all([
      sql`select count(*)::int as days, min(total)::int as best from scores where pid = ${a.pid}`,
      sql`select levels from players where pid = ${a.pid}`,
      tops.ever(a.pid),
      rev === a.rev ? undefined : whole(a),
      howSolved(sql, a.pid),
      countFriends(sql, a.pid),
    ]);
    const had = k === null ? (Number.isInteger(rev) && rev !== a.rev ? rev : -1) : k ? k.rev : a.rev; // without the saved game, the phone keeps the number it had, or it would save on top of what it hasn't seen
    return {
      ok: true,
      name: a.name,
      email: a.email,
      rev: had,
      points: ever.points,
      levels: p.levels,
      rank: ever.rank,
      perfect: ever.perfect,
      days: t.days,
      best: t.best,
      ...(a.boss && { boss: true, suits: true }),
      how,
      ...circle,
      ...(k ? { save: k.save } : {}),
    };
  }
  const taken = async (name, pid) => (await playersCalled(sql, name)).some(p => p.pid !== pid),
    alreadyTaken = () => new Refuse('Somebody already has that name.'),
    notAllowed = () => new Refuse('Please pick a different name.');
  return {
    profile,
    actions: {
      async me(req, body) {
        return profile(await sessions.need(req), body.rev);
      },
      async name(req, body) {
        const a = await sessions.need(req),
          s = nickname(body.name, rude),
          look = lookOf(s);
        if (a.name === s) return { ok: true, name: s };
        if (await hasMark(sql, lastingKey(salt, a.email, 'barred', look))) throw notAllowed();
        if (await taken(s, a.pid)) throw alreadyTaken();
        if (a.name)
          await limit(null, 'name:' + a.pid, DAY_MS, 5, {
            why: 'That’s a lot of new names for one day. Try again tomorrow.',
          }); // the others have to be able to tell who is who
        const written =
          await sql`update players set name = ${s}, look = ${look}, looked = ${s} where pid = ${a.pid} and not barred @> to_jsonb(${look}::text) returning 1 as ok`;
        if (!written.length) throw notAllowed(); // taken away from this player before
        if (await taken(s, a.pid)) {
          // two people asking at once. Every name written is checked again, also the old one put back
          await sql`update players set name = case when barred @> to_jsonb(${lookOf(a.name || '')}::text) then null else ${a.name} end where pid = ${a.pid}`;
          if (a.name && (await taken(a.name, a.pid))) await sql`update players set name = null where pid = ${a.pid}`;
          throw alreadyTaken();
        }
        return { ok: true, name: s };
      },
    },
  };
}
