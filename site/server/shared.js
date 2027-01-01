// Pieces both server functions use.
import { createHash, randomInt } from 'node:crypto';

export const DAY = 864e5,
  MINUTE = 60000;
export const hash = t => createHash('sha256').update(t).digest('hex');
export class Refuse extends Error {
  constructor(why, status = 400) {
    super(why);
    this.status = status;
  }
}

/** The iPhone app's page has this origin. Any program can claim it, so it earns no trust: only a token instead of a cookie, and a small share of the mail. */
const APP = 'capacitor://localhost';
export const isApp = req => req.headers.get('origin') === APP;
const allow = req => ({ Vary: 'Origin', ...(isApp(req) && { 'Access-Control-Allow-Origin': APP }) });
/** A browser asks this before the app's page may call. Everybody else gets an answer that allows nothing. */
export const options = async req =>
  new Response(null, {
    status: 204,
    headers: {
      ...allow(req),
      ...(isApp(req) && {
        'Access-Control-Allow-Headers': 'content-type, x-pepper-key, x-pepper-app, authorization',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Max-Age': '86400',
      }),
    },
  });
const version = v =>
  /^\d{1,4}(\.\d{1,4}){0,2}$/.test(v ?? '') ? v.split('.').reduce((a, x, i) => a + x * 1e4 ** (2 - i), 0) : -1;
/** Turns a function's answer, or its refusal, into a response. An answer's `cookie` becomes a header. min: the oldest app that may still call. */
export const handler = (fn, min) => async req => {
  const json = (data, status = 200, cookie) =>
    new Response(JSON.stringify(data), {
      status,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
        ...allow(req),
        ...(cookie && !isApp(req) && { 'Set-Cookie': cookie }),
      },
    });
  try {
    if (isApp(req) && version(req.headers.get('x-pepper-app')) < version(min))
      throw new Refuse('There is a newer PepperDoku. Please update the app.', 426);
    const { cookie, ...data } = await fn(req);
    return json(data, 200, cookie);
  } catch (e) {
    if (e instanceof Refuse) return json({ error: e.message }, e.status);
    console.error('server', e.message);
    return json({ error: 'Pepper’s server is napping. Try again soon.' }, 503);
  }
};
export async function readBody(req, most) {
  const from = req.headers.get('origin'),
    host = req.headers.get('host');
  if (from && host && !isApp(req) && (!URL.canParse(from) || new URL(from).host !== host))
    throw new Refuse('wrong site', 403);
  const t = await req.text();
  if (t.length > most) throw new Refuse('too big', 413);
  if (t.includes('\\u0000')) throw new Refuse('bad request'); // the database can't hold it
  let b;
  try {
    b = JSON.parse(t);
  } catch {
    throw new Refuse('bad request');
  }
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw new Refuse('bad request');
  return b;
}
/** Counts per address (or per name when req is null) in fixed windows. Addresses are stored only as a hash that changes daily. */
export function network(ip, parts = 4) {
  // one home can hold endless IPv6 addresses, so only the first parts count, however the address is written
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
      k = hash(`${salt}:${Math.floor(at / DAY)}:${what}:${ip}`).slice(0, 32);
    if (by === 1 && full.get(k) === slot) throw new Refuse(why, 429);
    const [r] =
      await sql`insert into hits (k, slot, c, at) values (${k}, ${slot}, ${by}::int, ${new Date(now()).toISOString()}::timestamptz) on conflict (k) do update set c = case when hits.slot = excluded.slot then hits.c + ${by}::int else ${by}::int end, slot = excluded.slot, at = excluded.at returning c`;
    if (r.c > most) {
      if (by === 1) {
        if (full.size > 5000) full.clear();
        full.set(k, slot);
      } else full.delete(k);
      throw new Refuse(why, 429);
    }
    if (Math.random() < 0.01)
      await sql`delete from hits where at < ${new Date(now() - 3 * DAY).toISOString()}::timestamptz`;
    if (by < 0) full.delete(k);
    return r.c;
  };
};
/** Runs something for one player at a time. Whoever comes meanwhile waits a moment, and then hears that the server is busy, which every copy of the game tries again later. */
export async function alone({ sql, salt, now }, what, fn) {
  const k = hash(`${salt}:alone:${what}`).slice(0, 32),
    mine = randomInt(1, 2 ** 47),
    stamp = t => new Date(t).toISOString();
  for (let tries = 0; tries < 12; tries++) {
    const got =
      await sql`insert into hits (k, slot, c, at) values (${k}, ${mine}, 1, ${stamp(now())}::timestamptz) on conflict (k) do update set slot = excluded.slot, at = excluded.at where hits.at < ${stamp(now() - 20000)}::timestamptz returning 1 as ok`;
    if (got.length)
      try {
        return await fn();
      } finally {
        await sql`delete from hits where k = ${k} and slot = ${mine}`;
      }
    await new Promise(r => setTimeout(r, 100 + Math.random() * 150));
  }
  throw new Refuse('busy', 503);
}
/** How one player is known to another besides the nickname, which can change. Everybody gets another one for the same player, so it tells nothing to anybody else. */
export const pairId = (salt, me, you) => hash(`${salt}:pair:${me}:${you}`).slice(0, 12);
// The overall score: every level counts once, at its first solve, and each daily adds a smaller bonus.
export const tally = (sql, pid) => sql`
  update players p set points = coalesce(v.points, 0) + coalesce(d.points, 0), levels = coalesce(v.n, 0)
  from (select sum(points)::int as points, count(*)::int as n from solves where pid = ${pid}) v, (select sum(50 + greatest(0, 50 - total / 6000))::int as points from scores where pid = ${pid} and odd is null) d where p.pid = ${pid} returning p.levels`;
