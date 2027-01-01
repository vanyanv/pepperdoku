// Hardcore against a real Postgres in memory, with a clock the test moves. Usage: node server/hardcore.test.mjs
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { board } from './board.js';
import { HARD } from './hardcore.js';
import { lists } from './lists.js';
import { step } from '../../game/rules/hardcore-ladder.js';
import { colOf, grade, solve } from '../../game/rules/board-logic.js';
let bad = 0;
const ok = (n, c, x = '') => {
  if (!c) bad++;
  console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : JSON.stringify(x));
};
const db = new PGlite();
await db.exec('create schema neon_auth; create table neon_auth."user" (id uuid primary key)');
const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8');
await db.exec(schema);
const sql = async (s, ...v) =>
  (
    await db.query(
      s.reduce((a, t, i) => a + '$' + i + t),
      v,
    )
  ).rows;
let T = Date.parse('2026-12-29T10:00:00Z'),
  ip = 0;
const hex = c => c.repeat(64),
  names = { [hex('a')]: 'Mia', [hex('b')]: 'Zoe', [hex('c')]: 'Pim', [hex('d')]: null, [hex('e')]: 'Boss' },
  [mia, zoe, pim, noname, boss] = Object.keys(names);
const account = async (pid, name) => {
  const uid = crypto.randomUUID();
  await sql`insert into neon_auth."user" values (${uid}::uuid)`;
  await sql`insert into players (pid, name, at) values (${pid}, ${name}, ${new Date(T).toISOString()}::timestamptz) on conflict do nothing`;
  await sql`insert into accounts (uid, pid, email) values (${uid}::uuid, ${pid}, ${pid.slice(0, 12) + '@example.com'})`;
};
for (const p in names) await account(p, names[p]);
await sql`insert into friends (a, b, state) values (${mia}, ${zoe}, 'yes')`;
const b = board({
    sql,
    days: async () => [],
    tops: lists({ sql, now: () => T, top: 3 }),
    now: () => T,
    session: async r => {
      const pid = r.headers.get('x-me');
      return pid && { pid, name: names[pid], email: pid + '@example.com', boss: pid === boss };
    },
  }),
  head = me => ({ 'x-forwarded-for': `1.1.${(ip >> 8) & 255}.${ip++ & 255}`, 'x-me': me });
const as = async (me, o) => {
    const r = await b.POST(
      new Request('http://x/api/board', { method: 'POST', headers: head(me), body: JSON.stringify(o) }),
    );
    return { s: r.status, ...(await r.json()) };
  },
  list = async (me, friends) =>
    (
      await b.GET(
        new Request(
          `http://x/api/board?day=${new Date(T).toISOString().slice(0, 10)}&span=hard&v=2${friends ? '&of=friends' : ''}`,
          { headers: head(me) },
        ),
      )
    ).json();
const spots = r => [...solve(r.n, r.r)].map((v, y) => y * r.n + colOf(solve(r.n, r.r), y)),
  pace = [1300, 3100, 1700, 4200, 900, 2600, 5100, 1500, 2300, 3700, 1200, 2900];
/** Plays the open board to the end, like a person would. */
const clear = async (me, v, slow = 1) => {
  const S = spots(v.run);
  let t = 0;
  const moves = S.map((i, k) => [(t += pace[k] * slow), i]);
  T += HARD.load + t;
  return as(me, { do: 'hardguess', run: v.run.id, at: v.run.boards, from: 0, moves });
};
const play = async (me, boards, slow) => {
  let v = await as(me, { do: 'hardgo', anew: true });
  for (let k = 0; k < boards; k++) {
    v = await clear(me, v, slow);
    v = await as(me, { do: 'hardgo' });
  }
  const S = spots(v.run);
  T += 3000;
  return as(me, { do: 'hardguess', run: v.run.id, at: v.run.boards, from: 0, moves: [[1000, S[0] ? S[0] - 1 : 1]] });
};

