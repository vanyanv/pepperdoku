// Runs the leaderboard against a real Postgres in memory. Usage: node server/board.test.mjs
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { RegExpMatcher, englishDataset, englishRecommendedTransformers } from 'obscenity';
import { accounts } from './account.js';
import { board, answer, judge, oddity } from './board.js';
import { solve } from '../../game/logic.js';
import { bookOf } from '../../game/cards.js';
import { mailer } from './mail.js';
import { generateKeyPairSync, sign } from 'node:crypto';
let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : JSON.stringify(x)); };
const db = new PGlite(); await db.exec('create schema neon_auth; create table neon_auth."user" (id uuid primary key)'); await db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
const sql = async (s, ...v) => (await db.query(s.reduce((a, t, i) => a + '$' + i + t), v)).rows;
const wide = '13579a02468', list = ['41302', '152403', '1302']; let T = Date.parse('2026-12-23T10:00:00Z'); const m = new RegExpMatcher({ ...englishDataset.build(), ...englishRecommendedTransformers });
let ip = '1.1.1.1', down = false; const sent = [], ids = {};
const auth = async (path, x) => { if (down) return { ok: false, status: 500, code: '' }; if (path.startsWith('/email-otp')) { sent.push(x.email); return { ok: true }; } if (x.otp !== '123456') return { ok: false, status: 400, code: 'INVALID_OTP' }; ids[x.email] ??= crypto.randomUUID(); await sql`insert into neon_auth."user" values (${ids[x.email]}::uuid) on conflict do nothing`; return { ok: true, status: 200, data: { user: { id: ids[x.email] } } }; };
const acc = accounts({ sql, auth, now: () => T, rude: t => m.hasMatch(t), daily: 12 }), b = board({ sql, days: async () => list, levels: async () => ['1302', '0314'.replace('0314', '2031'), ...Array(995).fill('1302'), wide, '1302', '1302'], before: new Map([[5, '2031'], [7, '41302']]), now: () => T, session: acc.session });
const as = async (o, jar = {}, head = {}) => { const r = await acc.POST(new Request('http://x/api/account', { method: 'POST', headers: { 'x-forwarded-for': ip, cookie: jar.c || '', ...head }, body: JSON.stringify(o) })), c = r.headers.get('set-cookie'); if (c) { jar.full = c; jar.c = c.split(';')[0]; } return { s: r.status, ...await r.json() }; };
const post = async o => { const r = await b.POST(new Request('http://x/api/board', { method: 'POST', headers: { 'x-forwarded-for': ip }, body: typeof o === 'string' ? o : JSON.stringify(o) })); return { s: r.status, ...await r.json() }; };
const get = async (q, key) => (await b.GET(new Request('http://x/api/board?' + q, { headers: { 'x-forwarded-for': ip, ...(key && { 'x-pepper-key': key }) } }))).json();
const K = c => c.repeat(32), day = '2026-12-23', sol = answer(list, day), n = sol.length, lg = (s, end, extra = []) => [...extra, ...[...s].map((c, y) => [end - 1000 * (s.length - 1 - y), 'p', y * s.length + parseInt(c, 36)])], good = lg(sol, 9000);
ok('finish without start refused', (await post({ do: 'finish', key: K('a'), day, ms: 9000, log: good })).error === 'not started');
ok('start', (await post({ do: 'start', key: K('a'), day })).ok); T += 10000;
ok('unfinished board refused', (await post({ do: 'finish', key: K('a'), day, ms: 9000, log: good.slice(1) })).error === 'not solved');
ok('impossible speed refused', (await post({ do: 'finish', key: K('a'), day, ms: 900, log: [] })).error === 'too fast');
ok('claiming more time than passed refused', (await post({ do: 'finish', key: K('a'), day, ms: 90000, log: good })).error === 'clock');
ok('moves out of order refused', (await post({ do: 'finish', key: K('a'), day, ms: 9000, log: [...good].reverse() })).error === 'bad run');
let r = await post({ do: 'finish', key: K('a'), day, ms: 9000, log: good }); ok('fair run counts, unnamed stays off the list', r.ok && r.me.rank === 1 && r.rows.length === 0 && !r.me.named, r);
r = await post({ do: 'finish', key: K('a'), day, ms: 7000, log: lg(sol, 7000) }); ok('second try does not replace the first', r.me.total === 9000, r);
await sql`update players set name = 'Mia P'`;
ip = '2.2.2.2'; await post({ do: 'start', key: K('b'), day }); await sql`update players set name = 'Zoë' where name is null`; T += 9000;
r = await post({ do: 'finish', key: K('b'), day, ms: 6000, log: lg(sol, 6000, [[10, 'h']]) }); ok('a hint costs 20 seconds', r.me.total === 26000 && r.me.rank === 2 && r.rows[0].name === 'Mia P', r);
r = await get('day=' + day, K('b')); ok('list marks me, hides ids', r.rows[1].me && !('pid' in r.rows[0]) && r.of === 2, r);
T += 864e5; const d2 = '2026-12-24', s2 = answer(list, d2), g2 = lg(s2, 7000); await post({ do: 'start', key: K('b'), day: d2 }); T += 8000; const f2 = await post({ do: 'finish', key: K('b'), day: d2, ms: 7000, log: g2 }); ok('second day counts', f2.ok, f2);
r = await get('day=' + d2 + '&span=week', K('b')); ok('week ranks by days, then time', r.rows[0].name === 'Zoë' && r.rows[0].days === 2, r);
ok('old day refused', (await post({ do: 'start', key: K('b'), day: '2026-12-20' })).error === 'not today'); ok('bad day refused', !!(await get('day=2026-02-31')).error);
for (const x of ['{', '[]', 'null', '{"do":"constructor","key":"' + K('a') + '"}', '{"do":"start","key":"zz"}']) ok('junk refused ' + x.slice(0, 22), (await post(x)).s === 400);
await post({ do: 'leave', key: K('b') }); await post({ do: 'start', key: K('b'), day: d2 }); r = await post({ do: 'finish', key: K('b'), day: d2, ms: 6500, log: lg(s2, 6500) }); ok('erasing is not a second go at the same day', r.me.total === 7000, r);
T += 3 * 864e5; await post({ do: 'leave', key: K('b') }); ok('leaving later removes every score', (await sql`select 1 from scores`).length === 1); T -= 3 * 864e5;