/** How a player's levels went at the first solve: perfect, one slip or hint, or more. Solves from before slips were kept are read back from their points. */
export const solvedHow = async (sql, pid) =>
  (
    await sql`
  select count(*) filter (where h = 0)::int as perfect, count(*) filter (where h = 1)::int as one, count(*) filter (where h > 1)::int as more
  from (select coalesce(misses + hints + finds, case when points >= 30 + lvl / 50 then 0 when points >= .7 * (30 + lvl / 50) then 1 else 2 end) as h from solves where pid = ${pid}) s`
  )[0];
/** From this day on the daily puzzle comes from the server, and every guess is sent as it is made. build.mjs tells the game. */
export const DEALT = '2026-12-26';
/** From this day on a level earns points only if the server saw it being opened. build.mjs tells the game. */
export const WATCHED = '2026-12-29';
/** Sign-in codes a day: new players and those with an account, on the website and in the app. On the website each has its own share. The app, and browsers that fail the bot check (inside the website's shares), have one for both, so what is left of it tells nobody who has an account. All of them fit under the 100 mails a day that Resend sends for free. */
export const MAILS = { web: 50, webKnown: 30, app: 18, unsure: 20, all: 98, again: 10 }; // again: how many of these can be codes for a mailbox that already had three that day
/** One mailbox can be written in many ways. Only for counting: an account always keeps the address as it was typed. */
export const inbox = email => {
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
export const goneKey = (salt, email, day) => hash(`${salt}:gone:${inbox(email)}:${day}`).slice(0, 32);
/** A mark that lasts a year, made from an email address, for what must not end with a new account: somebody's no, and a nickname taken away. what: the player who said no, or the nickname as lookOf writes it. */
export const lasting = (salt, email, kind, what) => hash(`${salt}:${kind}:${inbox(email)}:${what}`).slice(0, 32);
/** Writes down marks that last. */
export const mark = (sql, now, keys) =>
  sql`insert into hits (k, slot, c, at) select value, 0, 1, ${new Date(now + 365 * DAY).toISOString()}::timestamptz from jsonb_array_elements_text(${JSON.stringify([...new Set(keys)])}::jsonb) on conflict (k) do update set at = excluded.at`;
// Names that look the same are the same: case, accents, spacing, 0/o, 1/l/i and Cyrillic, Greek or Armenian twins.
const TWINS = Object.fromEntries(
  [...'авеёкмнорстухіјѕԁԛԝαβεικμνορτυχ01iɑı|օսոհզցյøɵđɗɖħłƚŧƭƙƈƀɓƃɠɲƞƥƿƴƶʋɔɩɨɛǝəɯ'].map((c, i) => [
    c,
    [...'abeekmhopctyxljsdqwabelkmvoptyxollallounhqgjoodddhllttkcbbbgnnppyzvolleeem'][i],
  ]),
);
export const lookOf = s =>
  [
    ...s
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[\p{M} _.'-]/gu, ''),
  ]
    .map(c => TWINS[c] || c)
    .join('');
const RESERVED = new Set(['mod', 'official', 'staff', 'system'].map(lookOf)),
  NEVER = ['admin', 'moderator', 'support', 'pepperdoku', 'hitler'].map(lookOf),
  FINE = new RegExp(['badminton', 'supporter'].map(lookOf).join('|'), 'g'); // the first as a whole name, the others also inside one. FINE: words that hold one and mean no harm
// Every letter of a name comes from one alphabet, so nobody can write another player's name with look-alikes. Japanese and Korean are written with more than one. The signs that go with a letter, as in Hindi or Thai, belong to its alphabet.
const plain =
  'Cyrillic Greek Armenian Hebrew Arabic Devanagari Bengali Gurmukhi Gujarati Tamil Telugu Kannada Malayalam Sinhala Thai Lao Myanmar Khmer Georgian Ethiopic'
    .split(' ')
    .map(s => new RegExp(`^\\p{Script=${s}}$`, 'u'));
const ALPHABETS = [
  /^(?![\u01c0-\u01c3])[a-z\u00aa\u00ba\u00c0-\u024f\u1e00-\u1eff]$/iu,
  ...plain,
  /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]$/u,
  /^[\p{Script=Hangul}\p{Script=Han}]$/u,
];
/** Players by nickname, however it is written. looked: the name that `look` was worked out from. Names that are new or were written elsewhere are worked out first. */
export async function called(sql, name) {
  for (let more = true; more;) {
    const l =
      await sql`select pid, name from players where name is not null and looked is distinct from name limit 1000`;
    more = l.length === 1000;
    if (l.length)
      await sql`update players p set look = x.look, looked = x.name from jsonb_to_recordset(${JSON.stringify(l.map(p => ({ ...p, look: lookOf(p.name) })))}::jsonb) as x(pid text, name text, look text) where p.pid = x.pid and p.name = x.name`;
  }
  return sql`select p.pid, p.name from players p join accounts a on a.pid = p.pid where p.look = ${lookOf(name)} and p.looked = p.name`;
}
export function nickname(t, rude) {
  const s = String(t ?? '')
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .trim();
  if (
    [...s].length < 2 ||
    [...s].length > 14 ||
    !/^[\p{L}0-9][\p{L}\p{M}0-9 _.'-]*$/u.test(s) ||
    /(^|[^\p{L}\p{M}])\p{M}|\p{M}{3}/u.test(s)
  )
    throw new Refuse('Use 2 to 14 letters or numbers.');
  if (/[\p{Default_Ignorable_Code_Point}]/u.test(s)) throw new Refuse('Use 2 to 14 letters or numbers.');
  const bare = s.replace(/[ _.'-]/g, ''),
    spelled = /(^|[ _.'-])[\p{L}\p{N}]([ _.'-]+[\p{L}\p{N}]){2,}($|[ _.'-])/u.test(s); // "a b c" is read as one word
  if (
    rude(s) ||
    (spelled && rude(bare)) ||
    RESERVED.has(lookOf(s)) ||
    NEVER.some(w => lookOf(s).replace(FINE, '').includes(w))
  )
    throw new Refuse('Please pick a different name.');
  const letters = s.match(/[\p{L}\p{M}]/gu) || [];
  if (!ALPHABETS.some(a => letters.every(c => a.test(c)))) throw new Refuse('Please use one alphabet.'); // look-alike letters copy someone else's name
  return s;
}
