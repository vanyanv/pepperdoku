// Player accounts. Neon Auth emails a one-time code and checks it; this keeps the session, the saved
// game and the link to the player's leaderboard entry. Only the nickname is ever shown to others.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import {
  DAY,
  MAILS,
  MINUTE,
  Refuse,
  called,
  goneKey,
  handler,
  hash,
  inbox,
  isApp,
  lasting,
  limiter,
  lookOf,
  mark,
  nickname,
  options,
  readBody,
  solvedHow,
  tally,
} from './shared.js';
import { CHEST_LOG_MOST, HIDDEN_PLAYERS_MOST, LOGIN_CODE_DIGITS, SENT_NAME_MOST } from '../../game/rules/limits.js';
import { SEED } from '../../game/rules/old-chests.js';
import { LONGEST, tidyJar } from '../../game/rules/packs.js';
import { DEAR, FIND, HINT, SLIP } from '../../game/rules/points.js';
import { troubleKey } from './mail.js';
import { JARS, books, better } from './books.js';
import { chests, keeps, packSeed } from './chests.js';
import { pals } from './friends.js';
import { lists } from './lists.js';

const YEAR = 365 * DAY,
  COOKIE = 'pd',
  PASS = 'pg',
  PASS_FOR = 20 * MINUTE,
  MAX_SAVE = 600_000,
  SMALL = 16_000,
  REVIEWER = 'app-review'; // the account App Review signs in to. It has no record at Neon Auth
