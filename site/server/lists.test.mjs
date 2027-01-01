// The leaderboards against a slow and plain way to work them out, on made-up players. Run it from site/: node server/lists.test.mjs
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { EVER, lists } from './lists.js';
import { dayPoints, left as after, worth } from '../../game/rules/points.js';
const text = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'),
  db = new PGlite();
await db.exec('create schema neon_auth; create table neon_auth."user" (id uuid primary key)');
await db.exec(text);
let asked = 0;
const sql = async (s, ...v) => {
  asked++;
  return (
    await db.query(
      s.reduce((a, t, i) => a + '$' + i + t),
      v,
    )
  ).rows;
};
let bad = 0;
const J = JSON.stringify,
  ok = (what, good, note = '') => {
    if (!good) bad++;
    console.log(good ? 'ok  ' : 'FAIL', what, good ? '' : J(note).slice(0, 600));
  };
let seed = 7;
const dice = n => (seed = (seed * 48271) % 2147483647) % n,
  MON = Date.parse('2027-03-01'),
  DAY = 864e5,
  iso = t => new Date(t).toISOString(),
  day = k => iso(MON + k * DAY).slice(0, 10),
  T = MON + 3 * DAY;
for (let i = 0; i < 60; i++) {
  const pid = 'p' + i,
    odd = [0, 7, 14].includes(i) ? 'hidden' : i === 9 ? 'fast' : null;
  await sql`insert into players (pid, name, at, odd) values (${pid}, ${i % 11 === 5 ? null : 'N' + i}, ${iso(MON - (99 - i) * DAY)}::timestamptz, ${odd})`;
  if (i % 13 !== 6) await sql`insert into accounts (uid, pid, email) values (${pid}, ${pid}, ${pid})`;
  await sql`insert into solves (pid, lvl, points, ms, at, misses, hints, finds) select ${pid}, (x->>0)::int, (x->>1)::int, 9000, (x->>2)::timestamptz, (x->>3)::int, 0, 0 from jsonb_array_elements(${J(Array.from({ length: dice(70) }, (_, k) => [k * (i % 5 ? 1 : 17), 10 * (1 + dice(4)), iso(MON - 7 * DAY + dice(14 * 86400) * 1000), [null, 0, 0, 1][dice(4)]]))}::jsonb) x`;
  for (let k = -7; k < 7; k++)
    if (dice(3))
      await sql`insert into scores (pid, day, ms, misses, hints, finds, total, at, odd) values (${pid}, ${day(k)}::date, 9000, ${dice(3)}, ${dice(2)}, 0, ${60000 + 1000 * dice(200)}, ${iso(MON + k * DAY + dice(80000) * 1000)}::timestamptz, ${dice(12) ? null : 'fast'})`;
}
const { tally } = await import('./shared.js');
for (let i = 0; i < 60; i++) await tally(sql, 'p' + i);
/** What each player's week is worth, added up here. */
async function plain(k) {
  const S = await sql`select pid, lvl, points, misses, extract(epoch from at)::float8 * 1000 as at from solves`,
    D = await sql`select pid, day::text as day, total, odd, misses + hints + finds as h from scores`,
    P =
      await sql`select p.pid, p.name, p.odd, p.points, p.levels, extract(epoch from p.at)::float8 as at, a.pid is not null as acc from players p left join accounts a on a.pid = p.pid`,
    from = k === null ? -Infinity : MON + k * DAY,
    to = k === null ? Infinity : from + 7 * DAY;
  return P.map(p => {
    const l = S.filter(s => s.pid === p.pid && s.at >= from && s.at < to),
      d = D.filter(s => s.pid === p.pid && !s.odd && Date.parse(s.day) >= from && Date.parse(s.day) < to);
    const old = s =>
        s.points >= 30 + Math.floor(s.lvl / 50) ? 0 : s.points >= 0.7 * (30 + Math.floor(s.lvl / 50)) ? 1 : 2,
      left = (most, h) => after(most, { misses: h, hints: 0, finds: 0 });
    return {
      ...p,
      g:
        l.reduce((a, s) => a + left(worth(s.lvl), s.misses ?? old(s)), 0) +
        d.reduce((a, s) => a + dayPoints({ misses: s.h, hints: 0, finds: 0 }), 0),
      f:
        l.filter(s => (s.misses === null ? s.points >= 30 + Math.floor(s.lvl / 50) : !s.misses)).length +
        d.filter(s => !s.h).length,
      week:
        l.reduce((a, b) => a + b.points, 0) +
        d.reduce((a, s) => a + 50 + Math.max(0, 50 - Math.floor(s.total / 6000)), 0),
      n: l.length,
    };
  });
}
const kept = async k =>
    Object.fromEntries(
      (
        await sql`select pid, points, levels, perfect, score from weeks where monday = ${k === null ? EVER : day(k)}::date`
      ).map(w => [w.pid, [w.points, w.levels, w.perfect, w.score]]),
    ),
  want = async k => Object.fromEntries((await plain(k)).filter(p => p.week).map(p => [p.pid, [p.week, p.n, p.f, p.g]])),
  equal = (a, b) => J(Object.entries(a).sort()) === J(Object.entries(b).sort());
