// The real server code on an in-memory Postgres, for browser tests. stand.mjs starts it beside the built game and hands the calls on. Port 8124, or PORT.
// The sign-in code is always 123456. SINCE=2026-01-05 deals the dailies, WATCHED=2026-01-05 counts only levels it saw opened, DUEL=1 has 1v1.
// OLD=folder of an earlier commit (site/ and game/, with site/node_modules) has that server's code on the same database: POST /api/server with "old" or "new" says which one answers. POST /api/clock with a number of milliseconds moves the servers' clock.
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
const S = new URL('../../site/', import.meta.url),
  G = new URL('../../game/', import.meta.url);
const { PGlite } = await import(new URL('node_modules/@electric-sql/pglite/dist/index.js', S));
const { gameApi: board } = await import(new URL('server/game-api.js', S));
const { accountApi: accounts } = await import(new URL('server/account/account-api.js', S));
const db = new PGlite();
await db.exec('create schema neon_auth; create table neon_auth."user" (id uuid primary key)');
await db.exec(readFileSync(new URL('server/schema.sql', S), 'utf8'));
const sql = async (s, ...v) =>
  (
    await db.query(
      s.reduce((a, t, i) => a + '$' + i + t),
      v,
    )
  ).rows;
const { LIST } = await import(new URL('rules/piece-catalog.js', G));
let ahead = 0;
const now = () => Date.now() + ahead;
const L = JSON.parse(readFileSync(new URL('data/levels.json', G))),
  days = L.daily.map(d => String(d.s)),
  levels = L.journey.map(l => String(l.s)),
  ids = {};
for (let k = 0; existsSync(new URL(`data/levels/${k}.json`, G)); k++)
  for (const v of JSON.parse(readFileSync(new URL(`data/levels/${k}.json`, G)))) {
    const n = Math.floor(Math.sqrt(v.length));
    levels.push(v.slice(n * n));
  }
const auth = async (path, x) => {
  if (path.startsWith('/email-otp')) return { ok: true };
  if (x.otp !== '123456') return { ok: false, status: 400, code: 'INVALID_OTP' };
  ids[x.email] ??= crypto.randomUUID();
  await sql`insert into neon_auth."user" values (${ids[x.email]}::uuid) on conflict do nothing`;
  return { ok: true, status: 200, data: { user: { id: ids[x.email] } } };
};
const both = (accounts, board) => {
    const account = accounts({ sql, auth, now, daily: 500, list: LIST });
    return {
      account,
      scores: board({
        sql,
        now,
        list: LIST,
        duels: !!process.env.DUEL,
        days: async () => days,
        levels: async () => levels,
        depths: L.journey.map(l => l.d),
        session: account.session,
        since: process.env.SINCE,
        watched: process.env.WATCHED,
      }),
    };
  },
  news = both(accounts, board);
let n = 0,
  on = news;
/** One of the two APIs from another checkout. Before the server was cut into folders they had other names. */
const fromOld = async (path, name, before, nameBefore) => {
  const root = new URL(`file://${process.env.OLD}/site/server/`),
    isNew = existsSync(new URL(path, root));
  return (await import(new URL(isNew ? path : before, root)))[isNew ? name : nameBefore];
};
const O = process.env.OLD,
  olds =
    O &&
    both(
      await fromOld('account/account-api.js', 'accountApi', 'account.js', 'accounts'),
      await fromOld('game-api.js', 'gameApi', 'board.js', 'board'),
    );
createServer(async (q, r) => {
  let t = '';
  for await (const c of q) t += c;
  if (q.url === '/api/seed') {
    let rows = [];
    for (const s of JSON.parse(t)) rows = (await db.query(s)).rows;
    r.writeHead(200);
    return r.end(JSON.stringify(rows));
  }
  /* SQL from a test, to set a scene */ if (q.url === '/api/clock') {
    ahead = +t || 0;
    return r.end('{}');
  }
  if (q.url === '/api/server') {
    on = (t === 'old' && olds) || news;
    return r.end('{}');
  }
  const h = new Headers(q.headers);
  h.set('x-forwarded-for', '1.1.1.' + (n++ % 200));
  h.delete('origin');
  const o = await (q.url.startsWith('/api/account') ? on.account : on.scores)[q.method](
    new Request('http://x' + q.url, { method: q.method, headers: h, body: q.method === 'POST' ? t : undefined }),
  );
  const c = o.headers.get('set-cookie');
  r.writeHead(o.status, { 'Content-Type': 'application/json', ...(c && { 'Set-Cookie': c }) });
  r.end(await o.text());
}).listen(+process.env.PORT || 8124);
