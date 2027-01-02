// Marks: rows in the table hits that say only "this has happened". Their names are made from an email address and can't be read back.
// The same table also holds the counts (limiter.js) and the locks (one-at-a-time.js). Rows older than three days are swept away, see limiter.js.
import { DAY_MS } from '../../../game/lib/dates.js';
import { shortHash } from './hash.js';
import { isoTime } from './iso-time.js';

/** One mailbox can be written in many ways. Only for counting: an account always keeps the address as it was typed. */
export const mailboxOf = email => {
  const at = email.lastIndexOf('@'),
    host = email
      .slice(at + 1)
      .normalize('NFKC')
      .replace(/\.$/, ''),
    g = /^(gmail|googlemail)\.com$/.test(host),
    who = email.slice(0, at).replace(/(.)\+.*$/, '$1');
  return `${g ? who.replaceAll('.', '') : who}@${g ? 'gmail.com' : host}`;
};
/** A mark that an address already had its go at a day's puzzle, kept three days so deleting an account isn't a second go. */
export const playedKey = (salt, email, day) => shortHash(`${salt}:gone:${mailboxOf(email)}:${day}`);
/** A mark that lasts a year, made from an email address, for what must not end with a new account: somebody's no, and a nickname taken away. what: the player who said no, or the nickname as lookOf writes it. */
export const lastingKey = (salt, email, kind, what) => shortHash(`${salt}:${kind}:${mailboxOf(email)}:${what}`);
/** A note that a code could not be mailed. The mail goes out in a request of its own, so this is how the sign-in hears of it. */
export const troubleKey = (email, salt) => shortHash(`${salt}:mail trouble:${email}`);

export const hasMark = async (sql, key) => (await sql`select 1 from hits where k = ${key}`).length > 0;
export const dropMark = (sql, key) => sql`delete from hits where k = ${key}`;
/** Writes down marks that last. They are dated a year ahead, so the sweep leaves them alone until then. */
export const addLastingMarks = (sql, now, keys) =>
  sql`insert into hits (k, slot, c, at) select value, 0, 1, ${isoTime(now + 365 * DAY_MS)}::timestamptz from jsonb_array_elements_text(${JSON.stringify([...new Set(keys)])}::jsonb) on conflict (k) do update set at = excluded.at`;
