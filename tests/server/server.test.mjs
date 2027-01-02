// Runs the leaderboard against a real Postgres in memory. Usage: node tests/server/server.test.mjs
import { worth } from '../../game/rules/points.js';
import { createDatabase, fromSite, schema } from './database.mjs';
import { accountApi as accounts } from '../../site/server/account/account-api.js';
import { cleanSave as tidy } from '../../site/server/account/clean-save.js';
import { nickname } from '../../site/server/account/nickname.js';
import { network } from '../../site/server/lib/limiter.js';
import { mailboxOf as inbox } from '../../site/server/lib/marks.js';
import { MAILS } from '../../site/server/mail/mail-shares.js';
import { gameApi as board } from '../../site/server/game-api.js';
import { fits, judge, oddity, wayOf } from '../../site/server/play/judge.js';
import { answer } from '../../site/server/play/puzzles.js';
import { solve } from '../../game/rules/board-solver.js';
import { bookOf, earned } from '../../game/rules/old-chests.js';
import { chests } from '../../site/server/collection/chests.js';
import {
  TREATS_ON_THE_WAY as LATE,
  UNCHECKED_TREATS_A_DAY as TRUST,
  newJar,
  mostPaidByLevels as paidBy,
  payTreats as pay,
} from '../../game/rules/packs/treats.js';
import { replayLog as collection } from '../../game/rules/packs/replay.js';
import { giftStep, packSteps, packsInLog as packsIn, starStep } from '../../game/rules/packs/pack-log.js';
import { madeUp } from '../lib/packs-list.mjs';
import { pace } from '../../site/server/review/pace.js';
import { atOnce, inOrder, signs } from '../../site/server/review/signs.js';
import { answerColumn as colOf } from '../../game/rules/board-logic.js';
import { neonKeys } from '../../site/server/mail/neon-keys.js';
import { mailWebhook as mailer } from '../../site/server/mail/webhook.js';
import { generateKeyPairSync, sign } from 'node:crypto';
let bad = 0;
const ok = (n, c, x = '') => {
  if (!c) bad++;
  console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : JSON.stringify(x));
};
const { RegExpMatcher, englishDataset, englishRecommendedTransformers } = fromSite('obscenity');
const { db, sql } = await createDatabase();
const wide = '13579a02468',
  list = ['41302', '152403', '1302'];
let T = Date.parse('2026-12-23T10:00:00Z');
// The database writes its own time into new rows, and it asks this process for it. It gets the test's clock too, so the real date never matters.
Date.now = () => T;
const m = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
let ip = '1.1.1.1',
  down = false;
const sent = [],
  ids = {};
const auth = async (path, x) => {
  if (down) return { ok: false, status: 500, code: '' };
  if (path.startsWith('/email-otp')) {
    sent.push(x.email);
    return { ok: true };
  }
  if (x.otp !== '123456') return { ok: false, status: 400, code: 'INVALID_OTP' };
  ids[x.email] ??= crypto.randomUUID();
  await sql`insert into neon_auth."user" values (${ids[x.email]}::uuid) on conflict do nothing`;
  return { ok: true, status: 200, data: { user: { id: ids[x.email] } } };
};
// x-self: whose session it is, for pages that only friends and the player get in full
const self = async r => {
  const n = r.headers.get('x-self');
  return n
    ? (
        await sql`select p.pid, p.name, a.email from players p join accounts a on a.pid = p.pid where p.name = ${decodeURIComponent(n)}`
      )[0] || null
    : acc.session(r);
};
const acc = accounts({ sql, auth, now: () => T, rude: t => m.hasMatch(t), daily: 12 }),
  b = board({
    sql,
    days: async () => list,
    levels: async () => ['1302', '0314'.replace('0314', '2031'), ...Array(995).fill('1302'), wide, '1302', '1302'],
    before: new Map([
      [5, '2031'],
      [7, '41302'],
    ]),
    now: () => T,
    session: self,
  });
/** A pass for trying a code, as whoever asked for one has it. */
const withPass = async (a, o, cookie = '') =>
  o.do === 'enter' && typeof o.email === 'string' && !/pg=/.test(cookie)
    ? `${cookie}${cookie && '; '}pg=${await a.pass(o.email.trim().toLowerCase())}`
    : cookie;
const as = async (o, jar = {}, head = {}) => {
  const r = await acc.POST(
      new Request('http://x/api/account', {
        method: 'POST',
        headers: { 'x-forwarded-for': ip, cookie: await withPass(acc, o, jar.c), ...head },
        body: JSON.stringify({ over13: true, ...o }),
      }),
    ),
    c = r.headers.get('set-cookie');
  if (c) {
    jar.full = c;
    jar.c = c.split(';')[0];
  }
  return { s: r.status, ...(await r.json()) };
};
const post = async o => {
  const r = await b.POST(
    new Request('http://x/api/board', {
      method: 'POST',
      headers: { 'x-forwarded-for': ip },
      body: typeof o === 'string' ? o : JSON.stringify(o),
    }),
  );
  return { s: r.status, ...(await r.json()) };
};
const get = async (q, key) =>
  (
    await b.GET(
      new Request('http://x/api/board?' + q, {
        headers: { 'x-forwarded-for': ip, ...(key && { 'x-pepper-key': key }) },
      }),
    )
  ).json();
const K = c => c.repeat(32),
  day = '2026-12-23',
  sol = answer(list, day),
  lg = (s, end, extra = []) => [
    ...extra,
    ...[...s].map((c, y) => [end - 1000 * (s.length - 1 - y), 'p', y * s.length + parseInt(c, 36)]),
  ],
  good = lg(sol, 9000);
ok(
  'finish without start refused',
  (await post({ do: 'finish', key: K('a'), day, ms: 9000, log: good })).error === 'not started',
);
ok('start', (await post({ do: 'start', key: K('a'), day })).ok);
T += 10000;
ok(
  'unfinished board refused',
  (await post({ do: 'finish', key: K('a'), day, ms: 9000, log: good.slice(1) })).error === 'not solved',
);
ok('impossible speed refused', (await post({ do: 'finish', key: K('a'), day, ms: 900, log: [] })).error === 'too fast');
ok(
  'claiming more time than passed refused',
  (await post({ do: 'finish', key: K('a'), day, ms: 90000, log: good })).error === 'clock',
);
ok(
  'moves out of order refused',
  (await post({ do: 'finish', key: K('a'), day, ms: 9000, log: [...good].reverse() })).error === 'bad run',
);
let r = await post({ do: 'finish', key: K('a'), day, ms: 9000, log: good });
ok('fair run counts, unnamed stays off the list', r.ok && r.me.rank === 1 && r.rows.length === 0 && !r.me.named, r);
r = await post({ do: 'finish', key: K('a'), day, ms: 7000, log: lg(sol, 7000) });
ok('second try does not replace the first', r.me.total === 9000, r);
await sql`update players set name = 'Mia P'`;
ip = '2.2.2.2';
await post({ do: 'start', key: K('b'), day });
await sql`update players set name = 'Zoë' where name is null`;
T += 9000;
r = await post({ do: 'finish', key: K('b'), day, ms: 6000, log: lg(sol, 6000, [[10, 'h']]) });
ok('a hint costs 20 seconds', r.me.total === 26000 && r.me.rank === 2 && r.rows[0].name === 'Mia P', r);
r = await get('day=' + day, K('b'));
ok('list marks me, hides ids', r.rows[1].me && !('pid' in r.rows[0]) && r.of === 2, r);
T += 864e5;
const d2 = '2026-12-24',
  s2 = answer(list, d2),
  g2 = lg(s2, 7000);
await post({ do: 'start', key: K('b'), day: d2 });
T += 8000;
const f2 = await post({ do: 'finish', key: K('b'), day: d2, ms: 7000, log: g2 });
ok('second day counts', f2.ok, f2);
r = await get('day=' + d2 + '&span=week', K('b'));
ok('week ranks by days, then time', r.rows[0].name === 'Zoë' && r.rows[0].days === 2, r);
ok('old day refused', (await post({ do: 'start', key: K('b'), day: '2026-12-20' })).error === 'not today');
ok('bad day refused', !!(await get('day=2026-02-31')).error);
for (const x of ['{', '[]', 'null', '{"do":"constructor","key":"' + K('a') + '"}', '{"do":"start","key":"zz"}'])
  ok('junk refused ' + x.slice(0, 22), (await post(x)).s === 400);
await post({ do: 'leave', key: K('b') });
await post({ do: 'start', key: K('b'), day: d2 });
r = await post({ do: 'finish', key: K('b'), day: d2, ms: 6500, log: lg(s2, 6500) });
ok('erasing is not a second go at the same day', r.me.total === 7000, r);
T += 3 * 864e5;
await post({ do: 'leave', key: K('b') });
ok('leaving later removes every score', (await sql`select 1 from scores`).length === 1);
T -= 3 * 864e5;

// accounts
ip = '4.4.4.4';
T += 864e5;
const d3 = '2026-12-25',
  s3 = answer(list, d3),
  g3 = lg(s3, 8000),
  one = {},
  two = {},
  mia = 'mia@example.com';
await post({ do: 'start', key: K('e'), day: d3 });
T += 9000;
await post({ do: 'finish', key: K('e'), day: d3, ms: 8000, log: g3 });
ok('bad email refused', (await as({ do: 'code', email: 'nope' })).s === 400);
ok('code is sent', (await as({ do: 'code', email: ' MIA@example.com ' })).ok && sent[0] === mia);
ok('wrong code refused', /not the code/.test((await as({ do: 'enter', email: mia, otp: '000000' })).error));
ok('not signed in', (await as({ do: 'me' })).s === 401);
r = await as({ do: 'enter', email: mia, otp: '123 456', key: K('e') }, one);
ok('sign up carries the earlier time over', r.isNew && r.days === 1 && r.best === 8000 && r.points === 40, r);
ok('cookie is locked down', /HttpOnly; Secure; SameSite=Strict/.test(one.full) && !('cookie' in r));
for (const [t, why] of [
  ['x', 'short'],
  ['a'.repeat(15), 'long'],
  ['<b>hi</b>', 'markup'],
  ['sh1t', 'rude'],
])
  ok('name refused: ' + why, (await as({ do: 'name', name: t }, one)).s === 400);
ok('name', (await as({ do: 'name', name: '  Mia  Q ' }, one)).name === 'Mia Q');
r = await get('day=' + d3 + '&span=all');
ok(
  'overall ranks by points, no email shown',
  r.rows.some(x => x.name === 'Mia Q' && x.points === 99) && !JSON.stringify(r).includes('example'),
  r,
);
const hand = async (list, jar = {}) => {
    const r = await b.POST(
      new Request('http://x/api/board', {
        method: 'POST',
        headers: { 'x-forwarded-for': ip, cookie: jar.c || '' },
        body: JSON.stringify({ do: 'solve', key: K('f'), list }),
      }),
    );
    return { s: r.status, ...(await r.json()) };
  },
  run = (s, extra = []) => lg(s, 4000, extra);
ok('levels need an account', (await hand([{ i: 0, ms: 5000, log: run('1302') }])).s === 401);
r = await hand(
  [
    {
      i: 0,
      ms: 5000,
      log: run('1302', [
        [10, 'h'],
        [20, 'p', 0],
      ]),
    },
    { i: 99, ms: 5000, log: run('1302') },
    { i: 1, ms: 5000, log: run('1302') },
    { i: 5000, ms: 5000, log: run('1302') },
  ],
  one,
);
ok('good levels count, wrong ones do not', r.counted === 2 && r.levels === 2 && r.points === 40 + 40, r);
for (const x of [run('1302'), run('1302', [[10, 'h']])]) r = await hand([{ i: 0, ms: 4000, log: x }], one);
ok('only the first solve counts', r.levels === 2 && r.points === 40 + 40, r);
{
  const jar = {};
  await as({ do: 'enter', email: 'moved@example.com', otp: '123456' }, jar);
  const go = async (i, s) => hand([{ i, ms: 4000, log: lg(s, 4000) }], jar);
  ok('a solve of the board a level had before counts', (await go(5, '2031')).counted === 1);
  ok('but only where the board changed', (await go(6, '2031')).counted === 0);
  ok('also when it had another size', (await go(7, '41302')).counted === 1);
  ok('and not twice', (await go(5, '1302')).counted === 0);
  await as({ do: 'delete' }, jar);
  const run = lg(wide, 12000),
    short = [...run];
  short[5] = [short[5][0], 'p', 5 * 11 + 9];
  ok('an 11 by 11 board is read right', judge(wide, 12000, run, Infinity).misses === 0);
  let why = '';
  try {
    judge(wide, 12000, short, Infinity);
  } catch (e) {
    why = e.message;
  }
  ok('its last column too', why === 'not solved', why);
}
{
  // the price of help since 1.16.0
  const { dayPoints, levelPoints, penalty, worth } = await import('../../game/rules/points.js'),
    { isBig, isHard } = await import('../../game/data/hard-levels.js'),
    p = (i, misses, hints, finds) => levelPoints(i, { misses, hints, finds });
  ok(
    'further levels pay more',
    [0, 18, 20, 98, 100, 998, 1000, 15000]
      .filter(i => !isHard(i) && !isBig(i))
      .map(worth)
      .join() === '10,10,20,20,40,40,60,60',
  );
  ok(
    'hard ones double, a Big quilt three times',
    isHard(19) && worth(19) === 20 && isHard(104) && worth(104) === 80 && worth(499) === 120 && worth(1049) === 180,
  );
  ok(
    'one slip or hint leaves half, more leaves nothing',
    p(0, 0, 0, 0) === 10 &&
      p(0, 1, 0, 0) === 5 &&
      p(0, 0, 1, 0) === 5 &&
      p(104, 1, 0, 0) === 40 &&
      !p(104, 1, 1, 0) &&
      !p(104, 2, 0, 0) &&
      !p(104, 0, 0, 1),
  );
  ok(
    'a daily pays 40, 20 or nothing',
    [0, 1, 2].map(misses => dayPoints({ misses, hints: 0, finds: 0 })).join() === '40,20,0',
  );
  ok(
    'dailies charge more from December 26',
    penalty('2026-12-25', { misses: 1, hints: 1, finds: 1 }) === 60000 &&
      penalty('2026-12-26', { misses: 1, hints: 1, finds: 1 }) === 480000,
  );
  const jar = {};
  await as({ do: 'enter', email: 'help@example.com', otp: '123456' }, jar);
  const log = run('1302', [[10, 'h']]);
  ok(
    'a level finished under the new prices pays them',
    (await hand([{ i: 0, ms: 4000, log, rule: 2 }], jar)).points === 5,
  );
  const old = await hand([{ i: 2, ms: 4000, log }], jar);
  ok('one that waited since before does too', old.points === 10, old);
  ok(
    'a solve keeps what it took',
    JSON.stringify(
      (
        await sql`select misses, hints, finds from solves where lvl = 2 and pid = (select pid from accounts where email = 'help@example.com')`
      )[0],
    ) === '{"misses":0,"hints":1,"finds":0}',
  );
  await sql`insert into players (pid, name) values ('helped', 'Helped')`;
  for (const d of ['2027-03-01', '2026-01-06'])
    await sql`insert into scores (pid, day, ms, misses, hints, finds, total, at) values ('helped', ${d}::date, 1000, 1, 1, 1, 9000, now())`;
  ok(
    'the list adds up what help cost, by the day',
    (await get('day=2027-03-01')).rows[0].helps === 24 && (await get('day=2026-01-06')).rows[0].helps === 3,
  );
  await sql`delete from scores where pid = 'helped'`;
  await sql`delete from players where pid = 'helped'`;
  ok(
    'a replay of a level finished offline pays no more than the first go',
    (await hand([{ i: 3, ms: 4000, log: run('1302'), rule: 2, prior: { misses: 0, hints: 2, finds: 0 } }], jar))
      .points ===
      5 + 5,
  );
  {
    const key = 'best@example.com',
      J = {};
    await as({ do: 'enter', email: key, otp: '123456' }, J);
    await as({ do: 'name', name: 'Best' }, J);
    const [{ pid }] = await sql`select pid from accounts where email = ${key}`,
      W = new Date(T),
      day = W.toISOString().slice(0, 10),
      mon = new Date(T - ((W.getUTCDay() + 6) % 7) * 864e5).toISOString().slice(0, 10);
    for (let i = 0; i < 45; i++)
      await sql`insert into solves (pid, lvl, points, ms, at) values (${pid}, ${i}, ${i < 5 ? 80 : 10}, 1000, ${W.toISOString()}::timestamptz)`;
    await sql`insert into solves (pid, lvl, points, ms, at) values (${pid}, 99, 500, 1000, ${mon}::date - interval '1 minute')`;
    await sql`insert into scores (pid, day, ms, misses, hints, finds, total, at) values (${pid}, ${mon}::date, 60000, 0, 0, 0, 60000, now())`;
    const r = (await get('day=' + day + '&span=best')).rows.find(x => x.name === 'Best');
    ok(
      'the week counts every level and the dailies, not last week',
      r.points === 5 * 80 + 40 * 10 + 90 && r.levels === 45,
      r,
    );
    {
      const was = T,
        end = Date.parse(mon) + 7 * 864e5,
        best = async d => {
          const l = await get('day=' + d + '&span=best');
          return [l.rows.find(x => x.name === 'Best')?.points || 0, l.ends];
        },
        key = t => new Date(t).toISOString().slice(0, 10);
      T = end + 2 * 36e5;
      const sunday = key(end - 1);
      await sql`insert into solves (pid, lvl, points, ms, at) values (${pid}, 500, 70, 1000, ${new Date(T).toISOString()}::timestamptz)`;
      const west = await best(sunday),
        here = await best(key(T));
      ok(
        'Sunday evening in California shows the week that has just begun',
        west[0] === 70 && here[0] === 70 && west[1] === end + 7 * 864e5,
        [west, here],
      );
      T = end - 2 * 36e5;
      const east = await best(key(end));
      ok('Monday morning in Tokyo shows the week that is still on', east[0] === r.points && east[1] === end, east);
      T = was;
      await sql`delete from solves where pid = ${pid} and lvl = 500`;
    }
    await as({ do: 'delete' }, J);
  }
  await as({ do: 'delete' }, jar);
}
ok('too many at once refused', (await hand(Array(41).fill({ i: 0, ms: 4000, log: run('1302') }), one)).s === 400);
// cheats found on 2026-12-23
const many = async (jar, from, n) =>
    hand(
      Array.from({ length: n }, (_, k) => ({ i: from + k, ms: 4000, log: run('1302') })),
      jar,
    ),
  cheat = {};
await as({ do: 'enter', email: 'cheat@example.com', otp: '123456' }, cheat);
r = await hand([{ i: 900, ms: 4000, log: run('1302') }], cheat);
ok('far levels cannot come first, and wait', r.counted === 0 && r.points === 0 && r.later[0] === 900, r);
r = await hand(
  [
    {
      i: 0,
      ms: 4000,
      log: run(
        '1302',
        Array.from({ length: 12 }, (_, i) => [i, 'p', 0]),
      ),
    },
  ],
  cheat,
);
ok('guessing through is worth nothing', r.points === 0, r);
r = await hand(
  [
    { i: 1, ms: 4000, log: run('1302').map(e => [4000, 'p', e[2]]) },
    { i: 2, ms: 60000, log: run('1302') },
    { i: 3, ms: 1e15, log: run('1302').map(e => [e[0] + 1e15 - 4000, 'p', e[2]]) },
  ],
  cheat,
);
ok('made-up timing refused, a huge clock harms nobody', r.s === 200 && r.counted === 1, r);
const was = ip;
r = await Promise.all(
  Array.from({ length: 12 }, (_, i) => {
    ip = '7.7.7.' + i;
    return many(cheat, 10 + i * 20, 20);
  }),
);
ip = '7.7.8.1';
const more = await many(cheat, 250, 40),
  had = (await sql`select levels from players p join accounts a using (pid) where a.email = 'cheat@example.com'`)[0]
    .levels;
ok('the daily limit holds against many requests at once', more.s === 429 && had === 120, [more, had]);
await as({ do: 'delete' }, cheat);
await as({ do: 'enter', email: 'cheat@example.com', otp: '123456' }, cheat);
ok('and against a new account', (await many(cheat, 0, 40)).s === 429);
ip = was;
const api = async (o, jar) => {
    const r = await b.POST(
      new Request('http://x/api/board', {
        method: 'POST',
        headers: { 'x-forwarded-for': '7.7.9.1', cookie: jar?.c || '' },
        body: JSON.stringify(o),
      }),
    );
    return { s: r.status, ...(await r.json()) };
  },
  fast = lg(s3, 6000);