// accounts
ip = '4.4.4.4'; T += 864e5; const d3 = '2026-12-25', s3 = answer(list, d3), g3 = lg(s3, 8000), one = {}, two = {}, mia = 'mia@example.com';
await post({ do: 'start', key: K('e'), day: d3 }); T += 9000; await post({ do: 'finish', key: K('e'), day: d3, ms: 8000, log: g3 });
ok('bad email refused', (await as({ do: 'code', email: 'nope' })).s === 400); ok('code is sent', (await as({ do: 'code', email: ' MIA@example.com ' })).ok && sent[0] === mia);
ok('wrong code refused', /not the code/.test((await as({ do: 'enter', email: mia, otp: '000000' })).error)); ok('not signed in', (await as({ do: 'me' })).s === 401);
r = await as({ do: 'enter', email: mia, otp: '123 456', key: K('e') }, one); ok('sign up carries the earlier time over', r.isNew && r.days === 1 && r.best === 8000 && r.points === 99, r); ok('cookie is locked down', /HttpOnly; Secure; SameSite=Strict/.test(one.full) && !('cookie' in r));
for (const [t, why] of [['x', 'short'], ['a'.repeat(15), 'long'], ['<b>hi</b>', 'markup'], ['sh1t', 'rude']]) ok('name refused: ' + why, (await as({ do: 'name', name: t }, one)).s === 400);
ok('name', (await as({ do: 'name', name: '  Mia  Q ' }, one)).name === 'Mia Q'); r = await get('day=' + d3 + '&span=all'); ok('overall ranks by points, no email shown', r.rows.some(x => x.name === 'Mia Q' && x.points === 99) && !JSON.stringify(r).includes('example'), r);
const hand = async (list, jar = {}) => { const r = await b.POST(new Request('http://x/api/board', { method: 'POST', headers: { 'x-forwarded-for': ip, cookie: jar.c || '' }, body: JSON.stringify({ do: 'solve', key: K('f'), list }) })); return { s: r.status, ...await r.json() }; }, run = (s, extra = []) => lg(s, 4000, extra);
ok('levels need an account', (await hand([{ i: 0, ms: 5000, log: run('1302') }])).s === 401);
r = await hand([{ i: 0, ms: 5000, log: run('1302', [[10, 'h'], [20, 'p', 0]]) }, { i: 99, ms: 5000, log: run('1302') }, { i: 1, ms: 5000, log: run('1302') }, { i: 5000, ms: 5000, log: run('1302') }], one); ok('good levels count, wrong ones do not', r.counted === 2 && r.levels === 2 && r.points === 99 + 15 + 31, r);
for (const x of [run('1302'), run('1302', [[10, 'h']])]) r = await hand([{ i: 0, ms: 4000, log: x }], one); ok('only the first solve counts', r.levels === 2 && r.points === 99 + 15 + 31, r);
{
  const jar = {}; await as({ do: 'enter', email: 'moved@example.com', otp: '123456' }, jar); const go = async (i, s) => hand([{ i, ms: 4000, log: lg(s, 4000) }], jar);
  ok('a solve of the board a level had before counts', (await go(5, '2031')).counted === 1); ok('but only where the board changed', (await go(6, '2031')).counted === 0); ok('also when it had another size', (await go(7, '41302')).counted === 1); ok('and not twice', (await go(5, '1302')).counted === 0);
  await as({ do: 'delete' }, jar);
  const run = lg(wide, 12000), short = [...run]; short[5] = [short[5][0], 'p', 5 * 11 + 9]; ok('an 11 by 11 board is read right', judge(wide, 12000, run, Infinity).misses === 0); let why = ''; try { judge(wide, 12000, short, Infinity); } catch (e) { why = e.message; } ok('its last column too', why === 'not solved', why);
}
{ // the price of help since 1.12.0
  const { levelPoints, penalty } = await import('../../game/points.js'), p = (misses, hints, finds, i = 0) => levelPoints(i, { misses, hints, finds });
  ok('a hint halves, the 8-ball leaves a quarter', p(0, 0, 0) === 30 && p(0, 1, 0) === 15 && p(0, 2, 0) === 8 && p(0, 0, 1) === 8 && p(0, 0, 0, 200) === 34 && p(0, 1, 0, 200) === 17);
  ok('wrong guesses cost what they did', p(1, 0, 0) === 23 && p(2, 0, 0) === 15 && p(6, 0, 0) === 3); ok('a tenth is always left', p(9, 9, 3) === 3);
  ok('dailies charge more from December 26', penalty('2026-12-25', { misses: 1, hints: 1, finds: 1 }) === 60000 && penalty('2026-12-26', { misses: 1, hints: 1, finds: 1 }) === 380000);
  const jar = {}; await as({ do: 'enter', email: 'help@example.com', otp: '123456' }, jar); const log = run('1302', [[10, 'h']]);
  ok('a level finished under the new prices pays them', (await hand([{ i: 0, ms: 4000, log, rule: 2 }], jar)).points === 15); const old = await hand([{ i: 2, ms: 4000, log }], jar); ok('one that waited since before keeps its points', old.points === 15 + 23, old);
  await sql`insert into players (pid, name) values ('helped', 'Helped')`; for (const d of ['2027-03-01', '2026-01-06']) await sql`insert into scores (pid, day, ms, misses, hints, finds, total, at) values ('helped', ${d}::date, 1000, 1, 1, 1, 9000, now())`;
  ok('the list adds up what help cost, by the day', (await get('day=2027-03-01')).rows[0].helps === 19 && (await get('day=2026-01-06')).rows[0].helps === 3); await sql`delete from scores where pid = 'helped'`; await sql`delete from players where pid = 'helped'`;
  await as({ do: 'delete' }, jar);
}
ok('too many at once refused', (await hand(Array(41).fill({ i: 0, ms: 4000, log: run('1302') }), one)).s === 400);
// cheats found on 2026-12-23
const many = async (jar, from, n) => hand(Array.from({ length: n }, (_, k) => ({ i: from + k, ms: 4000, log: run('1302') })), jar), cheat = {}; await as({ do: 'enter', email: 'cheat@example.com', otp: '123456' }, cheat);
r = await hand([{ i: 900, ms: 4000, log: run('1302') }], cheat); ok('far levels cannot come first, and wait', r.counted === 0 && r.points === 0 && r.later[0] === 900, r);
r = await hand([{ i: 0, ms: 4000, log: run('1302', Array.from({ length: 12 }, (_, i) => [i, 'p', 0])) }], cheat); ok('guessing through is worth almost nothing', r.points === 3, r);
r = await hand([{ i: 1, ms: 4000, log: run('1302').map(e => [4000, 'p', e[2]]) }, { i: 2, ms: 60000, log: run('1302') }, { i: 3, ms: 1e15, log: run('1302').map(e => [e[0] + 1e15 - 4000, 'p', e[2]]) }], cheat); ok('made-up timing refused, a huge clock harms nobody', r.s === 200 && r.counted === 1, r);
const was = ip; r = await Promise.all(Array.from({ length: 12 }, (_, i) => { ip = '7.7.7.' + i; return many(cheat, 10 + i * 20, 20); })); ip = '7.7.8.1'; const more = await many(cheat, 250, 40), had = (await sql`select levels from players p join accounts a using (pid) where a.email = 'cheat@example.com'`)[0].levels; ok('the daily limit holds against many requests at once', more.s === 200 && more.later.length === 32 && had === 250, [more, had]);
await as({ do: 'delete' }, cheat); await as({ do: 'enter', email: 'cheat@example.com', otp: '123456' }, cheat); ok('and against a new account', (await many(cheat, 0, 40)).s === 429); ip = was;
const api = async (o, jar) => { const r = await b.POST(new Request('http://x/api/board', { method: 'POST', headers: { 'x-forwarded-for': '7.7.9.1', cookie: jar?.c || '' }, body: JSON.stringify(o) })); return { s: r.status, ...await r.json() }; }, fast = lg(s3, 6000);
await api({ do: 'start', day: d3 }, cheat); T += 200000; r = await api({ do: 'finish', day: d3, ms: 6000, ago: 0, log: fast }, cheat); ok('studying with the clock stopped counts', r.me.total === 6000 + 200000 - 6000 - 10000, r);
await as({ do: 'delete' }, cheat); await as({ do: 'enter', email: 'cheat@example.com', otp: '123456' }, cheat); await api({ do: 'start', day: d3 }, cheat); T += 7000; ok('a new account is not a second go', (await api({ do: 'finish', day: d3, ms: 6000, log: fast }, cheat)).error === 'already played');
await api({ do: 'start', day: d3, key: K('d') }); T += 7000; await api({ do: 'finish', day: d3, key: K('d'), ms: 6000, log: fast }); r = await as({ do: 'enter', email: 'cheat@example.com', otp: '123456', key: K('d') }, cheat); ok('nor is a signed-out one', r.days === 0, r);
const sly = {}; await as({ do: 'enter', email: 'sly@example.com', otp: '123456' }, sly); await api({ do: 'start', day: d3 }, sly); T += 600000; await api({ do: 'start', day: d3, key: K('9') }); T += 7000; await api({ do: 'finish', day: d3, key: K('9'), ms: 6000, log: fast }); r = await as({ do: 'enter', email: 'sly@example.com', otp: '123456', key: K('9') }, sly); ok('rehearsing signed out runs from the first start', r.best === 306000, r);
await api({ do: 'start', day: d3, key: K('8') }); T += 400000; r = await api({ do: 'finish', day: d3, key: K('8'), ms: 8000, ago: 390000, log: g3 }); ok('waiting for a connection costs nothing', r.me.total === 8000, r);
await api({ do: 'start', day: d3, key: K('7') }); T += 4000000; r = await api({ do: 'finish', day: d3, key: K('7'), ms: 8000, ago: 0, log: g3 }); ok('a long break costs 5 minutes at most', r.me.total === 308000, r); T -= 5231000;
await api({ do: 'leave', key: K('6') }, sly); ok('erasing in an old tab leaves the account alone', (await as({ do: 'me' }, sly)).ok); ok('leave needs its own key', (await api({ do: 'leave' }, sly)).s === 400);
for (const t of ['Mia Q', 'mia q', 'Mia-Q', 'MiaQ', 'Mía Q', 'M1a Q', 'M\u0456a', 'a\u3164b', 's h i t', 'Admin', 'Pepper Doku']) ok('name refused: ' + t, (await as({ do: 'name', name: t }, sly)).s === 400); for (const t of ['Zoë', 'J. R. Smith', 'Чиж', '小猫', 'Mr. T']) ok('name fine: ' + t, (await as({ do: 'name', name: t }, sly)).ok); await as({ do: 'delete' }, sly); await as({ do: 'delete' }, cheat);
// found in review
{ const rex = {}, ida = {}; ip = '8.8.1.1'; await as({ do: 'enter', email: 'rex@example.com', otp: '123456' }, rex); await many(rex, 2, 30); for (let i = 0; i < 12; i++) r = await many(rex, 2, 30); ok('sending the same levels again is free and adds nothing', r.counted === 0 && r.levels === 30 && !r.later.length, r); r = await many(rex, 32, 40); ok('so new ones still count', r.counted === 40 && r.levels === 70, r);
  await Promise.all(Array.from({ length: 10 }, () => many(rex, 72, 40))); T += 61000; r = await many(rex, 112, 40); ok('also when the copies arrive together', r.counted === 40, r); T -= 61000;
  await as({ do: 'enter', email: 'ida@example.com', otp: '123456' }, ida); await api({ do: 'start', day: d3 }, ida); T += 1000; await api({ do: 'start', day: d3, key: K('5') }); T += 398000; await api({ do: 'finish', day: d3, key: K('5'), ms: 8000, ago: 390000, log: g3 }); r = await as({ do: 'enter', email: 'ida@example.com', otp: '123456', key: K('5') }, ida); ok('signing in later does not charge for the wait', r.best === 8000, r); T -= 399000;
  await db.exec('alter function forget_user(uuid) rename to forget_user_off'); const n0 = (await sql`select count(*)::int as c from hits where slot = 0`)[0].c; ok('a failed deletion says so', (await as({ do: 'delete' }, ida)).s === 503); ok('and leaves today open', (await sql`select count(*)::int as c from hits where slot = 0`)[0].c === n0); await db.exec('alter function forget_user_off(uuid) rename to forget_user');
  await as({ do: 'delete' }, rex); await as({ do: 'delete' }, ida); ip = was; }