ok('nobody signed out', (await as('', { do: 'hard' })).s !== 200);
ok('nor without a nickname', (await as(noname, { do: 'hardgo' })).s === 400);
let r = await as(mia, { do: 'hard' });
ok('nothing yet', r.run === null && !r.week && !r.ever && r.ends === Date.parse('2027-01-04T00:00:00Z'), r);
r = await as(mia, { do: 'hardgo' });
ok(
  'a run begins with 7 by 7',
  r.run.n === 7 && r.run.r.length === 49 && r.run.boards === 0 && r.run.left === HARD.load,
  r,
);
const secret = (await sql`select board from hardcore where pid = ${mia}`)[0].board.s;
ok('the answer isn’t in it', !JSON.stringify(r).includes(secret));
const again = await as(mia, { do: 'hardgo' }),
  two = await Promise.all([as(zoe, { do: 'hardgo' }), as(zoe, { do: 'hardgo' })]);
ok('asked twice, the same board', again.run.r === r.run.r && again.run.id === r.run.id);
ok('two taps at once are one run', two[0].run.id === two[1].run.id && two[0].run.r === two[1].run.r, two);
ok('everybody gets boards of their own', two[0].run.r !== r.run.r);
await as(zoe, { do: 'hardstop' });
let S = spots(r.run),
  id = r.run.id;
const g = (moves, from = 0, at = 0) => as(mia, { do: 'hardguess', run: id, at, from, moves });
ok('no guess before the start', (await g([[600, S[0]]])).s === 400);
T += HARD.load + 5000;
r = await g([
  [1000, S[0]],
  [3000, S[1]],
]);
ok('guesses arrive', r.run.have === 2 && r.run.boards === 0, r);
ok(
  'the same ones again change nothing',
  (
    await g([
      [1000, S[0]],
      [3000, S[1]],
    ])
  ).run.have === 2,
);
ok('one Pepper counts once', (await g([[3100, S[1]]], 2)).s === 400);
ok('nothing from the future', (await g([[9000, S[2]]], 2)).s === 400);
ok('not back in time', (await g([[2000, S[2]]], 2)).s === 400);
ok('no gaps', (await g([[4000, S[3]]], 3)).s === 400);
ok(
  'nonsense is refused',
  (await g('x', 2)).s === 400 && (await g([[4000, 99]], 2)).s === 400 && (await g([[4000, 1.5]], 2)).s === 400,
);
r = await as(mia, { do: 'hard' });
ok(
  'after a reload the guesses are still there',
  r.run.trail.length === 2 && r.run.trail[0][2] === true && r.run.left === -5000,
  r.run,
);
ok(
  'somebody else can’t guess in it',
  (await as(zoe, { do: 'hardguess', run: id, at: 0, from: 2, moves: [[4000, S[2]]] })).run === null,
);
T += 55000;
r = await g(
  [
    [6000, S[2]],
    [9000, S[3]],
    [11000, S[4]],
    [16000, S[5]],
    [18000, S[6]],
  ],
  2,
);
ok('a cleared board', r.run.boards === 1 && r.run.n === 7 && !r.run.r, r);
ok('its time is the server’s: a guess that comes in late counts later', r.run.ms === 60000 - HARD.late, r.run.ms);
ok('and already counts', r.week.boards === 1);
T += 36e5;
r = await as(mia, { do: 'hard' });
ok('between two boards the clock stands still', r.run.ms === 56000 && r.run.left == null);
ok('the next board isn’t shown before its clock runs', !r.run.r && (await g([[0, 1]], 0, 1)).run.boards === 1);
ok('the last answer again is no second board', (await g([[6000, S[2]]], 2)).run.boards === 1);
r = await as(mia, { do: 'hardgo' });
ok('board two', r.run.boards === 1 && r.run.r);
r = await clear(mia, r);
r = await as(mia, { do: 'hardgo' });
ok('board three is 8 by 8', r.run.boards === 2 && r.run.n === 8, r.run);
S = spots(r.run);
T += 9000;
const wrong = [...Array(64).keys()].find(i => !S.includes(i));
ok(
  'nothing after a wrong guess',
  (
    await g(
      [
        [2000, wrong],
        [3000, S[0]],
      ],
      0,
      2,
    )
  ).s === 400,
);
r = await g(
  [
    [2000, S[0]],
    [3000, wrong],
  ],
  0,
  2,
);
ok('one wrong guess ends the run', r.run === null && r.over?.boards === 2 && r.week.boards === 2, r);
ok('and it stays over', (await g([[4000, S[1]]], 2, 2)).run === null);
r = await play(mia, 1);
ok('a shorter run doesn’t replace the best', r.week.boards === 2 && r.over.boards === 1, r);
ok('only the best one of a week is kept', (await sql`select 1 from hardcore where pid = ${mia}`).length === 1);
r = await play(mia, 0);
ok('a run without a board leaves nothing', (await sql`select 1 from hardcore where pid = ${mia}`).length === 1);