const both = async what => {
  for (const k of [-7, 0, null]) {
    const a = await kept(k),
      b = await want(k);
    ok(`${what}, ${k === null ? 'in all' : k ? 'last week' : 'this week'}`, equal(a, b), [a, b]);
  }
};
await both('the weeks add up by themselves');
{
  const l = (
    await sql`select i::int as i, points_of(i::int, 0) as all, points_of(i::int, 1) as half, points_of(i::int, 2) as none from generate_series(0, 15300) i`
  ).filter(
    r => r.all !== worth(r.i) || r.half !== after(worth(r.i), { misses: 1, hints: 0, finds: 0 }) || r.none !== 0,
  );
  ok('the database and the game agree on every level', !l.length, l.slice(0, 5));
}
await sql`update scores set odd = null where pid < 'p3'`;
await sql`update solves set points = points + 1 where pid = 'p20'`;
await sql`update solves set at = at + interval '7 days' where pid = 'p21' and at < ${iso(MON)}::timestamptz`;
await sql`delete from solves where pid = 'p22' and lvl < 9`;
await sql`delete from scores where pid = 'p23'`;
await both('also after changes');
await sql`with o as (delete from scores where pid = 'p24' returning *) insert into scores select 'p25', day, ms, misses, hints, finds, total, at, odd, way from o on conflict do nothing`;
await sql`delete from accounts where pid = 'p26'`;
await sql`delete from players where pid = 'p26'`;
await both('also when somebody moves or leaves');
await sql`update weeks set points = 1 where pid = 'p30'`;
await sql`delete from weeks where pid = 'p31'`;
await db.exec(text);
await both('running the tables’ file again puts everything right');
await db.exec(
  `create role site; grant select, insert, update, delete on solves, scores, players to site; grant select on weeks to site; set role site`,
);
await sql`insert into solves (pid, lvl, points, ms, at) values ('p32', 900, 40, 9000, ${iso(T)}::timestamptz)`;
const no = await db.exec(`select add_week('p32', '2027-03-01')`).then(
    () => false,
    () => true,
  ),
  nor = await sql`update weeks set points = 9`.then(
    () => false,
    () => true,
  );
await db.exec('reset role');
await both('the site’s own role only needs to read them');
ok('and can’t change them itself', no && nor);
for (let i = 0; i < 60; i++) await tally(sql, 'p' + i);
const L = lists({ sql, now: () => T, top: 8, all: 12, each: 5 }),
  P = [...(await plain(0))],
  seen = p => p.name && !p.odd,
  short = r => r.rows.map(x => [x.rank, x.pid, x.points]);
for (const [what, monday, of, rule] of [
  ['all time', null, p => p.points, (a, b) => b.levels - a.levels],
  ['the week', day(0), p => p.week, (a, b) => a.n - b.n],
])
  for (const ring of [null, ['p1', 'p2', 'p7', 'p9', 'p20', 'p40', 'p41', 'p5']]) {
    let off = null;
    for (const me of [...P, { pid: '' }]) {
      const l = P.filter(
          p =>
            p.acc && of(p) > 0 && (!ring || ring.includes(p.pid) || p.pid === me.pid) && (seen(p) || p.pid === me.pid),
        ).sort((a, b) => of(b) - of(a) || rule(a, b) || a.at - b.at),
        rank = i => (monday ? l.findIndex(x => of(x) === of(l[i])) + 1 : i + 1),
        top = ring ? 12 : 8;
      const right = l.map((p, i) => [rank(i), p.pid, of(p)]).filter((r, i) => i < top || r[1] === me.pid),
        got = await L.best({ pid: me.pid, monday, ring }),
        g = short(got);
      if (
        !monday &&
        !ring &&
        g.length > top &&
        Math.abs(g[top][0] - right[top][0]) <= l.filter(x => of(x) === g[top][2]).length
      )
        g[top][0] = right[top][0]; // far down, even points share a place
      if (J(g) !== J(right) || got.of !== l.length) off ??= [me.pid, g, right, got.of, l.length];
    }
    ok(`${what}${ring ? ' among friends' : ''} is right for everybody`, !off, off);
  }
