// The daily leaderboard. Players are a random key kept in their browser; only its hash is stored.
// A time counts when the run was started here, the moves replay to the right answer, and the clock adds up.
import { DAY, MINUTE, Refuse, goneKey, handler, hash, levelPoints, limiter, readBody, tally } from './shared.js';

const PENALTY = 20000, MAX_BODY = 90000, BATCH = 40, A_DAY = 250, AHEAD = 300;
const AWAY = 5 * MINUTE, GRACE = 10000; // time away from a daily counts, up to AWAY
export const dayNo = k => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(k || ''); if (!m) return NaN; const t = Date.UTC(+m[1], m[2] - 1, +m[3]); return new Date(t).toISOString().slice(0, 10) === k ? t / DAY : NaN; };
const dayKey = n => new Date(n * DAY).toISOString().slice(0, 10);
const FIRST = dayNo('2026-01-05'); // a Monday
export const answer = (list, k) => { const len = list.length; return list[(((dayNo(k) - FIRST) % len) + len) % len]; };

/** Replay a run. Returns { misses, hints, finds, total } or throws Refuse. */
export function judge(sol, ms, log, wall, floor = 500) {
  const n = sol.length; if (!Number.isInteger(ms) || !Array.isArray(log) || log.length > 600) throw new Refuse('bad run');
  if (ms < floor * n) throw new Refuse('too fast'); if (ms > wall + 4000) throw new Refuse('clock');
  let last = 0, first = 0, misses = 0, hints = 0, finds = 0; const found = new Set();
  for (const e of log) {
    if (!Array.isArray(e) || !Number.isInteger(e[0]) || e[0] < last || e[0] > ms + 50) throw new Refuse('bad run'); last = e[0];
    if (e[1] === 'h') hints++; else if (e[1] === 'f') finds++;
    else if (e[1] === 'p' && Number.isInteger(e[2]) && e[2] >= 0 && e[2] < n * n) { const row = Math.floor(e[2] / n); if (Number(sol[row]) === e[2] % n) { if (!found.size) first = e[0]; found.add(row); } else misses++; }
    else throw new Refuse('bad run');
  }
  if (found.size !== n) throw new Refuse('not solved');
  if (ms - last > 2000 || last - first < 100 * (n - 1)) throw new Refuse('bad run'); // the clock stops on the last Pepper, and nobody finds them all at once
  return { misses, hints, finds, total: ms + PENALTY * (misses + hints + finds) };
}

