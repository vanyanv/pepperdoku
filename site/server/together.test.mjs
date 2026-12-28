// node server/together.test.mjs: questions asked at once go in one request, and each still gets its own answer
import { PGlite } from '@electric-sql/pglite'; import { together } from './together.js';
let bad = 0; const ok = (what, yes) => { console.log(yes ? 'ok  ' : 'FAIL', what); if (!yes) bad++; };
const db = new PGlite(); await db.exec('create table t (id int primary key)');
// As neon() does it: a question is only sent when somebody waits for it, or as part of a transaction
let sent = [], down = false;
const one = (on, q) => on.query(q.text, q.values).then(r => r.rows);
const go = async (list, f) => { sent.push(list.length); if (down) throw new Error('no line'); return f(); };
const sql = (s, ...values) => { const q = { text: s.reduce((a, t, i) => a + '$' + i + t), values }; q.then = (y, n) => go([q], () => one(db, q)).then(y, n); return q; };
sql.transaction = list => go(list, () => db.transaction(async t => { const out = []; for (const q of list) out.push(await one(t, q)); return out; }));
const ask = together(sql), count = async f => { sent = []; const r = await f(); return [r, sent.join()]; };
const ids = async () => (await db.query('select id from t order by id')).rows.map(r => r.id).join();

let [r, n] = await count(() => ask`select ${1}::int as a`);
ok('one question goes by itself', r[0].a === 1 && n === '1');
[r, n] = await count(() => Promise.all([1, 2, 3].map(i => ask`select ${i}::int as a`)));
ok('three at once: one request, answers in order', r.map(x => x[0].a).join() === '1,2,3' && n === '3');
[r, n] = await count(async () => { await ask`select 1`; return Promise.all([ask`select 2 as a`, ask`select 3 as a`]); });
ok('what waits for an answer goes later', n === '1,2');
[r, n] = await count(() => Promise.all([ask`insert into t values (1)`, ask`select id from t`]));
ok('they run in the order they were asked', r[1][0]?.id === 1);
[r, n] = await count(() => Promise.allSettled([ask`insert into t values (2)`, ask`insert into t values (1)`, ask`insert into t values (3)`]));
ok('one refused: the others count, once each', r.map(x => x.status[0]).join('') === 'frf' && r[1].reason.code === '23505' && await ids() === '1,2,3' && n === '3,1,1,1');
down = true; [r, n] = await count(() => Promise.allSettled([ask`insert into t values (4)`, ask`insert into t values (5)`])); down = false;
ok('no answer at all: both fail, nothing is asked twice', r.every(x => x.status === 'rejected') && n === '2' && await ids() === '1,2,3');
[r, n] = await count(() => ask`select count(*)::int as a from t`);
ok('and after that it goes on', r[0].a === 3);
console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