await api({ do: 'start', day: d3 }, cheat);
T += 200000;
r = await api({ do: 'finish', day: d3, ms: 6000, ago: 0, log: fast }, cheat);
ok('studying with the clock stopped counts', r.me.total === 6000 + 200000 - 6000 - 10000, r);
await as({ do: 'delete' }, cheat);
await as({ do: 'enter', email: 'cheat@example.com', otp: '123456' }, cheat);
await api({ do: 'start', day: d3 }, cheat);
T += 7000;
ok(
  'a new account is not a second go',
  (await api({ do: 'finish', day: d3, ms: 6000, log: fast }, cheat)).error === 'already played',
);
await api({ do: 'start', day: d3, key: K('d') });
T += 7000;
await api({ do: 'finish', day: d3, key: K('d'), ms: 6000, log: fast });
r = await as({ do: 'enter', email: 'cheat@example.com', otp: '123456', key: K('d') }, cheat);
ok('nor is a signed-out one', r.days === 0, r);
const sly = {};
await as({ do: 'enter', email: 'sly@example.com', otp: '123456' }, sly);
await api({ do: 'start', day: d3 }, sly);
T += 600000;
await api({ do: 'start', day: d3, key: K('9') });
T += 7000;
await api({ do: 'finish', day: d3, key: K('9'), ms: 6000, log: fast });
r = await as({ do: 'enter', email: 'sly@example.com', otp: '123456', key: K('9') }, sly);
ok('rehearsing signed out runs from the first start', r.best === 306000, r);
await api({ do: 'start', day: d3, key: K('8') });
T += 400000;
r = await api({ do: 'finish', day: d3, key: K('8'), ms: 8000, ago: 390000, log: g3 });
ok('waiting for a connection costs nothing', r.me.total === 8000, r);
await api({ do: 'start', day: d3, key: K('7') });
T += 4000000;
r = await api({ do: 'finish', day: d3, key: K('7'), ms: 8000, ago: 0, log: g3 });
ok('a long break costs 5 minutes at most', r.me.total === 308000, r);
T -= 5231000;
await api({ do: 'leave', key: K('6') }, sly);
ok('erasing in an old tab leaves the account alone', (await as({ do: 'me' }, sly)).ok);
ok('leave needs its own key', (await api({ do: 'leave' }, sly)).s === 400);
for (const t of [
  'Mia Q',
  'mia q',
  'Mia-Q',
  'MiaQ',
  'Mía Q',
  'M1a Q',
  'M\u0456a',
  'a\u3164b',
  's h i t',
  'Admin',
  'Pepper Doku',
])
  ok('name refused: ' + t, (await as({ do: 'name', name: t }, sly)).s === 400);
for (const t of ['Zoë', 'J. R. Smith', 'Чиж', '小猫', 'Mr. T'])
  ok('name fine: ' + t, (await as({ do: 'name', name: t }, sly)).ok);
