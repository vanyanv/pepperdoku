// The daily leaderboard. Players are a random key kept in their browser; only its hash is stored.
// A time counts when the run was started here, the moves replay to the right answer, and the clock adds up.
import { createHash } from 'node:crypto';

const PENALTY = 20000, DAY = 864e5, MAX_BODY = 24000;
const hash = t => createHash('sha256').update(t).digest('hex');
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
class Refuse extends Error { constructor(why, status = 400) { super(why); this.status = status; } }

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

export function nickname(t, rude) {
  const s = String(t ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();
  if ([...s].length < 2 || [...s].length > 14 || !/^[\p{L}\p{N}][\p{L}\p{N} _.'-]*$/u.test(s)) throw new Refuse('Use 2 to 14 letters or numbers.');
  if (rude(s)) throw new Refuse('Please pick a different name.'); return s;
}

export function board({ sql, days, rude = () => false, salt = '', now = () => Date.now() }) {
  const who = key => { if (typeof key !== 'string' || !/^[0-9a-f]{32}$/.test(key)) throw new Refuse('bad key'); return hash('player:' + key); };
  const near = k => { const d = dayNo(k) - Math.floor(now() / DAY); if (!(Math.abs(d) <= 1)) throw new Refuse('not today'); return k; }; // it is "today" somewhere
  async function limit(req, most) {
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim(), slot = Math.floor(now() / 60000), k = hash(`${salt}:${Math.floor(now() / DAY)}:${ip}`).slice(0, 24) + ':' + most;
    const [r] = await sql`insert into hits (k, slot, c) values (${k}, ${slot}, 1) on conflict (k) do update set c = case when hits.slot = ${slot} then hits.c + 1 else 1 end, slot = ${slot} returning c`;
    if (r.c > most) throw new Refuse('slow down', 429);
    if (Math.random() < .01) await sql`delete from hits where slot < ${slot - 1440}`;
  }
  async function table(day, span, pid) {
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
      return { ok: true, ...await table(day, 'day', pid) };
    },
    async name({ pid, name }) { const s = nickname(name, rude); await sql`insert into players (pid, name) values (${pid}, ${s}) on conflict (pid) do update set name = ${s}`; return { ok: true, name: s }; },
    async leave({ pid }) { await sql`delete from players where pid = ${pid}`; return { ok: true }; }, // runs and scores go with it
  };
  const safe = fn => async req => { try { return json(await fn(req)); } catch (e) { if (e instanceof Refuse) return json({ error: e.message }, e.status); console.error('board', e.message); return json({ error: 'The leaderboard is napping. Try again soon.' }, 503); } };
  return {
    GET: safe(async req => { await limit(req, 90); const q = new URL(req.url).searchParams, key = req.headers.get('x-pepper-key'); return table(q.get('day'), q.get('span') === 'week' ? 'week' : 'day', key ? who(key) : ''); }),
    POST: safe(async req => {
      await limit(req, 40); const text = await req.text(); if (text.length > MAX_BODY) throw new Refuse('too big', 413);
      let b; try { b = JSON.parse(text); } catch { throw new Refuse('bad request'); }
      if (!b || !Object.hasOwn(doing, b.do)) throw new Refuse('bad request'); return doing[b.do]({ ...b, pid: who(b.key) });
    }),
  };
}