for (const k of [0, null])
  for (const ring of [null, ['p1', 'p2', 'p7', 'p9', 'p20', 'p40', 'p41', 'p5', 'p50']]) {
    let off = null,
      close = 0;
    const Q = await plain(k);
    for (const me of [...Q, { pid: '' }]) {
      const l = Q.filter(
          p => p.acc && (ring ? ring.includes(p.pid) || p.pid === me.pid : p.g > 0) && (seen(p) || p.pid === me.pid),
        ),
        some = l.filter(p => p.g > 0).sort((a, b) => b.g - a.g || a.at - b.at),
        rank = p => some.findIndex(x => x.g === p.g) + 1,
        row = p => [p.g ? rank(p) : null, p.pid, p.f, p.g],
        all = [...some, ...l.filter(p => !p.g).sort((a, b) => a.at - b.at)];
      const right = all.filter((p, i) => i < (ring ? 12 : 8) || p.pid === me.pid).map(row),
        at = some.findIndex(p => p.pid === me.pid),
        next = !ring && at >= 8 ? [some[at - 1], some[at + 1]].filter(Boolean).map(row) : [],
        got = await L.points({ pid: me.pid, monday: k === null ? EVER : day(k), ring: ring && J(ring) }),
        as = r => [r.rank, r.pid, r.perfect, r.points];
      close += next.length;
      if (J(got.rows.map(as)) !== J(right) || J(got.near.map(as)) !== J(next) || got.of !== some.length)
        off ??= [me.pid, got.rows.map(as), right, got.near.map(as), next, got.of, some.length];
    }
    ok(
      `points, ${k === null ? 'all time' : 'this week'}${ring ? ', among friends' : ''}, right for everybody`,
      !off && (ring || close > 20),
      [off, close],
    );
  }
{
  let off = null;
  const D =
    await sql`select s.pid, s.total, extract(epoch from s.at)::float8 as at, p.name, s.odd is not null or p.odd is not distinct from 'hidden' as held from scores s join players p on p.pid = s.pid where s.day = ${day(2)}::date`;
  for (const me of [...P, { pid: '' }]) {
    const l = D.filter(s => (s.name && !s.held) || s.pid === me.pid).sort((a, b) => a.total - b.total || a.at - b.at),
      right = l.map((p, i) => [i + 1, p.pid]).filter((r, i) => i < 8 || r[1] === me.pid),
      got = await L.day({ pid: me.pid, day: day(2) });
    if (J(got.rows.map(r => [r.rank, r.pid])) !== J(right) || got.of !== l.length)
      off ??= [me.pid, got, right, l.length];
  }
  ok('the day is right for everybody', !off, off);
}
{
  let t = T;
  const K = lists({ sql, now: () => t, keep: 10000, top: 8 }),
    me = 'p40';
  await K.best({ pid: me });
  asked = 0;
  const l = await Promise.all(Array.from({ length: 9 }, () => K.best({ pid: '' })));
  ok('the shared part is asked for once', asked === 0 && l.every(x => x.rows.length === 8), asked);
  await sql`update players set points = 99999 where pid = ${me}`;
  let r = await K.best({ pid: me });
  ok(
    'own points count at once',
    r.rows[0].pid === me && r.rows[0].me && r.rows.length === 8 && r.rows[1].rank === 2,
    short(r),
  );
  ok('others see them a moment later', (await K.best({ pid: '' })).rows[0].pid !== me);
  t += 10001;
  ok('ten seconds later everybody does', (await K.best({ pid: '' })).rows[0].pid === me);
  t += 10001;
  const cold = lists({
    sql: async (...a) => {
      asked++;
      return sql(...a);
    },
    now: () => t,
    keep: 10000,
  });
  asked = 0;
  await Promise.all(Array.from({ length: 20 }, () => cold.points({ pid: '', monday: EVER })));
  ok('many at once ask the database once', asked === 2, asked);
  let down = true;
  const shaky = lists({
    sql: async (...a) => {
      if (down) throw new Error('down');
      return sql(...a);
    },
    now: () => t,
    keep: 10000,
  });
  await shaky.best({ pid: '' }).catch(() => {});
  down = false;
  ok('a failure is not kept', (await shaky.best({ pid: '' })).of > 1);
  let hang = true;
  const stuck = lists({ sql: (...a) => (hang ? new Promise(() => {}) : sql(...a)), now: () => t, keep: 10000 });
  stuck.best({ pid: '' });
  hang = false;
  t += 5001;
  ok('a question without an answer is asked again', (await stuck.best({ pid: '' })).of > 1);
}
console.log(bad ? `lists: ${bad} FAILED` : 'lists: all passed');
process.exit(bad ? 1 : 0);
