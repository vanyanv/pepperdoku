// 1v1 against a real Postgres in memory, with a clock the test moves. Usage: node server/races.test.mjs
import { createDatabase } from './database.mjs';
import { gameApi as board } from '../../site/server/game-api.js';
import { RACE } from '../../site/server/duel/duel-rules.js';
import { answerColumn as colOf } from '../../game/rules/board-logic.js';
import { solve } from '../../game/rules/board-solver.js';
let bad = 0;
const ok = (n, c, x = '') => {
  if (!c) bad++;
  console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : JSON.stringify(x));
};
const { sql } = await createDatabase();
let T = Date.parse('2026-12-28T10:00:00Z'),
  ip = 0;
const names = { p1: 'Mia', p2: 'Zoe', p3: 'Pim' };
for (const p in names) await sql`insert into players (pid, name) values (${p}, ${names[p]})`;
await sql`insert into friends (a, b, state) values ('p1', 'p2', 'yes'), ('p3', 'p1', 'asked')`;
const b = board({
  sql,
  days: async () => [],
  duels: true,
  now: () => T,
  session: async r => {
    const pid = r.headers.get('x-me');
    return pid && { pid, name: names[pid], email: pid + '@example.com' };
  },
});
const as = async (me, o) => {
  const r = await b.POST(
    new Request('http://x/api/board', {
      method: 'POST',
      headers: { 'x-forwarded-for': `1.1.${(ip >> 8) & 255}.${ip++ & 255}`, 'x-me': me },
      body: JSON.stringify(o),
    }),
  );
  return { s: r.status, ...(await r.json()) };
};
let r = await as('p1', { do: 'rivals' });
ok('only friends are listed', r.friends.length === 1 && r.friends[0].name === 'Zoe' && !r.friends[0].awake, r);
ok('and how many more want to be friends', r.asks === 1, r);
const zoe = r.friends[0].id;
ok('nobody signed out', (await as('', { do: 'rivals' })).s !== 200);
ok('asleep: can’t be asked', /asleep/.test((await as('p1', { do: 'raceask', id: zoe, n: 8, tier: 3 })).error));
const pim = await as('p3', { do: 'rivals' });
ok('an unanswered ask is no friend', !pim.friends.length, pim);
ok('a stranger can’t be asked', (await as('p3', { do: 'raceask', id: zoe, n: 8, tier: 3 })).s === 404);
await as('p2', { do: 'rivals' });
ok('awake now', (await as('p1', { do: 'rivals' })).friends[0].awake);
T += 6e4;
ok(
  'a minute later the list says asleep, but whoever was just shown as awake still gets the ask',
  !(await as('p1', { do: 'rivals' })).friends[0].awake &&
    (r = await as('p1', { do: 'raceask', id: zoe, n: 8, tier: 3 })).state === 'asked' &&
    (await as('p2', { do: 'rivals' })).ask?.race === r.race,
  r,
);
await as('p1', { do: 'raceleave', race: r.race });
T += 3e5;
ok('not after five minutes', /asleep/.test((await as('p1', { do: 'raceask', id: zoe, n: 8, tier: 3 })).error));
T -= 3e5;
ok('odd sizes refused', (await as('p1', { do: 'raceask', id: zoe, n: 5, tier: 3 })).s === 400);
const start = async (n = 6, tier = 2) => {
  await as('p2', { do: 'rivals' });
  const q = await as('p1', { do: 'raceask', id: zoe, n, tier }),
    y = (await as('p2', { do: 'rivals' })).ask;
  await as('p2', { do: 'raceanswer', race: y.race, yes: true });
  return q.race;
};
r = await as('p1', { do: 'raceask', id: zoe, n: 6, tier: 2 });
ok('asking', r.state === 'asked' && r.left === RACE.ask && r.them.name === 'Zoe', r);
let id = r.race,
  y = (await as('p2', { do: 'rivals' })).ask;
ok('the other one hears it', y?.race === id && y.them.name === 'Mia' && y.n === 6, y);
ok('a third can’t look', (await as('p3', { do: 'race', race: id })).s === 404);
ok('nor answer their own', (await as('p1', { do: 'raceanswer', race: id, yes: true })).s === 404);
T += RACE.ask + 1;
r = await as('p1', { do: 'race', race: id });
ok('gives up after 45 seconds', r.state === 'no' && r.why === 'late', r);
id = await start();
const answers = (await sql`select boards from races where id = ${id}`)[0].boards.map(b => b.s);
const one = await as('p1', { do: 'race', race: id }),
  two = await as('p2', { do: 'race', race: id });
