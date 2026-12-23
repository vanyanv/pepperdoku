// Pieces both server functions use.
import { createHash } from 'node:crypto';

export const DAY = 864e5, MINUTE = 60000;
export const hash = t => createHash('sha256').update(t).digest('hex');
export class Refuse extends Error { constructor(why, status = 400) { super(why); this.status = status; } }

/** Turns a function's answer, or its refusal, into a response. An answer's `cookie` becomes a header. */
export const handler = fn => async req => {
  const json = (data, status = 200, cookie) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...(cookie && { 'Set-Cookie': cookie }) } });
  try { const { cookie, ...data } = await fn(req); return json(data, 200, cookie); } catch (e) {
    if (e instanceof Refuse) return json({ error: e.message }, e.status);
    console.error('server', e.message); return json({ error: 'Pepper’s server is napping. Try again soon.' }, 503);
  }
};
export async function readBody(req, most) {
  const from = req.headers.get('origin'), host = req.headers.get('host'); if (from && host && new URL(from).host !== host) throw new Refuse('wrong site', 403);
  const t = await req.text(); if (t.length > most) throw new Refuse('too big', 413);
  let b; try { b = JSON.parse(t); } catch { throw new Refuse('bad request'); }
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw new Refuse('bad request'); return b;
}
/** Counts per address (or per name when req is null) in fixed windows. Addresses are stored only as a hash that changes daily. */
export const limiter = ({ sql, salt, now }) => async (req, what, span, most, why = 'Too many tries. Please wait a little.') => {
  const ip = req ? (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() : '', slot = Math.floor(now() / span), k = hash(`${salt}:${Math.floor(now() / DAY)}:${what}:${ip}`).slice(0, 32);
  const [r] = await sql`insert into hits (k, slot, c, at) values (${k}, ${slot}, 1, ${new Date(now()).toISOString()}::timestamptz) on conflict (k) do update set c = case when hits.slot = excluded.slot then hits.c + 1 else 1 end, slot = excluded.slot, at = excluded.at returning c`;
  if (r.c > most) throw new Refuse(why, 429);
  if (Math.random() < .01) await sql`delete from hits where at < ${new Date(now() - 2 * DAY).toISOString()}::timestamptz`;
};
// The overall score: every level counts once, at its cleanest solve, and each daily adds a smaller bonus.
export const levelPoints = (i, slips) => Math.round((30 + Math.floor(i / 50)) * (slips ? slips > 1 ? .5 : .75 : 1));
export const tally = (sql, pid) => sql`
  update players p set points = coalesce(v.points, 0) + coalesce(d.points, 0), levels = coalesce(v.n, 0)
  from (select sum(points)::int as points, count(*)::int as n from solves where pid = ${pid}) v, (select sum(50 + greatest(0, 50 - total / 6000))::int as points from scores where pid = ${pid}) d where p.pid = ${pid}`;
export function nickname(t, rude) {
  const s = String(t ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();
  if ([...s].length < 2 || [...s].length > 14 || !/^[\p{L}\p{N}][\p{L}\p{N} _.'-]*$/u.test(s)) throw new Refuse('Use 2 to 14 letters or numbers.');
  if (rude(s)) throw new Refuse('Please pick a different name.'); return s;
}