ok('first save', (await as({ do: 'sync', rev: 0, save: { lvl: 7 } }, one)).rev === 1);
r = await as({ do: 'enter', email: mia, otp: '123456' }, two); ok('second phone gets the save', !r.isNew && r.save.lvl === 7 && r.name === 'Mia Q', r);
await as({ do: 'sync', rev: 1, save: { lvl: 9 } }, two); r = await as({ do: 'sync', rev: 1, save: { lvl: 8 } }, one); ok('an older phone cannot overwrite', r.ok === false && r.save.lvl === 9 && r.rev === 2, r); ok('me skips an unchanged save', !('save' in await as({ do: 'me', rev: 2 }, one)));
ok('other sites are refused', (await as({ do: 'me' }, one, { origin: 'https://evil.example', host: 'x' })).s === 403); ok('made-up cookie is nobody', (await as({ do: 'me' }, { c: 'pd=' + 'a'.repeat(64) })).s === 401);
await as({ do: 'out' }, two); ok('sign out', (await as({ do: 'me' }, two)).s === 401 && (await as({ do: 'me' }, one)).ok);
down = true; ok('mail trouble is explained', (await as({ do: 'code', email: 'a@example.com' })).s === 502); down = false;
await as({ do: 'delete' }, one); ok('deleting removes everything', (await sql`select 1 from accounts union all select 1 from sessions union all select 1 from neon_auth."user" union all select 1 from players where name = 'Mia Q'`).length === 0 && (await as({ do: 'me' }, one)).s === 401);
// the sign-in email, handed over by Neon Auth with a signature
{
  const pair = generateKeyPairSync('ed25519'), other = generateKeyPairSync('ed25519'), jwk = { ...pair.publicKey.export({ format: 'jwk' }), kid: 'k1' }, out = []; let broken = false; const b64 = t => Buffer.from(t).toString('base64url');
  const m = mailer({ sql, now: () => T, daily: 3, site: 'https://x.test', keys: async k => k === 'k1' ? jwk : undefined, send: async (to, l, id) => { if (broken) throw new Error('mail 500'); out.push({ to, id, ...l }); } });
  const hand = async (data = {}, { key = pair.privateKey, at = T, kid = 'k1', swap, attempt = '1' } = {}) => { const raw = JSON.stringify({ event_id: 'e1', event_type: 'send.otp', user: { email: 'Cy@example.com' }, event_data: { otp_code: '042917', otp_type: 'sign-in', expires_at: new Date(T + 6e5).toISOString() }, ...data }), h = b64('{"alg":"EdDSA"}'); return (await m.POST(new Request('http://x/api/mail', { method: 'POST', body: swap ? raw.replace('042917', '111111') : raw, headers: { 'neon-better-auth-signature': `${h}..${sign(null, Buffer.from(`${h}.${b64(`${at}.${b64(raw)}`)}`), key).toString('base64url')}`, 'neon-better-auth-signature-kid': kid, 'neon-better-auth-timestamp': String(at), 'neon-better-auth-delivery-attempt': attempt } }))).status; };
  ok('unsigned, forged, changed and old hand-overs refused', (await m.POST(new Request('http://x', { method: 'POST', body: '{}' }))).status === 401 && await hand({}, { key: other.privateKey }) === 401 && await hand({}, { swap: true }) === 401 && await hand({}, { at: T - 4e5 }) === 401 && await hand({}, { kid: 'k2' }) === 401 && !out.length);
  ok('a signed code goes out', await hand() === 200 && out[0]?.to === 'cy@example.com' && out[0].subject.startsWith('042917') && out[0].html.includes('>042917<') && out[0].text.includes('042917') && /works for 10 minutes/.test(out[0].text), out);
  ok('other kinds are never sent', await hand({ event_data: { otp_code: '042917', otp_type: 'forget-password' } }) === 200 && out.length === 1);
  broken = true; const s = await hand(); ip = '7.7.7.7'; const a = await as({ do: 'code', email: 'cy@example.com' }), c = await as({ do: 'code', email: 'cy@example.com' }); ok('the sign-in screen hears that a code did not go out, once', s === 500 && a.s === 502 && /could not be sent/.test(a.error) && c.s === 200, [s, a, c]);
  broken = false; ok('a retry after trouble clears it', await hand({}, { attempt: '2' }) === 200 && out.length === 2 && (await as({ do: 'code', email: 'cy@example.com' })).s === 200);
  await hand(); ok('a daily cap covers codes asked for elsewhere', await hand() === 400 && out.length === 3, out.length);
}
ip = '5.5.5.5'; for (let i = 0; i < 6; i++) await as({ do: 'code', email: 'bo@example.com' }); ok('one address gets 5 codes an hour', sent.filter(x => x.startsWith('bo')).length === 5);
for (let i = 0; i < 12; i++) { ip = '6.6.6.' + i; r = await as({ do: 'code', email: `p${i}@example.com` }); } ok('a daily cap protects the mail account', r.s === 429 && /tomorrow/.test(r.error), r);
// Pepper cards: other players' books
{ const seed = '0123456789abcdef', book = async n => (await b.GET(new Request('http://x/api/board?book=' + encodeURIComponent(n), { headers: { 'x-forwarded-for': '7.7.9.2' } }))).json(), put = async save => sql`update accounts set save = ${JSON.stringify(save)}::jsonb where email = 'fan@example.com'`, count = o => Object.values(o).reduce((s, v) => s + v, 0);
  const fan = {}, before = ip; ip = '7.7.9.3'; await as({ do: 'enter', email: 'fan@example.com', otp: '123456' }, fan); await as({ do: 'name', name: 'Card Fan' }, fan); ip = before; await sql`update players set points = 40 where name = 'Card Fan'`;
  const stars = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [i, 3])), mine = bookOf({ seed, log: 'xxc' }), one = Object.keys(mine.own)[0];
  await put({ stars, cards: { seed, log: 'xxc', fav: one }, daily: {}, secret: 'hush' }); r = await book('Card Fan');
  ok('a card book opens by nickname, with nothing else in it', r.name === 'Card Fan' && JSON.stringify([r.own, r.shiny, r.fav]) === JSON.stringify([mine.own, mine.shiny, one]) && !/hush|example|seed|pid/.test(JSON.stringify(r)), r);
  ok('the favorite shows on the board', (await get('day=' + d3 + '&span=all')).rows.find(x => x.name === 'Card Fan').fav === one);
  await put({ stars, cards: { seed, log: 'x'.repeat(50), fav: 'throne*' } }); r = await book('Card Fan'); ok('chests without the treats for them do not count', count(r.own) + count(r.shiny) < 30, r);
  await put({ stars: Object.fromEntries(Array.from({ length: 15000 }, (_, i) => [i, 3])), cards: { seed, log: 'x'.repeat(3000) } }); r = await book('Card Fan'); ok('nor treats this server cannot have seen earned', count(r.own) + count(r.shiny) < 400, r);
  for (const cards of [null, 7, [], { seed: 'x', log: 'x' }, { seed, log: 5 }, { seed, log: 'qq??', fav: {} }, { seed, log: 'x', fav: { toString: null } }, { seed: { toString: null }, log: 'x', fav: 'roof' }]) { await put({ cards }); r = await book('Card Fan'); ok('a broken book is an empty one ' + JSON.stringify(cards), r.name === 'Card Fan' && (cards?.log === 'x' && cards.seed === seed || !count(r.own)) && !r.fav, r); ok('and the board still loads', !!(await get('day=' + d3 + '&span=all')).rows.length); }
  await put({ cards: { seed, log: 'm07', fav: 'roof' } }); ok('a favorite nobody could have paid for shows nowhere', !(await get('day=' + d3 + '&span=all')).rows.find(x => x.name === 'Card Fan').fav && !(await book('Card Fan')).fav);
  ok('nobody by that name', !!(await book('Nobody')).error); ok('junk name refused', !!(await book('x'.repeat(50))).error && !!(await book('')).error); }