export function board({ sql, days, levels = async () => [], salt = '', now = () => Date.now(), session = async () => null }) {
  const limit = limiter({ sql, salt, now });
  const who = key => { if (typeof key !== 'string' || !/^[0-9a-f]{32}$/.test(key)) throw new Refuse('bad key'); return hash('player:' + key); };
  const near = k => { const d = dayNo(k) - Math.floor(now() / DAY); if (!(Math.abs(d) <= 1)) throw new Refuse('not today'); return k; }; // it is "today" somewhere
  async function overall(pid) {
    const rows = await sql`
      with r as (select p.pid, p.name, p.points, p.levels, row_number() over (order by p.points desc, p.levels desc, p.at)::int as rank, count(*) over ()::int as of from players p join accounts a on a.pid = p.pid where p.points > 0 and (p.name is not null or p.pid = ${pid}))
      select rank, of, name, points, levels, pid = ${pid} as me from r where rank <= 50 or pid = ${pid} order by rank`;
    const me = rows.find(r => r.me);
    return { rows: rows.filter(r => r.name).map(({ rank, name, points, levels, me }) => ({ rank, name, points, levels, me })), me: me ? { rank: me.rank, points: me.points, levels: me.levels, named: !!me.name } : null, of: rows[0]?.of || 0 };
  }
  async function table(day, span, pid) {
    if (span === 'all') return overall(pid);
    const d = dayNo(day); if (!Number.isFinite(d)) throw new Refuse('bad day');
    const from = span === 'week' ? dayKey(d - (((d - FIRST) % 7) + 7) % 7) : day, to = span === 'week' ? dayKey(dayNo(from) + 6) : day;
    const rows = await sql`
      with t as (select s.pid, p.name, count(*)::int as days, sum(s.total)::int as total, sum(s.misses + s.hints + s.finds)::int as helps, max(s.at) as at
                 from scores s join players p on p.pid = s.pid where s.day between ${from}::date and ${to}::date and (p.name is not null or p.pid = ${pid}) group by s.pid, p.name),
           r as (select *, row_number() over (order by days desc, total, at)::int as rank, count(*) over ()::int as of from t)
      select rank, of, name, days, total, helps, pid = ${pid} as me from r where rank <= 50 or pid = ${pid} order by rank`;
    const me = rows.find(r => r.me);
    return { rows: rows.filter(r => r.name).map(({ rank, name, days, total, helps, me }) => ({ rank, name, days, total, helps, me })), me: me ? { rank: me.rank, total: me.total, named: !!me.name } : null, of: rows[0]?.of || 0 };
  }
  const closed = async (a, day) => a && (await sql`select 1 from hits where k = ${goneKey(salt, a.email, day)}`).length > 0;
  const doing = {
    async start({ pid, day }) {
      near(day); const t = now() / DAY - dayNo(day); if (t < -14 / 24 || t > 1.5) throw new Refuse('not today'); // from the first place on Earth where the day begins to the last where it ends
      await sql`insert into players (pid) values (${pid}) on conflict do nothing`;
      await sql`insert into runs (pid, day, at) values (${pid}, ${day}::date, ${new Date(now()).toISOString()}::timestamptz) on conflict do nothing`; // the first start is the one that counts
      return { ok: true };
    },
    async finish({ pid, day, ms, log, ago, account }) {
      near(day); const [run] = await sql`select extract(epoch from at)::float8 * 1000 as at from runs where pid = ${pid} and day = ${day}::date`;
      if (!run) throw new Refuse('not started'); if (await closed(account, day)) throw new Refuse('already played');
      const wall = now() - run.at, r = judge(answer(await days(), day), ms, log, wall, 800);
      const away = Number.isFinite(ago) ? wall - ms - GRACE - Math.max(0, ago) : 0; r.total += Math.round(Math.max(0, Math.min(AWAY, away))); // "ago": how long the finished run waited for a connection; older copies of the game don't say
      await sql`insert into scores (pid, day, ms, misses, hints, finds, total, at) values (${pid}, ${day}::date, ${ms}, ${r.misses}, ${r.hints}, ${r.finds}, ${r.total}, ${new Date(now() - Math.min(Math.max(0, wall - ms), Math.max(0, Number(ago) || 0))).toISOString()}::timestamptz) on conflict do nothing`; // stamped when it was finished, not when it arrived
      await tally(sql, pid); return { ok: true, ...await table(day, 'day', pid) };
    },
    async solve({ pid, account, list }) { // finished levels: [{ i, ms, log }]
      if (!account) throw new Refuse('signed out', 401); if (!Array.isArray(list) || !list.length || list.length > BATCH) throw new Refuse('bad run');
      const answers = await levels(), good = new Map(), later = [], [{ c }] = await sql`select count(*)::int as c from solves where pid = ${pid}`;
      for (const v of [...list].sort((a, b) => a?.i - b?.i)) try { // one bad entry doesn't hold up the others
        if (!Number.isInteger(v?.i) || !answers[v.i] || good.has(v.i)) continue; if (v.i >= c + good.size + AHEAD) { later.push(v.i); continue; } // levels open one after another, so the far ones can't come first
        const r = judge(answers[v.i], v.ms, v.log, Infinity), points = levelPoints(v.i, r.misses + r.hints + r.finds);
        good.set(v.i, { lvl: v.i, points, ms: Math.min(v.ms, 2e9) });
      } catch (e) { if (!(e instanceof Refuse)) throw e; }
      if (good.size) for (const { lvl } of await sql`select lvl from solves where pid = ${pid} and lvl in (select value::int from jsonb_array_elements_text(${JSON.stringify([...good.keys()])}::jsonb))`) good.delete(lvl); // already counted: costs nothing
      const asked = good.size; if (good.size) { // counted before saving, so many requests at once can't slip past
        const over = await limit(null, 'solves:' + account.email, DAY, Infinity, '', good.size) - A_DAY; if (over >= good.size) { await limit(null, 'solves:' + account.email, DAY, Infinity, '', -good.size); throw new Refuse('That is a lot of levels for one day. The rest will count tomorrow.', 429); }
        if (over > 0) for (const i of [...good.keys()].slice(-over)) { good.delete(i); later.push(i); }
      }
      const added = await sql`insert into solves (pid, lvl, points, ms, at) select ${pid}, x.lvl, x.points, x.ms, ${new Date(now()).toISOString()}::timestamptz from jsonb_to_recordset(${JSON.stringify([...good.values()])}::jsonb) as x(lvl int, points int, ms int)
                on conflict (pid, lvl) do nothing returning lvl`; // the first solve counts: by the second, the answer is known
      if (asked > added.length) await limit(null, 'solves:' + account.email, DAY, Infinity, '', added.length - asked); // give back what another request had already saved, or didn't fit
      await tally(sql, pid); const [p] = await sql`select points, levels from players where pid = ${pid}`; return { ok: true, counted: added.length, later, points: p.points, levels: p.levels };
    },
    async leave({ pid }) { // erased on a device without an account. The last two days stay, unnamed, so erasing is not a second go
      const keep = dayKey(Math.floor(now() / DAY) - 1);
      await sql`delete from scores where pid = ${pid} and day < ${keep}::date`; await sql`delete from runs where pid = ${pid} and day < ${keep}::date`;
      await sql`delete from players p where pid = ${pid} and not exists (select 1 from accounts a where a.pid = p.pid) and not exists (select 1 from runs r where r.pid = p.pid)`; return { ok: true };
    },
  };
  const span = q => ['week', 'all'].includes(q) ? q : 'day';
  return {
    GET: handler(async req => { await limit(req, 'read', MINUTE, 90); const q = new URL(req.url).searchParams, key = req.headers.get('x-pepper-key'), a = await session(req); return table(q.get('day'), span(q.get('span')), a ? a.pid : key ? who(key) : ''); }),
    POST: handler(async req => {
      await limit(req, 'write', MINUTE, 40); const b = await readBody(req, MAX_BODY); if (!Object.hasOwn(doing, b.do)) throw new Refuse('bad request');
      const a = b.do === 'leave' ? null : await session(req); return doing[b.do]({ ...b, account: a, pid: a ? a.pid : who(b.key) }); // leaving only ever touches the device's own key, never an account
    }),
  };
}
