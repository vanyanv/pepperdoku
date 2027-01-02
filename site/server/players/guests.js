// Players without an account: a random key in their browser, of which only a hash is kept here.
import { DAY_MS } from '../../../game/lib/dates.js';
import { dayOfNumber } from '../lib/iso-time.js';
import { oneOf } from '../lib/sql-parts.js';

/** New guests a day from one address, and in all. */
const GUESTS = 120,
  ALL_GUESTS = 5000;
/** Guests a day from one address who may have their first packs. */
const LUCKY = 30;
/** Who hasn't come back for so long is forgotten, except for the seeds of their packs. */
const IDLE = 180 * DAY_MS;

export function createGuests({ sql, now, stamp, limit }) {
  /** Writes a player down who may be new. */
  const add = pid => sql`insert into players (pid) values (${pid}) on conflict do nothing`;
  async function forgetIdle() {
    const old = stamp(now() - IDLE),
      idle = (
        await sql`select pid from players p where p.at < ${old}::timestamptz and not exists (select 1 from accounts a where a.pid = p.pid) and not exists (select 1 from runs r where r.pid = p.pid and r.at > ${old}::timestamptz) and not exists (select 1 from plays r where r.pid = p.pid and r.at > ${old}::timestamptz)
      and (p.luck is null or exists (select 1 from runs r where r.pid = p.pid) or exists (select 1 from plays r where r.pid = p.pid) or exists (select 1 from scores r where r.pid = p.pid)) limit 500`
      ).map(p => p.pid);
    if (!idle.length) return;
    await sql`delete from plays where pid in ${oneOf(idle)}`;
    await sql`delete from scores where pid in ${oneOf(idle)}`;
    await sql`delete from runs where pid in ${oneOf(idle)}`;
    await sql`delete from players p where luck is null and pid in ${oneOf(idle)} and not exists (select 1 from accounts a where a.pid = p.pid)`;
  }
  /** Counts a new player without an account. There are only so many a day, from one address and in all. Now and then those who never came back are forgotten. */
  async function count(req, account) {
    if (account) return;
    await limit(req, 'guest', DAY_MS, GUESTS, { parts: 3 });
    const n = await limit(null, 'guests', DAY_MS, ALL_GUESTS, {
      why: 'Pepper has met so many new players today. Please try again tomorrow.',
    });
    if (n % 50 === 1) await forgetIdle();
  }
  /** The same, and writes them down. */
  async function welcome(pid, req, account) {
    await count(req, account);
    await add(pid);
  }
  return {
    add,
    count,
    welcome,
    /** Is there such a player already? */
    isKnown: async pid => (await sql`select 1 from players where pid = ${pid}`).length > 0,
    /** Before a player's first seeds: is there such a player, and may this address have more of them? */
    async lucky(pid, req, account) {
      const [p] = await sql`select luck is not null as has from players where pid = ${pid}`;
      if (!account && !p?.has) await limit(req, 'luck', DAY_MS, LUCKY, { parts: 3 });
      if (!p) await welcome(pid, req, account);
    },
    actions: {
      /** Erases a player. */
      async leave({ pid }) {
        // erased on a device without an account. The last two days stay, unnamed, so erasing is not a second go
        const keep = dayOfNumber(Math.floor(now() / DAY_MS) - 1);
        await sql`delete from scores where pid = ${pid} and day < ${keep}::date`;
        await sql`delete from runs where pid = ${pid} and day < ${keep}::date`;
        await sql`delete from players p where pid = ${pid} and not exists (select 1 from accounts a where a.pid = p.pid) and not exists (select 1 from runs r where r.pid = p.pid)`;
        return { ok: true };
      },
    },
  };
}