ip = '3.3.3.3'; let last; for (let i = 0; i < 42; i++) last = await post({ do: 'start', key: K('c'), day: d2 }); ok('flood is slowed', last.s === 429);
// dailies dealt by the server
{ const D = '2027-01-10'; T = Date.parse(D + 'T10:00:00Z'); const L = board({ sql, days: async () => list, now: () => T, session: acc.session, since: '2027-01-01' }), P = K('9'), hour = 36e5;
  const say = async (o, key = P) => { const r = await L.POST(new Request('http://x/api/board', { method: 'POST', headers: { 'x-forwarded-for': '9.9.9.' + (T / 1000 % 250 | 0) }, body: JSON.stringify({ key, day: D, ...o }) })); return { s: r.status, ...await r.json() }; };
  ok('tomorrow stays secret', (await say({ do: 'deal', day: '2027-01-12' })).error === 'not today' && !(await sql`select 1 from dailies`).length); ok('older days come with the game', (await say({ do: 'deal', day: '2026-12-31' })).s === 400);
  const p = await say({ do: 'deal' }), s = solve(p.n, p.r), N = p.n; ok('dealt without its answer', p.ok && s.length === N && !JSON.stringify(p).includes(s), p); ok('the same board every time', (await say({ do: 'deal' })).r === p.r); ok('another player gets it turned', (await Promise.all([...'78'].map(c => say({ do: 'deal' }, K(c))))).some(q => q.r !== p.r));
  const spots = [...s].map((c, y) => y * N + +c), miss = +s[0] ? 0 : 1, path = [[900, 'p', miss], ...spots.map((c, i) => [2000 + 1500 * i + i * i * 90, 'p', c])], end = path.at(-1)[0];
  ok('a guess cannot be ahead of the clock', (await say({ do: 'move', from: 0, moves: [[60000, 'h']] })).error === 'clock'); T += 1000; let r = await say({ do: 'move', from: 0, moves: path.slice(0, 1) }); ok('a guess is heard', r.have === 1, r);
  ok('and cannot be changed', (await say({ do: 'move', from: 0, moves: [[900, 'p', spots[0]]] })).error === 'changed'); ok('a gap asks for the rest', (await say({ do: 'move', from: 5, moves: [[950, 'h']] })).have === 1); ok('another phone goes on from it', JSON.stringify((await say({ do: 'deal' })).trail) === JSON.stringify(path.slice(0, 1)));
  for (let i = 1; i < path.length - 1; i++) { T += path[i][0] - path[i - 1][0]; await say({ do: 'move', from: i, moves: [path[i]] }); } T += end - path.at(-2)[0] + 300;
  ok('leaving out a wrong guess is refused', (await say({ do: 'finish', ms: end, log: path.slice(1) })).error === 'changed'); r = await say({ do: 'finish', ms: end, log: path }); ok('a fair run counts', r.me?.total === end + 20000 && !r.me.held, r);
  T += 1000; r = await say({ do: 'finish', ms: end, log: path }); ok('sending it twice is fine', r.me.total === end + 20000, r);
  const other = async (key, wait, make, tell = true) => { const q = await say({ do: 'deal' }, key), a = solve(q.n, q.r), log = make([...a].map((c, y) => y * N + +c)); T += wait; if (tell) await say({ do: 'move', from: 0, moves: log.slice(0, -1) }, key); return say({ do: 'finish', ms: log.at(-1)[0], ago: 1e9, log }, key); };
  const human = c => c.map((x, i) => [2000 + 1500 * i + i * i * 90, 'p', x]);
  r = await other(K('6'), 100000, human); ok('time spent solving elsewhere counts, whatever the phone says', r.me.total === 100000 - 5000, r);
  r = await other(K('5'), 30000, human, false); ok('a run nobody saw is held back', r.me.held, r); if (N > 5) { r = await other(K('4'), 40000, c => c.map((x, i) => [3000 * (i + 1), 'p', x])); ok('a ticking script is held back', r.me.held, r); }
  await sql`update players set name = 'Held' where pid in (select pid from scores where odd is not null)`; await sql`update players set name = 'Fair' where pid in (select pid from scores where odd is null and day = ${D}::date)`; const see = async q => (await L.GET(new Request('http://x/api/board?day=' + D + q))).json(); r = await see(''); ok('held times are hidden from the others', r.rows.length === 2 && r.rows.every(x => x.name === 'Fair'), r); ok('and earn nothing', !(await sql`select 1 from players where name = 'Held' and points > 0`).length);
  { const jar = {}, email = 'swap@example.com', key = K('2'), ask = async o => { const r = await L.POST(new Request('http://x/api/board', { method: 'POST', headers: { 'x-forwarded-for': '9.9.8.1', cookie: jar.c }, body: JSON.stringify({ day: D, ...o }) })); return r.json(); };
    const was = ip; ip = '9.9.8.2'; await as({ do: 'enter', email, otp: '123456' }, jar); const q = await ask({ do: 'deal' }), a = solve(q.n, q.r); T += 1000; await ask({ do: 'move', from: 0, moves: [[900, 'p', +a[0] ? 0 : 1]] });
    r = await other(key, 40000, human); ok('a guest run on its own counts', !!r.me && !r.me.held, r); await as({ do: 'enter', email, otp: '123456', key }, jar); ok('but cannot replace guesses the account already made', !(await sql`select 1 from scores s join accounts a using (pid) where a.email = ${email}`).length);
    const fresh = K('1'), jar2 = {}; await other(fresh, 40000, human); await as({ do: 'enter', email: 'new@example.com', otp: '123456', key: fresh }, jar2); ok('a guest who signs up keeps the time', (await sql`select 1 from scores s join accounts a using (pid) where a.email = 'new@example.com'`).length === 1); ip = was; }
  T += 3 * 24 * hour; const old = await say({ do: 'deal' }, K('3')); ok('a missed day can still be played, off the board', old.ok && (await say({ do: 'finish', ms: 1e4, log: [] }, K('3'))).s === 400);
}
ok('odd: fast', oddity({ sol: '13024', ms: 4500, log: [[4500, 'p', 1]], total: 4500, seen: 1 }) === 'fast'); ok('odd: far ahead of everyone', oddity({ sol: '1302', ms: 9000, log: [[1000, 'p', 1], [5000, 'p', 7], [6000, 'p', 8], [9000, 'p', 14]], total: 9000, seen: 4, others: Array(10).fill(60000) }) === 'ahead');
console.log(bad ? 'FAILED ' + bad : 'server: all passed'); process.exit(bad ? 1 : 0);
