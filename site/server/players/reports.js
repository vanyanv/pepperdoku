// What players tell us: about somebody else, or that something is wrong with the game. Nothing happens by itself: somebody looks at it (review/).
import { DAY_MS } from '../../../game/lib/dates.js';
import { SENT_NAME_MOST, TROUBLE_KINDS, TROUBLE_TEXT_MOST } from '../../../game/rules/limits.js';
import { Refuse, badRequest, playerGone } from '../lib/errors.js';
import { randomHex } from '../lib/secrets.js';

/** The version, the size of the page, the browser and the system, and nothing else that could say who it was. */
const ABOUT = /^\d{1,4}\.\d{1,4}\.\d{1,4} \d{1,5}x\d{1,5} [A-Z][a-z]{1,9} [A-Za-z]{1,9}$/;
/** So long what was wrong is kept. */
const KEEP = 180 * DAY_MS;

export const reports = ({ sql, now, stamp, limit, guests }) => ({
  async report({ pid, account, who: name, what }, req) {
    // a player is known to others by nickname, so that is what comes in. Nothing happens by itself: somebody looks at it
    if (typeof name !== 'string' || !name || name.length > SENT_NAME_MOST || !['name', 'other'].includes(what))
      throw badRequest();
    await limit(req, 'report', DAY_MS, 10, { parts: 3 });
    await limit(null, 'report:' + pid, DAY_MS, 10);
    const [p] = await sql`select p.pid from players p join accounts a on a.pid = p.pid where p.name = ${name}`;
    if (!p) throw playerGone();
    if (p.pid === pid) throw new Refuse('That’s you!');
    if (!(await guests.isKnown(pid))) await guests.welcome(pid, req, account);
    await sql`insert into reports (pid, by, what, name, at) values (${p.pid}, ${pid}, ${what}, ${name}, ${stamp()}::timestamptz) on conflict (pid, by) do update set what = excluded.what, name = excluded.name, at = excluded.at, done = false where reports.name <> excluded.name`;
    return { ok: true }; // the same one again changes nothing, a new nickname can be reported anew
  },
  async trouble({ account, what, about, text = '' }, req) {
    // something is wrong with the game. From a guest only what was picked, without anything that says who it was
    if (
      !TROUBLE_KINDS.includes(what) ||
      typeof about !== 'string' ||
      !ABOUT.test(about) ||
      typeof text !== 'string' ||
      text.length > TROUBLE_TEXT_MOST ||
      (text && !account)
    )
      throw badRequest();
    await limit(req, 'trouble', DAY_MS, 5, { parts: 3 });
    await limit(null, 'troubles', DAY_MS, 200);
    await sql`delete from troubles where at < ${stamp(now() - KEEP)}::timestamptz`;
    await sql`insert into troubles (id, pid, what, about, text, at) values (${randomHex(32)}, ${account ? account.pid : null}, ${what}, ${about}, ${text}, ${stamp()}::timestamptz)`;
    return { ok: true };
  },
});
