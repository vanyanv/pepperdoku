// Player accounts. Neon Auth emails a one-time code and checks it; this keeps the session, the saved
// game and the link to the player's leaderboard entry. Only the nickname is ever shown to others.
import { randomBytes } from 'node:crypto';
import { DAY, MINUTE, Refuse, goneKey, handler, hash, inbox, limiter, lookOf, nickname, readBody, solvedHow, tally } from './shared.js';
import { tidyJar } from '../../game/packs.js';
import { DEAR, FIND, HINT, SLIP } from '../../game/points.js';
import { troubleKey } from './mail.js';
import { chests } from './chests.js';
import { pals } from './friends.js';

const YEAR = 365 * DAY, COOKIE = 'pd', MAX_SAVE = 800_000;
const cookie = (v, age) => `${COOKIE}=${v}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;

/** Other players' pages are worked out from these parts of a save, so they hold only what the game itself writes there. The rest passes as it is. */
export function tidy(save) {
  const s = { ...save }, small = v => v != null && JSON.stringify(v).length < 200, count = v => Number.isFinite(v) && v >= 0;
  const only = (o, most, key, good) => { const out = {}; let n = 0; if (o && typeof o === 'object' && !Array.isArray(o)) for (const k of Object.keys(o)) { if (n >= most) break; if (key.test(k) && good(o[k])) { out[k] = o[k]; n++; } } return out; };
  for (const [f, most, key, good] of [['stars', 40000, /^\d{1,6}$/, count], ['daily', 4000, /^\d{4}-\d\d-\d\d$/, small], ['late', 4000, /^\d{4}-\d\d-\d\d$/, small]]) if (f in s) s[f] = only(s[f], most, key, good);
  for (const f of ['won', 'rushed']) if (f in s && !count(s[f])) s[f] = 0;
  if ('jar' in s) s.jar = tidyJar(s.jar); if ('packs' in s) s.packs = typeof s.packs?.log === 'string' && s.packs.log.length <= 60000 ? { log: s.packs.log, of: /^[0-9a-f]{16}$/.test(s.packs.of) ? s.packs.of : '' } : { log: '' };
  if ('picks' in s) { const p = s.picks || {}, id = v => typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : ''; s.picks = { wear: id(p.wear), wearAt: count(p.wearAt) ? p.wearAt : 0, card: id(p.card), cardAt: count(p.cardAt) ? p.cardAt : 0 }; }
  if ('cards' in s && JSON.stringify(s.cards ?? null).length > 61000) s.cards = {}; return s;
}

export function accounts({ sql, auth, rude = () => false, salt = '', now = () => Date.now(), daily = 50, person = async () => true, unsure = 15 }) {
  const limit = limiter({ sql, salt, now }), book = chests({ sql, now });
  const token = req => { const m = /(?:^|;\s*)pd=([0-9a-f]{64})(?:;|$)/.exec(req.headers.get('cookie') || ''); return m ? hash('session:' + m[1]) : ''; };
  /** Who is signed in on this request, or null. */
  async function session(req) {
    const t = token(req); if (!t) return null;
    const [a] = await sql`select a.uid, a.pid, a.email, a.rev, a.boss, p.name from sessions s join accounts a on a.uid = s.uid join players p on p.pid = a.pid where s.token = ${t} and s.at > ${new Date(now() - YEAR).toISOString()}::timestamptz`;
    return a || null;
  }
  const need = async req => { const a = await session(req); if (!a) throw new Refuse('signed out', 401); return a; };
  const mail = e => { const s = String(e ?? '').trim().toLowerCase(); if (s.length > 200 || /\p{Cc}/u.test(s) || !/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(s)) throw new Refuse('That email doesn’t look right.'); return s; };
  async function profile(a, rev) {
    const [t] = await sql`select count(*)::int as days, min(total)::int as best from scores where pid = ${a.pid}`;
    const [p] = await sql`select points, levels, (select count(*)::int + 1 from players q join accounts b on b.pid = q.pid where q.name is not null and q.odd is null and q.points > p.points) as rank from players p where pid = ${a.pid}`;
    const [k] = rev === a.rev ? [] : await sql`select save from accounts where uid = ${a.uid}`;
    return { ok: true, name: a.name, email: a.email, rev: a.rev, points: p.points, levels: p.levels, rank: p.rank, days: t.days, best: t.best, ...(a.boss && { boss: true }), how: await solvedHow(sql, a.pid), ...await pals(sql, a.pid), ...(k ? { save: k.save } : {}) };
  }
  const doing = {
    async code(req, b) {
      const email = mail(b.email);
      // An address runs out of its own tries before it can use up those of the mailbox, so nobody can lock another player out from one place.
      const box = inbox(email); await limit(req, 'code', 10 * MINUTE, 6); await limit(req, 'code:day', DAY, 15); await limit(req, 'code:wide', DAY, 40, { parts: 3 }); await limit(req, 'code:' + box, DAY, 5);
      const [known] = await sql`select 1 from accounts where email = ${email}`; // players who already have an account keep their own share of the day's mail
      // Callers that don't pass the bot check share a few codes a day, so a script can't use up everyone's or a mailbox's, and a player with an unusual browser still gets in.
      if (!await person(req)) await limit(null, known ? 'codes:unsure:known' : 'codes:unsure', DAY, unsure, { why: 'We could not check your browser just now. Please try another one, or try again tomorrow.' });
      await limit(null, 'code:' + box, 60 * MINUTE, 8); await limit(null, 'code:day:' + box, DAY, 12);
      await limit(null, known ? 'codes:known' : 'codes', DAY, known ? Math.ceil(daily * .6) : daily, { why: 'Pepper’s mailbag is full for today. Please try again tomorrow.' });
      const r = await auth('/email-otp/send-verification-otp', { email, type: 'sign-in' });
      if (!r.ok) { console.error('account code', r.status, r.code); throw new Refuse('The code could not be sent. Please try again in a minute.', 502); }
      const [bad] = await sql`delete from hits where k = ${troubleKey(email, salt)} returning k`; if (bad) throw new Refuse('The code could not be sent. Please try again in a minute.', 502); // left by mail.js
      return { ok: true };
    },
    async enter(req, b) {
      const email = mail(b.email), otp = String(b.otp ?? '').replace(/\D/g, ''); if (otp.length !== 6) throw new Refuse('The code has 6 digits.');
      await limit(req, 'enter', 10 * MINUTE, 20); await limit(req, 'enter:' + email, 10 * MINUTE, 10); await limit(null, 'enter:' + email, 10 * MINUTE, 40);
      const r = await auth('/sign-in/email-otp', { email, otp });
      if (!r.ok || !r.data?.user?.id) { if (r.status >= 500) { console.error('account enter', r.status, r.code); throw new Refuse('The sign-in is napping. Please try again in a minute.', 502); } throw new Refuse(/EXPIRED|TOO_MANY/.test(r.code) ? 'That code has run out. Ask for a new one.' : 'That’s not the code. Check the newest email.'); }
      const uid = String(r.data.user.id), fresh = hash('account:' + randomBytes(24).toString('hex'));
      let [a] = await sql`select uid, pid, email, rev, boss from accounts where uid = ${uid}`; const isNew = !a;
      if (!a) {
        await sql`insert into players (pid) values (${fresh})`;
        await sql`insert into accounts (uid, pid, email) values (${uid}, ${fresh}, ${email}) on conflict do nothing`;
        [a] = await sql`select uid, pid, email, rev, boss from accounts where uid = ${uid}`; if (a.pid !== fresh) await sql`delete from players where pid = ${fresh}`;
      } else if (a.email !== email) await sql`update accounts set email = ${email} where uid = ${uid}`;
      if (typeof b.key === 'string' && /^[0-9a-f]{32}$/.test(b.key)) { // times from before signing in move to the account; its own times win
        const dev = hash('player:' + b.key);
        await sql`insert into runs (pid, day, at, turn, trail) select ${a.pid}, day, at, turn, trail from runs where pid = ${dev} on conflict do nothing`;
        await sql`insert into plays (pid, lvl, at) select ${a.pid}, lvl, at from plays where pid = ${dev} on conflict do nothing`;
        for (const { day } of await sql`select day::text as day from scores where pid = ${dev}`) if ((await sql`select 1 from hits where k = ${goneKey(salt, email, day)}`).length) await sql`delete from scores where pid = ${dev} and day = ${day}::date`;
        // moved in one step, so it can't land in two accounts. If the account had already opened that day, the time runs from then
        await sql`with s as (delete from scores where pid = ${dev} returning *) insert into scores (pid, day, ms, misses, hints, finds, total, at, odd, way)
                  select ${a.pid}, s.day, s.ms, s.misses, s.hints, s.finds, case when r.at < o.at then greatest(s.total, s.ms + case when s.day >= ${DEAR}::date then ${HINT}::int * (s.misses + s.hints) + ${FIND}::int * s.finds else ${SLIP}::int * (s.misses + s.hints + s.finds) end + least(300000, greatest(0, extract(epoch from s.at - r.at) * 1000 - s.ms - 10000))::int) else s.total end, s.at, s.odd, s.way from s left join runs r on r.pid = ${a.pid} and r.day = s.day left join runs o on o.pid = ${dev} and o.day = s.day
                  where r.at is null or r.at = o.at or jsonb_array_length(r.trail) = 0 on conflict do nothing`; // guesses the account already made that day stand: a fresh start as a guest can't replace them
        await sql`update players p set luck = d.luck, old = d.old, steps = d.steps from players d where p.pid = ${a.pid} and d.pid = ${dev} and d.luck is not null and not exists (select 1 from accounts where pid = ${a.pid} and (coalesce(save->'cards'->>'log', '') <> '' or coalesce(save->'packs'->>'log', '') <> ''))`; // the chests and packs a guest opened move along, unless the account already has a card book
        await sql`update players set name = coalesce(name, (select name from players where pid = ${dev})) where pid = ${a.pid}`;
        await sql`delete from players where pid = ${dev}`; await tally(sql, a.pid);
      }
      const t = randomBytes(32).toString('hex'); await sql`insert into sessions (token, uid, at) values (${hash('session:' + t)}, ${uid}, ${new Date(now()).toISOString()}::timestamptz)`;
      const [p] = await sql`select name from players where pid = ${a.pid}`;
      return { ...await profile({ ...a, email, name: p.name }, -1), isNew, cookie: cookie(t, YEAR / 1000) };
    },
    async me(req, b) { return profile(await need(req), b.rev); },
    async name(req, b) { const a = await need(req), s = nickname(b.name, rude), look = lookOf(s), taken = async () => (await sql`select p.name from players p join accounts c on c.pid = p.pid where p.name is not null and p.pid <> ${a.pid}`).some(p => lookOf(p.name) === look);
      const no = () => { throw new Refuse('Somebody already has that name.'); }; if (await taken()) no();
      await sql`update players set name = ${s} where pid = ${a.pid}`; if (await taken()) { await sql`update players set name = ${a.name} where pid = ${a.pid}`; if (a.name && (await sql`select p.name from players p join accounts c on c.pid = p.pid where p.name is not null and p.pid <> ${a.pid}`).some(p => lookOf(p.name) === lookOf(a.name))) await sql`update players set name = null where pid = ${a.pid}`; no(); } // two people asking at once. Every name written is checked again, also the old one put back
      return { ok: true, name: s }; },
    async sync(req, b) { // saves only on top of the version this device last saw, so two phones never overwrite each other
      const a = await need(req); if (!b.save || typeof b.save !== 'object' || Array.isArray(b.save) || !Number.isInteger(b.rev) || Math.abs(b.rev) > 2e9) throw new Refuse('bad save'); await limit(null, 'sync:' + a.uid, 60 * MINUTE, 400);
      const [r] = await sql`update accounts set save = ${JSON.stringify(tidy(b.save))}::jsonb, rev = rev + 1 where uid = ${a.uid} and rev = ${b.rev} returning rev`;
      if (r) { await book.seen(a.pid, b.save.cards?.log); return { ok: true, rev: r.rev }; }
      const [k] = await sql`select save, rev from accounts where uid = ${a.uid}`; return { ok: false, rev: k.rev, save: k.save };
    },
    async out(req) { const t = token(req); if (t) await sql`delete from sessions where token = ${t}`; return { ok: true, cookie: cookie('', 0) }; },
    async delete(req) { // the account, its saved game, times, nickname and email
      const a = await need(req);
      const marks = []; for (const { day } of await sql`select day::text as day from runs where pid = ${a.pid} and day > ${new Date(now() - 3 * DAY).toISOString()}::timestamptz`) marks.push(...await sql`insert into hits (k, slot, c, at) values (${goneKey(salt, a.email, day)}, 0, 1, ${new Date(now()).toISOString()}::timestamptz) on conflict (k) do nothing returning k`);
      try { await sql`select forget_user(${a.uid}::uuid)`; } catch (e) { for (const { k } of marks) await sql`delete from hits where k = ${k}`; throw e; } // still here, so today still counts
      await sql`delete from hits where k = ${troubleKey(a.email, salt)}`; await sql`delete from players where pid = ${a.pid}`; // email first: if it fails, the player is still signed in and can try again
      return { ok: true, cookie: cookie('', 0) };
    },
  };
  const POST = handler(async req => {
    await limit(req, 'account', MINUTE, 60);
    const b = await readBody(req, MAX_SAVE); if (typeof b.do !== 'string' || !Object.hasOwn(doing, b.do)) throw new Refuse('bad request'); return doing[b.do](req, b);
  });
  return { POST, session };
}

/** Talks to Neon Auth's own address, server to server. */
export const neonAuth = (base, origin) => async (path, body) => {
  const r = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) });
  const data = await r.json().catch(() => null); return { ok: r.ok, status: r.status, code: String(data?.code || data?.message || ''), data };
};