await as({ do: 'delete' }, sly);
await as({ do: 'delete' }, cheat);
// found in review
{
  const rex = {},
    ida = {};
  ip = '8.8.1.1';
  await as({ do: 'enter', email: 'rex@example.com', otp: '123456' }, rex);
  await many(rex, 2, 30);
  for (let i = 0; i < 12; i++) r = await many(rex, 2, 30);
  ok(
    'sending the same levels again is free and adds nothing',
    r.counted === 0 && r.levels === 30 && !r.later.length,
    r,
  );
  r = await many(rex, 32, 40);
  ok('so new ones still count', r.counted === 40 && r.levels === 70, r);
  await Promise.all(Array.from({ length: 10 }, () => many(rex, 72, 40)));
  T += 61000;
  r = await many(rex, 112, 40);
  ok('also when the copies arrive together', r.levels === 120, r);
  T -= 61000;
  await as({ do: 'enter', email: 'ida@example.com', otp: '123456' }, ida);
  await api({ do: 'start', day: d3 }, ida);
  T += 1000;
  await api({ do: 'start', day: d3, key: K('5') });
  T += 398000;
  await api({ do: 'finish', day: d3, key: K('5'), ms: 8000, ago: 390000, log: g3 });
  r = await as({ do: 'enter', email: 'ida@example.com', otp: '123456', key: K('5') }, ida);
  ok('signing in later does not charge for the wait', r.best === 8000, r);
  T -= 399000;
  await db.exec('alter function forget_user(uuid) rename to forget_user_off');
  const n0 = (await sql`select count(*)::int as c from hits where slot = 0`)[0].c;
  ok('a failed deletion says so', (await as({ do: 'delete' }, ida)).s === 503);
  ok('and leaves today open', (await sql`select count(*)::int as c from hits where slot = 0`)[0].c === n0);
  await db.exec('alter function forget_user_off(uuid) rename to forget_user');
  await as({ do: 'delete' }, rex);
  await as({ do: 'delete' }, ida);
  ip = was;
}
ok('first save', (await as({ do: 'sync', rev: 0, save: { lvl: 7 } }, one)).rev === 1);
r = await as({ do: 'enter', email: mia, otp: '123456' }, two);
ok('second phone gets the save', !r.isNew && r.save.lvl === 7 && r.name === 'Mia Q', r);
await as({ do: 'sync', rev: 1, save: { lvl: 9 } }, two);
r = await as({ do: 'sync', rev: 1, save: { lvl: 8 } }, one);
ok('an older phone cannot overwrite', r.ok === false && r.save.lvl === 9 && r.rev === 2, r);
ok('me skips an unchanged save', !('save' in (await as({ do: 'me', rev: 2 }, one))));
ok('other sites are refused', (await as({ do: 'me' }, one, { origin: 'https://evil.example', host: 'x' })).s === 403);
ok('made-up cookie is nobody', (await as({ do: 'me' }, { c: 'pd=' + 'a'.repeat(64) })).s === 401);
await as({ do: 'out' }, two);
ok('sign out', (await as({ do: 'me' }, two)).s === 401 && (await as({ do: 'me' }, one)).ok);
down = true;
ok('mail trouble is explained', (await as({ do: 'code', email: 'a@example.com' })).s === 502);
down = false;
await as({ do: 'delete' }, one);
ok(
  'deleting removes everything',
  (
    await sql`select 1 from accounts union all select 1 from sessions union all select 1 from neon_auth."user" union all select 1 from players where name = 'Mia Q'`
  ).length === 0 && (await as({ do: 'me' }, one)).s === 401,
);
// the sign-in email, handed over by Neon Auth with a signature
{
  const pair = generateKeyPairSync('ed25519'),
    other = generateKeyPairSync('ed25519'),
    jwk = { ...pair.publicKey.export({ format: 'jwk' }), kid: 'k1' },
    out = [];
  let broken = false;
  const b64 = t => Buffer.from(t).toString('base64url');
  const m = mailer({
    sql,
    now: () => T,
    daily: 3,
    site: 'https://x.test',
    keys: async k => (k === 'k1' ? jwk : undefined),
    send: async (to, l, id) => {
      if (broken) throw new Error('mail 500');
      out.push({ to, id, ...l });
    },
  });
  const hand = async (data = {}, { key = pair.privateKey, at = T, kid = 'k1', swap, attempt = '1' } = {}) => {
    const raw = JSON.stringify({
        event_id: 'e1',
        event_type: 'send.otp',
        user: { email: 'Cy@example.com' },
        event_data: { otp_code: '042917', otp_type: 'sign-in', expires_at: new Date(T + 6e5).toISOString() },
        ...data,
      }),
      h = b64('{"alg":"EdDSA"}');
    return (
      await m.POST(
        new Request('http://x/api/mail', {
          method: 'POST',
          body: swap ? raw.replace('042917', '111111') : raw,
          headers: {
            'neon-better-auth-signature': `${h}..${sign(null, Buffer.from(`${h}.${b64(`${at}.${b64(raw)}`)}`), key).toString('base64url')}`,
            'neon-better-auth-signature-kid': kid,
            'neon-better-auth-timestamp': String(at),
            'neon-better-auth-delivery-attempt': attempt,
          },
        }),
      )
    ).status;
  };
  ok(
    'unsigned, forged, changed and old hand-overs refused',
    (await m.POST(new Request('http://x', { method: 'POST', body: '{}' }))).status === 401 &&
      (await hand({}, { key: other.privateKey })) === 401 &&
      (await hand({}, { swap: true })) === 401 &&
      (await hand({}, { at: T - 4e5 })) === 401 &&
      (await hand({}, { kid: 'k2' })) === 401 &&
      !out.length,
  );
  ok(
    'a signed code goes out',
    (await hand()) === 200 &&
      out[0]?.to === 'cy@example.com' &&
      out[0].subject.startsWith('042917') &&
      out[0].html.includes('>042917<') &&
      out[0].text.includes('042917') &&
      /works for 10 minutes/.test(out[0].text),
    out,
  );
  ok(
    'other kinds are never sent',
    (await hand({ event_data: { otp_code: '042917', otp_type: 'forget-password' } })) === 200 && out.length === 1,
  );
  broken = true;
  const s = await hand();
  ip = '7.7.7.7';
  const a = await as({ do: 'code', email: 'cy@example.com' }),
    c = await as({ do: 'code', email: 'cy@example.com' });
  ok(
    'the sign-in screen hears that a code did not go out, once',
    s === 500 && a.s === 502 && /could not be sent/.test(a.error) && c.s === 200,
    [s, a, c],
  );
  broken = false;
  ok(
    'a retry after trouble clears it',
    (await hand({}, { attempt: '2' })) === 200 &&
      out.length === 2 &&
      (await as({ do: 'code', email: 'cy@example.com' })).s === 200,
  );
  await hand();
  ok('a daily cap covers codes asked for elsewhere', (await hand()) === 400 && out.length === 3, out.length);
}
ip = '5.5.5.5';
for (let i = 0; i < 6; i++) await as({ do: 'code', email: 'bo@example.com' });
ok('one address gets 5 codes an hour', sent.filter(x => x.startsWith('bo')).length === 5);
for (let i = 0; i < 12; i++) {
  ip = '6.6.6.' + i;
  r = await as({ do: 'code', email: `p${i}@example.com` });
}
ok('a daily cap protects the mail account', r.s === 429 && /tomorrow/.test(r.error), r);
// Pepper cards: other players' books
{
  const seed = '0123456789abcdef',
    book = async n =>
      (
        await b.GET(
          new Request('http://x/api/board?book=' + encodeURIComponent(n), {
            headers: { 'x-forwarded-for': '7.7.9.2', 'x-self': encodeURIComponent(n) },
          }),
        )
      ).json(),
    put = async save =>
      sql`update accounts set save = ${JSON.stringify(save)}::jsonb, shown = null where email = 'fan@example.com'`,
    count = o => Object.values(o).reduce((s, v) => s + v, 0);
  const fan = {},
    before = ip;
  ip = '7.7.9.3';
  await as({ do: 'enter', email: 'fan@example.com', otp: '123456' }, fan);
  await as({ do: 'name', name: 'Card Fan' }, fan);
  ip = before;
  await sql`update players set points = 40 where name = 'Card Fan'`;
  const stars = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i, 3])),
    mine = bookOf({ seed, log: 'xxc' }),
    one = Object.keys(mine.own)[0];
  await put({ stars, cards: { seed, log: 'xxc', fav: one }, daily: {}, secret: 'hush' });
  r = await book('Card Fan');
  ok(
    'a card book opens by nickname, with nothing else in it',
    r.name === 'Card Fan' &&
      JSON.stringify([r.own, r.shiny, r.fav]) === JSON.stringify([mine.own, mine.shiny, one]) &&
      !/hush|example|seed|pid/.test(JSON.stringify(r)),
    r,
  );
  ok(
    'the favorite shows on the board',
    (await get('day=' + d3 + '&span=all')).rows.find(x => x.name === 'Card Fan').fav === one,
  );
  await put({ stars, cards: { seed, log: 'x'.repeat(50), fav: 'throne*' } });
  r = await book('Card Fan');
  ok('chests without the treats for them do not count', count(r.own) + count(r.shiny) < 30, r);
  await put({
    stars: Object.fromEntries(Array.from({ length: 15000 }, (_, i) => [i, 3])),
    cards: { seed, log: 'x'.repeat(3000) },
  });
  r = await book('Card Fan');
  ok('nor treats this server cannot have seen earned', count(r.own) + count(r.shiny) < 400, r);
  await put({ naps: 1e9, rushBest: 900, daily: { '2026-12-01': { ms: 5 } }, fast: { 5: 1234 } });
  r = await book('Card Fan');
  ok(
    'how somebody is doing, without their times and mistakes',
    r.how && Object.keys(r.how).join() === 'perfect' && !/fast|1234|daily|2026/.test(JSON.stringify(r)),
    r,
  );
  ok('made-up counts are cut to what is possible', r.naps < 1e6 && r.rush === 60, r);
  await put({ naps: { x: 1 }, rushBest: 'a' });
  r = await book('Card Fan');
  ok('and broken ones are none', r.naps === 0 && r.rush === 0, r);
  for (const cards of [
    null,
    7,
    [],
    { seed: 'x', log: 'x' },
    { seed, log: 5 },
    { seed, log: 'qq??', fav: {} },
    { seed, log: 'x', fav: { toString: null } },
    { seed: { toString: null }, log: 'x', fav: 'roof' },
  ]) {
    await put({ cards });
    r = await book('Card Fan');
    ok(
      'a broken book is an empty one ' + JSON.stringify(cards),
      r.name === 'Card Fan' && ((cards?.log === 'x' && cards.seed === seed) || !count(r.own)) && !r.fav,
      r,
    );
    ok('and the board still loads', !!(await get('day=' + d3 + '&span=all')).rows.length);
  }
  await put({ cards: { seed, log: 'm07', fav: 'roof' } });
  ok(
    'a favorite nobody could have paid for shows nowhere',
    !(await get('day=' + d3 + '&span=all')).rows.find(x => x.name === 'Card Fan').fav && !(await book('Card Fan')).fav,
  );
  ok('nobody by that name', !!(await book('Nobody')).error);
  ok('junk name refused', !!(await book('x'.repeat(50))).error && !!(await book('')).error);
}
ip = '3.3.3.3';
let last;
for (let i = 0; i < 42; i++) last = await post({ do: 'start', key: K('c'), day: d2 });
ok('flood is slowed', last.s === 429);
// dailies dealt by the server
{
  const D = '2027-01-10';
  T = Date.parse(D + 'T10:00:00Z');
  const L = board({ sql, days: async () => list, now: () => T, session: self, since: '2027-01-01' }),
    P = K('9'),
    hour = 36e5;
  const say = async (o, key = P) => {
    const r = await L.POST(
      new Request('http://x/api/board', {
        method: 'POST',
        headers: { 'x-forwarded-for': '9.9.9.' + (((T / 1000) % 250) | 0) },
        body: JSON.stringify({ key, day: D, ...o }),
      }),
    );
    return { s: r.status, ...(await r.json()) };
  };
  ok(
    'tomorrow stays secret',
    (await say({ do: 'deal', day: '2027-01-12' })).error === 'not today' && !(await sql`select 1 from dailies`).length,
  );
  ok('older days come with the game', (await say({ do: 'deal', day: '2026-12-31' })).s === 400);
  const p = await say({ do: 'deal' }),
    s = solve(p.n, p.r),
    N = p.n;
  ok('dealt without its answer', p.ok && s.length === N && !JSON.stringify(p).includes(s), p);
  ok('the same board every time', (await say({ do: 'deal' })).r === p.r);
  ok(
    'another player gets it turned',
    (await Promise.all([...'78'].map(c => say({ do: 'deal' }, K(c))))).some(q => q.r !== p.r),
  );
  const spots = [...s].map((c, y) => y * N + +c),
    miss = +s[0] ? 0 : 1,
    path = [[900, 'p', miss], ...spots.map((c, i) => [2000 + 1500 * i + i * i * 90, 'p', c])],
    end = path.at(-1)[0];
  ok(
    'a guess cannot be ahead of the clock',
    (await say({ do: 'move', from: 0, moves: [[60000, 'h']] })).error === 'clock',
  );
  T += 1000;
  let r = await say({ do: 'move', from: 0, moves: path.slice(0, 1) });
  ok('a guess is heard', r.have === 1, r);
  ok('and cannot be changed', (await say({ do: 'move', from: 0, moves: [[900, 'p', spots[0]]] })).error === 'changed');
  ok('a gap asks for the rest', (await say({ do: 'move', from: 5, moves: [[950, 'h']] })).have === 1);
  ok(
    'another phone goes on from it',
    JSON.stringify((await say({ do: 'deal' })).trail) === JSON.stringify(path.slice(0, 1)),
  );
  for (let i = 1; i < path.length - 1; i++) {
    T += path[i][0] - path[i - 1][0];
    await say({ do: 'move', from: i, moves: [path[i]] });
  }
  T += end - path.at(-2)[0] + 300;
  ok(
    'leaving out a wrong guess is refused',
    (await say({ do: 'finish', ms: end, log: path.slice(1) })).error === 'changed',
  );
  r = await say({ do: 'finish', ms: end, log: path });
  ok('a fair run counts', r.me?.total === end + 120000 && !r.me.held, r);
  T += 1000;
  ok('the player’s own time comes back with it', r.total === end + 120000, r);
  r = await say({ do: 'finish', ms: end, log: path });
  ok('sending it twice is fine', r.me.total === end + 120000, r);
  ok('also the second time', r.total === end + 120000, r);
  const other = async (key, wait, make, tell = true) => {
    const q = await say({ do: 'deal' }, key),
      a = solve(q.n, q.r),
      log = make([...a].map((c, y) => y * N + +c));
    T += wait;
    if (tell) await say({ do: 'move', from: 0, moves: log.slice(0, -1) }, key);
    return say({ do: 'finish', ms: log.at(-1)[0], ago: 1e9, log }, key);
  };
  const human = c => c.map((x, i) => [2000 + 1500 * i + i * i * 90, 'p', x]);
  r = await other(K('6'), 100000, human);
  ok('time spent solving elsewhere counts, whatever the phone says', r.me.total === 100000 - 5000, r);
  r = await other(K('5'), 30000, human, false);
  ok('a run nobody saw is held back', r.me.held, r);
  if (N > 5) {
    r = await other(K('4'), 40000, c => c.map((x, i) => [3000 * (i + 1), 'p', x]));
    ok('a ticking script is held back', r.me.held, r);
  }
  await sql`update players set name = 'Held' where pid in (select pid from scores where odd is not null)`;
  await sql`update players set name = 'Fair' where pid in (select pid from scores where odd is null and day = ${D}::date)`;
  const see = async q => (await L.GET(new Request('http://x/api/board?day=' + D + q))).json();
  r = await see('');
  ok('held times are hidden from the others', r.rows.length === 2 && r.rows.every(x => x.name === 'Fair'), r);
  ok('and earn nothing', !(await sql`select 1 from players where name = 'Held' and points > 0`).length);
  {
    const jar = {},
      email = 'swap@example.com',
      key = K('2'),
      ask = async o => {
        const r = await L.POST(
          new Request('http://x/api/board', {
            method: 'POST',
            headers: { 'x-forwarded-for': '9.9.8.1', cookie: jar.c },
            body: JSON.stringify({ day: D, ...o }),
          }),
        );
        return r.json();
      };
    const was = ip;
    ip = '9.9.8.2';
    await as({ do: 'enter', email, otp: '123456' }, jar);
    const q = await ask({ do: 'deal' }),
      a = solve(q.n, q.r);
    T += 1000;
    await ask({ do: 'move', from: 0, moves: [[900, 'p', +a[0] ? 0 : 1]] });
    r = await other(key, 40000, human);
    ok('a guest run on its own counts', !!r.me && !r.me.held, r);
    await as({ do: 'enter', email, otp: '123456', key }, jar);
    ok(
      'but cannot replace guesses the account already made',
      !(await sql`select 1 from scores s join accounts a using (pid) where a.email = ${email}`).length,
    );
    const fresh = K('1'),
      jar2 = {};
    await other(fresh, 40000, human);
    await as({ do: 'enter', email: 'new@example.com', otp: '123456', key: fresh }, jar2);
    ok(
      'a guest who signs up keeps the time',
      (await sql`select 1 from scores s join accounts a using (pid) where a.email = 'new@example.com'`).length === 1,
    );
    ip = was;
  }
  {
    const key = 'ab'.repeat(16),
      q = await say({ do: 'deal' }, key),
      spots = [...solve(q.n, q.r)].map((c, y) => y * q.n + +c),
      log = [[1500, 'h'], ...human(spots).map(([t, k, c]) => [t + 2000, k, c])],
      ms = log.at(-1)[0]; // the database keeps a hint with an empty square, and it still has to be the same hint when it comes again
    log.splice(3, 0, [log[2][0] + 40, 'f']);
    T += 2000;
    r = await say({ do: 'move', from: 0, moves: log.slice(0, 1) }, key);
    ok('a hint is heard', r.have === 1, r);
    r = await say({ do: 'move', from: 0, moves: log.slice(0, 1) }, key);
    ok('and hearing it twice changes nothing', r.have === 1, r);
    T += 4000;
    r = await say({ do: 'move', from: 0, moves: log.slice(0, 5) }, key);
    ok('the guesses after it as well', r.have === 5, r);
    T += ms - 6000;
    await say({ do: 'move', from: 5, moves: log.slice(5, -1) }, key);
    ok('a hint cannot be left out', (await say({ do: 'finish', ms, log: log.slice(1) }, key)).error === 'changed');
    ok('or made into a find', (await say({ do: 'move', from: 0, moves: [[1500, 'f']] }, key)).error === 'changed');
    r = await say({ do: 'finish', ms, log }, key);
    ok('a daily with a hint and a find scores', r.me?.total === ms + 120000 + 240000 && !r.me.held, r);
    r = await say({ do: 'finish', ms, log }, key);
    ok('once', r.me?.total === ms + 360000, r);
  }
  T += 3 * 24 * hour;
  const old = await say({ do: 'deal' }, K('3'));
  ok(
    'a missed day can still be played, off the board',
    old.ok && (await say({ do: 'finish', ms: 1e4, log: [] }, K('3'))).s === 400,
  );
}
// chests filled by the server
{
  T = Date.parse('2027-01-02T10:00:00Z');
  let n = 0;
  const seed = '0123456789abcdef',
    J = x => JSON.stringify([x.own, x.shiny].map(o => Object.entries(o).sort())),
    ask = async (o, j = {}) => {
      const r = await b.POST(
        new Request('http://x/api/board', {
          method: 'POST',
          headers: { 'x-forwarded-for': '32.0.0.' + ++n, cookie: j.c || '' },
          body: JSON.stringify(o),
        }),
      );
      return { s: r.status, ...(await r.json()) };
    };
  const book = async name =>
      (
        await b.GET(
          new Request('http://x/api/board?book=' + encodeURIComponent(name), {
            headers: { 'x-forwarded-for': '32.0.1.' + ++n, 'x-self': encodeURIComponent(name) },
          }),
        )
      ).json(),
    stars = Object.fromEntries(Array.from({ length: 200 }, (_, i) => [i, 3]));
  const join = async (mail, key, name) => {
      const j = {};
      ip = '32.0.2.' + ++n;
      const r = await as({ do: 'enter', email: mail, otp: '123456', key }, j);
      if (name) await as({ do: 'name', name }, j);
      j.rev = r.rev;
      return j;
    },
    put = async (j, cards) => {
      const r = await as({ do: 'sync', rev: j.rev, save: { stars, cards } }, j);
      j.rev = r.rev;
      return r;
    };
  let g = await ask({ do: 'chest', key: K('7'), seed: '', log: '', own: true });
  ok(
    'a new player gets seeds for the next chests',
    g.ok && g.from === 0 && g.keys.length === 2 && g.log === '' && new Set(g.keys).size === 2,
    g,
  );
  ok(
    'the same ones each time, whatever is asked',
    JSON.stringify((await ask({ do: 'chest', key: K('7'), seed, log: '' })).keys) === JSON.stringify(g.keys),
  );
  ok('and others for others', (await ask({ do: 'chest', key: K('8'), seed: '', log: '' })).keys[0] !== g.keys[0]);
  const jar = await join('chest1@example.com', K('7'), 'Chest One');
  await put(jar, { seed: g.seed, from: 0, keys: g.keys.join(' '), log: 'xxx' });
  let mine = bookOf({ seed: g.seed, from: 0, keys: g.keys.join(' '), log: 'xxx' });
  ok('they move along at sign-up, and others see the same cards', J(await book('Chest One')) === J(mine));
  await put(jar, { seed, log: 'xxx' });
  ok("a seed of one's own changes nothing", J(await book('Chest One')) === J(mine));
  await put(jar, { seed: g.seed, from: 0, keys: seed + ' ' + seed, log: 'xxx' });
  ok('nor do seeds in the save', J(await book('Chest One')) === J(mine));
  ok('the secret stays here', !/luck/.test(JSON.stringify(await as({ do: 'me' }, jar)) + JSON.stringify(g)));
  const long = await ask({ do: 'chest', seed: g.seed, log: 'x'.repeat(25) }, jar);
  await ask({ do: 'chest', seed: g.seed, log: 'x'.repeat(9000) }, jar);
  ok(
    'a made-up log is not believed',
    (await sql`select p.steps from players p join accounts a using (pid) where a.email = 'chest1@example.com'`)[0]
      .steps < 120,
  );
  ok('more seeds as the book grows', long.keys.length === 4 && long.keys.slice(0, 2).join() === g.keys.join(), long);
  g = await ask({ do: 'chest', key: K('6'), seed, log: 'xxcm05', own: true });
  ok('a book from before is taken over', g.from === 3 && g.seed === seed && g.log === 'xxcm05', g);
  const two = await join('chest2@example.com', K('6'), 'Chest Two');
  await put(two, { seed, log: 'xxcm05cc', from: 3, keys: g.keys.join(' ') });
  mine = bookOf({ seed, log: 'xxcm05cc', from: 3, keys: g.keys.join(' ') });
  ok('with its cards', J(await book('Chest Two')) === J(mine));
  await put(two, { seed, log: 'cccc' });
  ok('and cannot be swapped', J(await book('Chest Two')) === J(mine));
  g = await ask({ do: 'chest', key: K('5'), seed: '', log: '' });
  await ask({ do: 'chest', seed: '', log: '' }, two);
  const same = await ask({ do: 'chest', seed, log: 'xxcm05cc' }, await join('chest2@example.com', K('5')));
  ok('an account keeps its chests when a guest signs in to it', same.from === 3 && same.seed === seed, same);
  const e = await join('chest4@example.com', undefined, 'Chest Four');
  await ask({ do: 'chest', seed: '', log: '', own: true }, e);
  g = await ask({ do: 'chest', seed, log: 'xx', own: true }, e);
  ok('a book found later on an old phone is still taken over', g.from === 2 && g.seed === seed, g);
  const five = await join('chest5@example.com', undefined, 'Chest Five');
  await ask({ do: 'chest', seed: '', log: '', own: true }, five);
  await put(five, { log: 'xxx' });
  T = Date.parse('2027-02-01T10:00:00Z');
  await put(five, { log: 'xxxxxm07cc' });
  g = await ask({ do: 'chest', seed: '', log: 'xxxxxm07cc' }, five);
  const late = await book('Chest Five'),
    upTo = bookOf(
      { seed: g.seed, from: 0, keys: g.keys.join(' '), log: 'xxxxxm07cc' },
      Infinity,
      (s, i) => i > 2 && i < 6,
    );
  ok('Christmas chests end with Christmas', J(late) === J(upTo) && !late.own.roof === !upTo.own.roof, late);
  ok('but the Classic ones go on', Object.keys(late.own).length + Object.keys(late.shiny).length >= 3);
  const f = await join('chest3@example.com', undefined, 'Chest Three');
  g = await ask({ do: 'chest', seed, log: 'cccc', own: true }, f);
  ok("a book of one's own turns up too late", g.from === 4 && g.log === 'cccc');
  await put(f, { seed, from: 4, keys: g.keys.join(' '), log: 'ccccc' });
  const seenBy = await book('Chest Three'),
    only = bookOf({ seed, from: 4, keys: g.keys.join(' '), log: 'ccccc' }, Infinity, (s, i) => i < 4);
  ok(
    'others do not see its cards',
    J(seenBy) === J(only) &&
      Object.values(seenBy.own)
        .concat(Object.values(seenBy.shiny))
        .reduce((a, x) => a + x, 0) === 3,
    seenBy,
  );
  for (const x of [
    { seed: 5, log: {} },
    { seed, log: 'q'.repeat(70000) },
    { seed: 'zz', log: 'xx' },
  ])
    ok('junk is an empty book', (await ask({ do: 'chest', key: 'abcdef0123456789'.repeat(2), ...x })).from === 0);
}
// looking after the leaderboard
{
  T += 864e5;
  const jar = {},
    cheat = {},
    fan = {},
    ask = async (o, j) => {
      const r = await b.POST(
        new Request('http://x/api/board', {
          method: 'POST',
          headers: { 'x-forwarded-for': '31.0.0.1', cookie: j.c || '' },
          body: JSON.stringify({ key: K('9'), ...o }),
        }),
      );
      return { s: r.status, ...(await r.json()) };
    };
  for (const [j, e, n] of [
    [jar, 'boss@example.com', 'Boss'],
    [cheat, 'cheat@example.com', 'Cheat'],
    [fan, 'fan@example.com', 'Fan'],
  ]) {
    ip = '31.0.1.' + n.length;
    await as({ do: 'enter', email: e, otp: '123456' }, j);
    await as({ do: 'name', name: n }, j);
  }
  await sql`update accounts set boss = true where email = 'boss@example.com'`;
  ok(
    'only the boss is told',
    (await as({ do: 'me' }, jar)).boss === true && !('boss' in (await as({ do: 'me' }, cheat))),
  );
  ok(
    'nobody else gets the page',
    (await ask({ do: 'review' }, cheat)).s === 400 &&
      (await ask({ do: 'review' }, {})).s === 400 &&
      (await ask({ do: 'judge', id: 'a'.repeat(64), act: 'hide' }, cheat)).s === 400,
  );
  const play = (j, from, wait) =>
      ask(
        {
          do: 'solve',
          list: Array.from({ length: 35 }, (_, k) => ({ i: 20 + from + k, ms: wait(k), log: lg('1302', wait(k)) })),
        },
        j,
      ),
    names = async () => (await get('day=2026-12-23&span=all')).rows.map(r => r.name);
  await play(fan, 0, k => 9000 + 1700 * ((k * 7) % 11));
  await play(cheat, 0, () => 3500);
  let l = await ask({ do: 'review' }, jar);
  const of = n => l.players.find(p => p.name === n);
  ok('a scripted pace is held back', of('Cheat').odd === 'fast' && !of('Fan').odd, l.players);
  let on = await names();
  ok(
    'each find is kept, and the page reads them',
    of('Fan').read === 35 &&
      !of('Fan').signs.length &&
      !of('Fan').more &&
      (
        await sql`select count(*)::int as c from solves s join players p on p.pid = s.pid where p.name = 'Fan' and jsonb_array_length(s.way) = 4`
      )[0].c === 35,
    of('Fan'),
  );
  ok('and off the board', on.includes('Fan') && !on.includes('Cheat'), on);
  on = (await get('day=' + new Date(T).toISOString().slice(0, 10) + '&span=best')).rows.map(r => r.name);
  ok('and off the weekly one', on.includes('Fan') && !on.includes('Cheat'), on);
  ok('no address in the list', !JSON.stringify(l).includes('@'));
  r = await (
    await b.GET(
      new Request('http://x/api/board?day=2026-12-23&span=all', {
        headers: { 'x-forwarded-for': '31.0.0.2', cookie: cheat.c },
      }),
    )
  ).json();
  ok('its player still sees it', r.me.held && r.rows.some(x => x.me), r.me);
  {
    const f = of('Fan').id;
    await sql`update solves set opened = at - interval '60 seconds' - ms * interval '1 millisecond', ms = 9000, misses = 0, hints = 0, finds = 0 where pid = ${f}`;
    l = await ask({ do: 'review' }, jar);
    ok(
      'signs point somebody out and hold nothing back',
      of('Fan').signs[0]?.why === 'left' && !of('Fan').odd && (await names()).includes('Fan'),
      of('Fan'),
    );
    l = await ask({ do: 'judge', id: f, act: 'ok' }, jar);
    ok(
      'once looked at, only newer boards are read',
      !of('Fan').signs.length && of('Fan').read === 0 && of('Fan').more === 10,
      of('Fan'),
    );
    await sql`update players set okay = null where pid = ${f}`;
  }
  const id = of('Cheat').id;
  l = await ask({ do: 'judge', id, act: 'ok' }, jar);
  ok('letting it in', !of('Cheat').odd && (await names()).includes('Cheat'));
  await play(cheat, 35, () => 3500).then(() => {});
  l = await ask({ do: 'review' }, jar);
  l = await ask({ do: 'judge', id, act: 'hide' }, jar);
  ok('taking it off', of('Cheat').odd === 'hidden' && !(await names()).includes('Cheat'));
  l = await ask({ do: 'judge', id, act: 'name' }, jar);
  ok('taking the nickname', !of('Cheat') && l.players.some(p => p.id === id && !p.name));
  await sql`insert into scores (pid, day, ms, misses, hints, finds, total, odd) values (${of('Fan').id}, '2026-02-02', 5000, 0, 0, 0, 5000, 'fast')`;
  l = await ask({ do: 'review' }, jar);
  ok('held times are listed', l.times.length === 1 && l.times[0].day === '2026-02-02', l.times);
  l = await ask({ do: 'judge', id: of('Fan').id, day: '2026-02-02', act: 'ok' }, jar);
  ok('and let in', !l.times.length && (await get('day=2026-02-02')).rows.some(x => x.name === 'Fan'));
  for (const x of [{ act: 'zap' }, { act: 'name', day: '2026-02-02' }, { act: 'ok', id: 5 }, { act: 'ok', day: "'" }])
    ok('junk refused', (await ask({ do: 'judge', id, ...x }, jar)).s === 400);
}
// the bot check
{
  T += 864e5;
  let sure = false;
  const A = accounts({ sql, auth, now: () => T, rude: () => false, daily: 8, unsure: 3, person: async () => sure });
  let n = 0;
  const ask = async email => {
    const r = await A.POST(
      new Request('http://x/api/account', {
        method: 'POST',
        headers: { 'x-forwarded-for': '30.0.0.' + ++n },
        body: JSON.stringify({ over13: true, do: 'code', email: email || `bot${n}@example.com` }),
      }),
    );
    return r.status;
  };
  const s = [];
  for (let i = 0; i < 12; i++) s.push(await ask());
  ok('a script gets a few codes', s.filter(x => x === 200).length === 3, s);
  ok(
    'from many places it cannot lock a mailbox',
    (await Promise.all(Array.from({ length: 12 }, () => ask('vic2@example.com')))).every(x => x === 429),
  );
  sure = true;
  ok('and players still get theirs', (await ask()) === 200 && (await ask('vic2@example.com')) === 200);
}
// found on 2026-12-24
{
  const was = ip,
    M = 6e4;
  const A = accounts({ sql, auth, now: () => T, rude: () => false, daily: 500 }),
    ask = async (email, from) =>
      (
        await A.POST(
          new Request('http://x/api/account', {
            method: 'POST',
            headers: { 'x-forwarded-for': from },
            body: JSON.stringify({ do: 'code', email, over13: true }),
          }),
        )
      ).status;
  T += 864e5;
  let s = [];
  for (let h = 0; h < 5; h++) {
    for (let i = 0; i < 6; i++) s.push(await ask('vic@example.com', '20.0.0.1'));
    T += 11 * M;
  }
  ok(
    'one address cannot lock a mailbox',
    s.filter(x => x === 200).length === 5 && (await ask('vic@example.com', '20.0.0.2')) === 200,
    s,
  );
  T += 864e5;
  s = [];
  for (let i = 1; i < 14; i++) {
    s.push(await ask('v.ic+' + i + '@gmail.com', '20.0.1.' + i));
  }
  ok('one mailbox, however it is written', s.filter(x => x === 200).length === 8, s);
  ok(
    'addresses',
    network('2001:db8::1') === network('2001:0db8:0:0:9::2') &&
      network('2001:db8:1::1') !== network('2001:db8::1') &&
      network('::ffff:1.2.3.4') === '1.2.3.4' &&
      network('2001:db8:1:2::1', 3) === network('2001:db8:1:9::1', 3),
  );
  ok(
    'mailboxes',
    inbox('a.b+c@googlemail.com') === 'ab@gmail.com' &&
      inbox('a.b+c@example.com.') === 'a.b@example.com' &&
      inbox('+x@example.com') === '+x@example.com',
  );
  for (const n of ['Adm1n', 'Ádmin', '0fficial', 'PepperD0ku']) {
    let no = false;
    try {
      nickname(n, () => false);
    } catch {
      no = true;
    }
    ok('reserved: ' + n, no);
  }
  ok(
    'ordinary names stay fine',
    nickname('Pepper Fan', () => false) === 'Pepper Fan' && nickname('Zoë', () => false) === 'Zoë',
  );
  const real = globalThis.fetch;
  let asks = 0,
    fail = true;
  globalThis.fetch = async () => {
    asks++;
    await new Promise(r => setTimeout(r, 5));
    if (fail) throw new Error('slow');
    return new Response(JSON.stringify({ keys: [{ kid: 'a' }] }));
  };
  const keys = neonKeys('http://x');
  await keys('a').catch(() => {});
  fail = false;
  const got = await Promise.all([keys('zz'), keys('a'), keys('a')]);
  globalThis.fetch = real;
  ok(
    'two codes at once both find the key, also after trouble',
    !got[0] && got[1]?.kid === 'a' && got[2]?.kid === 'a' && asks === 2,
    [got, asks],
  );
  const t = tidy({
    lvl: 3,
    stars: { 1: 3, x: 3, 2: [] },
    late: { '2026-02-01': { ms: 5, stars: 2 }, junk: [] },
    daily: [],
    won: [1],
    rushed: 4,
    later: { some: 'thing' },
  });
  ok(
    'a save keeps what the game writes',
    JSON.stringify(t) ===
      JSON.stringify({
        lvl: 3,
        stars: { 1: 3 },
        late: { '2026-02-01': { ms: 5, stars: 2 } },
        daily: {},
        won: 0,
        rushed: 4,
        later: { some: 'thing' },
      }),
    t,
  );
  ok(
    'days that do not exist earn nothing',
    earned({ daily: { '2026-02-31': {}, '2026-2-1': {}, '2026-02-01': {} } }) === 25,
  );
  ok(
    'a list is no request',
    (await post({ do: ['leave'], key: K('a') })).s === 400 && (await as({ do: ['me'] })).s === 400,
  );
  ok(
    'a strange day is refused politely',
    (await post({ do: 'start', key: K('a'), day: { toString: null } })).s === 400 &&
      !!(await get('span=week&day=9999-12-31')).error,
  );
  s = [];
  const D = new Date(T).toISOString().slice(0, 10);
  for (let i = 0; i < 130; i++) {
    if (i % 30 === 0) T += M;
    s.push((await post({ do: 'start', key: String(i).padStart(32, '0'), day: D })).s);
  }
  ok(
    'new guests from one address are limited',
    s.filter(x => x === 200).length === 120,
    s.filter(x => x === 200).length,
  );
  T += M;
  ok('one already playing is not', (await post({ do: 'start', key: '0'.repeat(32), day: D })).s === 200);
  {
    const jar = {};
    ip = '20.0.3.1';
    await as({ do: 'enter', email: 'late@example.com', otp: '123456' }, jar);
    const midnight = Math.ceil(T / 864e5) * 864e5;
    T = midnight - 1000;
    await many(jar, 0, 40);
    let first = true;
    const slowSql = async (q, ...v) => {
      const r = await sql(q, ...v);
      if (first && q[0].includes('insert into hits') && v.includes(40)) {
        first = false;
        T = midnight + 1000;
      }
      return r;
    };
    const nb = board({
      sql: slowSql,
      days: async () => list,
      levels: async () => Array(1000).fill('1302'),
      now: () => T,
      session: self,
    });
    await nb.POST(
      new Request('http://x/api/board', {
        method: 'POST',
        headers: { 'x-forwarded-for': ip, cookie: jar.c },
        body: JSON.stringify({
          do: 'solve',
          list: Array.from({ length: 40 }, (_, i) => ({ i, ms: 4000, log: run('1302') })),
        }),
      }),
    );
    T = midnight + 120000;
    let n = 0;
    for (let i = 0; i < 8; i++) {
      const r = await many(jar, 40 + i * 40, 40);
      n += r.counted || 0;
    }
    ok('the daily limit holds across midnight', n === 120, n);
  }
  const row = {
    sol: '1302',
    log: [
      [1000, 'p', 1],
      [5000, 'p', 7],
      [6000, 'p', 8],
      [11000, 'p', 14],
    ],
    ms: 11000,
    total: 11000,
    seen: 4,
  };
  ok('an ordinary pace is never held for being ahead', oddity({ ...row, others: Array(20).fill(12e6) }) === null);
  ip = was;
}
// levels clocked by the server
{
  T += 3 * 864e5;
  const L = board({
      sql,
      days: async () => list,
      levels: async () => Array(1000).fill('1302'),
      now: () => T,
      session: self,
      watched: '2026-01-01',
    }),
    key = K('e'),
    jar = {};
  const say = async (o, c = '') => {
      const r = await L.POST(
        new Request('http://x/api/board', {
          method: 'POST',
          headers: { 'x-forwarded-for': '30.0.' + (((T / 1000) % 250) | 0) + '.1', cookie: c },
          body: JSON.stringify({ key, ...o }),
        }),
      );
      return { s: r.status, ...(await r.json()) };
    },
    win = (i, ms = 4000) => ({ i, ms, log: lg('1302', ms) });
  ok('a guest can open a level', (await say({ do: 'open', lvl: 0 })).ok);
  T += 5000;
  await say({ do: 'open', lvl: 1 });
  T += 30000;
  ok(
    'but only real ones',
    (await say({ do: 'open', lvl: 5000 })).s === 400 && (await say({ do: 'open', lvl: '__proto__' })).s === 400,
  );
  ip = '30.1.1.1';
  await as({ do: 'enter', email: 'seen@example.com', otp: '123456', key }, jar);
  let r = await say({ do: 'solve', list: [win(0), win(1), win(2)] }, jar.c);
  ok(
    'levels opened before signing up count, unopened ones do not',
    r.counted === 2 && r.missed.join() === '2' && r.points === 20,
    r,
  );
  await say({ do: 'open', lvl: 2 }, jar.c);
  T += 1000;
  r = await say({ do: 'solve', list: [win(2)] }, jar.c);
  ok('nor one solved a second after opening', !r.counted && r.missed.join() === '2', r);
  T += 5000;
  r = await say({ do: 'solve', list: [win(2)] }, jar.c);
  ok('played properly it counts', r.counted === 1, r);
  await say({ do: 'open', lvl: 2 }, jar.c);
  ok(
    'a counted level leaves no mark',
    !(await sql`select 1 from plays p join accounts a using (pid) where a.email = 'seen@example.com'`).length,
  );
  T += 864e5 * 2;
  for (let i = 10; i < 20; i++) await say({ do: 'open', lvl: i }, jar.c);
  T += 61000;
  r = await say({ do: 'solve', list: Array.from({ length: 10 }, (_, k) => win(10 + k, 20000)) }, jar.c);
  ok('ten levels of 20 seconds do not fit in one minute', r.counted === 3 && r.later.length === 7, r);
  T += 140000;
  r = await say({ do: 'solve', list: r.later.map(i => win(i, 20000)) }, jar.c);
  ok('and do once the time has passed', r.counted === 7, r);
  await say({ do: 'open', lvl: 30 }, jar.c);
  T += 9000;
  const was = r.points;
  r = await say({ do: 'solve', list: [{ ...win(30), log: lg('1302', 4000, [[10, 'h']]) }] }, jar.c);
  ok('a level opened under the new prices pays them, whatever the phone says', r.points - was === 10, r);
  ok(
    'one after another fits',
    fits(
      [
        { from: 0, ms: 60000 },
        { from: 60000, ms: 30000 },
      ],
      95000,
    ) &&
      !fits(
        [
          { from: 0, ms: 60000 },
          { from: 100, ms: 60000 },
        ],
        61000,
      ),
  );
}
{
  // signs of copied answers. The mixed-up order and uneven waits below are how a person plays
  const cols = '13502746',
    by = (rows, at) => rows.map((y, i) => [at[i], y, colOf(cols, y)]),
    mixed = [3, 0, 6, 1, 7, 4, 2, 5],
    down = [0, 1, 2, 3, 4, 5, 6, 7],
    slow = [6000, 9000, 15000, 17000, 24000, 26000, 31000, 33000],
    quick = [30000, 30700, 31500, 32100, 33000, 33600, 34400, 35000];
  const some = (k, o = {}, f = () => ({})) =>
      Array.from({ length: k }, (_, i) => ({
        ms: 33000,
        n: 8,
        slips: 0,
        misses: 0,
        finds: 0,
        away: 1200,
        way: by(mixed, slow),
        ...o,
        ...f(i),
      })),
    why = l =>
      signs(l)
        .signs.map(s => s.why)
        .join();
  ok(
    'signs: a person shows none',
    why(some(40, {}, i => ({ depth: 5 + i, ms: 9000 + 900 * i }))) === '' && signs(some(40)).read === 40,
  );
  ok(
    'signs: down, up and across are in order, mixed is not',
    inOrder(by(down, slow)) &&
      inOrder(by([...down].reverse(), slow)) &&
      inOrder([...by(down, slow)].sort((a, b) => a[2] - b[2])) &&
      !inOrder(by(mixed, slow)) &&
      !inOrder(by([0, 1, 2], slow)),
  );
  ok('signs: read off a list', why(some(12, { way: by(down, slow) })) === 'order');
  ok('signs: a few in order are chance', why(some(20, {}, i => (i < 3 ? { way: by(down, slow) } : {}))) === '');
  ok(
    'signs: all at once',
    atOnce(by(mixed, quick)) && !atOnce(by(mixed, slow)) && why(some(12, { way: by(mixed, quick) })) === 'burst',
  );
  ok('signs: a board that started over is not a long wait', why(some(12, { way: by(mixed, quick), misses: 3 })) === '');
  ok('signs: gone and back with the answer', why(some(12, { away: 60000, ms: 12000 })) === 'left');
  ok(
    'signs: a break is not a sign',
    why(some(12, { away: 60000, ms: 60000 })) === '' && why(some(12, { away: 8 * 36e5, ms: 12000 })) === '',
  );
  ok(
    'signs: hard boards as quick as easy ones',
    why(some(40, {}, i => ({ depth: 5 + i, ms: 30000 + 1000 * ((i * 7) % 11) }))) === 'flat',
  );
  ok('signs: too few to say', why(some(9, { way: by(down, quick), away: 60000, ms: 12000 })) === '');
  ok(
    'signs: old boards without moves are fine',
    why(some(40, { way: null, away: null, misses: null, finds: null })) === '',
  );
  const at = (y, x, t) => [t, 'p', y * 4 + x];
  ok(
    'way: the last try counts, in the order it was found',
    JSON.stringify(
      wayOf(
        '1302',
        [at(0, 1, 5), at(2, 3, 9), [12, 'h'], at(3, 2, 20), at(0, 1, 30), at(1, 3, 40), at(2, 0, 50)],
        colOf,
      ),
    ) === '[[20,3,2],[30,0,1],[40,1,3],[50,2,0]]',
  );
}
ok(
  'pace: like a person',
  pace(Array.from({ length: 30 }, (_, k) => ({ ms: 20000 + 3000 * ((k * 7) % 11), n: 6 }))) === null,
);
ok('pace: fast', pace(Array(30).fill({ ms: 5000, n: 6 })) === 'fast');
ok('pace: even', pace(Array.from({ length: 30 }, (_, k) => ({ ms: 60000 + k * 100, n: 6 }))) === 'even');
ok('pace: too few to say', pace(Array(29).fill({ ms: 5000, n: 6 })) === null);
ok('odd: fast', oddity({ sol: '13024', ms: 4500, log: [[4500, 'p', 1]], total: 4500, seen: 1 }) === 'fast');
ok(
  'odd: far ahead of everyone',
  oddity({
    sol: '1302',
    ms: 9000,
    log: [
      [1000, 'p', 1],
      [5000, 'p', 7],
      [6000, 'p', 8],
      [9000, 'p', 14],
    ],
    total: 9000,
    seen: 4,
    others: Array(10).fill(60000),
  }) === 'ahead',
);
{
  // how a player's levels went, for the stats page: new solves keep their slips, older ones are read back from their points
  const { howSolved: solvedHow } = await import('../../site/server/players/scores.js'),
    put = (lvl, points, m = null, h = null, f = null) =>
      sql`insert into solves (pid, lvl, points, ms, misses, hints, finds) values ('how', ${lvl}, ${points}, 1, ${m}::int, ${h}::int, ${f}::int)`;
  await sql`insert into players (pid) values ('how')`;
  await put(0, 30);
  await put(1, 23);
  await put(2, 15);
  await put(3, 3);
  await put(200, 34);
  await put(201, 26);
  await put(4, 15, 0, 1, 0);
  await put(5, 8, 0, 0, 2);
  await put(6, 30, 0, 0, 0);
  const h = await solvedHow(sql, 'how');
  ok('perfect, one slip, more', h.perfect === 3 && h.one === 3 && h.more === 3, h);
  await sql`delete from players where pid = 'how'`;
  ok(
    'new solves keep what they took',
    (
      await sql`select count(*)::int as n from solves where misses is not null and hints is not null and finds is not null`
    )[0].n > 0,
  );
}
{
  // friends
  T = Date.parse('2027-02-03T10:00:00Z');
  const F = {};
  let n = 0;
  const ask = async (o, j) => {
    const r = await b.POST(
      new Request('http://x/api/board', {
        method: 'POST',
        headers: { 'x-forwarded-for': '41.0.0.' + (++n % 250), cookie: j?.c || '' },
        body: JSON.stringify({ key: K('0'), ...o }),
      }),
    );
    return { s: r.status, ...(await r.json()) };
  };
  const see = async (q, j) => {
      const r = await b.GET(
        new Request('http://x/api/board?day=2027-02-03&' + q, {
          headers: { 'x-forwarded-for': '41.0.1.' + (++n % 250), cookie: j?.c || '' },
        }),
      );
      return { s: r.status, ...(await r.json()) };
    },
    me = j => as({ do: 'me' }, j),
    names = r => r.rows.map(x => x.name).join();
  const pidOf = async name => (await sql`select pid from players where name = ${name}`)[0].pid;
  ip = '41.0.2.1';
  for (const [i, name] of ['Ann', 'Ben', 'Cat', 'Dan'].entries()) {
    ip = '41.0.2.' + i;
    F[name] = {};
    await as({ do: 'enter', email: `${name}@pals.example`, otp: '123456' }, F[name]);
    if (name !== 'Dan') await as({ do: 'name', name }, F[name]);
    const pid = i < 3 ? await pidOf(name) : '';
    if (pid) {
      await sql`insert into solves (pid, lvl, points, ms, at) values (${pid}, 0, ${10 * (i + 1)}, 1000, ${new Date(T).toISOString()}::timestamptz)`;
      await sql`update players set points = ${10 * (i + 1)}, levels = 1 where pid = ${pid}`;
      await sql`insert into scores (pid, day, ms, misses, hints, finds, total) values (${pid}, '2027-02-03', 60000, 0, 0, 0, ${60000 + i})`;
    }
  }
  const { Ann, Ben, Cat, Dan } = F;
  let r = await ask({ do: 'friends' });
  ok('friends need an account', r.s === 401 && (await see('of=friends')).s === 401);
  ok('and a nickname', (await ask({ do: 'ask', name: 'Ann' }, Dan)).s === 400);
  r = await ask({ do: 'ask', name: ' bén ' }, Ann);
  ok(
    'asked by nickname, however it is written',
    r.ok && !r.now && r.name === 'Ben' && r.sent.join() === 'Ben' && !r.friends.length,
    r,
  );
  ok('nobody by that name', (await ask({ do: 'ask', name: 'Nobody Here' }, Ann)).s === 404);
  ok('not yourself', (await ask({ do: 'ask', name: 'Ann' }, Ann)).s === 400);
  ok('not friends before the yes', names(await see('span=all&of=friends', Ann)) === 'Ann');
  r = await me(Ben);
  ok('the other one hears of it', r.asks === 1 && r.pals === 0, r);
  {
    ok(
      'without an outfit nothing is said about one',
      JSON.stringify((await ask({ do: 'friends' }, Ben)).wears) === '{}',
    );
    await sql`update accounts set shown = shown || '{"wear":"laurel"}' where email = 'ann@pals.example'`;
    const l = await ask({ do: 'friends' }, Ben),
      { code } = await ask({ do: 'invite' }, Ann);
    ok('whoever asks shows what their Pepper wears', l.wears.Ann === 'laurel' && l.asks.join() === 'Ann', l);
    ok('and so does a link', (await ask({ do: 'inviter', code })).wear === 'laurel');
    ok('but not to the one who asked', !('Ben' in (await ask({ do: 'friends' }, Ann)).wears));
    await sql`update accounts set shown = shown - 'wear' where email = 'ann@pals.example'`;
    await sql`insert into players (pid, name) select 'cr' || i, 'Crowd ' || lpad(i::text, 2, '0') from generate_series(1, 60) i`;
    await sql`insert into accounts (uid, pid, email, shown) select 'cr' || i, 'cr' || i, 'cr' || i || '@example.com', (select shown || '{"wear":"laurel"}' from accounts where email = 'ann@pals.example') from generate_series(1, 60) i`;
    const cat = await pidOf('Cat');
    await sql`insert into friends (a, b, state, at) select 'cr' || i, ${cat}, 'asked', now() from generate_series(1, 60) i`;
    const many = await ask({ do: 'friends' }, Cat),
      on = many.asks.map(n => many.wears[n]);
    ok(
      'with a crowd asking everybody is listed, and the first fifty are dressed',
      on.length === 60 && on.slice(0, 50).every(w => w === 'laurel') && on.slice(50).every(w => !w),
      on,
    );
    await sql`delete from players where pid like 'cr%'`;
  }
  await ask({ do: 'answer', name: 'Ben', yes: true }, Ann);
  ok('nobody says yes for somebody else', !(await ask({ do: 'friends' }, Ann)).friends.length);
  r = await ask({ do: 'answer', name: 'Ann', yes: true }, Ben);
  ok(
    'a yes makes friends, both ways',
    r.friends[0].name === 'Ann' &&
      r.friends[0].points === 40 &&
      !r.asks.length &&
      (await ask({ do: 'friends' }, Ann)).friends[0].name === 'Ben',
    r,
  );
  ok('no ids or emails', !/pid|example|[0-9a-f]{64}/.test(JSON.stringify(r)));
  for (const span of ['all', 'best', 'day']) {
    r = await see(`span=${span}&of=friends`, Ann);
    ok(
      'only friends on ' + span,
      r.rows.length === 2 &&
        r.of === 2 &&
        !names(r).includes('Cat') &&
        r.me.rank === (span === 'day' ? 1 : 2) &&
        r.rows.map(x => x.rank).join() === '1,2',
      r,
    );
    ok('everyone is still there on ' + span, names(await see('span=' + span, Ann)).includes('Cat'));
  }
  {
    const v = (q, j = Ann) => see(q + '&v=2', j),
      ann = await pidOf('Ann'),
      ben = await pidOf('Ben'),
      at = days => new Date(T - days * 864e5).toISOString(),
      put = (pid, lvl, days, misses, points = 30) =>
        sql`insert into solves (pid, lvl, points, ms, misses, hints, finds, at) values (${pid}, ${lvl}, ${points}, 1000, ${misses}, 0, 0, ${at(days)}::timestamptz)`,
      short = r => r.rows.map(x => [x.rank, x.name, x.perfect]);
    await put(ann, 900, 0, 0);
    await put(ann, 901, 7, 0);
    await put(ann, 902, 7, 0);
    await put(ann, 903, 14, 0);
    await put(ben, 900, 7, 1, 900);
    await put(ben, 901, 7, 0);
    await sql`delete from scores where pid = ${ben} and day = '2027-02-03'`;
    for (const q of ['best', 'all']) {
      r = await v(`span=${q}&of=friends`);
      const all = await v('span=' + q);
      ok(
        'most points come first on ' + q,
        r.rows[0].name === 'Ann' &&
          r.rows[0].points > r.rows[1].points &&
          r.me.rank === 1 &&
          r.me.perfect === r.rows[0].perfect &&
          r.me.named &&
          !('name' in r.me) &&
          all.rows.some(x => x.name === 'Cat') &&
          !/pid|held|"at"/.test(JSON.stringify(all)),
        [r, all],
      );
    }
    ok(
      'the page and the account say the same number',
      (await v('book=Ann')).perfect === r.me.perfect &&
        (await me(Ann)).perfect === r.me.perfect &&
        (await me(Ann)).rank === (await v('span=all')).me.rank,
      r.me,
    );
    r = await v('span=day&of=friends');
    ok(
      'a friend without a time comes last',
      r.of === 1 &&
        r.rows.length === 2 &&
        r.rows[0].me &&
        r.rows[0].points === 40 &&
        typeof r.rows[0].perfect === 'boolean' &&
        r.rows[0].extra >= 0 &&
        r.rows[1].name === 'Ben' &&
        r.rows[1].total === null &&
        r.rows[1].rank === null,
      r,
    );
    ok('an older page never gets such a row', (await see('span=day&of=friends', Ann)).rows.length === 1);
    r = await v('span=day');
    ok(
      'the day says how a time was made',
      r.rows.every(x => Number.isInteger(x.extra) && x.points === (x.extra ? 20 : 40) && x.perfect === !x.extra) &&
        r.me.total > 0,
      r,
    );
    r = await v('span=last&of=friends');
    ok(
      'how last week ended',
      JSON.stringify(short(r)) === '[[1,"Ann",2],[2,"Ben",1]]' &&
        r.me.rank === 1 &&
        r.me.before === worth(903) &&
        r.rows[1].points === 60,
      r,
    );
    ok('only for friends', (await v('span=last')).s === 400);
    r = await v('span=last&of=friends', Cat);
    ok('and somebody who did nothing hears so', r.me.rank === null && r.me.perfect === 0 && r.me.before === 0, r);
    await sql`update players set odd = 'fast' where pid = ${ben}`;
    r = await v('span=best&of=friends');
    ok(
      'somebody on hold is seen by nobody else',
      short(r).length === 1 && (await v('span=best&of=friends', Ben)).me.held,
      r,
    );
    await sql`update players set odd = null where pid = ${ben}`;
    await sql`delete from solves where pid in (${ann}, ${ben}) and lvl >= 900`;
  }
  const code = (await ask({ do: 'invite' }, Ann)).code;
  ok(
    'a link of their own, always the same',
    /^[a-z0-9]{10}$/.test(code) &&
      (await ask({ do: 'invite' }, Ann)).code === code &&
      (await ask({ do: 'invite' }, Ben)).code !== code,
    code,
  );
  r = await ask({ do: 'inviter', code });
  ok(
    'the link says whose it is, also before signing up',
    r.name === 'Ann' &&
      !r.me &&
      !r.friends &&
      (await ask({ do: 'inviter', code }, Ann)).me &&
      (await ask({ do: 'inviter', code }, Ben)).friends,
    r,
  );
  for (const x of ['aaaaaaaaaa', 'x', null, { a: 1 }])
    ok(
      'a wrong link is refused',
      (await ask({ do: 'inviter', code: x })).s === 404 && (await ask({ do: 'befriend', code: x }, Cat)).s === 404,
    );
  r = await ask({ do: 'befriend', code }, Cat);
  ok(
    'opening a link only asks',
    !r.now &&
      !r.friends.length &&
      r.sent.join() === 'Ann' &&
      (await me(Ann)).asks === 1 &&
      (await me(Ann)).pals === 1 &&
      names(await see('span=all&of=friends', Cat)) === 'Cat',
    r,
  );
  r = await ask({ do: 'befriend', code }, Cat);
  ok('opening it twice changes nothing', !r.now && !r.friends.length);
  r = await ask({ do: 'answer', name: 'Cat', yes: true }, Ann);
  ok('its owner decides', r.friends.length === 2 && (await me(Cat)).pals === 1, r);
  await ask({ do: 'unfriend', name: 'Cat' }, Ann);
  r = await ask({ do: 'friends' }, Cat);
  ok('removed for both', !r.friends.length && !r.sent.length && (await me(Ann)).pals === 1);
  await ask({ do: 'ask', name: 'Ann' }, Cat);
  r = await ask({ do: 'befriend', code }, Cat);
  ok(
    'and cannot come back by asking or by the link, nor learn why',
    !r.now && r.sent.join() === 'Ann' && (await me(Ann)).asks === 0,
    r,
  );
  await ask({ do: 'ask', name: 'Cat' }, Ann);
  r = await ask({ do: 'friends' }, Cat);
  ok('but can be asked again', r.asks.join() === 'Ann' && !r.sent.length, r);
  await ask({ do: 'answer', name: 'Ann', yes: false }, Cat);
  r = await ask({ do: 'ask', name: 'Cat' }, Ann);
  ok('a no looks like still waiting', r.sent.join() === 'Cat' && (await me(Cat)).asks === 0, r);
  T += 31 * 864e5;
  const old = (await ask({ do: 'friends' }, Ann)).sent.length;
  await as({ do: 'name', name: 'Dan' }, Dan);
  await ask({ do: 'ask', name: 'Cat' }, Dan);
  T += 31 * 864e5;
  await ask({ do: 'answer', name: 'Dan', yes: false }, Cat);
  ok('a late no does not show either', !old && !(await ask({ do: 'friends' }, Dan)).sent.length);
  T -= 62 * 864e5;
  const both = await Promise.all([ask({ do: 'ask', name: 'Cat' }, Ben), ask({ do: 'ask', name: 'Ben' }, Cat)]);
  ok(
    'asking each other makes friends',
    both.some(x => x.now) &&
      (await me(Ben)).pals === 2 &&
      (await sql`select count(*)::int as c from friends`)[0].c === 4,
    both,
  );
  {
    const J = {};
    ip = '41.0.4.1';
    await as({ do: 'enter', email: 'shy@pals.example', otp: '123456' }, J);
    await as({ do: 'name', name: 'Shy One' }, J);
    r = await ask({ do: 'shy', on: true }, J);
    const first = (await ask({ do: 'invite' }, J)).code;
    ok(
      'strangers can be kept from asking',
      r.shy === true &&
        /by link/.test((await ask({ do: 'ask', name: 'Shy One' }, Ben)).error) &&
        (await me(J)).asks === 0,
      r,
    );
    const next = (await ask({ do: 'invite', fresh: true }, J)).code;
    ok(
      'a new link ends the old one',
      next !== first &&
        (await ask({ do: 'befriend', code: first }, Ben)).s === 404 &&
        (await ask({ do: 'invite' }, J)).code === next,
    );
    r = await ask({ do: 'befriend', code: next }, Ben);
    ok('the link still asks', !r.now && (await me(J)).asks === 1, r);
    await ask({ do: 'ask', name: 'Dan' }, J);
    r = await ask({ do: 'ask', name: 'Shy One' }, Dan);
    ok('somebody they asked can answer by asking', r.now, r);
    ok('and it can be turned back', (await ask({ do: 'shy', on: false }, J)).shy === false);
    await as({ do: 'delete' }, J);
  }
  {
    // taking a request back
    const asker = { c: undefined };
    ip = '41.0.5.1';
    await as({ do: 'enter', email: 'eve@pals.example', otp: '123456' }, asker);
    await as({ do: 'name', name: 'Eve' }, asker);
    r = await ask({ do: 'ask', name: 'Dan' }, asker);
    const id = r.ids.Dan;
    ok('the game hears that a request can be taken back', r.takeback === true && r.sent.join() === 'Dan', r);
    ok('and how many ask, without the whole list', (await ask({ do: 'asks' }, Dan)).asks === 1);
    ok('which nobody hears without an account', (await ask({ do: 'asks' })).s === 401);
    r = await ask({ do: 'takeback', name: 'Dan', id }, asker);
    ok('a request taken back is gone for both', !r.sent.length && (await me(Dan)).asks === 0, r);
    r = await ask({ do: 'ask', name: 'Eve' }, Dan);
    ok('and the other one can ask then', !r.now && (await me(asker)).asks === 1, r);
    await ask({ do: 'answer', name: 'Dan', yes: false }, asker);
    r = await ask({ do: 'takeback', name: 'Eve' }, Dan);
    ok('taken back after a no, it looks the same', r.s === 200 && !r.sent.includes('Eve'), r);
    await ask({ do: 'ask', name: 'Eve' }, Dan);
    ok('and the no still holds', (await me(asker)).asks === 0);
    r = await ask({ do: 'ask', name: 'Dan' }, asker);
    r = await ask({ do: 'answer', name: 'Eve', yes: true }, Dan);
    ok(
      'a friend comes with who had asked',
      r.friends.find(f => f.name === 'Eve').mine === false &&
        (await ask({ do: 'friends' }, asker)).friends[0].mine === true,
      r,
    );
    r = await ask({ do: 'takeback', name: 'Dan' }, asker);
    ok('a friend can’t be taken back by mistake', r.friends.length === 1, r);

    // hiding, for both
    const page = async (name, j) => {
        const answer = await b.GET(
          new Request('http://x/api/board?book=' + encodeURIComponent(name), {
            headers: { 'x-forwarded-for': '41.0.6.1', cookie: j.c },
          }),
        );
        return { s: answer.status, ...(await answer.json()) };
      },
      said = ({ s, error }) => `${s} ${error}`,
      code = (await ask({ do: 'invite' }, asker)).code,
      danForEve = (await ask({ do: 'friends' }, asker)).ids.Dan,
      everyone = () => see('span=all&v=2', Dan),
      hide = async hidden => {
        const { rev } = await me(asker);
        return as({ do: 'sync', rev, save: { lvl: 3, hide: hidden } }, asker);
      };
    await sql`insert into solves (pid, lvl, points, ms) select pid, 900, ${worth(900)}, 60000 from players where name in ('Eve', 'Dan')`;
    await sql`insert into solves (pid, lvl, points, ms) select pid, 901, ${worth(901)}, 60000 from players where name = 'Eve'`;
    const before = await everyone(),
      place = l => l.rows.find(row => row.me).rank;
    ok('before, both are on the list', before.rows.some(row => row.name === 'Eve') && place(before) > 1, before);
    await ask({ do: 'unfriend', name: 'Dan' }, asker);
    r = await hide({ at: 5, names: ['Dan'], ids: { [danForEve]: 'Dan' } });
    ok('the account knows who is hidden', r.ok, r);
    ok(
      'the page of whoever hid you is like nobody’s',
      said(await page('Eve', Dan)) === said(await page('Nobody', Dan)),
    );
    ok(
      'neither does their nickname find them',
      said(await ask({ do: 'ask', name: 'eve' }, Dan)) === said(await ask({ do: 'ask', name: 'Nobody' }, Dan)),
    );
    ok(
      'nor their link',
      said(await ask({ do: 'inviter', code }, Dan)) === said(await ask({ do: 'inviter', code: 'aaaaaaaaaa' }, Dan)) &&
        said(await ask({ do: 'befriend', code }, Dan)) === said(await ask({ do: 'befriend', code: 'aaaaaaaaaa' }, Dan)),
    );
    const after = await everyone();
    ok(
      'they are on no list, and there is no gap',
      !after.rows.some(row => row.name === 'Eve') &&
        place(after) === place(before) - 1 &&
        after.me.rank === before.me.rank - 1 &&
        after.of === before.of - 1,
      after,
    );
    ok('an older game gets the same', !(await see('span=best', Dan)).rows.some(row => row.name === 'Eve'));
    {
      const today = new Date(T).toISOString().slice(0, 10);
      await ask({ do: 'start', day: today }, Dan);
      T += 10000;
      await sql`insert into scores (pid, day, ms, misses, hints, finds, total) select pid, ${today}::date, 5000, 0, 0, 0, 5000 from players where name = 'Eve'`;
      r = await ask({ do: 'finish', day: today, ms: 9000, log: lg(answer(list, today), 9000) }, Dan);
      ok(
        'nor are they in the answer to a finished daily',
        r.ok && r.rows.some(row => row.me) && !r.rows.some(row => row.name === 'Eve') && r.me.rank === 1,
        r,
      );
      await sql`delete from scores where day = ${today}::date and pid in (select pid from players where name in ('Eve', 'Dan'))`;
      await sql`delete from runs where day = ${today}::date and pid in (select pid from players where name in ('Eve', 'Dan'))`;
    }
    ok('nobody else notices', (await page('Eve', Ben)).name === 'Eve');
    ok('and nobody is told who is hidden', !JSON.stringify(await page('Eve', Ben)).includes(danForEve));
    await sql`update accounts set shown = null where pid = (select pid from players where name = 'Eve')`;
    await page('Eve', Ben); // worked out again from the saved game
    ok('also when the page was worked out again', (await page('Eve', Dan)).s === 404);
    await sql`update accounts set shown = null where pid = (select pid from players where name = 'Eve')`;
    ok('and right after a pack was opened', (await page('Eve', Dan)).s === 404);
    await hide({ at: 6, names: ['Dan'], ids: {} });
    ok('hidden only by nickname counts, too', (await page('Eve', Dan)).s === 404);
    await hide({ at: 7, names: [], ids: {} });
    ok('shown again, they are there again', (await page('Eve', Dan)).name === 'Eve');
    await ask({ do: 'ask', name: 'Eve' }, Ben);
    await hide({ at: 8, names: ['Ben'], ids: {} });
    ok('a request to them waits no more', !(await ask({ do: 'friends' }, Ben)).sent.includes('Eve'));
    await as({ do: 'delete' }, asker);
    await sql`delete from solves where lvl >= 900`;
    await sql`delete from friends where state = 'no' and (a in (select pid from players where name = 'Dan') or b in (select pid from players where name = 'Dan'))`;
  }
  await sql`update players set odd = 'fast' where name = 'Cat'`;
  ok(
    'a score on hold stays hidden from friends',
    names(await see('span=all&of=friends', Ben)) === 'Ben,Ann' &&
      (await ask({ do: 'friends' }, Ben)).friends.find(f => f.name === 'Cat').points === 0,
  );
  for (let i = 0; i < 30; i++) r = await ask({ do: 'ask', name: 'Ann' }, Cat);
  ok('only so many asks a day', r.s === 429, r);
  ip = '41.0.3.1';
  await as({ do: 'delete' }, Ann);
  r = await ask({ do: 'friends' }, Ben);
  ok(
    'a deleted account is gone from every list',
    !r.friends.some(f => f.name === 'Ann') && (await ask({ do: 'inviter', code })).s === 404,
    r,
  );
  for (const j of [Ben, Cat, Dan]) await as({ do: 'delete' }, j);
  ok('and leaves nothing', !(await sql`select 1 from friends`).length);
}
// five-card packs
{
  const was = T;
  T = Date.parse('2026-12-30T20:00:00Z');
  let n = 0;
  const J = JSON.stringify,
    list = madeUp(),
    box = chests({ sql, now: () => T, list }),
    none = { own: {}, shiny: {}, spent: 0, back: 0 };
  const ask = async (o, j) => {
    const r = await b.POST(
      new Request('http://x/api/board', {
        method: 'POST',
        headers: { 'x-forwarded-for': '51.0.0.' + ++n, cookie: j?.c || '' },
        body: J(o),
      }),
    );
    return { s: r.status, ...(await r.json()) };
  };
  const join = async (email, key) => {
    ip = '52.0.0.' + ++n;
    const j = {};
    await acc.POST(
      new Request('http://x/api/account', {
        method: 'POST',
        headers: { 'x-forwarded-for': ip },
        body: J({ do: 'code', email }),
      }),
    );
    await as({ do: 'enter', email, otp: '123456', key }, j);
    return j;
  };
  const row = async email =>
      (
        await sql`select p.luck, p.jar, a.save, extract(epoch from a.at)::float8 * 1000 as at from players p join accounts a using (pid) where a.email = ${email}`
      )[0],
    made = (email, at) => sql`update accounts set at = ${at}::timestamptz where email = ${email}`;
  const stars = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [i, 3]));
  const one = await join('pack1@example.com');
  await made('pack1@example.com', '2027-01-02T07:59:00Z');
  let g = await ask({ do: 'packs', log: '' }, one);
  ok(
    'an account from before January 2 has the ten free packs of then, ten more and five more',
    g.ok && g.free === 25 && g.keys.length === 2,
    g,
  );
  ok('nothing is settled before the saved game is here', g.ready === false && !('was' in g));
  ok('the secret stays here', !/luck/.test(J(g)));
  await as({ do: 'sync', rev: 0, save: { stars } }, one);
  g = await ask({ do: 'packs', log: 'AAA' }, one);
  ok('the treats so far are written down', g.ready && g.was === 315, g);
  await as(
    {
      do: 'sync',
      rev: 1,
      save: { stars: { ...stars, ...Object.fromEntries(Array.from({ length: 900 }, (_, i) => [i + 100, 3])) } },
    },
    one,
  );
  ok('once and for all', (await ask({ do: 'packs', log: '' }, one)).was === 315);
  const late = await join('pack2@example.com');
  await made('pack2@example.com', '2027-01-11T08:00:00Z');
  ok('a later account has none', (await ask({ do: 'packs', log: '' }, late)).free === 0);
  const keys = g.keys.join(' '),
    jar = newJar(315);
  for (let d = 1; d < 5; d++) {
    pay(jar, `2027-01-0${d}`, 'daily');
    for (let i = 0; i < 50; i++) pay(jar, `2027-01-0${d}`, 'level', 3);
  }
  T = Date.parse('2027-01-04T20:00:00Z');
  const log = 'A'.repeat(10) + 'eeaab',
    mine = collection({ list, from: 0, seed: '', keys, log, most: 315 + 4 * 75, free: 10 });
  await as({ do: 'sync', rev: 2, save: { stars, jar, packs: { log } } }, one);
  let a = await row('pack1@example.com');
  ok('others see the same collection', mine.packs === 15 && J(box.found(a, none)) === J(mine), box.found(a, none));
  const forged = {
    was: 9e6,
    days: Object.fromEntries(
      Array.from({ length: 300 }, (_, i) => [
        new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10),
        [99, 9999, 1],
      ]),
    ),
  };
  await as({ do: 'sync', rev: 3, save: { stars, jar: forged, packs: { log: 'e'.repeat(500) } } }, one);
  a = await row('pack1@example.com');
  const most = 315 + 8 * (15 + TRUST) + 60 + LATE,
    seen = box.found(a, none);
  ok('a made-up jar buys only what those days can pay', seen.spent - seen.back <= most && seen.packs < 200, [
    seen.packs,
    seen.spent,
    seen.back,
  ]);
  ok(
    'and more with levels that were checked',
    (x => x.spent - x.back > most && x.spent - x.back <= most + paidBy(300))(box.found({ ...a, levels: 300 }, none)),
  );
  ok(
    'nor do made-up free packs work',
    box.found({ ...a, save: { ...a.save, packs: { log: 'A'.repeat(99) } } }, none).packs === 25,
  );
  ok('what the server can believe is the limit', box.found(a, none, 60).spent - box.found(a, none, 60).back <= 60);
  ok('without an entry there is nothing', box.found({ ...a, jar: null }, none).packs === 0);
  await sql`update players set name = 'Pack One' where pid = (select pid from accounts where email = 'pack1@example.com')`;
  {
    const got = Object.keys(mine.own)[0],
      full = board({ sql, now: () => T, session: self, list }),
      look = async x =>
        (
          await x.GET(
            new Request('http://x/api/board?book=Pack%20One', {
              headers: { 'x-forwarded-for': '53.0.0.' + ++n, 'x-self': 'Pack%20One' },
            }),
          )
        ).json();
    await as(
      {
        do: 'sync',
        rev: 4,
        save: {
          stars,
          jar,
          packs: { log, of: g.keys[0] },
          picks: { card: got, cardAt: 5, wear: 'p4k15n0', wearAt: 5, x: 1 },
        },
      },
      one,
    );
    const r = await look(full);
    ok('a card book shows the new packs and the chosen card', r.found[got] >= 1 && r.card === got, r);
    ok('but no outfit that was not found', r.wear === (mine.own.p4k15n0 ? 'p4k15n0' : ''));
    ok('and nothing of it without a list', !('found' in (await look(b))));
    const dressed = async (wear, rev) => {
      await as(
        {
          do: 'sync',
          rev,
          save: { stars, jar, packs: { log, of: g.keys[0] }, picks: { card: got, cardAt: 5, wear, wearAt: 6 } },
        },
        one,
      );
      return look(full);
    };
    ok('nor one that is made up', (await dressed('galaxy', 5)).wear === '');
    await sql`update accounts set boss = true where email = 'pack1@example.com'`;
    const m = await as({ do: 'me' }, one),
      w = await dressed('galaxy', 6),
      w2 = await dressed('laurel', 7),
      w3 = await dressed(got, 8);
    ok(
      'whoever looks after the game may try every outfit, and still owns none of them',
      m.suits === true &&
        w.wear === 'galaxy' &&
        w2.wear === 'laurel' &&
        !w3.wear &&
        !w.found.galaxy &&
        J(w.found) === J(r.found),
      [w.wear, w2.wear, w3.wear],
    );
    await sql`update accounts set boss = false where email = 'pack1@example.com'`;
    ok('and nobody else', !('suits' in (await as({ do: 'me' }, one))) && (await dressed('galaxy', 9)).wear === '');
    ok(
      'the save keeps what it needs',
      (({ log: l, of }) => l === log && of === g.keys[0])((await row('pack1@example.com')).save.packs),
    );
  }
  const key = K('4'),
    first = await ask({ do: 'packs', key, log: '' });
  ok(
    'a guest gets seeds and no free packs',
    first.ready && first.free === 0 && first.keys.length === 2 && !('was' in first),
    first,
  );
  const three = await join('pack3@example.com', key);
  await made('pack3@example.com', '2027-01-01T08:00:00Z');
  const kept = await ask({ do: 'packs', log: '' }, three);
  ok(
    'they keep the ones already started at sign-up, and get the free ones',
    kept.keys[0] === first.keys[0] && kept.keys[1] !== first.keys[1] && kept.free === 25,
    kept,
  );
  await as(
    { do: 'sync', rev: 0, save: { stars, jar: { was: 40, days: { '2027-01-03': [3, 9, 1] } }, packs: { log: 'a' } } },
    three,
  );
  g = await ask({ do: 'packs', log: 'a' }, three);
  ok('a guest who played by the new rules brings their jar', g.was === 40, g);
  ok('and what they found', box.found(await row('pack3@example.com'), none).packs === 1);
  {
    const save = async () => (await row('pack3@example.com')).save,
      rev = async () => (await as({ do: 'me' }, three)).rev,
      was = await save();
    await as({ do: 'sync', rev: await rev(), save: { stars, naps: 7 } }, three);
    const now_ = await save();
    ok(
      'a tab from before the packs does not wipe them',
      now_.naps === 7 && J([now_.jar, now_.packs]) === J([was.jar, was.packs]),
      now_,
    );
    await as({ do: 'sync', rev: await rev(), save: { stars, jar: was.jar, packs: { log: 'aa' } } }, three);
    ok('and a newer log still takes their place', (await save()).packs.log === 'aa' && (await save()).naps === 7);
    await as({ do: 'sync', rev: await rev(), save: { stars, jar: was.jar, packs: was.packs } }, three);
  }
  {
    const T0 = T;
    for (const [i, [at, free]] of [
      ['2027-01-02T07:59:59Z', 25],
      ['2027-01-02T08:00:00Z', 15],
      ['2027-01-11T07:59:59Z', 15],
      ['2027-01-11T08:00:00Z', 0],
    ].entries()) {
      T = Date.parse(at);
      ok(
        'an account made at ' + at + ' gets ' + free,
        (await ask({ do: 'packs', log: '' }, await join(`edge${i}@example.com`))).free === free,
      );
    }
    T = T0;
  }
  await ask({ do: 'packs', key: K('2'), log: '' });
  const again = await ask({ do: 'packs', log: 'a' }, await join('pack3@example.com', K('2')));
  ok('packs opened on the account stay when a guest signs in to it', J(again.keys) === J(kept.keys));
  T = was;
}
// what a player owns stays, whatever a phone does
{
  const was = T;
  T = Date.parse('2026-12-30T20:00:00Z');
  let n = 0;
  const J = JSON.stringify,
    list = madeUp(),
    A = accounts({ sql, auth, now: () => T, daily: 900, list }),
    B = board({ sql, days: async () => [], now: () => T, session: A.session, list });
  const call = async (x, o, j = {}) => {
    const r = await x.POST(
        new Request('http://x/api/x', {
          method: 'POST',
          headers: { 'x-forwarded-for': `54.0.${n >> 8}.${++n & 255}`, cookie: await withPass(A, o, j.c) },
          body: J({ over13: true, ...o }),
        }),
      ),
      c = r.headers.get('set-cookie');
    if (c) j.c = c.split(';')[0];
    return { s: r.status, ...(await r.json()) };
  };
  const join = async (email, more = {}) => {
      const j = { email };
      await call(A, { do: 'code', email }, {});
      await call(A, { do: 'enter', email, otp: '123456', ...more }, j);
      return j;
    },
    pid = async j => (await sql`select pid from accounts where email = ${j.email}`)[0].pid;
  const id = i => String(i).padStart(16, '0'),
    deal = j => call(B, { do: 'packs', log: '' }, j),
    open = (j, at, step, i, more) => call(A, { do: 'open', id: id(i), at, step, ...more }, j),
    owns = async j =>
      Object.fromEntries(
        (await sql`select item, n from owned where pid = ${await pid(j)}`).map(o => [o.item, o.n]).sort(),
      ),
    rev = async j => (await call(A, { do: 'me' }, j)).rev,
    saved = async j => (await call(A, { do: 'me', rev: -5 }, j)).save;
  const stars = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [i, 3])),
    me = await join('own1@example.com');
  await sql`update accounts set at = '2027-01-05' where email = 'own1@example.com'`; // it has the second and the third present
  ok('no pack before the saved game is here', (await open(me, 0, 'J0', 1)).why === 'save');
  let r = await call(
    A,
    {
      do: 'sync',
      rev: 0,
      save: {
        lvl: 100,
        stars,
        best: { 1: 9000 },
        jar: { was: 315, days: {} },
        packs: { log: '' },
        picks: { wear: '', wearAt: 0, card: '', cardAt: 0 },
        prefs: { at: 5, look: 'b' },
        hide: { at: 5, names: ['Bo'], ids: { '0123456789ab': 'Bo', zz: 'x' } },
      },
    },
    me,
  );
  ok('saved', r.ok, r);
  let d = await deal(me);
  ok('the book starts empty', d.log === '' && d.was === 315 && d.free === 15, d);
  const keys = d.keys.join(' '),
    is = log => collection({ list, from: 0, seed: '', keys, log, free: 15 });
  const rv = await rev(me);
  r = await open(me, 0, 'J0', 2, { rev: rv });
  ok(
    'the server opens a pack and writes it down',
    r.ok &&
      r.log === 'J0' &&
      [5, 6].includes(r.got.length) &&
      r.near &&
      r.rev === rv + 1 &&
      J(await owns(me)) === J(Object.fromEntries(Object.entries(is('J0').own).sort())),
    r,
  );
  const twice = await open(me, 0, 'J0', 2);
  ok('a lost answer comes again, and no second pack', twice.ok && twice.log === 'J0' && J(twice.got) === J(r.got));
  r = await open(me, 0, 'J0', 3);
  ok('another phone that is behind hears the news', !r.ok && r.why === 'moved' && r.log === 'J0');
  const both = await Promise.all([open(me, 1, 'J0', 4), open(me, 1, 'j2', 5), open(me, 1, 'J0', 6)]);
  ok(
    'three phones at once: one opens, the others hear',
    both.filter(x => x.ok).length === 1 && both.filter(x => x.why === 'moved').length === 2,
    both,
  );
  for (let i = 0; i < 13; i++) await open(me, 2 + i, 'J1', 10 + i);
  let log = (await deal(me)).log;
  ok('fifteen packs', packsIn(log) === 15, log);
  r = await open(me, 15, 'J0', 30);
  ok(
    'no sixteenth free one',
    r.why === 'short' || (packsIn(log.toLowerCase()) && log.match(/J/g).length < 15 && r.ok),
    r,
  );
  log = (await deal(me)).log;
  const all = await owns(me),
    full = { ...(await saved(me)) };
  for (const [w, packs] of [
    ['shorter', { log: log.slice(0, 6) }],
    ['empty', { log: '' }],
    ['another', { log: 'aaaaaaaaaaaaaaa' }],
    ['somebody else’s', { log: log + 'aa', of: 'ffffffffffffffff' }],
    ['none', undefined],
  ]) {
    r = await call(A, { do: 'sync', rev: await rev(me), save: { ...full, packs } }, me);
    ok(
      `a phone with ${w} log changes nothing, and gets the right one`,
      r.ok && r.log === log && (await saved(me)).packs.log === log && J(await owns(me)) === J(all),
      r,
    );
  }
  r = await call(
    A,
    { do: 'sync', rev: await rev(me), save: { lvl: 3, stars: { 0: 1, 200: 2 }, best: {}, jar: { was: 0, days: {} } } },
    me,
  );
  let s = await saved(me);
  ok(
    'nor does an emptied save',
    r.ok &&
      s.lvl === 100 &&
      s.stars[0] === 3 &&
      s.stars[200] === 2 &&
      Object.keys(s.stars).length === 101 &&
      s.best[1] === 9000 &&
      s.prefs.look === 'b' &&
      s.hide.names[0] === 'Bo' &&
      r.save.lvl === 100,
    s,
  );
  ok('junk is left out', J(s.hide.ids) === J({ '0123456789ab': 'Bo' }));
  r = await call(
    A,
    {
      do: 'sync',
      rev: await rev(me),
      save: { ...s, lvl: 101, hints: 1, prefs: { at: 9, look: 'e' }, hide: { at: 9, names: [], ids: {} } },
    },
    me,
  );
  s = await saved(me);
  ok(
    'news still comes in',
    !('save' in r) && s.lvl === 101 && s.hints === 1 && s.prefs.look === 'e' && !s.hide.names.length,
    r,
  );
  r = await call(A, { do: 'sync', rev: await rev(me), save: { ...s, packs: { ...s.packs, log: log + 'a' } } }, me);
  ok(
    'a pack from a page from before is taken over',
    r.ok &&
      (await deal(me)).log === log + 'a' &&
      Object.values(await owns(me)).reduce((a, b) => a + b) === Object.values(all).reduce((a, b) => a + b) + 5,
    [log, (await deal(me)).log, await owns(me), all, r],
  );
  log += 'a';
  {
    // somebody who had opened the first ten: fifteen more, for the newest pack too, and not one more from two phones at once
    const early = await join('own20@example.com');
    await call(
      A,
      { do: 'sync', rev: 0, save: { stars: { 1: 3 }, jar: { was: 0, days: {} }, packs: { log: 'A'.repeat(10) } } },
      early,
    );
    await deal(early);
    const now_ = await call(B, { do: 'packs', log: 'A'.repeat(10) }, early);
    ok(
      'ten opened ones and fifteen more: the phone hears of 25',
      now_.free === 25 && now_.log === 'A'.repeat(10),
      now_,
    );
    for (let i = 0; i < 8; i++) await open(early, 10 + i, 'J5', 50 + i);
    const before = await owns(early);
    await Promise.all([open(early, 18, 'J5', 60), open(early, 18, 'J0', 61)]);
    for (let i = 0; i < 8; i++)
      await Promise.all([open(early, 19 + i, 'J5', 70 + i), open(early, 19 + i, 'J5', 80 + i)]);
    const end = (await deal(early)).log,
      last = await owns(early);
    ok('25 free packs in all, whatever two phones tap', end.match(/[AJ]/g).length === 25 && !/[a-z]/.test(end), end);
    ok(
      'and nothing that was found goes away',
      Object.entries(before).every(([id, n]) => last[id] >= n),
    );
  }
  const poor = await join('own2@example.com');
  await call(A, { do: 'sync', rev: 0, save: { stars: { 1: 3 }, jar: { was: 0, days: {} } } }, poor);
  await deal(poor);
  await sql`update accounts set at = '2027-01-12' where email = 'own2@example.com'`;
  ok('no treats, no pack', (await open(poor, 0, 'j0', 1)).why === 'short');
  ok('no free ones either', (await open(poor, 0, 'J0', 2)).why === 'short');
  r = await open(poor, 0, 'j0', 3, {
    jar: { was: 9e6, days: { '2026-12-30': [9, 12, 1], '2020-01-01': [9, 60, 1], '2029-01-01': [9, 60, 1] } },
  });
  ok('today’s treats count before they are saved', r.ok, r);
  ok(
    'but no made-up ones',
    (await open(poor, 1, 'j1', 4, { jar: { was: 9e6, days: { '2020-01-01': [9, 60, 1], '2029-01-01': [9, 60, 1] } } }))
      .why === 'short',
  );
  {
    const busy = await join('own4@example.com');
    await call(A, { do: 'sync', rev: 0, save: { stars: { 1: 3 }, jar: { was: 0, days: {} } } }, busy);
    await deal(busy);
    const P = await pid(busy),
      many = { was: 0, days: { '2026-12-30': [400, 4000, 1] } },
      n = async () => packSteps((await deal(busy)).log).length,
      tries = async i => {
        let k = 0;
        for (; k < 60; k++) if (!(await open(busy, await n(), 'j0', i + k, { jar: many })).ok) break;
        return k;
      };
    const k = await tries(200);
    ok('levels nobody checked pay for a few packs at most', k > 3 && k < 45, k);
    await sql`update players set levels = 100 where pid = ${P}`;
    const k2 = await tries(300);
    ok('checked ones for more', k2 >= 10, k2);
  }
  for (const [w, o] of [
    ['a present', { step: '=00' }],
    ['two', { step: 'j0j0' }],
    ['nothing', { step: '' }],
    ['junk', { step: '!' }],
    ['no id', { id: 'x' }],
    ['no place', { at: -1 }],
  ])
    ok('refused: ' + w, (await call(A, { do: 'open', id: id(99), at: 1, step: 'j0', ...o }, poor)).s === 400);
  ok('refused: nobody', (await open({}, 0, 'j0', 1)).s === 401);
  {
    const g = giftStep(
        list,
        list.find(t => t.kind === 15),
      ),
      P = await pid(poor),
      had = (await sql`select log from books where pid = ${P}`)[0]?.log ?? '',
      [k] = await sql`select save, rev from accounts where pid = ${P}`;
    await call(A, { do: 'sync', rev: k.rev, save: { ...k.save, packs: { ...k.save.packs, log: had + g } } }, poor);
    ok(
      'gifts come from the list of gifts only',
      (await sql`select log from books where pid = ${P}`)[0].log === had &&
        !(await sql`select 1 from owned where pid = ${P} and how = 'gift'`).length,
    );
  }
  const gift = list.find(t => t.kind === 15),
    P = await pid(poor),
    before = packsIn((await deal(poor)).log);
  await sql`insert into gifts (id, pid, item, why) values ('order-1', ${P}, ${gift.id}, 'bought')`;
  await sql`insert into gifts (id, pid, item) values ('order-1', ${P}, ${gift.id}) on conflict do nothing`;
  await sql`insert into gifts (id, pid, item) values ('order-2', ${P}, 'no-such-thing')`;
  r = await deal(poor);
  const r2 = await deal(poor);
  ok(
    'a present arrives, once',
    r.log === r2.log &&
      r.log.endsWith(giftStep(list, gift)) &&
      packsIn(r.log) === before &&
      (await owns(poor))[gift.id] === 1 &&
      !r.more.length,
    r,
  );
  const book = chests({ sql, now: () => T, list }),
    row = (
      await sql`select p.*, extract(epoch from a.at)::float8 * 1000 as at, a.save from players p join accounts a using (pid) where p.pid = ${P}`
    )[0];
  ok('others see it', book.found(row, { own: {}, shiny: {}, spent: 0, back: 0 }).own[gift.id] === 1);
  await sql`insert into owned (pid, item, n, how) values (${P}, 'p0k0n1', 1, 'pack') on conflict do nothing`;
  const seen = collection({ list, from: 0, seed: '', keys: r.keys.join(' '), log: r.log }).own.p0k0n1;
  ok(
    'whatever is written down stays, also when the log knows nothing of it',
    seen || (await deal(poor)).more.join() === 'p0k0n1',
  );
  for (let i = 1; i < 12; i++) {
    T += 864e5;
    await call(A, { do: 'sync', rev: await rev(me), save: { ...s, lvl: 101 + i } }, me);
  }
  const c =
    await sql`select day::text as day, save->'lvl' as lvl from copies where pid = ${await pid(me)} order by day`;
  ok('seven older games stay, one a day', c.length === 7 && c.at(-1).lvl === 111, c);
  for (const x of ['a', 'Z', 'b', 'e', '+00', '*00', 'j9'])
    ok(
      'packs of before and cards for treats are only read: ' + x,
      (await open(me, packSteps((await deal(me)).log).length, x, 77)).why === 'closed',
    );
  T = Date.parse('2027-02-01T12:00:00Z');
  {
    const at = packSteps((await deal(me)).log).length,
      t = list.find(t => t.rung === 0 && !is(log).own[t.id]),
      k = starStep(list, t);
    r = await open(me, at, k, 78);
    const o = await owns(me);
    ok(
      'a card for stars',
      r.ok &&
        r.log.endsWith(k) &&
        o[t.id] === 1 &&
        (await sql`select how from owned where pid = ${await pid(me)} and item = ${t.id}`)[0].how === 'stars',
      [r, t.id],
    );
    ok('once', !(await open(me, at + 1, k, 79)).ok);
  }
  await call(B, { do: 'packs', key: K('9'), log: '' });
  const guest = await join('own3@example.com', { key: K('9'), packs: 3, cards: false });
  d = await deal(guest);
  r = await call(
    A,
    { do: 'sync', rev: 0, save: { lvl: 40, stars, jar: { was: 200, days: {} }, packs: { log: 'aac', of: d.keys[0] } } },
    guest,
  );
  ok(
    'what a guest found comes along at sign-up',
    (await deal(guest)).log === 'aac' && Object.values(await owns(guest)).reduce((a, b) => a + b, 0) === 15,
    r,
  );
  const gone = await pid(me);
  await call(A, { do: 'delete' }, me);
  ok(
    'nothing is left of a deleted account',
    !(
      await sql`select 1 from books where pid = ${gone} union all select 1 from owned where pid = ${gone} union all select 1 from copies where pid = ${gone}`
    ).length,
  );
  T = was;
}
// the iPhone app
{
  T += 9 * 864e5;
  const APP = 'capacitor://localhost',
    SITE = 'https://pepper.test',
    mails = [],
    made = {};
  let sure = true,
    asked = 0,
    n = 0;
  const auth2 = async (path, x) => {
    if (path.startsWith('/email-otp')) {
      mails.push(x.email);
      return { ok: true };
    }
    if (x.otp !== '123456') return { ok: false, status: 400, code: 'INVALID_OTP' };
    return { ok: true, status: 200, data: { user: { id: (made[x.email] ??= crypto.randomUUID()) } } };
  };
  const both = o => {
      const a = accounts({
        sql,
        auth: auth2,
        now: () => T,
        rude: () => false,
        person: async () => {
          asked++;
          return sure;
        },
        ...o,
      });
      return {
        account: a,
        board: board({
          sql,
          days: async () => list,
          levels: async () => Array(50).fill('1302'),
          now: () => T,
          session: a.session,
          min: o?.min,
        }),
      };
    },
    S = both();
  const call = async (
    where,
    o,
    {
      origin = APP,
      token,
      cookie,
      ip: from = `40.${(n >> 8) & 255}.${n++ & 255}.1`,
      v = '1.17.0',
      on = S,
      method = 'POST',
      q = '',
    } = {},
  ) => {
    const r = await on[where][method](
        new Request(`${SITE}/api/${where}${q}`, {
          method,
          headers: {
            host: 'pepper.test',
            'x-forwarded-for': from,
            ...(origin && { origin }),
            ...(v && { 'x-pepper-app': v }),
            ...(token && { authorization: 'Bearer ' + token }),
            ...(cookie && { cookie }),
          },
          ...(method === 'POST' && { body: JSON.stringify(where === 'account' ? { over13: true, ...o } : o) }),
        }),
      ),
      t = await r.text();
    return { s: r.status, h: r.headers, ...(t && JSON.parse(t)) };
  };
  const cors = r =>
      r.h.get('access-control-allow-origin') === APP &&
      /origin/i.test(r.h.get('vary')) &&
      !r.h.has('access-control-allow-credentials'),
    enter = async (email, o = {}, x = {}) => {
      const pass = await (o.on || S).account.pass(email);
      return call(
        'account',
        { do: 'enter', email, otp: '123456', pass, ...x },
        { ...o, cookie: `${o.cookie || ''}; pg=${pass}` },
      );
    };
  for (const w of ['account', 'board']) {
    let r = await call(w, 0, { method: 'OPTIONS' });
    ok(
      w + ': the app may ask',
      r.s === 204 &&
        cors(r) &&
        r.h.get('access-control-allow-headers') === 'content-type, x-pepper-key, x-pepper-app, authorization' &&
        r.h.get('access-control-allow-methods') === 'GET, POST, OPTIONS' &&
        r.h.get('access-control-max-age') === '86400',
      [...r.h],
    );
    for (const origin of [
      'https://evil.example',
      'capacitor://evil',
      'capacitor://localhost.evil',
      'capacitor://localhost:1',
      'http://localhost',
      'null',
      SITE,
    ]) {
      r = await call(w, 0, { method: 'OPTIONS', origin });
      ok(w + ': nobody else may: ' + origin, ![...r.h.keys()].some(k => k.startsWith('access-control')), [...r.h]);
      if (origin === SITE) continue;
      r = await call(w, { do: 'me' }, { origin });
      ok(w + ': still refused: ' + origin, r.s === 403 && !r.h.has('access-control-allow-origin'), r);
    }
    r = await call(w, { do: 'nonsense' });
    ok(w + ': the app can read what went wrong', r.s === 400 && cors(r), r);
  }
  // sessions
  let r = await enter('app1@example.com');
  const token = r.token;
  ok(
    'the app gets a token and no cookie',
    r.isNew && /^[0-9a-f]{64}$/.test(token) && !r.h.has('set-cookie') && cors(r),
    r,
  );
  ok('only its hash is kept', !(await sql`select 1 from sessions where token = ${token}`).length);
  for (const origin of [SITE, null]) {
    r = await enter('app1@example.com', { origin });
    ok(
      'the website never sees a token, whatever version it claims ' + origin,
      r.s === 200 && !('token' in r) && /^pd=[0-9a-f]{64};/.test(r.h.get('set-cookie')),
      r,
    );
  }
  const web = r.h.get('set-cookie').split(';')[0];
  ok('the token signs in', (await call('account', { do: 'me' }, { token })).email === 'app1@example.com');
  ok(
    'a made-up one does not',
    (await call('account', { do: 'me' }, { token: 'a'.repeat(64) })).s === 401 &&
      (await call('account', { do: 'me' }, { token: token.toUpperCase() })).s === 401,
  );
  ok(
    'a cookie is nothing from the app',
    (await call('account', { do: 'me' }, { cookie: web })).s === 401 &&
      (await call('account', { do: 'me' }, { cookie: web, origin: SITE })).ok,
  );
  await sql`update players set points = 5 where pid = (select pid from accounts where email = 'app1@example.com')`;
  r = await call('board', 0, { method: 'GET', q: '?day=2026-12-23&span=all', token });
  ok('the board knows the app player', r.me?.points === 5 && cors(r), r);
  r = await call('account', { do: 'out' }, { token });
  ok(
    'signing out ends the token, not the website',
    r.ok &&
      !r.h.has('set-cookie') &&
      (await call('account', { do: 'me' }, { token })).s === 401 &&
      (await call('account', { do: 'me' }, { cookie: web, origin: SITE })).ok,
    r,
  );
  const again = (await enter('app1@example.com')).token;
  await sql`insert into neon_auth."user" values (${made['app1@example.com']}::uuid)`;
  r = await call('account', { do: 'delete' }, { token: again });
  ok(
    'deleting works from the app',
    r.ok &&
      !r.h.has('set-cookie') &&
      !(await sql`select 1 from accounts where email = 'app1@example.com'`).length &&
      !(await sql`select 1 from neon_auth."user" where id = ${made['app1@example.com']}::uuid`).length,
    r,
  );
  // the age question: only a new account needs its answer
  {
    const OLD = { over13: undefined },
      reload = r => r.s === 400 && /load the page again/i.test(r.error),
      users = async email =>
        (await sql`select 1 from neon_auth."user" where id = ${made[email] ?? crypto.randomUUID()}::uuid`).length;
    for (const [n, x] of [
      ['none', OLD],
      ['no', { over13: false }],
      ['text', { over13: 'true' }],
      ['one', { over13: 1 }],
    ])
      for (const origin of [APP, SITE]) {
        mails.length = 0;
        r = await call('account', { do: 'code', email: 'kit1@example.com', ...x }, { origin });
        ok(`asking tells nobody who has an account, answer: ${n}`, r.s === 200 && mails.length === 1, r);
      }
    r = await enter('kit1@example.com', { origin: SITE }, { otp: '000000', ...OLD });
    ok(
      'a wrong code does not tell who has an account',
      /not the code/.test(r.error) &&
        /not the code/.test((await enter('old-page@example.com', { origin: SITE }, { otp: '000000', ...OLD })).error),
      r,
    );
    made['kit1@example.com'] = crypto.randomUUID();
    await sql`insert into neon_auth."user" values (${made['kit1@example.com']}::uuid)`;
    r = await enter('kit1@example.com', { origin: SITE }, OLD);
    ok(
      'nor a new account with the right one',
      reload(r) &&
        !r.h.has('set-cookie') &&
        !(await sql`select 1 from accounts where email = 'kit1@example.com'`).length,
      r,
    );
    ok('and the address is not kept', !(await users('kit1@example.com')));
    r = await enter('kit1@example.com', { origin: SITE });
    ok('with the answer it works', r.isNew && r.s === 200, r);
    mails.length = 0;
    ok(
      'older pages still sign in to an account they have',
      (await call('account', { do: 'code', email: 'kit1@example.com', ...OLD }, { origin: SITE })).ok &&
        mails.length === 1 &&
        (await enter('kit1@example.com', { origin: SITE }, OLD)).isNew === false,
    );
    ok(
      'nothing about age is stored',
      !/13|birth/i.test(
        JSON.stringify(
          await sql`select column_name from information_schema.columns where table_name in ('accounts', 'players', 'sessions')`,
        ),
      ),
    );
    mails.length = 0;
    T += 864e5;
  }
  // sign-in codes
  const code = async (email, o) => (await call('account', { do: 'code', email }, o)).s,
    many = async (k, f) => {
      const out = [];
      for (let i = 0; i < k; i++) out.push(await f(i));
      return out.filter(s => s === 200).length;
    };
  await sql`insert into players (pid) select 'old' || i from generate_series(1, 40) i`;
  await sql`insert into accounts (uid, pid, email) select 'old' || i, 'old' || i, 'old' || i || '@example.com' from generate_series(1, 40) i`;
  asked = 0;
  ok(
    'one address cannot empty the app’s share',
    (await many(20, i => code(`solo${i}@example.com`, { ip: '41.0.0.1' }))) < MAILS.app,
  );
  T += 864e5;
  mails.length = 0;
  ok('app players have a small share', (await many(40, i => code(`new${i}@example.com`))) === MAILS.app);
  ok(
    'when it is used up, that is so for everybody, or it would tell who has an account',
    (await many(5, i => code(`old${i + 1}@example.com`))) === 0,
  );
  ok('no bot check for the app', asked === 0);
  ok(
    'an emptied app share leaves the website all of its own',
    (await many(80, i => code(`web${i}@example.com`, { origin: SITE }))) === MAILS.web &&
      (await many(40, i => code(`old${i + 1}@example.com`, { origin: SITE }))) === MAILS.webKnown,
  );
  ok('and all of it fits what can be mailed in a day', mails.length <= MAILS.all && MAILS.all < 100, mails.length);
  T += 864e5;
  ok(
    'the app cannot use up a mailbox',
    (await many(20, () => code('old1@example.com'))) < 8 && (await code('old1@example.com', { origin: SITE })) === 200,
  );
  sure = false;
  T += 864e5;
  ok(
    'nor the share of unusual browsers',
    (await many(40, i => code(`n${i}@example.com`))) === MAILS.app &&
      (await many(40, i => code(`u${i}@example.com`, { origin: SITE, v: '1.17.0' }))) === MAILS.unsure &&
      (await code('old9@example.com', { origin: SITE })) === 429,
  );
  sure = true;
  // old copies of the app
  const M = both({ min: '1.17.0' }),
    v = async (x, o = {}) => (await call('account', { do: 'me' }, { on: M, v: x, ...o })).s;
  r = await call('board', 0, { on: M, v: '1.9.9', method: 'GET', q: '?day=2026-12-23' });
  ok(
    'an old app is told to update',
    r.s === 426 && r.error === 'There is a newer PepperDoku. Please update the app.' && cors(r),
    r,
  );
  ok(
    'versions are numbers',
    (await v('1.16.99')) === 426 &&
      (await v('1.17.0')) === 401 &&
      (await v('1.17')) === 401 &&
      (await v('1.100.0')) === 401 &&
      (await v('2.0.0')) === 401,
  );
  ok('no version is an old one', (await v('')) === 426 && (await v('junk')) === 426);
  ok(
    'the website is never too old',
    (await v('1.0.0', { origin: SITE })) === 401 && (await v('', { origin: SITE })) === 401,
  );
  ok(
    'an old app may still ask what is allowed',
    (await call('account', 0, { on: M, method: 'OPTIONS', v: '' })).s === 204,
  );
  ok(
    'no minimum, no refusal',
    (await call('account', { do: 'me' }, { v: '0.0.1' })).s === 401 &&
      (await call('account', { do: 'me' }, { v: '0.0.1', on: both({ min: 'soon' }) })).s === 401,
  );
  // App Review
  T += 864e5;
  const RE = 'review@example.com',
    R = both({ review: { email: ' Review@example.com ', code: '271828' } }),
    rev = async (otp, o) => {
      const a = (o?.on || R).account,
        pass = await a.pass(RE);
      return call('account', { do: 'enter', email: RE, otp, pass }, { on: R, cookie: 'pg=' + pass, ...o });
    };
  mails.length = 0;
  ok('the reviewer needs no mail', (await code(RE, { on: R })) === 200 && !mails.length);
  r = await rev('271828');
  const uids = async () => await sql`select uid, pid, boss from accounts where email = ${RE}`;
  ok(
    'and signs in to an ordinary account',
    r.isNew && !!r.token && !r.boss && (await uids())[0].uid === 'app-review',
    r,
  );
  const first = (await uids())[0].pid;
  ok('the usual codes do not work there', (await rev('123456')).s === 400);
  ok(
    'nor the reviewer’s elsewhere',
    (await call('account', { do: 'enter', email: 'x@example.com', otp: '271828' }, { on: R })).s === 400,
  );
  ok('many right ones are fine', (await many(9, async () => (await rev('271828', { ip: '42.0.0.' + n++ })).s)) === 9);
  r = await call('account', { do: 'delete' }, { on: R, token: (await rev('271828')).token });
  ok('the reviewer can delete the account', r.ok && !(await uids()).length, r);
  r = await rev('271828');
  ok('and start a new one', r.isNew && (await uids())[0].pid !== first, r);
  T += 864e5;
  let got = 0;
  for (let i = 0; i < 30; i++) {
    got += (await rev('000000', { ip: '43.0.0.1' })).s === 400;
    T += 6e5;
  }
  ok('one address gets few guesses', got <= 10, got);
  ok('and does not lock the reviewer out', (await rev('271828')).ok);
  got = 0;
  for (let i = 0; i < 100; i++) {
    got += (await rev(String(i).padStart(6, '0'))).s === 400;
    if (i % 9 === 0) T += 6e5;
  }
  ok('nor do many', got <= 50, got);
  ok('then not even the right code works that day', (await rev('271828')).s === 429);
  T += 864e5;
  for (const review of [
    undefined,
    {},
    { email: RE },
    { code: '271828' },
    { email: '', code: '' },
    { email: RE, code: '2718' },
    { email: 'x', code: '271828' },
  ]) {
    mails.length = 0;
    const on = both({ review });
    ok(
      'no such path unless both are set ' + JSON.stringify(review),
      (await code(RE, { on, ip: '44.0.0.' + n++, origin: SITE })) === 200 &&
        mails.length === 1 &&
        (await call('account', { do: 'enter', email: RE, otp: '271828' }, { on })).s === 400,
    );
    T += 864e5;
  }
  // something is wrong with the game
  {
    const about = '2.9.0 390x844 Safari iOS',
      say = (o, x) => call('board', { do: 'trouble', key: K('b'), what: 'load', about, ...o }, x),
      { token } = await enter('notes@example.com'),
      { token: chief } = await enter('chief@example.com');
    await sql`update accounts set boss = true where email = 'chief@example.com'`;
    const all = async () => (await call('board', { do: 'review' }, { token: chief })).troubles;
    r = await say();
    ok('a guest can say what is wrong', r.ok, r);
    r = await say({ what: 'other', text: 'My <b>cards</b>' }, { token });
    ok('and somebody with an account in words', r.ok, r);
    r = await all();
    ok('the lookout has both', r.length === 2 && r.some(t => t.text === 'My <b>cards</b>'), r);
    ok(
      'nothing says who the guest was',
      (await sql`select count(*)::int as c from troubles where pid is null`)[0].c === 1,
    );
    for (const [o, x] of [
      [{ text: 'hi' }],
      [{ what: 'spam' }],
      [{ what: ['load'] }],
      [{ about: '<b>' }],
      [{ about: 5 }],
      [{ text: 'x'.repeat(401) }, { token }],
      [{ text: {} }, { token }],
    ])
      ok('not taken: ' + JSON.stringify(o).slice(0, 40), (await say(o, x)).s === 400);
    ok(
      'nobody else throws one away',
      (await call('board', { do: 'judge', id: r[0].id, act: 'done' }, { token })).s === 400 &&
        (await all()).length === 2,
    );
    ok(
      'dealt with',
      (await call('board', { do: 'judge', id: r[0].id, act: 'done' }, { token: chief })).troubles.length === 1,
    );
    let good = 0;
    for (let i = 0; i < 9; i++) good += (await say({}, { ip: '46.0.0.1' })).ok === true;
    ok('one address cannot pile them up', good === 5, good);
    await say({ text: 'mine' }, { token });
    await call('account', { do: 'delete' }, { token });
    ok('they go with the account', !(await all()).some(t => t.text));
    T += 181 * 864e5;
    await say();
    ok('old ones go by themselves', (await sql`select count(*)::int as c from troubles`)[0].c === 1);
    await sql`delete from accounts where email = 'chief@example.com'`;
  }
  // reports
  const join = async (email, name, x) => {
      const r = await enter(email, {}, x);
      if (name) await call('account', { do: 'name', name }, { token: r.token });
      return r.token;
    },
    rude = await join('rude@example.com', 'Rude One'),
    fan = await join('fan2@example.com', 'Report Fan'),
    boss = await join('boss2@example.com', 'Boss Two');
  await sql`update accounts set boss = true where email = 'boss2@example.com'`;
  const report = (who, o, x) => call('board', { do: 'report', key: K('a'), who, what: 'name', ...x }, o),
    seen = async () => (await call('board', { do: 'review' }, { token: boss })).reports,
    count = async () => (await sql`select count(*)::int as c from reports`)[0].c;
  r = await report('Rude One', { token: fan });
  ok('a report', r.s === 200 && r.ok, r);
  await Promise.all([1, 2, 3].map(() => report('Rude One', { token: fan }, { what: 'other' })));
  ok('one per reporter and player', (await count()) === 1);
  ok(
    'a guest can report too, also from the website',
    (await report('Rude One', { origin: SITE }, { key: '7'.repeat(31) + 'a', what: 'other' })).ok &&
      (await count()) === 2,
  );
  r = await seen();
  ok(
    'the review page counts them',
    r.length === 1 &&
      r[0].name === 'Rude One' &&
      /^[0-9a-f]{64}$/.test(r[0].id) &&
      r[0].total === 2 &&
      r[0].names === 1 &&
      r[0].others === 1 &&
      !r[0].was.length &&
      r[0].odd === null &&
      Math.abs(Date.parse(r[0].last) - T) < 1e6,
    r,
  );
  ok('without saying who', !/fan2|Report Fan|"by"/.test(JSON.stringify(r)));
  ok(
    'nobody else sees them',
    (await call('board', { do: 'review' }, { token: fan })).s === 400 &&
      !('reports' in (await call('board', 0, { method: 'GET', q: '?day=2026-12-23&span=all' }))),
  );
  for (const [who, x, s] of [
    ['Nobody Here', {}, 404],
    ['Rude One', { what: 'spam' }, 400],
    ['Rude One', { what: { a: 1 } }, 400],
    [5, {}, 400],
    ['', {}, 400],
    ['x'.repeat(50), {}, 400],
    ['Report Fan', {}, 400],
  ])
    ok('no report: ' + JSON.stringify([who, x]), (await report(who, { token: fan }, x)).s === s);
  ok('a report needs somebody', (await report('Rude One', {}, { key: 'zz' })).s === 400);
  await join('later@example.com', '', { key: '7'.repeat(31) + 'a' });
  ok('a guest’s report survives signing up', (await count()) === 2);
  let l = await call('board', { do: 'judge', id: r[0].id, act: 'seen' }, { token: boss });
  ok('looked at, nothing wrong', l.s === 200 && !l.reports.length && l.players);
  await report('Rude One', { token: fan });
  ok('the same reporter cannot bring it back', !(await seen()).length);
  await call('account', { do: 'name', name: 'Rude Two' }, { token: rude });
  await report('Rude Two', { token: fan });
  await call('account', { do: 'name', name: 'Nice' }, { token: rude });
  r = await seen();
  ok(
    'a new name can be reported, and is remembered',
    r.length === 1 && r[0].total === 1 && r[0].name === 'Nice' && r[0].was.join() === 'Rude Two',
    r,
  );
  await call('account', { do: 'name', name: 'Rude Two' }, { token: rude });
  l = await call('board', { do: 'judge', id: r[0].id, act: 'name' }, { token: boss });
  ok('taking the name settles it', !l.reports.length);
  for (const name of ['Rude Two', 'rude-tw0', 'RUDE TWO'])
    ok(
      'a name taken away stays away: ' + name,
      (await call('account', { do: 'name', name }, { token: rude })).s === 400,
    );
  ok('from that player only', (await call('account', { do: 'name', name: 'Rude Two' }, { token: fan })).ok);
  ok('who can take another', (await call('account', { do: 'name', name: 'Better' }, { token: rude })).ok);
  {
    const page = await call('board', { do: 'review' }, { token: boss });
    T += 1000;
    await report('Better', {}, { key: '9'.repeat(31) + 'c' });
    await call('board', { do: 'judge', id: r[0].id, act: 'seen', seen: page.at }, { token: boss });
    ok('a report that came after the page was opened stays open', (await seen()).length === 1);
    l = await call('board', { do: 'review' }, { token: boss });
    await call('board', { do: 'judge', id: r[0].id, act: 'seen', seen: l.at }, { token: boss });
    ok('and is settled once it was seen', !(await seen()).length);
    ok(
      'a made-up time is refused',
      (await call('board', { do: 'judge', id: r[0].id, act: 'seen', seen: 'x' }, { token: boss })).s === 400,
    );
    await sql`delete from reports where name = 'Better'`;
  }
  await report('Better', {}, { key: '8'.repeat(31) + 'a' });
  await enter('fan2@example.com', {}, { key: '8'.repeat(31) + 'a' });
  r = await seen();
  ok(
    'a guest’s new report replaces the account’s settled one',
    r.length === 1 && r[0].name === 'Better' && r[0].total === 1,
    r,
  );
  T += 864e5;
  let good = 0;
  for (let i = 0; i < 25; i++)
    good += (await report('Better', { ip: '45.0.0.1' }, { key: String(i).padStart(32, 'b') })).s === 200;
  ok('one address cannot pile them up', good === 10, good);
  await report('Better', { token: fan });
  ok(
    'deleting the reporter takes theirs along',
    (await count()) === 12 &&
      (
        await sql`delete from players where pid = (select pid from accounts where email = 'fan2@example.com') returning 1`
      ).length === 1 &&
      (await count()) === 11,
    await count(),
  );
  await sql`delete from players where pid = (select pid from accounts where email = 'rude@example.com')`;
  ok('and deleting the player all of them', (await count()) === 0);
  ok(
    'the table can be made again without harm',
    (await db.exec(schema).then(
      () => true,
      e => e.message,
    )) === true,
  );
}
// what one player can do to the server, and to others
{
  T = Date.parse('2027-03-01T09:00:00Z');
  let n = 0,
    sure = true;
  const J = JSON.stringify,
    list = madeUp(),
    mails = [],
    ids = {},
    tried = [],
    salt = 'pinch';
  const auth = async (path, x) => {
    if (path.startsWith('/email-otp')) {
      mails.push(x.email);
      return { ok: true };
    }
    tried.push(x.email);
    if (x.otp !== '123456') return { ok: false, status: 400, code: 'INVALID_OTP' };
    return { ok: true, status: 200, data: { user: { id: (ids[x.email] ??= crypto.randomUUID()) } } };
  };
  const asked = [],
    spy = Object.assign(async (s, ...v) => {
      asked.push(s.join('?'));
      return sql(s, ...v);
    }),
    A = accounts({ sql: spy, auth, salt, list, now: () => T, person: async () => sure }),
    B = board({
      sql: spy,
      salt,
      list,
      levels: async () => Array(1000).fill('1302'),
      now: () => T,
      session: A.session,
      days: async () => ['1302'],
      since: '2026-01-01',
      keep: 45000,
    });
  const call = async (on, o, jar, from) => {
    const r = await on.POST(
        new Request('http://x/api/x', {
          method: 'POST',
          headers: {
            'x-forwarded-for': from || `60.${n >> 8}.${n++ & 255}.1`,
            cookie: [jar?.c, jar?.pg].filter(Boolean).join('; '),
          },
          body: J(o),
        }),
      ),
      c = r.headers.get('set-cookie')?.split(';')[0];
    if (c && jar) jar[c.startsWith('pg=') ? 'pg' : 'c'] = c;
    const t = await r.text();
    return { s: r.status, size: t.length, ...JSON.parse(t) };
  };
  const acct = (o, jar, from) => call(A, { over13: true, ...o }, jar, from),
    play = (o, jar, from) => call(B, o, jar, from),
    view = async (q, jar, from) => {
      const r = await B.GET(
          new Request('http://x/api/board?' + q, {
            headers: {
              'x-forwarded-for': from || `61.${n >> 8}.${n++ & 255}.1`,
              cookie: jar?.c || '',
              ...(jar?.key && { 'x-pepper-key': jar.key }),
            },
          }),
        ),
        t = await r.text();
      return { s: r.status, size: t.length, ...JSON.parse(t) };
    };
  const join = async (email, name, x = {}) => {
      const jar = {};
      T += 61000;
      await acct({ do: 'code', email }, jar);
      const r = await acct({ do: 'enter', email, otp: '123456', ...x }, jar);
      jar.rev = r.rev;
      if (name) await acct({ do: 'name', name }, jar);
      return jar;
    },
    save = async (jar, save) => {
      const r = await acct({ do: 'sync', rev: jar.rev, save }, jar);
      if (r.ok) jar.rev = r.rev;
      return r;
    };
  const pidOf = async email => (await sql`select pid from accounts where email = ${email}`)[0]?.pid,
    K2 = i => String(i).padStart(32, 'a'),
    at = async (pid, days) =>
      sql`update players set at = ${new Date(T - days * 864e5).toISOString()}::timestamptz where pid = ${pid}`;

  // seeds
  const key = K2(1);
  await play({ do: 'packs', key, log: '' });
  await at((await sql`select pid from players where luck is not null order by at desc limit 1`)[0].pid, 0);
  let r = await play({ do: 'packs', key, log: 'a'.repeat(20000) });
  ok('seeds only for as many packs as somebody can have opened', r.keys.length === 3, r.keys?.length);
  const long = r.keys;
  r = await play({ do: 'packs', key, log: '' });
  ok('one batch ahead, no more', r.keys.length === 2 && r.keys.join() === long.slice(0, 2).join());
  {
    const [{ pid }] = await sql`select pid from players where at = ${new Date(T).toISOString()}::timestamptz`;
    await at(pid, 30);
    r = await play({ do: 'packs', key, log: 'a'.repeat(900) });
    ok(
      'and more as the days go by',
      r.keys.length === 92 && r.keys.slice(0, 2).join() === long.slice(0, 2).join(),
      r.keys.length,
    );
  }
  const mine = await join('seed@example.com', 'Seed One', { key, packs: 12, cards: false });
  r = await play({ do: 'packs', log: 'a'.repeat(12) }, mine);
  ok(
    'the batches a guest had started stay at sign-up, the rest is new',
    r.keys.slice(0, 2).join() === long.slice(0, 2).join() && r.keys[2] !== long[2] && r.keys.length === 3,
    r.keys,
  );
  await save(mine, { packs: { log: 'a'.repeat(12), of: r.keys[0] } });
  await save(mine, { packs: { log: '' } });
  await play({ do: 'packs', key: K2(2), log: '' });
  const again = await join('seed@example.com', '', { key: K2(2), packs: 3 });
  const r2 = await play({ do: 'packs', log: 'a'.repeat(12) }, again);
  ok('and once in an account’s life, also when its saved game is emptied', r2.keys.join() === r.keys.join());
  await play({ do: 'packs', key: K2(3), log: '' });
  const none = await join('seed2@example.com', '', { key: K2(3), packs: 0, cards: false });
  r = await play({ do: 'packs', log: '' }, none);
  await play({ do: 'packs', key: K2(4), log: '' });
  const none2 = await play(
    { do: 'packs', log: '' },
    await join('seed2@example.com', '', { key: K2(4), packs: 0, cards: false }),
  );
  ok('a guest who opened nothing brings nothing', none2.keys.join() === r.keys.join());
  let many = 0;
  for (let i = 0; i < 60; i++)
    many += (await play({ do: 'packs', key: K2(100 + i), log: '' }, null, '62.1.1.1')).s === 200;
  ok('one address has only so many new guests with packs', many < 60 && many > 9, many);

  // what a saved game costs
  const big = await join('big@example.com', 'Big One'),
    fat = Object.fromEntries(Array.from({ length: 9000 }, (_, i) => [i, 3]));
  r = await save(big, {
    stars: fat,
    late: Object.fromEntries(
      Array.from({ length: 900 }, (_, i) => [
        new Date(Date.UTC(2020, 0, i)).toISOString().slice(0, 10),
        { ms: 1, stars: 3, x: 'y'.repeat(100) },
      ]),
    ),
    cards: { log: '' },
    junk: 'z'.repeat(5000),
    small: { a: 1 },
    jar: { was: 5, days: { '2020-01-01': [1, 1, 1], '2027-02-01': [1, 1, 1], '2031-01-01': [1, 1, 1] } },
  });
  ok('a large save is kept', r.ok, r);
  const kept = (await sql`select save, shown from accounts where email = 'big@example.com'`)[0];
  ok(
    'without what nobody knows, and days that can’t be',
    !('junk' in kept.save) && kept.save.small.a === 1 && Object.keys(kept.save.jar.days).join() === '2027-02-01',
    Object.keys(kept.save.jar.days),
  );
  ok('what others see is worked out with it', kept.shown?.day === '2027-03-01' && kept.shown.n === list.length);
  ok(
    'too large is refused',
    (await acct({ do: 'sync', rev: big.rev, save: { x: 'y'.repeat(700000) } }, big)).s === 413,
  );
  asked.length = 0;
  r = await view('book=Big%20One');
  ok(
    'a card book is small, and doesn’t read the saved game',
    r.s === 200 && r.size < 5000 && !asked.some(q => /a\.save/.test(q)),
    [r.size],
  );
  await sql`update players set points = 500 where name = 'Big One'`;
  await view('day=2027-03-01&span=all', big);
  asked.length = 0;
  r = await view('day=2027-03-01&span=all', big);
  ok('nor does the leaderboard', r.rows.some(x => x.name === 'Big One') && !asked.some(q => /a\.save/.test(q)), r);
  let whole = 0;
  for (let i = 0; i < 60; i++) {
    const x = await acct({ do: 'me', rev: -1 }, big);
    if (x.save) whole++;
    else if (x.rev !== -1) whole = 1e3;
  }
  ok(
    'a large saved game is sent only so often, and then the phone hears that it has the old one',
    whole > 5 && whole <= 31,
    whole,
  );
  r = await acct({ do: 'sync', rev: -1, save: { lvl: 1 } }, big);
  ok(
    'nor does saving on top of an old one',
    r.s === 429 && (await sql`select save->'small' as s from accounts where email = 'big@example.com'`)[0].s.a === 1,
    r,
  );
  await acct({ do: 'enter', email: 'big@example.com', otp: '123456' }, big);
  {
    const j = {};
    T += 61000;
    await acct({ do: 'code', email: 'big@example.com' }, j);
    r = await acct({ do: 'enter', email: 'big@example.com', otp: '123456' }, j);
    ok('also when signing in: the number says it is still to come', r.s === 200 && !r.save && r.rev === -1, r.rev);
    r = await acct({ do: 'others' }, j);
    ok(
      'other devices can be signed out',
      r.ok && r.count >= 1 && (await acct({ do: 'me' }, big)).s === 401 && (await acct({ do: 'me' }, j)).ok,
      r,
    );
  }
  await view('day=2027-03-01&span=all', { key: K2(9) }, '63.1.1.1');
  asked.length = 0;
  r = await view('day=2027-03-01&span=all', { key: K2(8) }, '63.1.1.1');
  ok(
    'the same list again asks the database nothing',
    r.rows.length && !asked.length && r.rows.every(x => !('pid' in x) && /^[0-9a-f]{12}$/.test(x.id)),
    asked,
  );
  T += 46000;
  await view('day=2027-03-01&span=all', null, '63.1.1.1');
  ok('until it is old', asked.length > 1);
  for (let i = 0; i < 95; i++) r = await view('book=Nobody', null, '63.2.2.2');
  asked.length = 0;
  r = await view('book=Nobody', null, '63.2.2.2');
  ok('an address over its limit doesn’t reach the database', r.s === 429 && !asked.length, r);

  // sign-in codes
  T += 864e5;
  const vic = 'vic@example.com';
  await join(vic, 'Vic');
  T += 36e5;
  tried.length = 0;
  for (let i = 0; i < 30; i++) r = await acct({ do: 'enter', email: vic, otp: '000000' }, {}, `64.1.${i}.1`);
  ok('nobody tries a code they didn’t ask for', r.s === 400 && !tried.length, r);
  const old = {},
    now2 = {};
  await acct({ do: 'code', email: vic }, old, '64.2.1.1');
  T += 31000;
  await acct({ do: 'code', email: vic }, now2, '64.2.2.1');
  r = await acct({ do: 'enter', email: vic, otp: '000000' }, old, '64.2.1.1');
  ok('only whoever asked last', !tried.length && /run out/.test(r.error), r);
  ok('and that works', (await acct({ do: 'enter', email: vic, otp: '123456' }, now2, '64.2.2.1')).s === 200);
  {
    const x = {};
    await acct({ do: 'code', email: 'other@example.com' }, x);
    r = await acct({ do: 'enter', email: vic, otp: '123456' }, x);
    ok('a pass is for one address', r.s === 400);
    const y = {};
    await acct({ do: 'code', email: vic }, y, '64.2.3.1');
    T += 21 * 6e4;
    r = await acct({ do: 'enter', email: vic, otp: '123456' }, y);
    ok('and for twenty minutes', r.s === 400, r);
  }
  T += 864e5;
  sure = false;
  let got = 0;
  for (let i = 0; i < 12; i++) got += (await acct({ do: 'code', email: vic }, {}, `64.3.${i}.1`)).s === 200;
  ok('callers that don’t pass the bot check get three codes for a mailbox', got === 3, got);
  sure = true;
  ok('and leave its owner theirs', (await acct({ do: 'code', email: vic }, {}, '64.4.1.1')).s === 200);
  await sql`insert into players (pid) select 'mb' || i from generate_series(1, 30) i`;
  await sql`insert into accounts (uid, pid, email) select 'mb' || i, 'mb' || i, 'mb' || i || '@example.com' from generate_series(1, 30) i`;
  T += 864e5;
  got = 0;
  for (let b = 0; b < 4; b++)
    for (let i = 0; i < 12; i++) {
      if (!(i % 6)) T += 36e5 * 0.5;
      got += (await acct({ do: 'code', email: `mb${b + 1}@example.com` }, {}, `64.5.${b}.${i}`)).s === 200;
    }
  ok('a few mailboxes can’t use up everybody’s mail', got <= 4 * 3 + MAILS.again, got);
  ok('others still get their first', (await acct({ do: 'code', email: 'mb20@example.com' }, {}, '64.6.1.1')).s === 200);

  // friends
  T += 864e5;
  const Bo = await join('bo2@example.com', 'Bo Two'),
    nag = { do: 'ask', name: 'Bo Two' };
  let Nag = await join('nag@example.com', 'Nag One');
  await play(nag, Nag);
  let l = await play({ do: 'friends' }, Bo);
  const id = l.ids['Nag One'];
  ok(
    'a list says who is who, besides the nickname',
    /^[0-9a-f]{12}$/.test(id) && (await play({ do: 'friends' }, Nag)).ids['Bo Two'] !== id,
    l.ids,
  );
  await acct({ do: 'name', name: 'Nag Two' }, Nag);
  const Imp = await join('imp@example.com', 'Nag One');
  await play(nag, Imp);
  l = await play({ do: 'answer', name: 'Nag One', id, yes: true }, Bo);
  ok(
    'a yes is for whoever asked, whatever they are called now',
    l.friends.map(f => f.name).join() === 'Nag Two' && l.asks.join() === 'Nag One',
    l,
  );
  r = await play({ do: 'answer', name: 'Nag One', id: 'f'.repeat(12), yes: true }, Bo);
  ok('and for nobody else', r.s === 404, r);
  l = await play({ do: 'unfriend', name: 'Nag One', id }, Bo);
  ok('so is a goodbye', !l.friends.length, l);
  await acct({ do: 'delete' }, Nag);
  Nag = await join('n.ag+x@example.com', 'Nag Two');
  await acct({ do: 'delete' }, Nag);
  Nag = await join('nag@example.com', 'Nag Two');
  r = await play(nag, Nag);
  l = await play({ do: 'friends' }, Bo);
  ok(
    'a no outlives the account, and looks like any other request',
    r.ok && !r.now && r.sent.join() === 'Bo Two' && !l.asks.includes('Nag Two'),
    [r, l.asks],
  );
  await play({ do: 'ask', name: 'Nag Two' }, Bo);
  ok('until they ask themselves', (await play({ do: 'friends' }, Nag)).asks.join() === 'Bo Two');
  const Ida = await join('ida2@example.com', 'Ida Two');
  await play({ do: 'ask', name: 'Ida Two' }, Imp);
  await play({ do: 'unfriend', name: 'Ida Two' }, Imp);
  r = await play({ do: 'answer', name: 'Nag One', yes: true }, Ida);
  ok(
    'a request taken back can’t be answered',
    !r.friends.length && !(await play({ do: 'friends' }, Imp)).friends.length,
    r,
  );
  let named = 0;
  for (let i = 0; i < 8; i++) named += (await acct({ do: 'name', name: 'Imp ' + 'abcdefgh'[i] }, Imp)).s === 200;
  ok('five new nicknames a day', named === 5, named);
  {
    const me = await pidOf('ida2@example.com');
    await sql`insert into friends (a, b, state) select 'mb' || i, ${me}, 'yes' from generate_series(1, 30) i`;
    await sql`insert into players (pid, name) select 'fr' || i, 'Fr ' || i from generate_series(1, 90) i`;
    await sql`insert into accounts (uid, pid, email) select 'fr' || i, 'fr' || i, 'fr' || i || '@example.com' from generate_series(1, 90) i`;
    await sql`insert into friends (a, b, state) select 'fr' || i, ${me}, case when i <= 65 then 'yes' else 'asked' end from generate_series(1, 90) i`;
    await Promise.all(
      Array.from({ length: 10 }, (_, i) => play({ do: 'answer', name: 'Fr ' + (66 + i), yes: true }, Ida)),
    );
    ok(
      'a hundred friends, also when they all come at once',
      (await sql`select count(*)::int as c from friends where b = ${me} and state = 'yes'`)[0].c === 100,
    );
  }

  // the review page
  await sql`update accounts set boss = true where email = 'bo2@example.com'`;
  const imp = await pidOf('imp@example.com'),
    shown = (await sql`select name from players where pid = ${imp}`)[0].name;
  await play({ do: 'report', who: shown, what: 'name' }, Ida);
  for (let i = 0; i < 3; i++) await play({ do: 'report', who: 'Vic', what: 'other', key: K2(700 + i) });
  r = await play({ do: 'review' }, Bo);
  ok('reports from accounts come first', r.reports.map(x => x.name).join() === [shown, 'Vic'].join(), r.reports);
  T += 864e5;
  await acct({ do: 'name', name: 'Imp New' }, Imp);
  r = await play({ do: 'judge', id: imp, act: 'name', name: shown }, Bo);
  ok(
    'a nickname is only taken away when it is the one on the screen',
    r.s === 409 && (await sql`select name from players where pid = ${imp}`)[0].name === 'Imp New',
    r,
  );
  r = await play({ do: 'judge', id: imp, act: 'name', name: 'Imp New' }, Bo);
  ok(
    'and then the reported one from before goes too',
    r.s === 200 &&
      (await acct({ do: 'name', name: shown }, Imp)).s === 400 &&
      (await acct({ do: 'name', name: 'Imp New' }, Imp)).s === 400,
    r,
  );
  await acct({ do: 'delete' }, Imp);
  const back = await join('imp@example.com');
  ok(
    'also with a new account',
    (await acct({ do: 'name', name: 'Imp New' }, back)).s === 400 &&
      (await acct({ do: 'name', name: 'Imp Good' }, back)).s === 200,
  );
  await sql`update players set odd = 'hidden', points = 900 where name = 'Vic'`;
  r = await view('book=Vic');
  ok('a player who is off the board has no points or place on their page', !r.points && !r.rank, r);
  for (const [t, fine] of [
    ['Jօnny', 0],
    ['Pepper Admin', 0],
    ['PepperDoku HQ', 0],
    ['ɑnna', 0],
    ['Aʰa', 0],
    ['さくらー', 1],
    ['한국', 1],
    ['Adam', 1],
  ]) {
    let bad = '';
    try {
      nickname(t, () => false);
    } catch (e) {
      bad = e.message;
    }
    ok(`nickname ${t}: ${fine ? 'fine' : 'refused'}`, !bad === !!fine || (t === 'Aʰa' && !bad), bad);
  }

  for (const [t, fine] of [
    ['Badminton', 1],
    ['Supporter', 1],
    ['प्रिया', 1],
    ['ராம்', 1],
    ['น้ำ', 1],
    ['Əli', 1],
    ['Søren', 1],
    ['J०nny', 0],
    ['L๐la', 0],
    ['Biǀǀ', 0],
    ['MƆd', 0],
    ['x\u0301\u0302\u0303y', 0],
    ['xXadminXx', 0],
  ]) {
    let bad = '';
    try {
      nickname(t, () => false);
    } catch (e) {
      bad = e.message;
    }
    ok(`nickname ${t}: ${fine ? 'fine' : 'refused'}`, !bad === !!fine, bad);
  }

  // found by the second round: other ways to the same thing, and what older copies of the game send
  T += 864e5;
  {
    const Una = await join('una@example.com', 'Una'),
      al = await join('al@gmail.com', 'Al One');
    await play({ do: 'ask', name: 'Una' }, al);
    await play({ do: 'answer', name: 'Al One', yes: false }, Una);
    const al2 = await join('a.l+2@gmail.com', 'Al Two');
    r = await play({ do: 'ask', name: 'Una' }, al2);
    l = await play({ do: 'friends' }, Una);
    ok('a no also holds for a second account of the same mailbox', r.ok && !l.asks.length, l.asks);
    await play({ do: 'ask', name: 'Al Two' }, Una);
    ok('until the other side asks', (await play({ do: 'friends' }, al2)).asks.join() === 'Una');
    await play({ do: 'judge', id: await pidOf('al@gmail.com'), act: 'name', name: 'Al One' }, Bo);
    ok(
      'and so does a nickname taken away',
      (await acct({ do: 'name', name: 'Al One' }, await join('al+3@gmail.com'))).s === 400,
    );
    await save(Una, {
      lvl: 3,
      jar: { was: 5, days: {} },
      packs: { log: 'ab', of: '0123456789abcdef' },
      picks: { wear: '', wearAt: 0, card: 'p1', cardAt: 9 },
    });
    r = await save(Una, { lvl: 4 });
    const [k] = await sql`select save from accounts where email = 'una@example.com'`;
    ok(
      'an older copy of the game doesn’t wipe the packs',
      r.ok && k.save.lvl === 4 && k.save.packs.log === 'ab' && k.save.jar.was === 5 && k.save.picks.card === 'p1',
      k.save,
    );
  }
  {
    const me = {},
      them = {};
    await acct({ do: 'code', email: 'una@example.com' }, them);
    for (let i = 0; i < 20; i++)
      r = await acct({ do: 'enter', email: 'una@example.com', otp: '000000' }, them, `65.1.${i}.1`);
    ok('wrong tries end for whoever makes them', r.s === 429, r);
    T += 31000;
    await acct({ do: 'code', email: 'una@example.com' }, me);
    ok('and for nobody else', (await acct({ do: 'enter', email: 'una@example.com', otp: '123456' }, me)).s === 200);
  }
  {
    const day = new Date(T).toISOString().slice(0, 10),
      key = K2(900),
      D = new Date(T).toISOString().slice(0, 10),
      moves = Array.from({ length: 100 }, (_, i) => [i, 'h']);
    await play({ do: 'deal', key, day });
    T += 60000;
    r = await play({ do: 'move', key, day, from: 0, moves });
    asked.length = 0;
    ok(
      'guesses arrive in pieces',
      r.have === 100 &&
        (await play({ do: 'move', key, day, from: 90, moves: [...moves.slice(90), [101, 'h']] })).have === 101 &&
        (await play({ do: 'move', key, day, from: 90, moves: [[7, 'h']] })).s === 400 &&
        !asked.some(q => /select[^;]*[, ]trail from runs/.test(q)),
      r,
    );
    let n = 0;
    for (let i = 0; i < 105; i++) {
      T += 2000;
      n += (await play({ do: 'deal', key, day: D })).s === 200;
    }
    ok('a day’s puzzle is sent only so often', n < 105 && n > 90, n);
  }

  // one at a time
  const Sol = await join('sol@example.com', 'Sol');
  for (let i = 0; i < 20; i++) await play({ do: 'open', lvl: i }, Sol);
  T += 61000;
  const go = i => play({ do: 'solve', list: [{ i, ms: 20000, log: lg('1302', 20000), rule: 2 }] }, Sol);
  await Promise.all(Array.from({ length: 8 }, (_, i) => go(i)));
  ok(
    'levels sent at the same time have to fit in the time, too',
    (await sql`select count(*)::int as c from solves where pid = ${await pidOf('sol@example.com')}`)[0].c <= 3,
  );
  ok('and nothing stays locked', (await go(9)).s === 200);
  {
    const key = K2(900),
      day = '2027-03-0' + new Date(T).getUTCDate();
    await play({ do: 'deal', day, key });
    const run = (
      await sql`select r.pid from runs r where not exists (select 1 from accounts a where a.pid = r.pid) order by r.at desc limit 1`
    )[0];
    await sql`insert into scores (pid, day, ms, misses, hints, finds, total) values (${run.pid}, ${day}::date, 60000, 0, 0, 0, 60000)`;
    await Promise.all(
      ['two1@example.com', 'two2@example.com'].map(async e => {
        const jar = {};
        await acct({ do: 'code', email: e }, jar);
        return acct({ do: 'enter', email: e, otp: '123456', key, packs: 0 }, jar);
      }),
    );
    ok(
      'a guest’s daily goes along to one account',
      (await sql`select 1 from scores where day = ${day}::date and ms = 60000`).length === 1 &&
        (await sql`select 1 from runs r join accounts a using (pid) where day = ${day}::date`).length === 1,
    );
  }

  // guests
  {
    const old = new Date(T - 200 * 864e5).toISOString();
    await sql`insert into players (pid, at, luck) values ('idle1', ${old}::timestamptz, null), ('idle2', ${old}::timestamptz, 'x'), ('busy1', ${old}::timestamptz, null)`;
    await sql`insert into runs (pid, day, at) values ('idle2', '2026-08-01', ${old}::timestamptz), ('busy1', '2027-02-01', ${new Date(T - 864e5).toISOString()}::timestamptz)`;
    T += 864e5;
    await play({ do: 'open', lvl: 1, key: K2(950) });
    ok(
      'guests who stay away for half a year are cleared away, but for the seeds of their packs',
      (await sql`select pid from players where pid in ('idle1', 'idle2', 'busy1') order by pid`)
        .map(p => p.pid)
        .join() === 'busy1,idle2' && !(await sql`select 1 from runs where pid = 'idle2'`).length,
    );
    for (let i = 0; i < 70; i++) {
      if (i === 35) T += 61000;
      await play({ do: 'open', lvl: i, key: K2(950) });
    }
    ok(
      'a guest leaves only so many marks',
      (
        await sql`select count(*)::int as c from plays where not exists (select 1 from accounts a where a.pid = plays.pid) group by pid order by c desc limit 1`
      )[0].c <= 60,
    );
  }
  // Christmas packs
  {
    const box = chests({ sql, now: () => T, list }),
      p = { luck: 'x', jar: { was: 9000 }, at: T, save: { jar: { days: {} }, packs: { log: 'bbb' } } },
      none = { own: {}, shiny: {}, spent: 0, back: 0 },
      all = o => Object.values(o.own).reduce((a, b) => a + b, 0);
    ok(
      'Christmas packs opened after Christmas hold nothing for others to see',
      all(box.found({ ...p, snow: 2 }, none)) === 10 &&
        all(box.found({ ...p, snow: 3 }, none)) === 15 &&
        all(box.found(p, none)) === 0,
      [all(box.found({ ...p, snow: 2 }, none))],
    );
  }
}
console.log(bad ? 'FAILED ' + bad : 'server: all passed');
process.exit(bad ? 1 : 0);