const RELOAD = 'Signing up has changed a little. Please load the page again, then try once more.'; // a page from before the age question. It says so itself, since only it can't ask
const cookie = (v, age, name = COOKIE) => `${name}=${v}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
const KNOWN = new Set(
  'lvl stars best daily late won naps hints finds rushed rushBest fast cards jar packs picks prefs hide tag'.split(' '),
);

/** Other players' pages are worked out from these parts of a save, so they hold only what the game itself writes there. What this server doesn't know passes as it is, as long as it is small. */
export function tidy(save, to = '9999') {
  const s = { ...save },
    small = v => v != null && JSON.stringify(v).length < 200,
    count = v => Number.isFinite(v) && v >= 0;
  const only = (o, most, key, good) => {
    const out = {};
    let n = 0;
    if (o && typeof o === 'object' && !Array.isArray(o))
      for (const k of Object.keys(o)) {
        if (n >= most) break;
        if (key.test(k) && good(o[k])) {
          out[k] = o[k];
          n++;
        }
      }
    return out;
  };
  for (const f of Object.keys(s)) if (!KNOWN.has(f) && JSON.stringify(s[f] ?? null).length > 1000) delete s[f];
  for (const [f, most, key, good] of [
    ['stars', 40000, /^\d{1,6}$/, count],
    ['daily', 4000, /^\d{4}-\d\d-\d\d$/, small],
    ['late', 4000, /^\d{4}-\d\d-\d\d$/, small],
  ])
    if (f in s) s[f] = only(s[f], most, key, good);
  for (const f of ['won', 'rushed']) if (f in s && !count(s[f])) s[f] = 0;
  if ('jar' in s) s.jar = tidyJar(s.jar, { from: JARS, to });
  if ('packs' in s)
    s.packs =
      typeof s.packs?.log === 'string' && s.packs.log.length <= LONGEST
        ? { log: s.packs.log, of: SEED.test(s.packs.of) ? s.packs.of : '' }
        : { log: '' };
  if ('picks' in s) {
    const p = s.picks || {},
      id = v => (typeof v === 'string' && /^[\w-]{1,40}( [\w-]{1,40}){0,5}$/.test(v) ? v : '');
    s.picks = {
      wear: id(p.wear),
      wearAt: count(p.wearAt) ? p.wearAt : 0,
      card: id(p.card),
      cardAt: count(p.cardAt) ? p.cardAt : 0,
    };
  }
  if (
    'prefs' in s &&
    !(s.prefs && typeof s.prefs === 'object' && !Array.isArray(s.prefs) && JSON.stringify(s.prefs).length < 1000)
  )
    delete s.prefs;
  if ('hide' in s) {
    const h = s.hide || {},
      name = v => typeof v === 'string' && v.length <= SENT_NAME_MOST;
    s.hide = {
      at: count(h.at) ? h.at : 0,
      names: Array.isArray(h.names) ? h.names.filter(name).slice(-HIDDEN_PLAYERS_MOST) : [],
      ids: only(h.ids, HIDDEN_PLAYERS_MOST, /^[0-9a-f]{12}$/, name),
    };
  }
  if ('cards' in s && JSON.stringify(s.cards ?? null).length > CHEST_LOG_MOST + 1000) s.cards = {};
  return s;
}

export function accounts({
  sql,
  auth,
  rude = () => false,
  salt = '',
  now = () => Date.now(),
  daily = MAILS.web,
  person = async () => true,
  unsure = MAILS.unsure,
  min,
  review,
  list = [],
  tops = lists({ sql, now }),
}) {
  const limit = limiter({ sql, salt, now }),
    book = chests({ sql, now, list }),
    own = books({ sql, now, list, box: book });
  /** The session's token: the website keeps it in a cookie, the app sends it along. A cookie never counts for the app. */
  const token = req => {
    const m =
      (!isApp(req) && /(?:^|;\s*)pd=([0-9a-f]{64})(?:;|$)/.exec(req.headers.get('cookie') || '')) ||
      /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get('authorization') || '');
    return m ? hash('session:' + m[1]) : '';
  };
  /** Who is signed in on this request, or null. */
  const known = new WeakMap(),
    session = req => {
      if (!known.has(req)) known.set(req, look(req));
      return known.get(req);
    }; // asked once for each request
  async function look(req) {
    const t = token(req);
    if (!t) return null;
    const [a] =
      await sql`select a.uid, a.pid, a.email, a.rev, a.boss, p.name from sessions s join accounts a on a.uid = s.uid join players p on p.pid = a.pid where s.token = ${t} and s.at > ${new Date(now() - YEAR).toISOString()}::timestamptz`;
    return a || null;
  }
  const need = async req => {
    const a = await session(req);
    if (!a) throw new Refuse('signed out', 401);
    return a;
  };
  const mail = e => {
    const s = String(e ?? '')
      .trim()
      .toLowerCase();
    if (s.length > 200 || /\p{Cc}/u.test(s) || !/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(s))
      throw new Refuse('That email doesn’t look right.');
    return s;
  };
  // Apple's reviewers can't read our mail, so one address gets in with a fixed code. Without both settings there is no such thing.
  const guest = (() => {
      const code = String(review?.code ?? '').trim();
      try {
        return /^\d{6}$/.test(code) && { email: mail(review.email), code };
      } catch {
        return false;
      }
    })(),
    equal = (a, b) => timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));
  async function reviewer(req, otp) {
    // the code never changes, so guesses are counted by the day. The right one is given back
    const at = now(),
      count = async by => {
        await limit(req, 'review', DAY, 10, { by, at, parts: 3 });
        await limit(null, 'review', DAY, 50, { by, at });
      };
    await count(1);
    if (!equal(otp, guest.code)) return { ok: false, status: 400, code: '' };
    await count(-1);
    return { ok: true, status: 200, data: { user: { id: REVIEWER } } };
  }
  // Whoever asks for a code gets a pass along with it, and only the pass of the newest code lets anybody try one. So a stranger can't use up a player's code or their tries.
  const passKey = email => hash(`${salt}:pass:${email}`).slice(0, 32),
    signed = (email, at) => hash(`${salt}:pass:${email}:${at}`).slice(0, 32);
  async function pass(email) {
    const at = Math.floor(now()),
      got =
        await sql`insert into hits (k, slot, c, at) values (${passKey(email)}, ${at}, 1, ${new Date(at).toISOString()}::timestamptz) on conflict (k) do update set slot = greatest(excluded.slot, hits.slot + 1), at = excluded.at returning slot::text as slot`;
    return `${got[0].slot}.${signed(email, got[0].slot)}`;
  }
  async function passed(req, b, email) {
    const m = /^(\d{10,16})\.([0-9a-f]{32})$/.exec(
      (isApp(req)
        ? typeof b.pass === 'string' && b.pass
        : /(?:^|;\s*)pg=([\w.]{40,60})(?:;|$)/.exec(req.headers.get('cookie') || '')?.[1]) || '',
    );
    if (!m || !equal(m[2], signed(email, m[1])) || +m[1] < now() - PASS_FOR) return '';
    return (await sql`select 1 from hits where k = ${passKey(email)} and slot = ${m[1]}::bigint`).length ? m[1] : '';
  }
  /** The saved game, or null when it was sent too often lately. The database gives away only so much a month, and two phones taking turns need far less than this. */
  async function whole(a) {
    const [{ n }] = await sql`select coalesce(length(save::text), 0)::int as n from accounts where uid = ${a.uid}`;
    try {
      await limit(null, 'full:' + a.uid, 60 * MINUTE, 40);
      await limit(null, 'full:day:' + a.uid, DAY, 150);
      if (n > SMALL && (await limit(null, 'full:big:' + a.uid, DAY, 30)) > 3)
        await limit(null, 'full:kb', DAY, 60_000, {
          by: Math.ceil(n / 1000),
        }); /* the first few a day are everybody's own */
    } catch (e) {
      if (e instanceof Refuse) return null;
      throw e;
    }
    return (await sql`select save, rev from accounts where uid = ${a.uid}`)[0];
  }
  async function profile(a, rev) {
    // all at once: nothing in here waits for anything else
    const [[t], [p], ever, k, how, circle] = await Promise.all([
      sql`select count(*)::int as days, min(total)::int as best from scores where pid = ${a.pid}`,
      sql`select levels from players where pid = ${a.pid}`,
      tops.ever(a.pid),
      rev === a.rev ? undefined : whole(a),
      solvedHow(sql, a.pid),
      pals(sql, a.pid),
    ]);
    const had = k === null ? (Number.isInteger(rev) && rev !== a.rev ? rev : -1) : k ? k.rev : a.rev; // without the saved game, the phone keeps the number it had, or it would save on top of what it hasn't seen
    return {
      ok: true,
      name: a.name,
      email: a.email,
      rev: had,
      points: ever.points,
      levels: p.levels,
      rank: ever.rank,
      perfect: ever.perfect,
      days: t.days,
      best: t.best,
      ...(a.boss && { boss: true, suits: true }),
      how,
      ...circle,
      ...(k ? { save: k.save } : {}),
    };
  }
  const doing = {
    async code(req, b) {
      const email = mail(b.email);
      // An address runs out of its own tries before it can use up those of the mailbox, so nobody can lock another player out from one place.
      const box = inbox(email);
      await limit(req, 'code', 10 * MINUTE, 6);
      await limit(req, 'code:day', DAY, 15);
      await limit(req, 'code:wide', DAY, 40, { parts: 3 });
      const sent = async () => {
        const p = await pass(email);
        return { ok: true, ...(isApp(req) ? { pass: p } : { cookie: cookie(p, PASS_FOR / 1000, PASS) }) };
      };
      if (guest && email === guest.email) return sent();
      await limit(req, 'code:' + box, DAY, 5);
      const [known] = await sql`select 1 from accounts where email = ${email}`; // players who already have an account keep their own share of the day's mail
      const full = { why: 'Pepper’s mailbag is full for today. Please try again tomorrow.' },
        again = async n => {
          if (n > 3) await limit(null, 'codes:again', DAY, MAILS.again, full);
        }; // the first three codes for a mailbox come before anybody's fourth
      if (isApp(req)) {
        // the app can't take the bot check, and anybody can claim to be the app. So it has its own small share, and its own count for each mailbox: whatever happens there, the website keeps all of its mail
        await limit(req, 'code:app', DAY, 6, { parts: 3 });
        await again(await limit(null, 'code:app:' + box, DAY, 6));
        await limit(null, 'codes:app', DAY, MAILS.app, full);
      } else {
        // Callers that don't pass the bot check share a few codes a day, so a script can't use up everyone's or a mailbox's, and a player with an unusual browser still gets in.
        if (!(await person(req))) {
          const why = 'We could not check your browser just now. Please try another one, or try again tomorrow.';
          await limit(null, 'code:unsure:' + box, DAY, 3, { why });
          await limit(null, 'codes:unsure', DAY, unsure, {
            why,
          }); /* one share for both, or it would tell who has an account */
        } else {
          await limit(null, 'code:hour:' + box, 60 * MINUTE, 8);
          await again(await limit(null, 'code:day:' + box, DAY, 12));
        }
        await limit(null, known ? 'codes:known' : 'codes', DAY, known ? Math.ceil(daily * 0.6) : daily, full);
      }
      const r = await auth('/email-otp/send-verification-otp', { email, type: 'sign-in' });
      if (!r.ok) {
        console.error('account code', r.status, r.code);
        throw new Refuse('The code could not be sent. Please try again in a minute.', 502);
      }
      const [bad] = await sql`delete from hits where k = ${troubleKey(email, salt)} returning k`;
      if (bad) throw new Refuse('The code could not be sent. Please try again in a minute.', 502); // left by mail.js
      return sent();
    },
    async enter(req, b) {
      const email = mail(b.email),
        otp = String(b.otp ?? '').replace(/\D/g, '');
      if (otp.length !== 6) throw new Refuse('The code has 6 digits.');
      await limit(req, 'enter', 10 * MINUTE, 20);
      await limit(req, 'enter:' + email, 10 * MINUTE, 10);
      const slot = await passed(req, b, email);
      if (!slot) throw new Refuse('That code has run out. Ask for a new one.');
      await limit(null, `enter:${email}:${slot}`, DAY, 12); // counted for each pass, so somebody else's wrong tries never use up this player's
      const r =
        guest && email === guest.email ? await reviewer(req, otp) : await auth('/sign-in/email-otp', { email, otp });
      if (!r.ok || !r.data?.user?.id) {
        if (r.status >= 500) {
          console.error('account enter', r.status, r.code);
          throw new Refuse('The sign-in is napping. Please try again in a minute.', 502);
        }
        throw new Refuse(
          /EXPIRED|TOO_MANY/.test(r.code)
            ? 'That code has run out. Ask for a new one.'
            : 'That’s not the code. Check the newest email.',
        );
      }
      const uid = String(r.data.user.id),
        fresh = hash('account:' + randomBytes(24).toString('hex'));
      let [a] = await sql`select uid, pid, email, rev, boss from accounts where uid = ${uid}`;
      const isNew = !a;
      if (isNew && b.over13 !== true) {
        if (uid !== REVIEWER) await sql`select forget_user(${uid}::uuid)`;
        throw new Refuse(RELOAD);
      } // said only to whoever has the right code, so nobody learns from it who has an account. The address goes again
      if (!a) {
        await sql`insert into players (pid) values (${fresh})`;
        await sql`insert into accounts (uid, pid, email, at) values (${uid}, ${fresh}, ${email}, ${new Date(now()).toISOString()}::timestamptz) on conflict do nothing`;
        [a] = await sql`select uid, pid, email, rev, boss from accounts where uid = ${uid}`;
        if (a.pid !== fresh) await sql`delete from players where pid = ${fresh}`;
      } else if (a.email !== email) await sql`update accounts set email = ${email} where uid = ${uid}`;
      if (typeof b.key === 'string' && /^[0-9a-f]{32}$/.test(b.key)) {
        // times from before signing in move to the account; its own times win
        const dev = hash('player:' + b.key);
        await sql`insert into plays (pid, lvl, at) select ${a.pid}, lvl, at from plays where pid = ${dev} on conflict do nothing`;
        for (const { day } of await sql`select day::text as day from scores where pid = ${dev}`)
          if ((await sql`select 1 from hits where k = ${goneKey(salt, email, day)}`).length)
            await sql`delete from scores where pid = ${dev} and day = ${day}::date`;
        // moved in one step, so it can't land in two accounts. If the account had already opened that day, the time runs from then
        await sql`with o as (delete from runs where pid = ${dev} returning *), s as (delete from scores where pid = ${dev} returning *), moved as (insert into runs (pid, day, at, turn, trail) select ${a.pid}, day, at, turn, trail from o on conflict do nothing) insert into scores (pid, day, ms, misses, hints, finds, total, at, odd, way)
                  select ${a.pid}, s.day, s.ms, s.misses, s.hints, s.finds, case when r.at < o.at then greatest(s.total, s.ms + case when s.day >= ${DEAR}::date then ${HINT}::int * (s.misses + s.hints) + ${FIND}::int * s.finds else ${SLIP}::int * (s.misses + s.hints + s.finds) end + least(300000, greatest(0, extract(epoch from s.at - r.at) * 1000 - s.ms - 10000))::int) else s.total end, s.at, s.odd, s.way from s left join runs r on r.pid = ${a.pid} and r.day = s.day left join o on o.day = s.day
                  where r.at is null or r.at = o.at or jsonb_array_length(r.trail) = 0 on conflict do nothing`; // guesses the account already made that day stand: a fresh start as a guest can't replace them
        await sql`update players p set at = least(p.at, d.at) from players d where p.pid = ${a.pid} and d.pid = ${dev}`;
        // The chests and packs a guest opened move along, once in an account's life and only if it had none. Older pages don't say how many packs that were.
        const said = Number.isInteger(b.packs) ? Math.max(0, b.packs) : null,
          [d] =
            said === 0 && b.cards !== true
              ? []
              : await sql`select levels, extract(epoch from at)::float8 * 1000 as at from players where pid = ${dev} and luck is not null`;
        if (d)
          await sql`update players p set luck = d.luck, old = d.old, steps = d.steps, snow = d.snow, kept = ${keeps(said ?? 1, d, now())}::int, opened = true from players d where p.pid = ${a.pid} and d.pid = ${dev} and d.luck is not null and not p.opened and not exists (select 1 from accounts where pid = ${a.pid} and (coalesce(save->'cards'->>'log', '') <> '' or coalesce(save->'packs'->>'log', '') <> '')) and not exists (select 1 from books where pid = ${a.pid} and log <> '')`;
        await sql`insert into reports (pid, by, what, name, at, done) select pid, ${a.pid}, what, name, at, done from reports where by = ${dev} and pid <> ${a.pid} on conflict (pid, by) do update set what = excluded.what, name = excluded.name, at = excluded.at, done = excluded.done where reports.name <> excluded.name and reports.at <= excluded.at`;
        await sql`update players set name = coalesce(name, (select name from players where pid = ${dev})) where pid = ${a.pid}`;
        await sql`delete from players where pid = ${dev}`;
        await tally(sql, a.pid);
      }
      const t = randomBytes(32).toString('hex');
      await sql`delete from sessions where at < ${new Date(now() - YEAR).toISOString()}::timestamptz`;
      await sql`insert into sessions (token, uid, at) values (${hash('session:' + t)}, ${uid}, ${new Date(now()).toISOString()}::timestamptz)`;
      const [p] = await sql`select name from players where pid = ${a.pid}`;
      return {
        ...(await profile({ ...a, email, name: p.name })),
        isNew,
        ...(isApp(req) ? { token: t } : { cookie: cookie(t, YEAR / 1000) }),
      };
    },
    async me(req, b) {
      return profile(await need(req), b.rev);
    },
    async name(req, b) {
      const a = await need(req),
        s = nickname(b.name, rude),
        look = lookOf(s),
        taken = async name => (await called(sql, name)).some(p => p.pid !== a.pid),
        no = () => {
          throw new Refuse('Somebody already has that name.');
        };
      if (a.name === s) return { ok: true, name: s };
      const barred = () => {
        throw new Refuse('Please pick a different name.');
      };
      if ((await sql`select 1 from hits where k = ${lasting(salt, a.email, 'barred', look)}`).length) barred();
      if (await taken(s)) no();
      if (a.name)
        await limit(null, 'name:' + a.pid, DAY, 5, {
          why: 'That’s a lot of new names for one day. Try again tomorrow.',
        }); // the others have to be able to tell who is who
      if (
        !(
          await sql`update players set name = ${s}, look = ${look}, looked = ${s} where pid = ${a.pid} and not barred @> to_jsonb(${look}::text) returning 1 as ok`
        ).length
      )
        barred(); // taken away from this player before
      if (await taken(s)) {
        // two people asking at once. Every name written is checked again, also the old one put back
        await sql`update players set name = case when barred @> to_jsonb(${lookOf(a.name || '')}::text) then null else ${a.name} end where pid = ${a.pid}`;
        if (a.name && (await taken(a.name))) await sql`update players set name = null where pid = ${a.pid}`;
        no();
      }
      return { ok: true, name: s };
    },
    async sync(req, b) {
      // saves only on top of the version this device last saw, so two phones never overwrite each other
      const a = await need(req);
      if (
        !b.save ||
        typeof b.save !== 'object' ||
        Array.isArray(b.save) ||
        !Number.isInteger(b.rev) ||
        Math.abs(b.rev) > 2e9
      )
        throw new Refuse('bad save');
      const may = limit(null, 'sync:' + a.uid, 60 * MINUTE, 400);
      may.catch(() => {}); // waited for below, before anything is written
      if (b.rev !== a.rev) await may;
      else {
        let save = tidy(b.save, new Date(now() + 2 * DAY).toISOString().slice(0, 10));
        const [p] = await Promise.all([own.read(a.pid, JSON.stringify(save)), may]);
        // A damaged phone, or a copy of the game that doesn't know everything yet, never takes away what was reached: the best of both stays, and the phone gets it back
        if (p.less) {
          const k = await whole(a);
          if (!k) throw new Refuse('Later, please.', 429);
          save = better(k.save, save);
        }
        const said = b.save.packs?.log,
          s = own.settle({ ...p, save: { ...p.save, cards: save.cards } }, save.packs);
        if (s.log != null) save.packs = { ...save.packs, log: s.log, of: packSeed(p, 0) };
        else if (save.packs) save.packs.log = save.packs.log.split('=')[0];
        let shown = null;
        try {
          shown = book.showcase({ ...p, save });
        } catch (e) {
          console.error('showcase', e.message);
        } // a damaged save is kept all the same
        const [rev] = await Promise.all([
          p.rev === b.rev
            ? own.write(p, {
                save,
                shown,
                log: s.log,
                own: s.changed ? own.things(s.f) : [],
                gifts: s.gifts,
                snow: s.log ? own.snowIn(s.log) : 0,
              })
            : null,
          save.cards?.log && book.seen(a.pid, save.cards.log, ''),
        ]);
        if (rev !== null)
          return { ok: true, rev, ...(s.log != null && s.log !== said && { log: s.log }), ...(p.less && { save }) };
      }
      const k = await whole(a);
      if (!k)
        throw new Refuse(
          'Your game was sent back and forth a lot just now. It stays safe on this phone and is saved again later.',
          429,
        );
      return { ok: false, rev: k.rev, save: k.save };
    },
    /** A pack, a card or a wish. The server opens it and writes it down before anybody sees it. */
    async open(req, b) {
      const { pid } = await need(req),
        may = limit(null, 'open:' + pid, 60 * MINUTE, 400);
      may.catch(() => {});
      /* act() waits for it, unless the request is no good anyway */ return own.act(pid, b, may);
    },
    async others(req) {
      const a = await need(req),
        gone = await sql`delete from sessions where uid = ${a.uid} and token <> ${token(req)} returning 1 as ok`;
      return { ok: true, count: gone.length };
    }, // signs out every other device
    async out(req) {
      const t = token(req);
      if (t) await sql`delete from sessions where token = ${t}`;
      return { ok: true, cookie: cookie('', 0) };
    },
    async delete(req) {
      // the account, its saved game, times, nickname and email
      const a = await need(req);
      const marks = [];
      for (const {
        day,
      } of await sql`select day::text as day from runs where pid = ${a.pid} and day > ${new Date(now() - 3 * DAY).toISOString()}::timestamptz`)
        marks.push(
          ...(await sql`insert into hits (k, slot, c, at) values (${goneKey(salt, a.email, day)}, 0, 1, ${new Date(now()).toISOString()}::timestamptz) on conflict (k) do nothing returning k`),
        );
      if (a.uid !== REVIEWER)
        try {
          await sql`select forget_user(${a.uid}::uuid)`;
        } catch (e) {
          for (const { k } of marks) await sql`delete from hits where k = ${k}`;
          throw e;
        } // still here, so today still counts
      // Somebody's no outlives the account that got it, and so does a nickname taken away. Only scrambled marks stay, for a year
      const [{ barred }] = await sql`select barred from players where pid = ${a.pid}`,
        noes =
          await sql`select b from friends where a = ${a.pid} and state = 'no' order by at desc limit ${HIDDEN_PLAYERS_MOST}::int`,
        keep = [
          ...noes.map(f => lasting(salt, a.email, 'no', f.b)),
          ...(Array.isArray(barred) ? barred : []).slice(-50).map(l => lasting(salt, a.email, 'barred', l)),
        ];
      if (keep.length) await mark(sql, now(), keep);
      await sql`delete from hits where k = ${troubleKey(a.email, salt)}`;
      await sql`delete from players where pid = ${a.pid}`; // email first: if it fails, the player is still signed in and can try again
      return { ok: true, cookie: cookie('', 0) };
    },
  };
  const POST = handler(async req => {
    await Promise.all([limit(req, 'account', MINUTE, 60), session(req)]);
    const b = await readBody(req, MAX_SAVE);
    if (typeof b.do !== 'string' || !Object.hasOwn(doing, b.do)) throw new Refuse('bad request');
    return doing[b.do](req, b);
  }, min);
  return { POST, OPTIONS: options, session, pass };
}

/** Talks to Neon Auth's own address, server to server. */
export const neonAuth = (base, origin) => async (path, body) => {
  const r = await fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
  const data = await r.json().catch(() => null);
  return { ok: r.ok, status: r.status, code: String(data?.code || data?.message || ''), data };
};
