// The daily leaderboard. Players are a random key kept in their browser; only its hash is stored.
// A time counts when the run was started here, the moves replay to the right answer, and the clock adds up.
import { DAY, MINUTE, Refuse, handler, hash, levelPoints, limiter, readBody, tally } from './shared.js';

const PENALTY = 20000, MAX_BODY = 90000, BATCH = 40, A_DAY = 400;
export const dayNo = k => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(k || ''); if (!m) return NaN; const t = Date.UTC(+m[1], m[2] - 1, +m[3]); return new Date(t).toISOString().slice(0, 10) === k ? t / DAY : NaN; };
const dayKey = n => new Date(n * DAY).toISOString().slice(0, 10);
const FIRST = dayNo('2026-01-05'); // a Monday
export const answer = (list, k) => { const len = list.length; return list[(((dayNo(k) - FIRST) % len) + len) % len]; };

/** Replay a run. Returns { misses, hints, finds, total } or throws Refuse. */
export function judge(sol, ms, log, wall) {
  const n = sol.length; if (!Number.isInteger(ms) || !Array.isArray(log) || log.length > 600) throw new Refuse('bad run');
  if (ms < 500 * n) throw new Refuse('too fast'); if (ms > wall + 4000) throw new Refuse('clock');
  let last = 0, misses = 0, hints = 0, finds = 0; const found = new Set();
  for (const e of log) {
    if (!Array.isArray(e) || !Number.isInteger(e[0]) || e[0] < last || e[0] > ms + 50) throw new Refuse('bad run'); last = e[0];
    if (e[1] === 'h') hints++; else if (e[1] === 'f') finds++;
    else if (e[1] === 'p' && Number.isInteger(e[2]) && e[2] >= 0 && e[2] < n * n) { const row = Math.floor(e[2] / n); if (Number(sol[row]) === e[2] % n) found.add(row); else misses++; }
    else throw new Refuse('bad run');
  }
  if (found.size !== n) throw new Refuse('not solved');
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
  const doing = {
    async start({ pid, day }) {
      near(day); await sql`insert into players (pid) values (${pid}) on conflict do nothing`;
      await sql`insert into runs (pid, day, at) values (${pid}, ${day}::date, ${new Date(now()).toISOString()}::timestamptz) on conflict do nothing`; // the first start is the one that counts
      return { ok: true };
    },
    async finish({ pid, day, ms, log }) {
      near(day); const [run] = await sql`select extract(epoch from at)::float8 * 1000 as at from runs where pid = ${pid} and day = ${day}::date`;
      if (!run) throw new Refuse('not started');
      const r = judge(answer(await days(), day), ms, log, now() - run.at);
      await sql`insert into scores (pid, day, ms, misses, hints, finds, total) values (${pid}, ${day}::date, ${ms}, ${r.misses}, ${r.hints}, ${r.finds}, ${r.total}) on conflict do nothing`;
      await tally(sql, pid); return { ok: true, ...await table(day, 'day', pid) };
    },
    async solve({ pid, account, list }) { // finished levels: [{ i, ms, log }]
      if (!account) throw new Refuse('signed out', 401); if (!Array.isArray(list) || !list.length || list.length > BATCH) throw new Refuse('bad run');
      const answers = await levels(), good = new Map(), [{ c }] = await sql`select count(*)::int as c from solves where pid = ${pid} and at > ${new Date(now() - DAY).toISOString()}::timestamptz`;
      if (c + list.length > A_DAY) throw new Refuse('That is a lot of levels for one day. The rest will count tomorrow.', 429);
      for (const v of list) try { // one bad entry doesn't hold up the others
        if (!Number.isInteger(v?.i) || !answers[v.i]) continue; const r = judge(answers[v.i], v.ms, v.log, Infinity), points = levelPoints(v.i, r.misses + r.hints + r.finds);
        if (points > (good.get(v.i)?.points || 0)) good.set(v.i, { lvl: v.i, points, ms: v.ms });
      } catch (e) { if (!(e instanceof Refuse)) throw e; }
      await sql`insert into solves (pid, lvl, points, ms, at) select ${pid}, x.lvl, x.points, x.ms, ${new Date(now()).toISOString()}::timestamptz from jsonb_to_recordset(${JSON.stringify([...good.values()])}::jsonb) as x(lvl int, points int, ms int)
                on conflict (pid, lvl) do update set points = excluded.points, ms = excluded.ms where excluded.points > solves.points`;
      await tally(sql, pid); const [p] = await sql`select points, levels from players where pid = ${pid}`; return { ok: true, counted: good.size, points: p.points, levels: p.levels };
    },
    async leave({ pid }) { await sql`delete from players where pid = ${pid}`; return { ok: true }; }, // runs and scores go with it
  };
  const span = q => ['week', 'all'].includes(q) ? q : 'day';
  return {
    GET: handler(async req => { await limit(req, 'read', MINUTE, 90); const q = new URL(req.url).searchParams, key = req.headers.get('x-pepper-key'), a = await session(req); return table(q.get('day'), span(q.get('span')), a ? a.pid : key ? who(key) : ''); }),
    POST: handler(async req => {
      await limit(req, 'write', MINUTE, 40); const b = await readBody(req, MAX_BODY); if (!Object.hasOwn(doing, b.do)) throw new Refuse('bad request');
      const a = await session(req); return doing[b.do]({ ...b, account: !!a, pid: a ? a.pid : who(b.key) });
    }),
  };
}
