// A lock for one player.
import { randomInt } from 'node:crypto';
import { wait } from '../../../game/lib/waiting.js';
import { busy } from './errors.js';
import { shortHash } from './hash.js';
import { isoTime } from './iso-time.js';

/** Runs something for one player at a time. Whoever comes meanwhile waits a moment, and then hears that the server is busy, which every copy of the game tries again later. */
export async function oneAtATime({ sql, salt, now }, what, fn) {
  const k = shortHash(`${salt}:alone:${what}`),
    mine = randomInt(1, 2 ** 47);
  for (let tries = 0; tries < 12; tries++) {
    const got =
      await sql`insert into hits (k, slot, c, at) values (${k}, ${mine}, 1, ${isoTime(now())}::timestamptz) on conflict (k) do update set slot = excluded.slot, at = excluded.at where hits.at < ${isoTime(now() - 20000)}::timestamptz returning 1 as ok`;
    if (got.length)
      try {
        return await fn();
      } finally {
        await sql`delete from hits where k = ${k} and slot = ${mine}`;
      }
    await wait(100 + Math.random() * 150);
  }
  throw busy();
}