await play(zoe, 2, 0.8);
let l = await list(mia);
ok(
  'as many boards: the faster one first',
  l.rows.map(r => r.name).join() === 'Zoe,Mia' &&
    l.rows[0].boards === 2 &&
    l.rows[0].ever === 2 &&
    l.me.rank === 2 &&
    l.of === 2 &&
    l.ends,
  l,
);
ok('no real ids on it', !JSON.stringify(l).includes(zoe));
await as(mia, { do: 'hardgo' });
await sql`update hardcore set boards = 5, ms = 500000 where pid = ${mia} and state = 'on'`;
l = await list(mia, true);
ok(
  'a run counts while it goes on, and friends have their own list',
  l.rows.map(r => r.name + r.boards).join() === 'Mia5,Zoe2',
  l,
);
l = await list(pim, true);
ok(
  'whoever has none is on the friends list without a place',
  l.rows.length === 1 && l.rows[0].rank === null && l.rows[0].boards === 0,
  l,
);
ok('and not on everybody’s', (await list(pim)).me === null);
ok('a guest can read it', (await list('')).rows.length === 2);
const fake = async (n, boards, ms, odd = null, day = '2026-12-28') => {
  const pid = String(n).padStart(64, '0');
  await account(pid, 'P' + n);
  await sql`insert into hardcore (id, pid, monday, state, at, boards, ms, odd) values (${'f' + n + day}, ${pid}, ${day}::date, 'done', ${new Date(T).toISOString()}::timestamptz, ${boards}, ${ms}, ${odd})`;
};
await fake(1, 9, 9e5);
await fake(2, 8, 9e5);
await fake(3, 7, 9e5);
await fake(4, 5, 4e5);
await fake(5, 5, 6e5);
await fake(6, 12, 1e5, 'fast');
l = await list(mia);
ok(
  'further down the place is counted, with who is around',
  l.rows.length === 4 && l.me.rank === 5 && l.near.map(r => r.name + r.rank).join() === 'P44,P56' && l.of === 7,
  l,
);
ok(
  'an odd run is only seen by its player',
  !l.rows.some(r => r.name === 'P6') && (await list('6'.padStart(64, '0'))).me.held,
);
const page = await as(boss, { do: 'review' });
ok('the lookout sees it', page.runs?.length === 1 && page.runs[0].boards === 12, page.runs);
await as(boss, { do: 'judge', id: page.runs[0].id, run: page.runs[0].run, act: 'ok' });
ok('and can let it in', (await list(mia)).rows[0].name === 'P6');
ok(
  'nobody else can',
  (await as(mia, { do: 'judge', id: page.runs[0].id, run: page.runs[0].run, act: 'hide' })).s === 400,
);
r = await as(pim, { do: 'hardgo' });
S = spots(r.run);
T += 5700;
r = await as(pim, { do: 'hardguess', run: r.run.id, at: 0, from: 0, moves: S.map((i, k) => [700 * k + k * k, i]) });
ok(
  'a board faster than people read is held back',
  (await sql`select odd from hardcore where pid = ${pim}`)[0].odd === 'fast' && r.run.boards === 1,
  r,
);

