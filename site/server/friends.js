// Friends: two players who both said yes. One asks by nickname and the other answers, or one shares a link and the other opens it.
// Friends see nothing of each other that the leaderboard doesn't show to everybody. Whoever is turned down or removed is not told.
import { randomBytes } from 'node:crypto';
import { DAY, MINUTE, Refuse, lookOf } from './shared.js';

const MOST = 100, ASKS = 30; // friends in all, and new asks a day
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789', CODE = /^[a-hjkmnp-z2-9]{10}$/;
const newCode = () => { let s = ''; while (s.length < 10) for (const b of randomBytes(16)) if (b < 248 && s.length < 10) s += LETTERS[b % 31]; return s; };

/** How many players are waiting for an answer, and how many friends there are. */
export const pals = async (sql, pid) => (await sql`select count(*) filter (where f.state = 'asked' and f.b = ${pid})::int as asks, count(*) filter (where f.state = 'yes')::int as pals
  from friends f join players p on p.pid = case when f.a = ${pid} then f.b else f.a end where (f.a = ${pid} or f.b = ${pid}) and p.name is not null`)[0];

export function friends({ sql, now, limit, favourites }) {
  const stamp = () => new Date(now()).toISOString();
  const need = a => { if (!a) throw new Refuse('signed out', 401); if (!a.name) throw new Refuse('Pick a nickname first, so your friends know who you are.'); return a; };
  /** A player and all their friends, as the leaderboard wants them. */
  const ring = async pid => JSON.stringify([pid, ...(await sql`select case when a = ${pid} then b else a end as pid from friends where state = 'yes' and (a = ${pid} or b = ${pid})`).map(r => r.pid)]);
  async function named(name, me) { // names that look alike can't both exist, so capitals and accents don't matter
    if (typeof name !== 'string' || !name.trim() || name.length > 40) throw new Refuse('Type a nickname first.'); const look = lookOf(name);
    const p = (await sql`select p.pid, p.name from players p join accounts a on a.pid = p.pid where p.name is not null`).find(p => lookOf(p.name) === look);
    if (!p) throw new Refuse('Pepper doesn’t know anybody by that name. Check how it’s spelled.', 404); if (p.pid === me) throw new Refuse('That’s you! Pepper likes you too.'); return p;
  }
  const byCode = async code => { const [p] = typeof code === 'string' && CODE.test(code) ? await sql`select p.pid, p.name from players p join accounts a on a.pid = p.pid where p.friend = ${code} and p.name is not null` : []; if (!p) throw new Refuse('This link doesn’t work any more. Ask your friend for a new one.', 404); return p; };
  async function room(pid, theirs) { const n = (await sql`select count(*)::int as n from friends where state = 'yes' and (a = ${pid} or b = ${pid})`)[0].n; if (n >= MOST) throw new Refuse(theirs ? 'They have as many friends as Pepper can remember.' : `Pepper can remember ${MOST} friends, and you have them all.`); }
  async function list(pid) {
    const all = await sql`select f.state, f.a = ${pid} as mine, extract(epoch from f.at)::float8 * 1000 as at, p.name, p.levels, case when p.odd is null then p.points else 0 end as points
      from friends f join players p on p.pid = case when f.a = ${pid} then f.b else f.a end where (f.a = ${pid} or f.b = ${pid}) and p.name is not null order by lower(p.name)`;
    const yes = all.filter(f => f.state === 'yes'), fav = await favourites(yes);
    // a no looks like still waiting, and after a month either is gone from the list
    return { ok: true, friends: yes.map(({ name, levels, points }) => ({ name, levels, points, ...(fav.get(name) && { fav: fav.get(name) }) })), asks: all.filter(f => f.state === 'asked' && !f.mine).map(f => f.name), sent: all.filter(f => f.state !== 'yes' && f.mine && f.at > now() - 30 * DAY).map(f => f.name) };
  }
  /** One row for each pair, whoever asked, so two people asking each other at once become friends. */
  async function ask(me, you) {
    const [f] = await sql`insert into friends (a, b, state, at) values (${me}, ${you}, 'asked', ${stamp()}::timestamptz) on conflict (least(a, b), greatest(a, b)) do update set
      state = case when friends.state = 'asked' and friends.a = excluded.b then 'yes' when friends.state = 'no' and friends.b = excluded.a then 'asked' else friends.state end,
      at = case when friends.state = 'yes' or friends.a = excluded.a then friends.at else excluded.at end,
      a = case when friends.state = 'no' and friends.b = excluded.a then excluded.a else friends.a end, b = case when friends.state = 'no' and friends.b = excluded.a then excluded.b else friends.b end returning state`;
    return f.state === 'yes';
  }
  return {
    ring,
    doing: {
      async friends({ account }) { return list(need(account).pid); },
      async invite({ account }) { // the player's own link, the same one every time
        const { pid } = need(account); await sql`update players set friend = ${newCode()} where pid = ${pid} and friend is null`; return { ok: true, code: (await sql`select friend from players where pid = ${pid}`)[0].friend };
      },
      async inviter({ account, code }, req) { // whose link is this? Also asked before signing up
        await limit(req, 'friend:look', 10 * MINUTE, 30); const p = await byCode(code), already = account && (await sql`select 1 from friends where state = 'yes' and least(a, b) = least(${account.pid}::text, ${p.pid}) and greatest(a, b) = greatest(${account.pid}::text, ${p.pid})`).length > 0;
        return { ok: true, name: p.name, fav: (await favourites([p])).get(p.name) || '', ...(account?.pid === p.pid && { me: true }), ...(already && { friends: true }) };
      },
      async befriend({ account, code }) { // sharing the link was the other one's yes, unless they turned this player down before
        const { pid } = need(account), p = await byCode(code); if (p.pid === pid) throw new Refuse('That’s your own link. Send it to a friend.'); await limit(null, 'friend:' + pid, DAY, ASKS, { why: 'That is a lot of new friends for one day. Try again tomorrow.' }); await room(pid); await room(p.pid, true);
        const [f] = await sql`insert into friends (a, b, state, at) values (${pid}, ${p.pid}, 'yes', ${stamp()}::timestamptz) on conflict (least(a, b), greatest(a, b)) do update set state = case when friends.state = 'no' and friends.a = excluded.a then 'no' else 'yes' end returning state`;
        return { ...await list(pid), name: p.name, now: f.state === 'yes' };
      },
      async ask({ account, name }) {
        const { pid } = need(account); await limit(null, 'friend:' + pid, DAY, ASKS, { why: 'That is a lot of new friends for one day. Try again tomorrow.' }); const p = await named(name, pid); await room(pid);
        if ((await sql`select 1 from friends where a = ${p.pid} and b = ${pid} and state = 'asked'`).length) await room(p.pid, true);
        const yes = await ask(pid, p.pid); return { ...await list(pid), name: p.name, now: yes };
      },
      async answer({ account, name, yes }) {
        const { pid } = need(account), p = await named(name, pid); if (yes === true) { await room(pid); await room(p.pid, true); }
        await sql`update friends set state = ${yes === true ? 'yes' : 'no'}, at = ${stamp()}::timestamptz where a = ${p.pid} and b = ${pid} and state = 'asked'`; return list(pid);
      },
      async unfriend({ account, name }) { // turned around, as if they had asked and got a no: they can't ask again, but this player can
        const { pid } = need(account), p = await named(name, pid);
        await sql`update friends set state = 'no', a = ${p.pid}, b = ${pid}, at = ${stamp()}::timestamptz where state = 'yes' and (a = ${pid} and b = ${p.pid} or a = ${p.pid} and b = ${pid})`; return list(pid);
      },
    },
  };
}