ok(
  'both get the same board, with no answer in it',
  one.r &&
    one.r === two.r &&
    !JSON.stringify({ ...one, s: 0 }).includes(answers[0]) &&
    one.left === two.left &&
    one.left === 4500,
  one,
);
const spots = v => {
  const s = solve(v.n, v.r);
  return [...Array(v.n).keys()].map(y => y * v.n + colOf(s, y));
};
let S = spots(one);
ok(
  'no guess before the start',
  (await as('p1', { do: 'race', race: id, round: 1, from: 0, moves: [[0, S[0]]] })).s === 400,
);
T += 4500 + 3000;
r = await as('p1', {
  do: 'race',
  race: id,
  round: 1,
  from: 0,
  moves: [
    [1000, S[0]],
    [2000, S[1]],
  ],
  say: 'meow',
});
ok('guesses arrive', r.have === 2 && r.wins.join() === '0,0', r);
r = await as('p2', { do: 'race', race: id });
ok('the other sees how many, not where', r.found === 2 && r.says.what === 'meow' && !r.trail.length, r);
ok(
  'the same ones again change nothing',
  (
    await as('p1', {
      do: 'race',
      race: id,
      round: 1,
      from: 0,
      moves: [
        [1000, S[0]],
        [2000, S[1]],
      ],
    })
  ).have === 2,
);
ok(
  'one Pepper counts once',
  (await as('p1', { do: 'race', race: id, round: 1, from: 2, moves: [[2500, S[1]]] })).s === 400,
);
ok(
  'nothing from the future',
  (await as('p1', { do: 'race', race: id, round: 1, from: 2, moves: [[9000, S[2]]] })).s === 400,
);
const wrong = [...Array(36).keys()].find(i => !S.includes(i));
r = await as('p2', { do: 'race', race: id, round: 1, from: 0, moves: [[2500, wrong]] });
r = await as('p1', { do: 'race', race: id });
ok('the other sees them stuck', r.stuck && r.found === 0, r);
T += 1000;
ok('stuck means stuck', (await as('p2', { do: 'race', race: id, round: 1, from: 1, moves: [[3900, S[0]]] })).s === 400);
T += 5000;
ok(
  'and then it goes on',
  (await as('p2', { do: 'race', race: id, round: 1, from: 1, moves: [[7600, S[0]]] })).have === 2,
);
// p1 finishes at 8.9 s but is heard late; p2 finishes at 8.8 s and is heard after that
r = await as('p1', { do: 'race', race: id, round: 1, from: 2, moves: S.slice(2).map((i, k) => [8600 + k * 100, i]) });
ok('a finish waits a moment for the other', r.round === 1 && r.state === 'on', r);
r = await as('p2', { do: 'race', race: id, round: 1, from: 2, moves: S.slice(1).map((i, k) => [8300 + k * 100, i]) });
ok(
  'the earlier one wins, not the one heard first',
  r.round === 2 && r.wins.join() === '1,0' && r.log[0].won === 'me' && r.log[0].them === 8900 && r.log[0].me === 8700,
  r,
);
ok(
  'guesses for the old round are let go',
  (await as('p1', { do: 'race', race: id, round: 1, from: 0, moves: [[9000, 1]] })).have === 0,
);
ok('the next board stays hidden for a while', !r.r && r.left === RACE.rest + RACE.count, r);
T += RACE.rest + RACE.count;
await as('p1', { do: 'race', race: id });
const go = async (me, at) => {
  const v = await as(me, { do: 'race', race: id }),
    s = spots(v);
  T += at;
  return as(me, { do: 'race', race: id, round: v.round, from: 0, moves: s.map((i, k) => [at - 100 * (v.n - k), i]) });
};
r = await go('p1', 9000);
T += RACE.settle + 1;
await as('p2', { do: 'race', race: id });
r = await as('p1', { do: 'race', race: id });
ok('one all', r.wins.join() === '1,1' && r.round === 3 && r.log[1].them === null, r);
T += 8000;
await as('p2', { do: 'race', race: id });
await as('p1', { do: 'race', race: id });
T += 30000;
await as('p2', { do: 'race', race: id, round: 0 });
{
  // each wrong guess of a round lasts longer, also when a Pepper was found in between; the server still takes a guess after 5 seconds, from a page of before 2.33.0
  const id = await start(6, 3);
  T += 4500;
  const v = await as('p2', { do: 'race', race: id }),
    S = spots(v),
    miss = [...Array(36).keys()].filter(i => !S.includes(i)),
    t0 = T,
    at = async t => {
      T = t0 + t;
      await as('p2', { do: 'race', race: id });
      return (await as('p1', { do: 'race', race: id })).stuck;
    },
    bring = async (from, moves) => {
      T = t0 + moves.at(-1)[0];
      return as('p2', { do: 'race', race: id, round: 1, from, moves });
    };
  await bring(0, [[1000, miss[0]]]);
  ok('the first one: 10 seconds', (await at(10900)) && !(await at(11100)));
  await bring(1, [
    [12000, S[0]],
    [12500, miss[1]],
  ]);
  ok('the second one: 20', (await at(22500)) && (await at(32400)) && !(await at(32600)));
  await bring(3, [[33000, miss[2]]]);
  ok('the third one: 30', (await at(48000)) && (await at(62900)) && !(await at(63100)));
  await bring(4, [[64000, miss[3]]]);
  ok('and no more than that, on a medium board', (await at(79000)) && (await at(93900)) && !(await at(94100)));
  await bring(5, [[95000, miss[4]]]);
  r = await bring(6, [[100200, S[1]]]);
  ok('an old page isn’t thrown out', r.have === 7, r);
  await as('p1', { do: 'raceleave', race: id });
}
// a claim of having finished long ago, heard only now, counts as nearly now
id = await start();
T += 4500;
await as('p1', { do: 'race', race: id });
const w = await as('p2', { do: 'race', race: id });
S = spots(w);
for (let k = 0; k < 3; k++) {
  T += 10000;
  await as('p2', { do: 'race', race: id });
  await as('p1', { do: 'race', race: id });
}
await as('p1', { do: 'race', race: id, round: 1, from: 0, moves: S.map((i, k) => [25000 + k * 100, i]) });
r = await as('p2', { do: 'race', race: id, round: 1, from: 0, moves: S.map((i, k) => [3000 + k * 100, i]) });
ok('a time from long ago counts as late', r.log[0].won === 'them' && r.log[0].me === 26000, r.log);
T += 8000;
await as('p1', { do: 'race', race: id });
T += RACE.away + 1;
r = await as('p1', { do: 'race', race: id });
ok('gone for 20 seconds loses the race', r.state === 'done' && r.won === 'me' && r.why === 'away', r);
r = await as('p2', { do: 'race', race: id });
ok('and the other hears it', r.won === 'them', r);
id = await start();
await as('p2', { do: 'raceleave', race: id });
r = await as('p1', { do: 'race', race: id });
ok('leaving gives it away', r.won === 'me' && r.why === 'left', r);
r = await as('p1', { do: 'rivals' });
ok('the score between two', r.friends[0].won >= 2 && r.on === null, r);
await as('p2', { do: 'rivals' });
await as('p1', { do: 'raceask', id: zoe, n: 7, tier: 4 });
const mia = (await as('p2', { do: 'rivals' })).friends[0].id;
r = await as('p2', { do: 'raceask', id: mia, n: 6, tier: 2 });
ok('both ask: it starts', r.state === 'on' && r.n === 7, r);
ok('somebody racing can be found again', (await as('p2', { do: 'rivals' })).on === r.race);
await as('p2', { do: 'raceleave', race: r.race });
{
  const m = await as('p1', { do: 'raceask', id: zoe, n: 6, tier: 2 });
  await sql`insert into races (id, a, b, n, tier, at) values ('000', 'p2', 'p1', 8, 3, ${new Date(T)})`;
  r = await as('p1', { do: 'race', race: m.race });
  ok(
    'both asked in the same moment: one race',
    r.race === '000' && r.state === 'on' && (await as('p2', { do: 'race', race: '000' })).state === 'on',
    r,
  );
  await as('p2', { do: 'raceleave', race: '000' });
}
await as('p2', { do: 'calm', on: true });
await as('p2', { do: 'rivals' });
ok(
  'no 1v1s today looks like sleeping',
  !(await as('p1', { do: 'rivals' })).friends[0].awake &&
    /asleep/.test((await as('p1', { do: 'raceask', id: zoe, n: 8, tier: 3 })).error),
);
await as('p2', { do: 'calm', on: false });
ok('and back', (await as('p1', { do: 'rivals' })).friends[0].awake);
{
  // friends no more: nothing of a race goes on
  const apart = state => sql`update friends set state = ${state} where a = 'p1' and b = 'p2'`;
  await as('p2', { do: 'rivals' });
  let q = await as('p1', { do: 'raceask', id: zoe, n: 6, tier: 2 });
  await apart('no');
  ok(
    'no friends: the ask is gone',
    !(await as('p2', { do: 'rivals' })).ask &&
      (await as('p2', { do: 'raceanswer', race: q.race, yes: true })).s === 404 &&
      (await sql`select state from races where id = ${q.race}`)[0].state === 'no',
  );
  await apart('yes');
  q = { race: await start() };
  await apart('no');
  r = await as('p1', { do: 'race', race: q.race, say: 'hiss' });
  ok(
    'no friends: the race ends without a winner',
    r.s === 404 && !(await sql`select won from races where id = ${q.race} and state = 'done'`)[0].won,
    r,
  );
  await apart('yes');
  q = await as('p1', { do: 'raceask', id: zoe, n: 6, tier: 2 });
  const two = await Promise.all([1, 2].map(() => as('p2', { do: 'raceanswer', race: q.race, yes: true })));
  ok(
    'two yeses at once: the race is on',
    two.every(x => x.state === 'on') && (await as('p1', { do: 'race', race: q.race })).state === 'on',
    two,
  );
  await as('p2', { do: 'raceleave', race: q.race });
  await sql`update friends set state = 'yes' where a = 'p3'`;
  await as('p3', { do: 'rivals' });
  await as('p1', { do: 'rivals' });
  q = await as('p1', { do: 'raceask', id: zoe, n: 6, tier: 2 });
  await sql`insert into races (id, a, b, n, tier, at) values ('p', 'p3', 'p1', 6, 2, ${new Date(T)})`;
  r = await as('p1', { do: 'raceanswer', race: 'p', yes: true });
  const late = await as('p2', { do: 'raceanswer', race: q.race, yes: true });
  ok(
    'never in two races',
    r.state === 'on' && late.s === 404 && (await as('p1', { do: 'race', race: 'p' })).state === 'on',
    [r.state, late],
  );
  await as('p1', { do: 'raceleave', race: 'p' });
  await sql`insert into races (id, a, b, n, tier, at) values ('x', 'p1', 'p2', 6, 2, ${new Date(T)}), ('y', 'p1', 'p3', 6, 2, ${new Date(T)})`;
  await Promise.all([
    as('p2', { do: 'raceanswer', race: 'x', yes: true }),
    as('p3', { do: 'raceanswer', race: 'y', yes: true }),
  ]);
  ok(
    'both answered at once: just one is on',
    (await sql`select 1 from races where state = 'on'`).length === 1,
    await sql`select id, state from races where state = 'on'`,
  );
  await sql`update races set state = 'no' where state = 'on'`;
  ok(
    'a race that is over keeps no boards',
    !(await sql`select 1 from races where state = 'done' and boards <> '[]'`).length,
  );
  ok(
    'the score of each pair',
    (await as('p1', { do: 'rivals' })).friends.every(f => Number.isInteger(f.won) && Number.isInteger(f.lost)),
  );
}
{
  // a friend who is asleep: one races first, the other one races that run later
  await sql`delete from races`;
  await sql`update friends set state = 'yes' where a = 'p1' and b = 'p2'`;
  T += 864e5;
  const mia = (await as('p2', { do: 'rivals' })).friends[0].id,
    of = async (me, name) => (await as(me, { do: 'rivals' })).friends.find(f => f.name === name);
  T += 6e4;
  const leave = (n = 6, tier = 2) => as('p1', { do: 'runleave', id: zoe, n, tier }),
    take = race => as('p2', { do: 'runtake', race }),
    play = (me, id, moves, from = 0) => as(me, { do: 'race', race: id, round: 1, from, moves });
  const all = async (me, v, at) => {
    const s = spots(v);
    T += 4500 + at;
    return play(
      me,
      v.race,
      s.map((i, k) => [at - 100 * (v.n - 1 - k), i]),
    );
  };
  ok('asleep: can still be left a run', !(await of('p1', 'Zoe')).awake);
  ok('a stranger can’t be left one', (await as('p3', { do: 'runleave', id: zoe, n: 6, tier: 2 })).s === 404);
  ok('odd sizes refused there too', (await leave(5)).s === 400 && (await leave(6, 9)).s === 400);
  let v = await leave(),
    first = v.race;
  ok(
    'a run starts at once',
    v.solo === 'run' && v.state === 'on' && v.left === 4500 && v.r && v.mine && v.them.name === 'Zoe',
    v,
  );
  const key = (await sql`select board from turns where id = ${first}`)[0].board.s;
  ok('its answer stays on the server', !JSON.stringify(v).includes(key));
  ok(
    'the friend sees that it is on its way, and no more',
    (m0 => m0.racing === true && !m0.theirs && !JSON.stringify(m0).includes(first))(await of('p2', 'Mia')) &&
      !(await of('p1', 'Zoe')).racing,
  );
  await as('p2', { do: 'calm', on: true });
  ok('not with not today', !(await of('p2', 'Mia')).racing);
  await as('p2', { do: 'calm', on: false });
  T += 21000;
  ok('nor once the runner has gone', !(await of('p2', 'Mia')).racing);
  T -= 21000;
  ok(
    'the friend can’t take it before it is done',
    !(await of('p2', 'Mia')).theirs && (await as('p2', { do: 'rivals' })).on === null && (await take(first)).s === 404,
  );
  ok('a third can’t look', (await as('p3', { do: 'race', race: first })).s === 404);
  ok('no guess before the start', (await play('p1', first, [[0, spots(v)[0]]])).s === 400);
  T += 7500;
  const S = spots(v),
    miss = [...Array(36).keys()].find(i => !S.includes(i));
  r = await play('p1', first, [
    [1000, S[0]],
    [2000, miss],
  ]);
  ok('guesses are kept', r.have === 2 && r.trail[1][2] === false, r);
  ok('stuck means stuck', (await play('p1', first, [[4000, S[1]]], 2)).s === 400);
  ok('found again after a reload', (await as('p1', { do: 'rivals' })).on === first);
  await as('p1', { do: 'raceleave', race: first });
  ok('a run broken off is gone', !(await sql`select 1 from turns`).length && !(await sql`select 1 from races`).length);
  v = await leave();
  const run = v.race;
  r = await all('p1', v, 9000);
  ok(
    'done: it waits, with my own time only',
    r.state === 'done' && r.log[0].me === 9000 && r.log[0].them === null && !r.won && !r.r,
    r,
  );
  ok('one at a time for a friend', /hasn’t raced/.test((await leave()).error));
  let z = await of('p2', 'Mia'),
    m = await of('p1', 'Zoe');
  ok(
    'the friend finds it, with no time and no board',
    z.theirs.race === run &&
      z.theirs.n === 6 &&
      z.theirs.left <= 3 * 864e5 &&
      !JSON.stringify(z).includes('9000') &&
      !z.theirs.r &&
      !z.mine,
    z,
  );
  ok('and mine is waiting', m.mine > 0 && !m.theirs, m);
  r = await as('p2', { do: 'race', race: run });
  ok(
    'asking for it shows no time or board',
    r.state === 'no' && !r.r && !r.log.length && !JSON.stringify(r).includes('9000'),
    r,
  );
  await as('p2', { do: 'calm', on: true });
  ok('not today hides it', !(await of('p2', 'Mia')).theirs);
  await as('p2', { do: 'calm', on: false });
  ok('the runner can’t take it', (await as('p1', { do: 'runtake', race: run })).s === 404);
  let y = await take(run);
  ok(
    'the same board',
    y.r === v.r &&
      y.solo === 'turn' &&
      y.state === 'on' &&
      y.found === 0 &&
      !y.mine &&
      !JSON.stringify(y).includes('9000'),
    y,
  );
  T += 1000;
  ok('it opens only once', (await take(run)).left === 3500);
  T += 3500 + 8600;
  r = await as('p2', { do: 'race', race: run });
  ok('the other’s run comes back as it was', r.found === 2, r);
  ok('the runner sees nothing yet', (await as('p1', { do: 'rivals' })).news.length === 0);
  r = await play('p2', run, S.length && spots(y).map((i, k) => [8000 + k * 100, i]));
  ok(
    'faster: the friend wins',
    r.state === 'done' &&
      (r.won === 'them') === false &&
      r.won === 'me' &&
      r.log[0].me === 8500 &&
      r.log[0].them === 9000,
    r,
  );
  ok('it counts between the two', (z = await of('p2', 'Mia')).won === 1 && !z.theirs, z);
  r = await as('p1', { do: 'rivals' });
  ok(
    'the runner hears it',
    r.news.length === 1 &&
      r.news[0].won === 'them' &&
      r.news[0].name === 'Zoe' &&
      r.news[0].me === 9000 &&
      r.news[0].them === 8500 &&
      r.news[0].id === zoe,
    r.news,
  );
  ok('the friend can’t mark it', !(await as('p2', { do: 'runtold', race: run })).new);
  const told = await Promise.all([1, 2].map(() => as('p1', { do: 'runtold', race: run })));
  ok(
    'heard once, so it pays once',
    told.filter(x => x.new).length === 1 && !(await as('p1', { do: 'rivals' })).news.length,
    told,
  );
  v = await leave(8, 3);
  r = await all('p1', v, 7000);
  y = await take(v.race);
  T += 4500 + 7000 + RACE.settle + 1;
  r = await as('p2', { do: 'race', race: v.race });
  ok(
    'slower: over once the run is over',
    r.state === 'done' && r.won === 'them' && r.log[0].me === null && r.log[0].them === 7000,
    r,
  );
  ok('nobody raises the dead', (await take(v.race)).s === 404 && (await play('p2', v.race, [[1, 1]])).state === 'done');
  r = await as('p1', { do: 'rivals' });
  ok('a win is told', r.news[0].won === 'me', r.news);
  await as('p1', { do: 'runtold', race: v.race });
  v = await leave();
  await all('p1', v, 7000);
  await take(v.race);
  await as('p2', { do: 'raceleave', race: v.race });
  r = await as('p1', { do: 'rivals' });
  ok('leaving loses', r.news[0]?.won === 'me' && r.friends.find(f => f.name === 'Zoe').won === 2, r);
  await as('p1', { do: 'runtold', race: v.race });
  v = await leave();
  await all('p1', v, 7000);
  await take(v.race);
  T += 6e4;
  r = await as('p1', { do: 'rivals' });
  ok('closing the page loses too', r.news[0]?.won === 'me' && r.news[0].race === v.race, r.news);
  ok('and is written down', (await sql`select 1 from races where id = ${v.race} and won = 'a'`).length === 1);
  await as('p1', { do: 'runtold', race: v.race });
  v = await leave();
  await all('p1', v, 7000);
  T += 3 * 864e5 + 1;
  ok(
    'three days, then it is gone',
    (await take(v.race)).s === 404 &&
      !(await of('p2', 'Mia')).theirs &&
      !(await of('p1', 'Zoe')).mine &&
      !(await as('p1', { do: 'rivals' })).news.length,
  );
  v = await leave();
  ok('and the next one can go', v.state === 'on', v);
  await all('p1', v, 7000);
  await sql`update friends set state = 'no' where a = 'p1' and b = 'p2'`;
  ok('no friends: no run', (await take(v.race)).s === 404);
  await sql`update friends set state = 'yes' where a = 'p1' and b = 'p2'`;
  const twice = await Promise.all([take(v.race), take(v.race)]);
  ok(
    'taken twice at once: one turn',
    twice.every(x => x.state === 'on'),
    twice,
  );
  await as('p2', { do: 'raceleave', race: v.race });
  {
    const q = await as('p2', { do: 'runleave', id: mia, n: 7, tier: 3 });
    ok('the friend may leave one as well', q.state === 'on' && q.n === 7, q);
    await as('p2', { do: 'raceleave', race: q.race });
  }
  {
    const many = await Promise.all(Array.from({ length: 4 }, () => leave())),
      on = await sql`select 1 from turns where a = 'p1' and state = 'run'`;
    ok(
      'asked for at once: one board, not a choice',
      on.length === 1 && many.some(x => x.state === 'on') && many.every(x => x.s === 200 || x.s === 409),
      many.map(x => x.s),
    );
  }
  let n = 0;
  while (n < 20 && (await leave()).s === 200) n++;
  r = await leave();
  ok('no trying until a board suits', r.s === 429 && n < 10 && /Zoe/.test(r.error), [n, r]);
}
{
  // who sees what of a page
  for (const p in names) await sql`insert into accounts (uid, pid, email) values (${p}, ${p}, ${p + '@example.com'})`;
  await sql`update friends set state = 'no' where a = 'p3'`;
  await sql`update players set levels = 60 where pid = 'p2'`;
  for (let i = 0; i < 26; i++)
    await sql`insert into solves (pid, lvl, points, ms, misses, hints, finds) values ('p2', ${i}, 30, 5, 0, 0, 0)`;
  const page = async (me, name, as) =>
      (
        await b.GET(
          new Request(`http://x/api/board?book=${name}${as ? '&as=' + as : ''}`, {
            headers: { 'x-forwarded-for': `1.2.3.${ip++ & 255}`, 'x-me': me },
          }),
        )
      ).json(),
    keys = o => Object.keys(o).sort().join();
  await sql`delete from races`;
  for (const [i, a, z, won] of [
    [1, 'p1', 'p2', 'a'],
    [2, 'p2', 'p1', 'a'],
    [3, 'p1', 'p2', 'a'],
    [4, 'p2', 'p1', 'b'],
    [5, 'p1', 'p2', 'b'],
    [6, 'p1', 'p2', 'a'],
    [7, 'p1', 'p3', 'b'],
  ])
    await sql`insert into races (id, a, b, n, tier, at, state, won) values (${'s' + i}, ${a}, ${z}, 6, 2, ${new Date(T + i * 1000)}, 'done', ${won})`;
  await sql`insert into races (id, a, b, n, tier, at, state) values ('s8', 'p1', 'p2', 6, 2, ${new Date(T + 9000)}, 'done')`;
  r = await page('p1', 'Zoe');
  ok(
    'a friend sees the numbers and the races',
    r.near &&
      r.how.perfect === 26 &&
      r.duel.won === 4 &&
      r.duel.lost === 2 &&
      r.duel.last.join() === 'true,false,true,true,false',
    r,
  );
  r = await page('p2', 'Mia');
  ok(
    'the other one sees them the other way around',
    r.duel.won === 2 && r.duel.last.join() === 'false,true,false,false,true',
    r,
  );
  for (const me of ['p3', '']) {
    r = await page(me, 'Zoe');
    ok(
      'a stranger gets the short page',
      r.near === false && r.title === 2 && r.levels === 60 && keys(r) === 'fav,levels,name,near,title',
      r,
    );
  }
  r = await page('p2', 'Zoe', 'anybody');
  ok('the player can look at it that way', keys(r) === 'fav,levels,name,near,title', r);
  ok('nobody else can pick', (await page('p3', 'Zoe', 'friend')).near === false);
  ok('and see all of it', (r = await page('p2', 'Zoe')).near && r.how && !r.duel, r);
  r = await as('p2', { do: 'closed', on: true });
  ok('only friends', r.closed === true && r.shy === false, r);
  r = await page('p3', 'Zoe');
  ok('then a stranger gets the name', keys(r) === 'closed,name,near' && r.closed, r);
  ok('a friend still gets in', (await page('p1', 'Zoe')).how.perfect === 26);
  ok('not without an account', (await as('', { do: 'closed', on: true })).s !== 200);
  await as('p2', { do: 'closed', on: 'x' });
  ok('and open again', (await page('p3', 'Zoe')).levels === 60);
}
{
  // what friends hear about each other: who is in a race, and who asked while nobody was looking
  Object.assign(names, { q1: 'Ann', q2: 'Ben', q3: 'Cleo' });
  for (const p of ['q1', 'q2', 'q3']) await sql`insert into players (pid, name) values (${p}, ${names[p]})`;
  await sql`insert into friends (a, b, state) values ('q1', 'q2', 'yes'), ('q1', 'q3', 'yes'), ('q2', 'q3', 'yes')`;
  const row = async (me, name) => (await as(me, { do: 'rivals' })).friends.find(f => f.name === name),
    wanted = async () => (await row('q2', 'Ann')).wanted,
    ask = async (me, name) => {
      const { id } = await row(me, name);
      return as(me, { do: 'raceask', id, n: 6, tier: 2 });
    },
    here = () => Promise.all(['q1', 'q2', 'q3'].map(p => as(p, { do: 'rivals' })));
  await here();
  let q = await ask('q1', 'Ben');
  ok('an ask that is still open is not missed', (await wanted()) === undefined);
  T += RACE.ask + 1;
  ok('nobody came back to it: missed all the same', (await wanted()) === RACE.ask + 1);
  await as('q1', { do: 'race', race: q.race });
  ok('the time ran out: missed', (await wanted()) === RACE.ask + 1);
  await here();
  q = await ask('q1', 'Ben');
  await as('q2', { do: 'raceanswer', race: q.race, yes: false });
  ok('a No was no miss', (await wanted()) === undefined);
  q = await ask('q1', 'Ben');
  T += 3000;
  await as('q1', { do: 'race', race: q.race });
  await as('q1', { do: 'raceleave', race: q.race });
  ok('taken back at once: nothing to tell', (await wanted()) === undefined);
  q = await ask('q1', 'Ben');
  T += 20000;
  await as('q1', { do: 'race', race: q.race });
  await as('q1', { do: 'raceleave', race: q.race });
  ok('taken back after a long wait: they did want to', (await wanted()) === 20000);
  q = await ask('q1', 'Ben');
  await as('q1', { do: 'raceleave', race: q.race });
  ok('a slip after it doesn’t hide that', (await wanted()) === 20000);
  await as('q2', { do: 'calm', on: true });
  ok('not with not today', (await wanted()) === undefined);
  await as('q2', { do: 'calm', on: false });
  await here();
  q = await ask('q1', 'Ben');
  T += RACE.ask + 1;
  await here();
  await ask('q1', 'Cleo');
  ok('asking somebody else doesn’t hide it', (await wanted()) === RACE.ask + 1);
  ok('the one who asked hears nothing', (await row('q1', 'Ben')).wanted === undefined);
  T += 24 * 36e5;
  ok('gone after a day', (await wanted()) === undefined);

  await here();
  q = await ask('q1', 'Ben');
  T += RACE.ask + 1;
  await here();
  q = await ask('q1', 'Ben');
  await as('q2', { do: 'raceanswer', race: q.race, yes: true });
  ok('raced since then: done', (await wanted()) === undefined);
  const both = async () => [await row('q3', 'Ann'), await row('q3', 'Ben')];
  ok(
    'a third sees both in a race',
    (await both()).every(f => f.busy === true),
    await both(),
  );
  for (let k = 0; k < 4; k++) {
    T += 15000;
    await as('q1', { do: 'race', race: q.race });
    await as('q2', { do: 'race', race: q.race });
  }
  ok(
    'also when the list hasn’t heard of them for a minute',
    (await both()).every(f => f.busy && !f.awake),
    await both(),
  );
  T += RACE.away + 1;
  ok('not once they are gone', !(await both()).some(f => f.busy));
  T -= RACE.away + 1;
  await as('q1', { do: 'raceleave', race: q.race });
  ok('and not after it', !(await both()).some(f => f.busy));
  q = await as('q1', { do: 'runleave', id: (await row('q1', 'Ben')).id, n: 6, tier: 2 });
  ok('alone on a run counts as well', (await row('q3', 'Ann')).busy === true);
  await sql`update players set calm = ${new Date(T + 1e6)} where pid = 'q1'`;
  ok('not with not today', (await row('q3', 'Ann')).busy === undefined);
  await sql`delete from players where pid in ('q1', 'q2', 'q3')`;
}
await sql`delete from players where pid = 'p2'`;
ok(
  'a deleted account takes its races along',
  !(await sql`select 1 from races where a = 'p2' or b = 'p2'`).length && !(await sql`select 1 from turns`).length,
);
console.log(bad ? `races: ${bad} failed` : 'races: all passed');
process.exit(bad ? 1 : 0);
