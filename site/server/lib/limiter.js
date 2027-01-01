// How often somebody may do something.
import { DAY_MS } from '../../../game/lib/dates.js';
import { Refuse } from './errors.js';
import { shortHash } from './hash.js';
import { isoTime } from './iso-time.js';

/** The part of an address that counts. One home can hold endless IPv6 addresses, so of those only the first parts do, however the address is written. */
export function network(ip, parts = 4) {
  if (!ip.includes(':')) return ip;
  const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (v4) return v4[1];
  const [a, b] = ip
    .toLowerCase()
    .split('::')
    .map(s => (s ? s.split(':') : []));
  return [...a, ...(b ? Array(Math.max(0, 8 - a.length - b.length)).fill('0') : []), ...(b || [])]
    .slice(0, parts)
    .map(x => x.replace(/^0+(?=.)/, ''))
    .join(':');
}
/**
 * Counts in fixed windows, per address, or for everybody together when req is null. Addresses are stored only as a hash that changes daily.
 * limit(req, what, span, most, options): one more of `what` within `span` milliseconds, and a refusal when that is more than `most`. Returns the count.
 * It asks the database at once, without waiting for anything first, so it can share a trip with other questions (see query-batches.js).
 */
export const limiter = ({ sql, salt, now }) => {
  const full = new Map();
  return async (
    req,
    what,
    span,
    most,
    { why = 'Too many tries. Please wait a little.', by = 1, at = now(), parts } = {},
  ) => {
    // at: for a count that is given back later, so both land on the same day. full: the counts that are known to be used up, so asking on doesn't reach the database
    const ip = req ? network((req.headers.get('x-forwarded-for') || '').split(',')[0].trim(), parts) : '',
      slot = Math.floor(at / span),
      k = shortHash(`${salt}:${Math.floor(at / DAY_MS)}:${what}:${ip}`);
    if (by === 1 && full.get(k) === slot) throw new Refuse(why, 429);
    const [r] =
      await sql`insert into hits (k, slot, c, at) values (${k}, ${slot}, ${by}::int, ${isoTime(now())}::timestamptz) on conflict (k) do update set c = case when hits.slot = excluded.slot then hits.c + ${by}::int else ${by}::int end, slot = excluded.slot, at = excluded.at returning c`;
    if (r.c > most) {
      if (by === 1) {
        if (full.size > 5000) full.clear();
        full.set(k, slot);
      } else full.delete(k);
      throw new Refuse(why, 429);
    }
    if (Math.random() < 0.01) await sql`delete from hits where at < ${isoTime(now() - 3 * DAY_MS)}::timestamptz`;
    if (by < 0) full.delete(k);
    return r.c;
  };
};