T = Date.parse('2027-01-03T23:59:00Z');
r = await as(mia, { do: 'hard' });
ok('the run rests until the week ends', r.run?.boards === 5);
r = await as(mia, { do: 'hardgo' });
T += 120000;
r = await as(mia, { do: 'hardguess', run: r.run.id, at: 5, from: 0, moves: [[1000, spots({ ...r.run })[0]]] });
ok(
  'then it is over, and counts for that week',
  r.run === null && r.week === null && r.ever.boards === 5 && !(await list(mia)).rows.length,
  r,
);
await play(mia, 1);
l = await list(mia, true);
ok(
  'a new week, with the best ever next to it',
  l.rows[0].boards === 1 && l.rows[0].ever === 5 && l.rows[1].boards === 0 && l.rows[1].ever === 2,
  l,
);
r = await as(zoe, { do: 'hardgo' });
r = await clear(zoe, r);
const old = r.run.id;
r = await as(zoe, { do: 'hardgo', anew: true });
ok(
  'starting anew ends the run that was on, and keeps it',
  r.run.id !== old && r.run.boards === 0 && r.week.boards === 1,
  r,
);
r = await as(zoe, { do: 'hardgo', anew: true });
ok('a board nobody has touched isn’t swapped for another', r.run.left <= HARD.load && r.run.boards === 0);
let off = 0;
for (let k = 0; k < 14; k++) {
  await sql`update hardcore set boards = ${k}, start = null, trail = '[]' where pid = ${zoe} and state = 'on'`;
  r = await as(zoe, { do: 'hardgo' });
  if (k < 13) r = await clear(zoe, r);
  const p = (await sql`select board from hardcore where pid = ${zoe} and state = 'on'`)[0].board,
    w = step(Math.min(k + 1, 13)),
    n = p.n;
  if (n !== w.n || grade(n, p.r).t > 3) off++;
}
ok('fourteen boards on the way up, each of its size and none with a what-if', !off, off);
{
  // one run on two devices
  const two = String(77).padStart(64, '0');
  await account(two, 'Two');
  names[two] = 'Two';
  const go = async () => {
      r = await as(two, { do: 'hardgo' });
      S = spots(r.run);
      T += 40000;
      return r.run.id;
    },
    say = (id, from, moves) => as(two, { do: 'hardguess', run: id, at: 0, from, moves }),
    no = () => [...Array(49).keys()].find(i => !S.includes(i));
  let id = await go();
  await say(id, 0, [
    [1000, S[0]],
    [2000, S[1]],
  ]);
  r = await say(id, 0, [
    [1500, S[0]],
    [2500, S[2]],
  ]);
  ok('two devices play one run together', r.run.have === 3, r);
  r = await say(id, 0, [
    [1500, S[0]],
    [2500, S[2]],
  ]);
  ok('and nothing counts twice', r.run.have === 3, r);
  r = await say(id, 0, [[1700, no()]]);
  ok('one life for both', r.run === null && r.over?.boards === 0, r);
  id = await go();
  await Promise.all([say(id, 0, [[1000, S[0]]]), say(id, 0, [[1000, no()]])]);
  ok('also at the same moment', (await as(two, { do: 'hard' })).run === null);
  await play(two, 2);
  await sql`insert into hardcore (id, pid, monday, state, at, boards, ms, odd) values ('held', ${two}, (select monday from hardcore where pid = ${two} limit 1), 'done', now(), 9, 9000, 'fast')`;
  await play(two, 1);
  ok(
    'a run that waits for a look doesn’t replace the best',
    (await sql`select boards from hardcore where pid = ${two} order by boards`).map(x => x.boards).join() === '2,9',
    await sql`select boards, odd, monday from hardcore where pid = ${two}`,
  );
}
ok(
  'the table can be made again without harm',
  (await db.exec(schema).then(
    () => true,
    e => e.message,
  )) === true,
);
ok(
  'deleting a player takes the runs along',
  (await sql`delete from players where pid = ${mia}`,
  (await sql`select 1 from hardcore where pid = ${mia}`).length === 0),
);
console.log(bad ? `${bad} failed` : 'all good');
process.exit(bad ? 1 : 0);
