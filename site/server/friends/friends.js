// Friends: two players who both said yes. One asks, by nickname or by opening the other's link, and the other answers. Nobody is ever added without that answer.
// Friends see more of each other's page than strangers do, see cardbook() in players/player-page.js, and who is awake for a 1v1 (duel/awake.js). Whoever is turned down or removed is not told.
import { DAY_MS, MINUTE_MS } from '../../../game/lib/dates.js';
import { SENT_NAME_MOST } from '../../../game/rules/limits.js';
import { playersCalled } from '../account/nickname.js';
import { EVER } from '../leaderboards/points-lists.js';
import { Refuse, playerGone } from '../lib/errors.js';
import { needNickname } from '../lib/guards.js';
import { pairId } from '../lib/hash.js';
import { LOOK, friendOf } from '../lib/sql-parts.js';
import { countFriends } from './friend-counts.js';
import { friendLinks } from './friend-links.js';
import { refusedRequests } from './refused-requests.js';

/** Friends somebody can have, and how many a day they can ask. */
const MOST = 100,
  ASKS = 30;

/** favourites: see players/player-page.js. hidden: see hidden-from.js. Returns ring, for the friends' leaderboard, and the actions. */
export function friends({ sql, now, stamp, limit, favourites, salt, single, hidden }) {
  const links = friendLinks({ sql, limit }),
    refused = refusedRequests({ sql, now, salt });
  /** A player and all their friends, as the leaderboard wants them. */
  const ring = async pid =>
    JSON.stringify([
      pid,
      ...(
        await sql`select case when a = ${pid} then b else a end as pid from friends where state = 'yes' and (a = ${pid} or b = ${pid})`
      ).map(r => r.pid),
    ]);
  async function named(name, me) {
    // names that look alike can't both exist, so capitals and accents don't matter
    if (typeof name !== 'string' || !name.trim() || name.length > SENT_NAME_MOST)
      throw new Refuse('Type a nickname first.');
    const l = await playersCalled(sql, name),
      p = l.find(p => p.name === name) || l[0];
    if (!p || (await hidden.isHiddenFrom(me, p.pid)))
      throw new Refuse('Pepper doesn’t know anybody by that name. Check how it’s spelled.', 404);
    if (p.pid === me) throw new Refuse('That’s you! Pepper likes you too.');
    return p;
  }
  /** Somebody from this player's own list. id: what they are known by there, so it is still the same one after a new nickname, and never somebody else who took the old one. Older copies only send the nickname. */
  async function mine(name, id, pid) {
    if (typeof id !== 'string') return named(name, pid);
    const l =
      await sql`select p.pid, p.name from friends f join players p on p.pid = ${friendOf(pid)} where f.a = ${pid} or f.b = ${pid}`;
    return (
      l.find(p => pairId(salt, pid, p.pid) === id) ||
      named(name, pid).then(p => {
        if (pairId(salt, pid, p.pid) !== id) throw playerGone();
        return p;
      })
    );
  }
  const pair = (a, b, fn) => {
    const [x, y] = [a, b].sort();
    return single('friends:' + x, () => single('friends:' + y, fn));
  }; // both have a limit, so neither may get another friend meanwhile
  async function room(pid, theirs) {
    const n = (await sql`select count(*)::int as n from friends where state = 'yes' and (a = ${pid} or b = ${pid})`)[0]
      .n;
    if (n >= MOST)
      throw new Refuse(
        theirs
          ? 'They have as many friends as Pepper can remember.'
          : `Pepper can remember ${MOST} friends, and you have them all.`,
      );
  }
  async function list(pid) {
    const [all, [open]] = await Promise.all([
      sql`select f.state, p.pid, f.a = ${pid} as mine, extract(epoch from f.at)::float8 * 1000 as at, p.name, p.levels, ${LOOK} as shown, case when p.odd is null then coalesce(w.score, 0) else 0 end as points
      from friends f join players p on p.pid = ${friendOf(pid)} left join accounts a on a.pid = p.pid left join weeks w on w.pid = p.pid and w.monday = ${EVER}::date where (f.a = ${pid} or f.b = ${pid}) and p.name is not null order by lower(p.name)`,
      sql`select shy, closed from players where pid = ${pid}`,
    ]);
    const yes = all.filter(f => f.state === 'yes'),
      asks = all.filter(f => f.state === 'asked' && !f.mine),
      fav = await favourites([...yes, ...asks.slice(0, 50)]); // the first screens of requests are enough to dress
    // a no looks like still waiting, and after a month either is gone from the list
    const waiting = all.filter(f => f.state !== 'yes' && f.mine && f.at > now() - 30 * DAY_MS),
      hiders = await hidden.hidersOf(
        pid,
        waiting.map(f => f.pid),
      ),
      sent = waiting.filter(f => !hiders.has(f.pid));
    return {
      ok: true,
      ids: Object.fromEntries([...yes, ...asks, ...sent].map(f => [f.name, pairId(salt, pid, f.pid)])),
      ...open,
      takeback: true, // this server knows that action. The game has no button for it otherwise
      // mine: this player asked, and the other one said yes
      friends: yes.map(({ name, levels, points, mine }) => ({ name, levels, points, mine, ...fav.get(name) })),
      asks: asks.map(f => f.name),
      wears: Object.fromEntries(asks.map(f => [f.name, fav.get(f.name)?.wear]).filter(a => a[1])),
      sent: sent.map(f => f.name),
    };
  }
  /** One row for each pair, whoever asked, so two people asking each other at once become friends. */
  async function ask(me, you, no) {
    // no: they turned this player down on an account that is gone. It looks like any other request that waits
    const [f] =
      await sql`insert into friends (a, b, state, at) values (${me}, ${you}, ${no ? 'no' : 'asked'}, ${stamp()}::timestamptz) on conflict (least(a, b), greatest(a, b)) do update set
      state = case when friends.state = 'asked' and friends.a = excluded.b then 'yes' when friends.state = 'no' and friends.b = excluded.a then 'asked' else friends.state end,
      at = case when friends.state = 'yes' then friends.at else excluded.at end,
      a = case when friends.state = 'no' and friends.b = excluded.a then excluded.a else friends.a end, b = case when friends.state = 'no' and friends.b = excluded.a then excluded.b else friends.b end returning state`;
    return f.state === 'yes';
  }
  async function request({ pid, email }, p) {
    await limit(null, 'friend:' + pid, DAY_MS, ASKS, {
      why: 'That is a lot of new friends for one day. Try again tomorrow.',
    });
    const turned = await refused.isRefused(email, p.pid),
      yes = await pair(pid, p.pid, async () => {
        await room(pid);
        if ((await sql`select 1 from friends where a = ${p.pid} and b = ${pid} and state = 'asked'`).length)
          await room(p.pid, true);
        return ask(pid, p.pid, turned);
      });
    await refused.forget(pid, p.pid);
    return { ...(await list(pid)), name: p.name, now: yes };
  }
  /** Whose link is this? For somebody its owner has hidden, it is nobody's. pid: who opened it, when they have an account. */
  async function linkOwner(code, pid) {
    const p = await links.byCode(code);
    if (await hidden.isHiddenFrom(pid, p.pid)) throw links.gone();
    return p;
  }
  return {
    ring,
    actions: {
      /** How many ask, and how many friends there are. For a game that looks now and then whether there is something new. */
      async asks({ account }) {
        return { ok: true, ...(await countFriends(sql, needNickname(account).pid)) };
      },
      async friends({ account }) {
        return list(needNickname(account).pid);
      },
      /** The player's own link. fresh: they want a new one. */
      async invite({ account, fresh }) {
        const { pid } = needNickname(account);
        return { ok: true, code: await links.codeOf(pid, fresh === true) };
      },
      async inviter({ account, code }, req) {
        // whose link is this? Also asked before signing up
        await limit(req, 'friend:look', 10 * MINUTE_MS, 30);
        const p = await linkOwner(code, account?.pid),
          already =
            account &&
            (
              await sql`select 1 from friends where state = 'yes' and least(a, b) = least(${account.pid}::text, ${p.pid}) and greatest(a, b) = greatest(${account.pid}::text, ${p.pid})`
            ).length > 0;
        return {
          ok: true,
          name: p.name,
          fav: '',
          ...(await favourites([p])).get(p.name),
          ...(account?.pid === p.pid && { me: true }),
          ...(already && { friends: true }),
        };
      },
      async befriend({ account, code }) {
        // a link can end up anywhere, so opening it only asks. Its owner still has to say yes
        const { pid } = needNickname(account),
          p = await linkOwner(code, pid);
        if (p.pid === pid) throw new Refuse('That’s your own link. Send it to a friend.');
        return request(account, p);
      },
      async shy({ account, on }) {
        // only people with this player's link can ask
        const { pid } = needNickname(account);
        await sql`update players set shy = ${on === true} where pid = ${pid}`;
        return list(pid);
      },
      async closed({ account, on }) {
        // only friends can open this player's page. The leaderboards stay as they are
        const { pid } = needNickname(account);
        await sql`update players set closed = ${on === true} where pid = ${pid}`;
        return list(pid);
      },
      async ask({ account, name }) {
        const { pid } = needNickname(account),
          p = await named(name, pid),
          [{ shy }] = await sql`select shy from players where pid = ${p.pid}`;
        if (
          shy &&
          !(
            await sql`select 1 from friends where state = 'yes' and (a = ${pid} and b = ${p.pid} or a = ${p.pid} and b = ${pid}) or state = 'asked' and a = ${p.pid} and b = ${pid}`
          ).length
        )
          throw new Refuse(`${p.name} only takes requests by link. Ask them to send you theirs.`);
        return request(account, p);
      },
      async answer({ account, name, id, yes }) {
        const { pid } = needNickname(account),
          p = await mine(name, id, pid),
          go = async () => {
            if (yes === true) {
              await room(pid);
              await room(p.pid, true);
            }
            const done =
              await sql`update friends set state = ${yes === true ? 'yes' : 'no'}, at = case when ${yes === true} then ${stamp()}::timestamptz else at end where a = ${p.pid} and b = ${pid} and state = 'asked' returning 1 as ok`;
            if (done.length) await (yes === true ? refused.forget : refused.remember)(pid, p.pid);
          };
        await (yes === true ? pair(pid, p.pid, go) : go());
        return list(pid);
      },
      async unfriend({ account, name, id }) {
        // turned around, as if they had asked and got a no: they can't ask again, but this player can. Dated long ago, so they don't see themselves waiting for an answer. The same for somebody this player had asked: they can't say yes any more
        const { pid } = needNickname(account),
          p = await mine(name, id, pid);
        const done =
          await sql`update friends set state = 'no', a = ${p.pid}, b = ${pid}, at = 'epoch' where state = 'yes' and (a = ${pid} and b = ${p.pid} or a = ${p.pid} and b = ${pid}) or state = 'asked' and a = ${pid} and b = ${p.pid} returning 1 as ok`;
        if (done.length) await refused.remember(pid, p.pid);
        return list(pid);
      },
      async takeback({ account, name, id }) {
        // as if this player had never asked: both can ask again. When the other one had said no, that stays, and this player only stops waiting. They don't learn which it was
        const { pid } = needNickname(account),
          p = await mine(name, id, pid);
        await sql`with gone as (delete from friends where a = ${pid} and b = ${p.pid} and state = 'asked') update friends set at = 'epoch' where a = ${pid} and b = ${p.pid} and state = 'no'`;
        return list(pid);
      },
    },
  };
}
