// Accounts, leaderboards, friends, reports, the review page and Game Center: the game's real modules in Node, each device in a thread of its own,
// against the real server code on an in-memory Postgres. Run: node tests/state/people.mjs. PORT picks the port. The sign-in code is always 123456; nothing leaves this machine and no email is sent.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { existsSync, readFileSync } from 'node:fs';
const S = new URL('../../site/', import.meta.url),
  G = new URL('../../game/', import.meta.url),
  PORT = +process.env.PORT || 0; // 0: any that is free
// Every clock in here starts at the same moment, on whatever day this runs: the devices', the servers' and the database's (it asks this process for the time).
// At that moment an account still gets its ten free packs, see freePacks in packs.js, and midnight is far away.
const START = Date.parse('2026-12-16T12:00:00Z'),
  clockShift = isMainThread ? START - Date.now() : workerData.clockShift;
{
  const RealDate = Date;
  globalThis.Date = class Date extends RealDate {
    constructor(...a) {
      if (a.length) super(...a);
      else super(RealDate.now() + clockShift);
    }
    static now() {
      return RealDate.now() + clockShift;
    }
  };
}

/* ================= a device ================= */
if (!isMainThread) {
  const { app, metas, disk = {}, hash = '', age, cookie = '' } = workerData,
    w = globalThis;
  let jar = cookie,
    skew = 0;
  const RealDate = Date,
    wait = setTimeout;
  w.Date = class extends RealDate {
    constructor(...a) {
      a.length ? super(...a) : super(RealDate.now() + skew);
    }
    static now() {
      return RealDate.now() + skew;
    }
  };
  w.setTimeout = (f, ms, ...a) => wait(f, ms === 14000 ? 500 : ms === 5000 ? 200 : ms, ...a); // the long waits, made short
  const target = () => {
      const l = {};
      return { addEventListener: (n, f) => (l[n] ??= []).push(f), fire: n => l[n]?.forEach(f => f({})) };
    },
    win = target(),
    doc = target();
  const store = new Map(Object.entries(disk));
  w.localStorage = {
    getItem: k => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, String(v));
    },
    removeItem: k => {
      store.delete(k);
    },
  };
  Object.defineProperty(w, 'navigator', { value: { onLine: true }, configurable: true });
  w.window = w;
  w.addEventListener = win.addEventListener;
  w.removeEventListener = () => {};
  w.location = { hash, href: 'http://localhost/', pathname: '/', search: '', origin: 'http://localhost' };
  w.history = {
    state: null,
    replaceState: () => {
      w.location.hash = '';
    },
  };
  w.document = {
    hidden: false,
    baseURI: 'http://localhost/',
    addEventListener: doc.addEventListener,
    querySelector: q => {
      const k = /name="([^"]+)"/.exec(q)?.[1];
      return k in metas ? { content: metas[k] } : null;
    },
  };
  const keys = new Map(),
    calls = [];
  if (app)
    w.Capacitor = {
      Plugins: {
        Preferences: { get: async () => ({ value: null }), set: async () => {} },
        Pepper: {
          keychainGet: async ({ key }) => ({ value: keys.get(key) ?? null }),
          keychainSet: async ({ key, value }) => {
            keys.set(key, value);
          },
          keychainRemove: async ({ key }) => {
            keys.delete(key);
          },
        },
        Age: {
          range: () =>
            age
              ? new Promise(r => {
                  w.tellAge = () => r(age);
                  if (!age.hand) wait(r, age.ms || 0, age);
                })
              : new Promise(() => {}),
        },
        GameCenter: {
          addListener: () => {},
          signIn: async ({ ask }) => {
            calls.push(['signIn', ask]);
            return { signedIn: true, player: 'gc1' };
          },
          unlock: async o => {
            calls.push(['unlock', o.ids]);
          },
          submit: async o => {
            calls.push(['submit', o.board, o.score]);
          },
          open: async () => {
            calls.push(['open']);
          },
        },
      },
    };
  let net = { mode: 'ok' };
  const real = fetch,
    sent = [];
  let underway = 0; // requests without an answer yet
  w.net = (mode, only, ms) => {
    net = { mode, only: only && new RegExp(only), ms };
  };
  w.fetch = async (url, o = {}) => {
    const path = String(url);
    if (!path.includes('api/')) return new Response(readFileSync(new URL(path, G)));
    const mode = !net.only || net.only.test(`${path} ${o.body || ''}`) ? net.mode : 'ok',
      what = JSON.parse(o.body || '{}').do || path.replace(/^.*\?/, '');
    sent.push(what);
    if (mode === 'off') throw new TypeError('Failed to fetch');
    if (mode === 'hang') return new Promise((_, no) => o.signal.addEventListener('abort', () => no(o.signal.reason)));
    if (mode === 'html') return new Response('<html>Welcome to the hotel</html>', { status: 200 });
    if (mode === '400') return new Response('{"error":"What?"}', { status: 400 });
    if (mode === '503') return new Response('{"error":"Pepper’s server is napping. Try again soon."}', { status: 503 });
    underway++;
    const r = await real(`http://localhost:${workerData.port}/${path.replace(/^https?:\/\/[^/]+\//, '')}`, {
        ...o,
        credentials: undefined,
        headers: { ...o.headers, ...(app ? { origin: 'capacitor://localhost' } : jar && { cookie: jar }) },
      }).finally(() => underway--),
      c = r.headers.get('set-cookie');
    if (c && !app) jar = c.split(';')[0];
    if (mode === 'late') await new Promise(f => wait(f, net.ms || 150));
    if (mode === 'lost') throw new TypeError('Failed to fetch');
    return r;
  };
  if (workerData.stand) {
    const { registerHooks } = await import('node:module');
    registerHooks({
      resolve: (s, c, next) =>
        s === './state/game.js'
          ? { url: 'data:text/javascript,' + encodeURIComponent(workerData.stand), shortCircuit: true }
          : next(s, c),
    });
  }
  const { E } = workerData.stand
    ? await import('data:text/javascript,' + encodeURIComponent(workerData.stand))
    : await import(new URL('state/game.js', G));
  const heard = [];
  for (const n of ['people', 'lapsed', 'toast', 'invite', 'center', 'tools']) E.on(n, d => heard.push([n, d]));
  const { people } = await import(new URL('state/account/account.js', G)),
    { news } = await import(new URL('state/account/friend-news.js', G)),
    { center } = await import(new URL('state/game-center.js', G)),
    { purseOf } = await import(new URL('state/collection/saved-purse.js', G)),
    { LIST } = await import(new URL('rules/piece-catalog.js', G));
  const loaded = performance.now();
  E.link?.({ people, cards: null });
  Object.assign(w, {
    E,
    GAME_FOLDER: G.href,
    people,
    news,
    center,
    heard,
    sent,
    calls,
    keys,
    store,
    pause: ms => new Promise(r => wait(r, ms)),
    /** Waits until the game has asked for news by itself, which it does a second and a half after it started, and is quiet. */
    settled: async () => {
      while (performance.now() - loaded < 2000) await new Promise(r => wait(r, 50));
      for (let quiet = 0; quiet < 6; quiet = underway ? 0 : quiet + 1) await new Promise(r => wait(r, 50));
    },
    skip: ms => {
      skew += ms;
    },
    fire: (n, on = win) => on.fire(n),
    docFire: n => doc.fire(n),
    treats: () => purseOf(E.S, LIST).treats,
    cookie: v => {
      if (v !== undefined) jar = v;
      return jar;
    },
  });
  /** What went wrong, as plain data. */
  w.fails = async f => {
    try {
      await f();
      return null;
    } catch (e) {
      return { message: e.message, no: e.no, told: e.told, status: e.status, young: e.young };
    }
  };
  parentPort.on('message', async ({ id, code, args }) => {
    let out, bad;
    try {
      out = await (0, eval)(`(${code})`)(...args);
    } catch (e) {
      bad = `${e.message}\n${e.stack}`;
    }
    parentPort.postMessage({ id, out: out === undefined ? null : JSON.parse(JSON.stringify(out)), bad });
  });
  parentPort.postMessage({ ready: true });
} else {
  /* ================= the server ================= */
  const { createServer } = await import('node:http');
  const { PGlite } = await import(new URL('node_modules/@electric-sql/pglite/dist/index.js', S));
  const { gameApi: board } = await import(new URL('server/game-api.js', S));
  const { accountApi: accounts } = await import(new URL('server/account/account-api.js', S));
  const { solve } = await import(new URL('rules/board-solver.js', G));
  const { LIST } = await import(new URL('rules/piece-catalog.js', G));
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
  const L = JSON.parse(readFileSync(new URL('data/levels.json', G))),
    levels = L.journey.map(l => String(l.s)),
    ids = {},
    mails = [],
    old = new Set();
  let ahead = 0,
    visits = 0;
  const now = () => Date.now() + ahead;
  const auth = async (path, x) => {
    if (path.startsWith('/email-otp')) {
      mails.push(x.email);
      old.delete(x.email);
      return { ok: true };
    }
    if (x.otp !== '123456') return { ok: false, status: 400, code: 'INVALID_OTP' };
    if (old.has(x.email)) return { ok: false, status: 400, code: 'OTP_EXPIRED' };
    ids[x.email] ??= crypto.randomUUID();
    await sql`insert into neon_auth."user" values (${ids[x.email]}::uuid) on conflict do nothing`;
    return { ok: true, status: 200, data: { user: { id: ids[x.email] } } };
  };
  const account = accounts({
      sql,
      auth,
      daily: 5000,
      now,
      list: LIST,
      person: async req => {
        tickets.push(req.headers.get('x-ticket'));
        return true;
      },
    }),
    scores = board({
      sql,
      now,
      list: LIST,
      days: async () => L.daily.map(d => String(d.s)),
      levels: async () => levels,
      depths: L.journey.map(l => l.d),
      session: account.session,
      since: '2026-01-05',
    }),
    tickets = [];
  const server = createServer(async (q, r) => {
    let t = '';
    for await (const c of q) t += c;
    const h = new Headers(q.headers);
    h.set('x-forwarded-for', `1.${(visits >> 8) & 255}.1.${visits++ & 255}`);
    if (h.get('origin') !== 'capacitor://localhost') h.delete('origin');
    const o = await (q.url.startsWith('/api/account') ? account : scores)[q.method](
        new Request('http://x' + q.url, { method: q.method, headers: h, body: q.method === 'POST' ? t : undefined }),
      ),
      c = o.headers.get('set-cookie');
    r.writeHead(o.status, { 'Content-Type': 'application/json', ...(c && { 'Set-Cookie': c }) });
    r.end(await o.text());
  });
  await new Promise((r, no) => server.on('error', no).listen(PORT, '127.0.0.1', r));
  const { port } = server.address();

  /* ================= devices ================= */
  // Only while there is no engine.js yet: the least of it that the other modules ask for.
  const STAND =
    existsSync(new URL('state/game.js', G)) && !process.env.STAND
      ? ''
      : `
const fresh = () => ({ seen: '', age: { ok: false, under: 0 }, join: { lvl: false, rare: 0, day: '' }, lvl: 0, stars: {}, best: {}, daily: {}, endless: { n: 8, tier: 2, won: 0 }, rush: { best: 0, runs: 0 }, rushed: 0, fast: {}, cards: { seed: '', from: -1, keys: '', log: '', fav: '', at: 0 }, set: { center: { on: false, who: '', done: [], points: 0, rush: 0 } }, naps: 0, hints: 5, finds: 5, cur: {}, late: {}, dealt: {}, me: { key: '', name: '' }, post: {}, wins: {}, first: {}, parked: {}, held: {}, blocked: [], acct: { on: false, email: '', rev: 0, dirty: false, points: 0, levels: 0, rank: 0, days: 0, best: 0, asks: 0, pals: -1, near: false, how: { perfect: 0, one: 0, more: 0 }, had: -1, hadF: -1, sent: {} } });
let S = fresh(); try { S = { ...S, ...JSON.parse(localStorage.getItem('pepperdoku1')) }; } catch { } const L = {};
export const E = globalThis.standE ??= { G: null, R: null, VERSION: '2.0.0', get S() { return S; }, on(n, f) { (L[n] ??= []).push(f); return () => { L[n] = L[n].filter(x => x !== f); }; }, emit(n, d) { L[n]?.forEach(f => f(d)); }, link() { }, fresh,
  save() { E.saveNow(); }, saveNow() { localStorage.setItem('pepperdoku1', JSON.stringify(S)); E.emit('saved'); return true; }, dayKey: (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'),
  reset(who) { const { seen, age, join, set, blocked, cur, parked, held, wins } = S; S = fresh(); Object.assign(S, { seen, age, join: { ...join, lvl: true }, set, blocked, parked: who ? { ...parked, [who]: cur } : parked, held: who && Object.keys(wins).length ? { ...held, [who]: wins } : held }); E.saveNow(); },
  unpark(who) { if (S.parked[who]) { S.cur = { ...S.cur, ...S.parked[who] }; delete S.parked[who]; } if (S.held[who]) { S.wins = { ...S.wins, ...S.held[who] }; delete S.held[who]; } } };`;
  const metas = { 'pd-api': 'api/board', 'pd-dealt': '2026-01-05', 'pd-watched': '9999-12-31' },
    all = [];
  let fails = 0,
    count = 0;
  const ok = (name, yes, more) => {
    count++;
    if (!yes) fails++;
    console.log(yes ? 'ok  ' : 'FAIL', name, yes || more === undefined ? '' : JSON.stringify(more));
  };
  const ONLINE = /^That did not go through\./;
  /** A new device. Its run(fn, ...args) runs a function in there, with E, people, center, net(mode, only) and the rest as globals. */
  async function device(o = {}) {
    const w = new Worker(new URL(import.meta.url), {
        workerData: {
          port,
          clockShift,
          stand: STAND,
          ...o,
          metas: {
            ...metas,
            ...(o.app && { 'pd-app': '1', 'pd-api': 'https://pepperdoku.test/api/board' }),
            ...o.metas,
          },
        },
      }),
      wait = new Map();
    let n = 0;
    all.push(w);
    await new Promise((r, no) => {
      w.on('error', e => {
        no(e);
        fails++;
        console.log('FAIL a device broke:', e.stack);
      });
      w.on('message', m => {
        if (m.ready) return r();
        const p = wait.get(m.id);
        wait.delete(m.id);
        m.bad ? p[1](new Error(m.bad)) : p[0](m.out);
      });
    });
    return {
      run: (f, ...args) =>
        new Promise((yes, no) => {
          wait.set(++n, [yes, no]);
          w.postMessage({ id: n, code: f.toString(), args });
        }),
      stop: () => w.terminate(),
    };
  }
  const old18 = d => d.run(() => people.age(2000, 5));
  const signUp = async (d, name) => {
    await old18(d);
    return d.run(
      async name => {
        await people.sendCode(name + '@example.com');
        const r = await people.enterCode('123456');
        if (r.isNew) await people.setName(name);
        return r;
      },
      name.replaceAll(' ', ''),
    );
  };
  const adult = async (name, o) => {
    const d = await device(o),
      r = await signUp(d, name);
    return Object.assign(d, { r });
  };
  const steady = async f => {
    for (let i = 0; i < 60; i++) {
      const v = await f();
      if (v) return v;
      await new Promise(r => setTimeout(r, 50));
    }
    return null;
  };
  const log = (n, s, slow = 2000) =>
    Array.from({ length: n }, (_, y) => [1000 + y * slow + (y % 3) * 700, 'p', y * n + +s[y]]);

  try {
    /* ---------- the age question ---------- */
    const a = await device();
    ok('nobody yet', (await a.run(() => people.entry())) === 'age' && !(await a.run(() => people.on())));
    ok(
      'no code before the age',
      (await a.run(() => fails(() => people.sendCode('mia@example.com')))).told && !mails.length,
    );
    ok('an empty answer', /Pick a month/.test((await a.run(() => fails(() => people.age('', 3)))).message));
    ok(
      'a month to come',
      /hasn’t come yet/.test((await a.run(() => fails(() => people.age(new Date().getFullYear() + 1, 0)))).message),
    );
    ok('January counts', (await a.run(() => people.age(2000, '0'))) === 'email');
    const kid = await device(),
      at13 = () => {
        const d = new Date();
        return people.age(d.getFullYear() - 13, d.getMonth());
      };
    ok('in the month of the 13th birthday: not yet', (await kid.run(at13)) === 'young');
    ok(
      'no code for them',
      (await kid.run(() => fails(() => people.sendCode('kid@example.com')))).young && !mails.length,
    );
    await kid.run(() => {
      people.watch(0);
      people.begin(E.dayKey());
      people.tell(E.dayKey(), [[100, 'p', 1]]);
    });
    ok(
      'and nothing is sent that only the leaderboard needs',
      !(await kid.run(() => sent)).some(s => ['open', 'start', 'move'].includes(s)),
    );
    ok('they can look around', Array.isArray((await kid.run(() => people.standings('all'))).rows));
    ok('but have no friends to see', (await kid.run(() => people.standings('all', true))).rows.length === 0);
    ok(
      'only the outcome is kept',
      await kid.run(() => {
        const { under, ok } = E.S.age;
        return ok === false && Date.now() - under < 60000 && !/birth|month|year/.test(store.get('pepperdoku1'));
      }),
    );
    await kid.run(() => skip(366 * 864e5));
    ok('asked again after a year', (await kid.run(() => people.entry())) === 'age');

    /* ---------- signing up ---------- */
    ok('no email', /Type your email/.test((await a.run(() => fails(() => people.sendCode(' ')))).message));
    const bad = await a.run(() => fails(() => people.sendCode('nap@sofa')));
    ok('not an email: ' + bad.message, bad.told && bad.no && !mails.length);
    ok('no code without a mail', (await a.run(() => fails(() => people.enterCode('123456')))).told);
    const two = await a.run(() =>
      Promise.all([people.sendCode(' mia@example.com '), people.sendCode(' mia@example.com ')]),
    );
    ok('two taps, one mail', mails.length === 1 && two[1].sent && two[0].wait === 30, { two, mails });
    const again = await a.run(() => people.sendCode('mia@example.com'));
    ok('again at once: no second mail', !again.sent && again.wait > 0 && mails.length === 1);
    await a.run(() => skip(31000));
    ok(
      'after half a minute it goes',
      (await a.run(() => people.wait())) === 0 &&
        (await a.run(() => people.sendCode('mia@example.com'))).sent &&
        mails.length === 2,
    );
    ok('too short', /6 digits/.test((await a.run(() => fails(() => people.enterCode('123')))).message));
    const wrong = await a.run(() => fails(() => people.enterCode('654321')));
    ok('wrong code: ' + wrong.message, wrong.told && wrong.no && /not the code/.test(wrong.message));
    old.add('mia@example.com');
    const late = await a.run(() => fails(() => people.enterCode('123456')));
    ok('late code: ' + late.message, late.told && /run out/.test(late.message));
    ok('still not in', !(await a.run(() => people.on())));
    await a.run(() => {
      skip(31000);
      return people.sendCode('mia@example.com');
    });
    const inside = await a.run(() => Promise.all([people.enterCode('123 456'), people.enterCode('123 456')]));
    ok(
      'in, once',
      inside[0].isNew && inside[0].name === '' && inside[1].isNew && (await sql`select 1 from sessions`).length === 1,
    );
    ok('no friends without a nickname', (await a.run(() => fails(() => people.pals()))).told);
    ok('no name', /Type a nickname/.test((await a.run(() => fails(() => people.setName('  ')))).message));
    ok('a name', (await a.run(() => people.setName(' Mia '))) === 'Mia');
    const me = await a.run(() => people.me());
    ok(
      'and that is me',
      me.on && me.name === 'Mia' && me.email === 'mia@example.com' && me.boss === false && 'rank' in me && 'pals' in me,
      me,
    );
    const b = await device();
    await old18(b);
    await b.run(async () => {
      await people.sendCode('leo@example.com');
      await people.enterCode('123456');
    });
    const taken = await b.run(() => fails(() => people.setName('MIA')));
    ok('taken: ' + taken.message, taken.told && taken.no && /already has/.test(taken.message));
    ok('another one', (await b.run(() => people.setName('Leo'))) === 'Leo');
    const news = await b.run(async () => {
      await pause(1800);
      const n = heard.length;
      await people.refresh();
      await people.refresh();
      return heard.slice(n);
    });
    ok('nothing new, nothing told', !news.length, news);

    /* ---------- two devices ---------- */
    await a.run(async () => {
      Object.assign(E.S, { lvl: 7, stars: { 0: 3, 1: 1 }, naps: 9, hints: 8 });
      people.changed(0);
      await pause(500);
    });
    const a2 = await device();
    await old18(a2);
    await a2.run(() => {
      Object.assign(E.S, { lvl: 2, stars: { 1: 3 }, best: { 1: 5000 } });
    });
    const back = await a2.run(async () => {
      await people.sendCode('mia@example.com');
      return people.enterCode('123456');
    });
    ok('welcome back', !back.isNew && back.name === 'Mia');
    ok(
      'the better of both',
      await steady(() =>
        a2.run(() => E.S.lvl === 7 && E.S.stars[0] === 3 && E.S.stars[1] === 3 && E.S.naps === 9 && !E.S.acct.dirty),
      ),
    );
    await a.run(() => people.refresh());
    ok(
      'also on the first',
      await a.run(() => E.S.stars[1] === 3 && E.S.best[1] === 5000),
      await a.run(() => E.S.stars),
    );
    await a.run(async () => {
      net('off');
      E.S.lvl = 11;
      people.changed(0);
      await pause(200);
    });
    await a2.run(async () => {
      E.S.naps = 30;
      people.changed(0);
      await pause(400);
    });
    ok('kept while offline', await a.run(() => E.S.acct.dirty && E.S.lvl === 11));
    await a.run(() => {
      net('ok');
      fire('online');
    });
    ok(
      'back online: both have both',
      await steady(() => a.run(() => !E.S.acct.dirty && E.S.naps === 30 && E.S.lvl === 11)),
    );
    await a2.run(() => people.refresh());
    ok('the other one too', await a2.run(() => E.S.lvl === 11));

    /* ---------- the three leaderboards ---------- */
    const play = (d, i, ms) =>
      d.run(
        async (i, n, log, ms) => {
          people.watch(i);
          await pause(150);
          const p = people.solved(i, n, ms, log, { misses: 0, hints: 0, finds: 0 });
          return p;
        },
        i,
        L.journey[i].n,
        log(L.journey[i].n, levels[i]),
        ms ?? log(L.journey[i].n, levels[i]).at(-1)[0],
      );
    const pts = await play(a, 0);
    ok(
      'a level waits to be counted',
      pts > 0 &&
        (await a.run(() => people.waiting())).points === pts &&
        (await a.run(() => people.waiting())).levels === 1,
    );
    await play(b, 0);
    await play(b, 1);
    ahead += 120000;
    const week = await a.run(() => people.standings('best'));
    ok('this week', week.rows.length === 1 && week.me.points === pts && week.of >= 1, week);
    const w2 = await b.run(() => people.standings('best'));
    ok(
      'two of them, and me',
      w2.rows.length === 2 && w2.rows[0].me && w2.me.rank === 1 && w2.rows[1].name === 'Mia',
      w2,
    );
    ok(
      'all time',
      (await a.run(() => people.standings('all'))).me.rank === 2 && (await a.run(() => people.me())).rank === 2,
    );
    ok('nothing waits any more', !(await b.run(() => people.waiting())).levels);
    const daily = async d => {
      const q = await d.run(() => people.deal(E.dayKey())),
        s = String(solve(q.n, q.r)),
        l = log(q.n, s);
      ahead += 90000;
      return d.run(async l => {
        const day = E.dayKey(),
          ms = l.at(-1)[0];
        people.tell(day, l);
        await pause(200);
        E.S.daily[day] = { ms, stars: 3 };
        E.S.post = { id: day, ms, log: l, at: Date.now() };
        return people.standings('day');
      }, l);
    };
    const d1 = await daily(a);
    ok('today', d1.me?.rank === 1 && d1.rows[0].name === 'Mia' && d1.rows[0].total > 0 && !d1.off, d1);
    await daily(b);
    ok('two today', (await a.run(() => people.standings('day'))).rows.length === 2);
    const guest = await device();
    ok('a guest reads along', (await guest.run(() => people.standings('all'))).rows.length === 2);
    ok('without friends', !(await guest.run(() => people.standings('all', true))).rows.length);
    const page = await guest.run(() => people.book('Leo'));
    ok('a player’s page', page.name === 'Leo' && page.levels === 2 && page.near === false && !page.how, page);
    ok('nobody there', (await guest.run(() => fails(() => people.book('Nobody')))).status === 404);

    /* ---------- friends ---------- */
    let p = await a.run(() => people.pals());
    ok(
      'nobody yet, with a link: ' + p.link,
      !p.friends.length && /\/s\/friend#[a-z0-9]{10}$/.test(p.link) && p.shy === false,
      p,
    );
    ok('unknown', /anybody by that name/.test((await a.run(() => fails(() => people.ask('nobody')))).message));
    p = await a.run(() => Promise.all([people.ask('leo'), people.ask('leo')]));
    ok(
      'asked',
      p[0].name === 'Leo' && !p[0].now && p[0].sent[0] === 'Leo' && (await a.run(() => people.is('Leo'))) === 'sent',
      p,
    );
    await b.run(() => people.refresh());
    ok('one is asking', (await b.run(() => people.me())).asks === 1);
    ok(
      'not on the list yet',
      (await b.run(() => people.pals())).asks[0] === 'Mia' &&
        !(await b.run(() => people.standings('all', true))).rows.some(r => r.name === 'Mia'),
    );
    p = await b.run(() => people.answer('Mia', true));
    ok('yes', p.friends[0].name === 'Mia' && p.friends[0].points > 0 && !p.asks.length, p);
    ok('the count too', await b.run(() => people.me().pals === 1 && people.me().asks === 0));
    await a.run(() => {
      E.G = null;
      skip(61000);
      return news.look();
    });
    ok(
      'good news for the one who asked, with the name',
      (await a.run(() => news.untold().yes)).join() === 'Leo' &&
        (await a.run(() => news.isFresh('Leo'))) &&
        !(await b.run(() => news.untold().yes)).length,
    );
    const c = await adult('Olive');
    await play(c, 0);
    ahead += 60000;
    await c.run(() => people.standings('best'));
    for (const s of ['best', 'day', 'all']) {
      const x = await a.run(s => people.standings(s, true), s),
        y = await a.run(s => people.standings(s), s);
      ok(`${s}: friends only`, x.rows.length === 2 && x.of === 2 && !x.rows.some(r => r.name === 'Olive'), x);
      if (s !== 'day') ok(`${s}: everybody`, y.rows.length === 3, y);
    }
    // by link
    const link = (await a.run(() => people.pals())).link,
      hash = '#friend=' + new URL(link).hash.slice(1),
      z = await device({ hash });
    ok('a link waits', await z.run(() => people.linked()));
    ok('whose', (await z.run(() => people.invited())).name === 'Mia' && !(await z.run(() => people.linked())));
    ok(
      'sign up first',
      (await z.run(() => fails(() => people.accept()))).told && (await z.run(() => location.hash)) === hash,
    );
    await signUp(z, 'Zed');
    p = await z.run(() => people.accept());
    ok('then it asks', p.name === 'Mia' && !p.now && p.sent[0] === 'Mia' && !(await z.run(() => location.hash)), p);
    await a.run(() => people.pals());
    p = await a.run(() => people.answer('Zed', false));
    ok('no thanks', !p.asks.length && p.friends.length === 1);
    ok('they are not told', (await z.run(() => people.pals())).sent[0] === 'Mia');
    ok(
      'my own link',
      (
        await a.run(h => {
          location.hash = h;
          return people.invited();
        }, hash)
      ).me && !(await a.run(() => location.hash)),
    );
    ok(
      'friends already',
      (
        await b.run(h => {
          location.hash = h;
          return people.invited();
        }, hash)
      ).friends,
    );
    ok(
      'opened while playing',
      (
        await c.run(h => {
          heard.length = 0;
          location.hash = h;
          fire('hashchange');
          return heard;
        }, hash)
      ).some(h => h[0] === 'invite'),
    );
    await c.run(() => people.decline());
    ok('turned down', !(await c.run(() => location.hash)));
    const fresh = await a.run(() => people.newLink());
    ok('a new link', fresh !== link && (await a.run(() => people.pals())).link === fresh);
    const dead = await c.run(h => {
      location.hash = h;
      return fails(() => people.invited());
    }, hash);
    ok('the old one is dead: ' + dead.message, dead.told && !(await c.run(() => location.hash)));
    ok(
      'kids get no question',
      await (async () => {
        const k = await device({ hash: '#friend=' + new URL(fresh).hash.slice(1) });
        await k.run(() => people.age(new Date().getFullYear() - 5, 0));
        return (await k.run(() => people.invited())) === null && !(await k.run(() => location.hash));
      })(),
    );
    ok('only by link', (await a.run(() => people.setShy(true))).shy);
    ok('says so', /only takes requests by link/.test((await c.run(() => fails(() => people.ask('Mia')))).message));
    ok('and off again', !(await a.run(() => people.setShy(false))).shy);
    p = await a.run(() => people.drop('Leo'));
    ok('dropped', !p.friends.length && (await a.run(() => people.is('Leo'))) === '');
    ok('on both sides', !(await b.run(() => people.pals())).friends.length);
    p = await b.run(() => people.ask('Mia'));
    ok('who was dropped can’t ask again', !(await a.run(() => people.pals())).asks.length);
    p = await a.run(() => people.ask('Leo'));
    await b.run(() => people.pals());
    ok('but can be asked', (await b.run(() => people.answer('Mia', true))).friends.length === 1);
    /* ---------- what is new among friends, and a no that can be undone ---------- */
    {
      const fig = await adult('Fig'),
        gil = await adult('Gil'),
        ivo = await adult('Ivo');
      await fig.run(() => people.pals());
      const asked = () => fig.run(() => sent.filter(what => what === 'asks').length);
      await gil.run(() => people.ask('Fig'));
      await fig.run(() => {
        skip(61000);
        return news.look();
      });
      ok(
        'somebody asks: the game hears of it by itself',
        (await fig.run(() => news.untold().asks)).join() === 'Gil' && (await fig.run(() => people.me().asks)) === 1,
      );
      const before = await asked();
      await fig.run(() => news.look());
      ok('the server is asked once a minute at most', before > 0 && (await asked()) === before);
      await fig.run(() => news.told('asks'));
      await ivo.run(() => people.ask('Fig'));
      await fig.run(() => {
        skip(61000);
        return news.look();
      });
      ok('each is told once', (await fig.run(() => news.untold().asks)).join() === 'Ivo');
      await gil.run(() => people.pals());

      // no, and undone
      await fig.run(() => people.refuse('Gil'));
      const now = await fig.run(() => ({ ...people.known(), wears: 0, count: people.me().asks }));
      ok(
        'a no stays in its place until the page is left',
        now.requests.join() === 'Gil,Ivo' &&
          now.refused.join() === 'Gil' &&
          now.asks.join() === 'Ivo' &&
          now.count === 1,
        now,
      );
      await fig.run(() => people.refresh());
      const waits = async name =>
        (
          await sql`select 1 from friends f join players p on p.pid = f.a join players q on q.pid = f.b where p.name = ${name} and q.name = 'Fig' and f.state = 'asked'`
        ).length === 1;
      ok('the server has not heard it yet', await waits('Gil'));
      await fig.run(() => people.takeNoBack('Gil'));
      await fig.run(() => people.leavePage());
      await fig.run(() => pause(200));
      ok('undone: still a request', (await waits('Gil')) && (await fig.run(() => people.known().asks.length)) === 2);
      await fig.run(() => people.refuse('Ivo'));
      await fig.run(() => people.leavePage());
      ok('left: now it is a no', await steady(async () => !(await waits('Ivo'))));
      ok('and nobody is told', (await ivo.run(() => people.pals())).sent.join() === 'Fig');
      await fig.run(() => people.refuse('Gil'));
      const closed = () => ({ disk: Object.fromEntries(store), cookie: cookie() }),
        phone = await fig.run(closed);
      await fig.stop();
      const fig2 = await device(phone);
      await fig2.run(() => people.refresh());
      ok('the game was closed: the no is sent after the next start', await steady(async () => !(await waits('Gil'))));
      ok('and the list is empty', !(await fig2.run(() => people.pals())).asks.length);

      // taken back
      const back = await gil.run(async () => {
        await people.ask('Ivo');
        const { canTakeBack } = people.known();
        return { canTakeBack, ...(await people.takeBack('Ivo')) };
      });
      ok('taken back', back.canTakeBack && back.sent.join() === 'Fig', back);
      ok('as if nobody had asked', !(await ivo.run(() => people.pals())).asks.length);

      // the friend says yes while the game is closed
      await fig2.run(() => people.ask('Ivo'));
      const later = await fig2.run(closed);
      await fig2.stop();
      await ivo.run(() => people.pals());
      await ivo.run(() => people.answer('Fig', true));
      const fig3 = await device(later);
      await fig3.run(() => people.refresh());
      await fig3.run(() => people.pals());
      ok('a yes from while the game was closed', (await fig3.run(() => news.untold().yes)).join() === 'Ivo');
      await fig3.run(() => news.told('yes'));
      ok(
        'told once, and new in the list until it is seen',
        await fig3.run(() => !news.untold().yes.length && news.isFresh('Ivo')),
      );
      await fig3.run(() => news.seen(['Ivo']));
      ok('then it is like the others', !(await fig3.run(() => news.isFresh('Ivo'))));

      // the first friend of all, and the game was closed right after asking
      const kit = await adult('Kit');
      await kit.run(() => people.ask('Ivo'));
      await kit.run(() => pause(1000));
      const first = await kit.run(closed);
      await kit.stop();
      await ivo.run(() => people.pals());
      await ivo.run(() => people.answer('Kit', true));
      const kit2 = await device(first);
      await kit2.run(() => people.refresh());
      await kit2.run(() => news.look());
      ok('the very first friend is news, too', (await kit2.run(() => news.untold().yes)).join() === 'Ivo');
      await kit2.stop();

      // hidden and asked again
      await fig3.run(() => {
        people.hide('Ivo');
        return pause(300);
      });
      await fig3.run(() => people.ask('Ivo'));
      ok('who is asked isn’t hidden any more', !(await fig3.run(() => people.hiddenNames())).length);

      // a server from before this
      const calls = await fig3.run(async () => {
        net('400', '"asks"');
        skip(61000);
        await news.look();
        skip(61000);
        await news.look();
        net('ok');
        return sent.filter(what => what === 'asks').length;
      });
      ok('an older server is asked once and no more', calls === 1, calls);
      for (const d of [gil, ivo, fig3]) await d.stop();
    }
    // hiding
    await a.run(() => {
      people.hide('Leo');
      return pause(400);
    });
    ok(
      'hidden',
      !(await a.run(() => people.standings('all'))).rows.some(r => r.name === 'Leo') &&
        (await a.run(() => people.hiddenNames()))[0] === 'Leo',
    );
    ok(
      'and no friend any more',
      !(await a.run(() => people.pals())).friends.length && !(await b.run(() => people.pals())).friends.length,
    );
    await c.run(() => people.ask('Mia'));
    await a.run(() => people.hide('Olive'));
    ok(
      'what they ask is turned down',
      !(await a.run(() => people.pals())).asks.length &&
        (await steady(
          async () =>
            !(
              await sql`select 1 from friends f join players p on p.pid = f.a where p.name = 'Olive' and f.state = 'asked'`
            ).length,
        )),
    );
    await a.run(() => {
      people.show('Leo');
      people.show('Olive');
    });
    ok(
      'shown again',
      (await a.run(() => people.standings('all'))).rows.some(r => r.name === 'Leo') &&
        !(await a.run(() => people.hiddenNames())).length,
    );
    await b.run(() => people.ask('Olive'));
    await c.run(() => people.pals());
    await c.run(() => people.answer('Leo', true));
    await b.run(async () => {
      await people.pals();
      net('off');
      people.hide('Olive');
      await pause(200);
    });
    ok('hidden offline', !(await b.run(() => people.known())).friends.length);
    await b.run(async () => {
      net('ok');
      await people.pals();
    });
    ok('and settled later', !(await c.run(() => people.pals())).friends.length);

    // a new nickname changes nothing about who is who
    await a.run(() => people.standings('all'));
    await a.run(() => {
      people.hide('Leo');
      return pause(300);
    });
    await b.run(() => people.setName('Leo Two'));
    ok(
      'hidden stays hidden under another nickname',
      !(await a.run(() => people.standings('all'))).rows.some(r => r.name === 'Leo Two') &&
        (await a.run(() => people.hiddenNames())).join() === 'Leo Two',
    );
    await b.run(() => people.setName('Leo'));
    await a.run(() => people.standings('all'));
    await a.run(() => people.show('Leo'));
    ok(
      'until shown again',
      (await a.run(() => people.standings('all'))).rows.some(r => r.name === 'Leo'),
    );
    {
      const d = await adult('Una');
      await d.run(() => people.ask('Mia'));
      await a.run(() => people.pals());
      await d.run(() => people.setName('Una Two'));
      p = await a.run(() => people.answer('Una', true));
      ok(
        'a yes finds whoever asked, by another nickname',
        p.friends.some(f => f.name === 'Una Two'),
        p,
      );
      await d.run(() => people.erase());
      await a.run(() => people.pals());
    }

    {
      // a browser that lost its save, but not its cookie
      const d = await adult('Ray');
      await d.run(async () => {
        E.S.lvl = 40;
        E.S.stars = { 1: 3, 2: 3 };
        people.changed();
        await pause(1700);
      });
      const jar = await d.run(() => cookie()),
        e = await device();
      ok(
        'a new player is nobody',
        (await e.run(() => people.recall())) === false && (await e.run(() => !E.S.acct.on && !E.S.seen)),
      );
      await e.run(v => cookie(v), jar);
      ok('somebody still signed in comes back', (await e.run(() => people.recall())) === true);
      const s = await e.run(() => [E.S.lvl, E.S.stars[2], E.S.me.name, E.S.acct.on, people.young(), !!E.S.seen]);
      ok('with everything', s.join() === '40,3,Ray,true,false,true', s);
      await e.run(async () => {
        E.S.lvl = 41;
        people.changed();
        await pause(1700);
      });
      await d.run(() => people.refresh());
      ok('and goes on saving', (await d.run(() => E.S.lvl)) === 41);
      ok('once is enough', (await e.run(() => people.recall())) === false);
    }

    /* ---------- one device, two players ---------- */
    {
      const d = await adult('Fay');
      await d.run(async () => {
        E.S.lvl = 40;
        E.S.stars = { 1: 3, 2: 3 };
        E.S.jar.on = true;
        E.S.packs.log = 'a';
        E.S.blocked = ['Somebody'];
        people.changed();
        await pause(1700);
      });
      await sql`delete from sessions where uid = (select uid from accounts where email = 'Fay@example.com' or email = 'fay@example.com')`;
      await d.run(() => people.refresh());
      ok('signed out by the server, the game stays', await d.run(() => !people.on() && E.S.lvl === 40));
      const r = await signUp(d, 'Gus');
      await d.run(() => pause(400));
      ok(
        'somebody else who signs in then starts with their own',
        r.other === true &&
          (await d.run(
            () =>
              E.S.lvl === 0 &&
              !E.S.packs.log &&
              !E.S.blocked.length &&
              E.S.acct.email.toLowerCase() === 'gus@example.com',
          )),
      );
      ok(
        'also on their account',
        !(await sql`select save->'stars'->'1' as x from accounts where lower(email) = 'gus@example.com'`)[0].x,
      );
      await d.run(() => people.signOut());
      await signUp(d, 'Fay');
      ok(
        'and the first one has everything back',
        await d.run(() => E.S.lvl === 40 && E.S.packs.log === 'a' && E.S.blocked.join() === 'Somebody'),
        await d.run(() => [E.S.lvl, E.S.packs.log, E.S.blocked]),
      );
    }
    {
      const d = await adult('Kay');
      await d.run(async () => {
        E.S.lvl = 4;
        people.changed();
        await pause(1700);
      });
      await sql`delete from sessions where uid = (select uid from accounts where lower(email) = 'kay@example.com')`;
      await d.run(() => people.refresh());
      await d.run(() => {
        E.S.lvl = 90;
        E.S.stars = { 80: 3 };
        E.S.jar.on = true;
        E.S.packs.log = 'aab';
        E.S.packs.keys = 'a'.repeat(16);
        E.saveNow();
      });
      await signUp(d, 'Lou');
      await d.run(() => people.signOut());
      await signUp(d, 'Kay');
      ok(
        'what somebody did after the account had signed them out waits for them, too',
        await d.run(() => E.S.lvl === 90 && E.S.stars[80] === 3 && !E.S.left[Object.keys(E.S.left)[0]]),
        await d.run(() => [E.S.lvl, E.S.stars]),
      );
    }
    {
      const pts = () => sql`update players set points = 10 where name is not null and points = 0`,
        board = d => d.run(async () => (await people.standings('all')).rows.map(r => r.name)),
        to = (d, n) =>
          d.run(async n => {
            await people.setName(n);
          }, n),
        w = await device(),
        x = await adult('Xeno'),
        y = await adult('Yuri');
      await old18(w);
      await pts();
      await board(w);
      await w.run(() => {
        people.hide('Xeno');
        people.hide('Yuri');
      });
      await signUp(w, 'Wes');
      await board(w);
      await to(x, 'Tempo');
      await to(y, 'Xeno');
      await to(x, 'Yuri');
      await board(w);
      const l = await board(w);
      ok(
        'two hidden players who swap nicknames both stay hidden, also for a guest who has signed up since',
        !l.includes('Xeno') &&
          !l.includes('Yuri') &&
          l.length > 1 &&
          (await w.run(() => people.hiddenNames())).sort().join() === 'Xeno,Yuri',
        l,
      );
      await sql`update players set points = 0 where points = 10`;
      await w.run(() => people.show('Xeno'));
      await w.run(() => people.ask('Xeno'));
      const disk = await w.run(async () => {
          net('off');
          people.hide('Xeno');
          await pause(300);
          E.saveNow();
          return Object.fromEntries(store);
        }),
        c = await w.run(() => cookie());
      await w.stop();
      const w2 = await device({ disk });
      await w2.run(j => {
        cookie(j);
      }, c);
      await w2.run(() => people.refresh());
      await w2.run(() => people.pals());
      await y.run(async () => {
        await people.pals();
        return people.answer('Wes', true).catch(() => {});
      });
      ok(
        'hidden without a connection, and the server hears of it after a restart',
        !(await w2.run(async () => (await people.pals()).friends)).length &&
          !(await y.run(async () => (await people.pals()).friends)).length,
      );
    }
    {
      const d = await adult('Ned');
      await sql`update accounts set save = '{"lvl":2}'::jsonb, rev = rev + 1 where lower(email) = 'ned@example.com'`;
      const n = await d.run(async () => {
        E.S.jar.on = true;
        E.S.jar.was = 900;
        people.changed();
        await pause(2500);
        sent.length = 0;
        await pause(4000);
        return sent.filter(s => s === 'sync' || s === 'packs').length;
      });
      ok('nothing goes round and round between saving and asking for packs', n < 3, n);
    }
    {
      const d = await adult('Xan'),
        left = () => d.run(() => [...store.values()].some(v => /xan@/i.test(v))),
        play = () =>
          d.run(async () => {
            E.S.jar.on = true;
            people.changed();
            await pause(1700);
            E.saveNow();
          });
      await play();
      await d.run(() => people.signOut());
      ok('signing out leaves no email address on the device', !(await left()));
      await signUp(d, 'Xan');
      await play();
      await d.run(() => people.erase());
      ok('nor does deleting the account', !(await left()));
    }
    {
      const d = await adult('Hal'),
        e = await device();
      await old18(e);
      await e.run(async () => {
        await people.sendCode('hal@example.com');
        await people.enterCode('123456');
      });
      ok(
        'other devices can be signed out',
        (await d.run(() => people.signOutOthers())) === 1 &&
          (await d.run(() => people.refresh().then(() => people.on()))),
      );
      await e.run(() => people.refresh());
      ok('and notice', !(await e.run(() => people.on())));
    }
    {
      const d = await device();
      const keys = await d.run(async () => {
        E.S.jar.on = true;
        people.packs();
        await pause(300);
        const k = E.S.packs.keys;
        E.S.packs.log = 'aaa';
        E.on('saved', () => (globalThis.logs ??= new Set()).add(E.S.packs.log));
        net('late', '"do":"packs"', 400); // said before the server has heard of these packs, and heard after that
        return k;
      });
      await signUp(d, 'Ivy');
      const now2 = await steady(() => d.run(() => E.S.packs.keys.split(' ').length === 2 && E.S.packs.keys));
      ok(
        'packs opened before signing up stay the same, the ones to come are new',
        now2 && now2.split(' ')[0] === keys.split(' ')[0] && now2.split(' ')[1] !== keys.split(' ')[1],
        [keys, now2],
      );
      await d.run(() => settled());
      const logs = await d.run(() => [...globalThis.logs].join()),
        toasts = await d.run(() => heard.filter(([name]) => name === 'toast').map(([, { text }]) => text));
      ok('the packs are never gone meanwhile', logs === 'aaa', logs);
      ok('and nobody says that cards were replaced', !toasts.some(text => /two places/.test(text)), toasts);
      const e = await device();
      await e.run(async () => {
        E.S.jar.on = true;
        people.packs();
        await pause(300);
        E.S.packs.log = 'bb';
      });
      await e.run(() => people.age(2000, 5));
      await e.run(async () => {
        await people.sendCode('ivy@example.com');
        await people.enterCode('123456');
        await settled();
      });
      const cut = await device();
      await cut.run(async () => {
        E.S.jar.on = true;
        people.packs();
        await pause(300);
        E.S.packs.log = 'aa';
      });
      await cut.run(() => net('off', '"do":"sync"'));
      await signUp(cut, 'Cut');
      await cut.run(() => pause(1500));
      const reopened = await device({
        disk: await cut.run(() => Object.fromEntries(store)),
        cookie: await cut.run(() => cookie()),
      });
      await reopened.run(async () => {
        people.packs();
        await settled();
        await people.refresh();
        await settled();
      });
      ok(
        'a game that was closed before the server had its packs keeps them',
        (await reopened.run(() => E.S.packs.log)) === 'aa' &&
          (await sql`select b.log from books b join accounts a on a.pid = b.pid where a.email = 'cut@example.com'`)[0]
            ?.log === 'aa',
        await reopened.run(() => [E.S.packs, E.S.acct.sent, heard.filter(([name]) => name === 'toast')]),
      );
      const same = await device();
      await same.run(async () => {
        E.S.jar.on = true;
        people.packs();
        await pause(300);
        E.S.packs.log = 'aa'; // the same steps, but other seeds, so other cards
      });
      await signUp(same, 'Ivy');
      await same.run(() => settled());
      ok(
        'also when both had opened the same packs',
        await same.run(
          () => E.S.packs.log === 'aaa' && heard.some(([name, x]) => name === 'toast' && /two places/.test(x.text)),
        ),
      );
      const ivys = await d.run(() => E.S.packs.keys);
      await sql`delete from sessions where uid = (select uid from accounts where email = 'ivy@example.com')`;
      await d.run(async () => {
        await people.refresh();
        people.packs();
        await settled();
      });
      ok(
        'who was signed out by the account keeps the packs until they are back',
        await d.run(keys => !people.on() && E.S.packs.log === 'aaa' && E.S.packs.keys === keys, ivys),
        await d.run(() => E.S.packs),
      );
      await d.run(() => (E.S.packs.log += 'a'));
      await signUp(d, 'Ivy');
      await d.run(() => settled());
      ok(
        'and the one opened meanwhile goes with them',
        (await d.run(() => E.S.packs.log)) === 'aaaa' &&
          (await sql`select b.log from books b join accounts a on a.pid = b.pid where a.email = 'ivy@example.com'`)[0]
            .log === 'aaaa',
      );
      ok(
        'it is said when another phone’s cards really take their place',
        await e.run(
          () => E.S.packs.log === 'aaa' && heard.some(([name, x]) => name === 'toast' && /two places/.test(x.text)),
        ),
        await e.run(() => [E.S.packs.log, heard]),
      );
    }

    /* ---------- what a player owns ---------- */
    {
      // the server opens the packs, so it is safe before it is seen, and two devices can't get in each other's way
      const pid = async n => (await sql`select pid from accounts where lower(email) = ${n + '@example.com'}`)[0].pid,
        owned = async n =>
          (await sql`select coalesce(sum(o.n), 0)::int as n from owned o where o.pid = ${await pid(n)}`)[0].n,
        steps = d => d.run(() => E.S.packs.log),
        warm = d =>
          d.run(async () => {
            E.S.jar.on = true;
            people.changed(0);
            await pause(400);
            people.packs();
            await pause(300);
          });
      const { PACKS } = await import(new URL('rules/packs/prices.js', G)),
        price = PACKS.find(p => p.open).price;
      let has = 0; // how many things came out of Oda's packs so far. A pack holds five, and some a sixth
      /** Is this what a pack holds? Then it counts. */
      const full = got => {
        has += got?.length || 0;
        return (got?.length === 5 || got?.length === 6) && got.every(g => typeof g[0] === 'string');
      };
      const d = await adult('Oda');
      await warm(d);
      const got = await d.run(() => people.step('J0'));
      ok('an account opens a pack', full(got) && (await steps(d)) === 'J0' && (await owned('oda')) === has, got);
      ok('and there is nothing left to send', await d.run(() => !E.S.acct.dirty));
      await d.run(() => settled()); // or it hears of the next pack before it is asked
      const e = await adult('Oda');
      await e.run(() => pause(500));
      ok('it is there on a new phone', (await steps(e)) === 'J0');
      ok('and opens one, too', full(await e.run(() => people.step('J0'))));
      ok(
        'a phone that is behind hears of it first',
        (await d.run(() => people.step('J0'))) === null && (await steps(d)) === 'J0J0',
      );
      ok(
        'then opens the next one',
        full(await d.run(() => people.step('J1'))) && (await steps(d)) === 'J0J0J1' && (await owned('oda')) === has,
      );
      await d.run(() => {
        net('lost', '"do":"open"');
        setTimeout(() => net('ok'), 150);
      });
      const again = await d.run(() => people.step('J0'));
      ok(
        'a lost answer: asked again, and one pack',
        full(again) && (await steps(d)) === 'J0J0J1J0' && (await owned('oda')) === has,
        again,
      );
      await d.run(() => net('off'));
      const no = await d.run(() => fails(() => people.step('J0')));
      ok(
        'without a connection nothing is opened',
        ONLINE.test(no.message) && (await steps(d)) === 'J0J0J1J0' && (await owned('oda')) === has,
        no,
      );
      await d.run(() => net('ok'));
      const two = await d.run(() => Promise.all([people.step('J0'), people.step('J0')]));
      ok(
        'two taps, one pack',
        full(two[0]) && JSON.stringify(two[0]) === JSON.stringify(two[1]) && (await steps(d)) === 'J0J0J1J0J0',
      );
      await d.run(async () => {
        E.S.packs.log = 'J0';
        E.S.lvl = 0;
        E.S.stars = {};
        people.changed(0);
        await pause(600);
      });
      ok(
        'a phone that lost some of it gets it back',
        (await steps(d)) === 'J0J0J1J0J0' && (await owned('oda')) === has,
      );
      await d.run(async () => {
        E.S.packs.log = 'aaaaaaaaaaa';
        people.changed(0);
        await pause(600);
      });
      ok('and can’t swap it', (await steps(d)) === 'J0J0J1J0J0');
      const earned = await d.run(async () => {
        E.S.jar.days[E.dayKey()] = [30, 60, 1];
        return people.step('j0');
      });
      ok('treats earned a moment ago count', full(earned) && (await steps(d)) === 'J0J0J1J0J0j0');
      // spends what is left, and then one pack more
      let bought = 0;
      for (; bought < 40 && (await d.run(() => treats())) >= price; bought++)
        if (!full(await d.run(() => people.step('j1')))) break;
      const left = await d.run(() => treats()),
        poor = await d.run(() => fails(() => people.step('j1')));
      ok(
        'nothing on credit: ' + poor?.message,
        bought > 0 &&
          left < price &&
          /aren’t enough/.test(poor?.message || '') &&
          (await steps(d)) === 'J0J0J1J0J0j0' + 'j1'.repeat(bought) &&
          (await owned('oda')) === has,
        { bought, left, poor },
      );
      await sql`insert into gifts (id, pid, item, why) values ('order-9', ${await pid('oda')}, ${LIST.find(t => t.outfit).id}, 'bought')`;
      const heardOf = await d.run(async () => {
        heard.length = 0;
        const l = [];
        E.on('given', g => l.push(...g));
        people.changed(0);
        await pause(600);
        return l;
      });
      ok(
        'what was bought arrives with the next save, and the game says so',
        LIST[heardOf[0]]?.outfit && heardOf.length === 1 && (await owned('oda')) === has + 1,
        heardOf,
      );
      // what was picked goes along
      await d.run(async () => {
        E.S.set.look = 'b';
        E.S.set.clock = false;
        E.S.set.sound = false;
        E.S.endless.n = 10;
        people.hide('Leo');
        E.saveNow();
        await pause(1900);
      });
      const f = await adult('Oda');
      ok(
        'a new phone does what the player is used to',
        await f.run(
          () =>
            E.S.set.look === 'b' &&
            E.S.set.clock === false &&
            E.S.endless.n === 10 &&
            people.hiddenNames().join() === 'Leo',
        ),
      );
      ok('but sound is the phone’s own', await f.run(() => E.S.set.sound === true));
      await f.run(async () => {
        E.S.set.look = 'c';
        people.show('Leo');
        E.saveNow();
        await pause(1900);
      });
      await d.run(() => people.refresh());
      ok(
        'a phone that follows its system says nothing about night mode',
        (await d.run(() => E.S.set.night === 'phone' && !E.S.acct.mine.prefs.includes('night'))) &&
          (await f.run(() => E.S.set.night === 'phone')),
      );
      const nightOn = (from, to, night) =>
        from
          .run(async night => {
            E.S.set.night = night;
            people.changed(0);
            await pause(900);
          }, night)
          .then(() => to.run(() => people.refresh().then(() => E.S.set.night)));
      ok('night mode goes along once it is picked', (await nightOn(f, d, 'on')) === 'on');
      ok('so does Auto, picked after that', (await nightOn(d, f, 'phone')) === 'phone');
      const first = await d.run(async () => {
        const { noted } = await import(new URL('state/account/synced-settings.js', GAME_FOLDER)),
          save = structuredClone(E.S);
        save.acct.mine.prefs = save.acct.mine.prefs.replace(/,"night":"[a-z]+"/, '');
        save.acct.mine.prefsAt = 5000;
        save.set.night = 'on';
        noted(save, 9000);
        return save.acct.mine.prefsAt;
      });
      ok('a pick from before it went along doesn’t win from a newer one', first === 5001, first);
      // one more save may still follow from what came in just now
      await d.run(() => people.refresh().then(() => pause(2000)));
      ok('the newest pick counts', await d.run(() => E.S.set.look === 'c' && !people.hiddenNames().length));
      const calm = await d.run(async () => {
        await pause(1500);
        sent.length = 0;
        await people.refresh();
        E.saveNow();
        await pause(1800);
        return sent.filter(s => s === 'sync').length;
      });
      ok('and nothing goes round and round', !calm, calm);
    }

    /* ---------- the first steps and an account ---------- */
    {
      const learner = await device(),
        steps = d =>
          d.run(async () => {
            const { early, page } = await import(new URL('state/first-steps.js', GAME_FOLDER));
            return [early(5), page('daily'), page('friends')];
          });
      await learner.run(() => {
        E.S.intro = true;
        E.S.lvl = 3;
      });
      await signUp(learner, 'Learner');
      ok(
        'the lessons go on after signing up',
        (await steps(learner)).join() === 'true,false,false',
        await steps(learner),
      );
      await sql`delete from sessions where uid = (select uid from accounts where email = 'learner@example.com')`;
      await learner.run(() => people.refresh());
      await signUp(learner, 'Learner');
      ok('also when the account had signed them out meanwhile', (await steps(learner)).join() === 'true,false,false');
      await learner.run(() => {
        E.S.acct.asks = 1;
      });
      ok('but who asks to be a friend isn’t kept waiting', (await steps(learner))[2]);
      const again = await device();
      await again.run(() => {
        E.S.intro = true;
      });
      await signUp(again, 'Learner');
      ok('who signs in to an account they have sees everything', (await steps(again)).join() === 'false,true,true');
    }

    /* ---------- reports and the review page ---------- */
    await a.run(() => people.report('Leo', 'name'));
    await c.run(() => people.report('Leo', 'other'));
    ok('not myself', /you/i.test((await a.run(() => fails(() => people.report('Mia', 'name')))).message));
    ok('a guest can report too', (await guest.run(() => fails(() => people.report('Leo', 'name')))) === null);
    ok('only for the boss', (await a.run(() => fails(() => people.review()))).no);
    await sql`update accounts set boss = true where email = 'mia@example.com'`;
    await a.run(() => people.refresh());
    ok('who is told', (await a.run(() => people.me())).boss);
    {
      const lent = d =>
        d.run(() => {
          const m = people.me();
          return [m.suits, m.lent].join();
        });
      ok('and may try every outfit', (await lent(a)) === 'true,true');
      await a.run(() => people.lend(false));
      await a.run(() => people.refresh());
      ok('switched off it stays off', (await lent(a)) === 'true,false');
      await a.run(() => people.lend(true));
      ok('nobody else may', (await lent(c)) === 'false,false');
    }
    const r1 = await a.run(() => people.review()),
      told = r1.parts[0];
    ok(
      'reported: ' + told.list[0].facts,
      /^Reported/.test(told.title) &&
        told.list[0].name === 'Leo' &&
        /3 players/.test(told.list[0].facts) &&
        told.list[0].acts.length === 3,
      told,
    );
    ok(
      'with everybody below',
      r1.parts.at(-1).list.length === 3,
      r1.parts.map(p => p.title),
    );
    const act = (part, text) => part.list[0].acts.find(a => a.text === text),
      hidePage = await a.run(x => people.judge(x), act(told, 'Take off the board'));
    ok(
      'taken off',
      act(told, 'Take off the board').twice &&
        /^Taken off/.test(hidePage.parts.at(-1).title) &&
        hidePage.parts.at(-1).list[0].odd === 'off',
    );
    ok('off the board', !(await c.run(() => people.standings('all'))).rows.some(r => r.name === 'Leo'));
    ok('held back for Leo', (await b.run(() => people.standings('all'))).me.held);
    await a.run(x => people.judge(x), act(hidePage.parts.at(-1), 'Put back'));
    await b.run(() => {
      people.show('Olive'); // who doesn't see Leo while he hides her
      return pause(1700);
    });
    ok(
      'put back',
      (await c.run(() => people.standings('all'))).rows.some(r => r.name === 'Leo'),
    );

    /* ---------- signing out, a lost session, erasing ---------- */
    await a.run(() => {
      net('off');
    });
    const stay = await a.run(() => fails(() => people.signOut()));
    ok('no sign-out without a connection', ONLINE.test(stay.message) && !stay.told && (await a.run(() => people.on())));
    await a.run(() => {
      net('ok');
      E.S.lvl = 12;
    });
    await a.run(() => people.signOut());
    ok('out', await a.run(() => !people.on() && E.S.lvl === 0 && people.me().name === '' && people.known() === null));
    await a.run(async () => {
      await people.sendCode('mia@example.com');
      await people.enterCode('123456');
    });
    ok('and all of it back', await a.run(() => E.S.lvl === 12 && people.me().name === 'Mia'));
    await a2.run(() => {
      heard.length = 0;
    });
    await sql`delete from sessions where uid = (select uid from accounts where email = 'mia@example.com')`;
    await a2.run(() => people.refresh());
    ok(
      'a lapsed sign-in: told once, progress stays',
      await a2.run(() => !people.on() && E.S.lvl > 0 && heard.filter(h => h[0] === 'lapsed').length === 1),
    );
    ok(
      'in again',
      (
        await a2.run(async () => {
          await people.sendCode('mia@example.com');
          return people.enterCode('123456');
        })
      ).name === 'Mia',
    );
    await a2.run(() => {
      net('late', '"do":"me"', 600);
      people.refresh();
      return pause(100);
    });
    await a2.run(async () => {
      await people.signOut();
      await pause(800);
      net('ok');
    });
    ok(
      'an answer from before signing out changes nothing',
      await a2.run(() => !people.on() && !E.S.acct.email && E.S.lvl === 0),
    );
    await c.run(() => {
      net('off');
    });
    ok(
      'no erasing without a connection',
      ONLINE.test((await c.run(() => fails(() => people.erase()))).message) && (await c.run(() => people.on())),
    );
    await c.run(() => {
      net('ok');
      return people.erase();
    });
    ok(
      'erased',
      (await c.run(() => !people.on() && E.S.lvl === 0)) &&
        !(await sql`select 1 from accounts where email = 'olive@example.com'`).length &&
        !(await b.run(() => people.standings('all'))).rows.some(r => r.name === 'Olive'),
    );

    /* ---------- no connection, or a very slow one, at every step ---------- */
    const steps = [
        ['code', 'sending the code', () => people.sendCode('slow@example.com')],
        ['enter', 'the code', () => people.enterCode('123456')],
        ['name', 'the nickname', () => people.setName('Slowpoke')],
        ['span=best', 'this week', () => people.standings('best')],
        ['span=day', 'today', () => people.standings('day')],
        ['span=all.*&of', 'friends only', () => people.standings('all', true)],
        ['book', 'a player’s page', () => people.book('Leo')],
        ['friends"', 'the friends', () => people.pals()],
        ['ask', 'asking', () => people.ask('Leo')],
        ['shy', 'only by link', () => people.setShy(true)],
        ['answer', 'answering', () => people.answer('Zed', true)],
        ['unfriend', 'dropping', () => people.drop('Zed')],
        ['invite', 'a new link', () => people.newLink()],
        [
          'inviter',
          'whose link',
          () => {
            location.hash = '#friend=' + globalThis.friend;
            return people.invited();
          },
        ],
        [
          'befriend',
          'the link’s question',
          () => {
            location.hash = '#friend=' + globalThis.friend;
            return people.accept();
          },
        ],
        ['report', 'a report', () => people.report('Leo', 'other')],
        ['review', 'the review page', () => people.review()],
        ['chest|sync|out', 'signing out', () => people.signOut()],
      ],
      s = await device();
    await s.run(code => {
      globalThis.friend = code;
    }, new URL(fresh).hash.slice(1));
    await old18(s);
    for (const [what, name, step] of steps) {
      if (what === 'answer') await s.run(() => people.setShy(false));
      if (what === 'answer') await z.run(() => people.ask('Slowpoke'));
      if (what === 'review') await sql`update accounts set boss = true where email = 'slow@example.com'`;
      const no = [];
      for (const mode of ['off', 'hang', 'html', '503']) {
        const was = await s.run(() => people.on()),
          t = Date.now(),
          e = await s.run(
            `async () => { net('${mode}', ${JSON.stringify(what)}); const e = await fails(${step}); net('ok'); return e; }`,
          );
        if (
          !e ||
          !ONLINE.test(e.message) ||
          e.told ||
          e.no ||
          Date.now() - t > 4000 ||
          (await s.run(() => people.on())) !== was
        )
          no.push([mode, e, Date.now() - t]);
      }
      ok(`${name}: says so and stays put`, !no.length, no);
      const e = await s.run(
        `async () => { net('late', '.', 300); const e = await fails(${step}); net('ok'); return e; }`,
      );
      ok(`${name}: a slow answer still counts`, e === null, e);
    }
    // the answer got lost, though the server had done it
    const lost = await adult('Lost');
    await lost.run(() => {
      net('lost', '"ask"');
      return fails(() => people.ask('Leo'));
    });
    await lost.run(() => net('ok'));
    ok('an ask whose answer was lost shows up', (await lost.run(() => people.pals())).sent[0] === 'Leo');
    const l1 = (await lost.run(() => people.pals())).link;
    await lost.run(() => {
      net('lost', 'invite');
      return fails(() => people.newLink());
    });
    await lost.run(() => net('ok'));
    const l2 = (await lost.run(() => people.pals())).link;
    ok(
      'a new link whose answer was lost',
      l2 !== l1 && l2.includes((await sql`select friend from players where name = 'Lost'`)[0].friend),
    );
    await lost.run(async () => {
      net('lost', '"sync"');
      E.S.hints = 9;
      people.changed(0);
      await pause(200);
      net('ok');
      people.changed(0);
      await pause(500);
    });
    ok('a save whose answer was lost counts once', await lost.run(() => E.S.hints === 9 && !E.S.acct.dirty));
    // the finished daily waits for a connection, and so do solved levels
    const q = await lost.run(() => people.deal(E.dayKey())),
      ls = log(q.n, String(solve(q.n, q.r)));
    ahead += 90000;
    await lost.run(async l => {
      net('off');
      const day = E.dayKey();
      people.tell(day, l);
      E.S.daily[day] = { ms: l.at(-1)[0], stars: 3 };
      E.S.post = { id: day, ms: l.at(-1)[0], log: l, at: Date.now() };
      await people.post();
    }, ls);
    ok('kept offline', await lost.run(() => !!E.S.post.id));
    await lost.run(async () => {
      net('ok');
      fire('online');
      await pause(600);
    });
    ok(
      'handed in later',
      (await lost.run(() => !E.S.post.id)) &&
        !(await lost.run(() => people.standings('day'))).off &&
        (await lost.run(() => people.standings('day'))).me !== null,
    );
    await lost.stop();

    /* ---------- the bot check ---------- */
    const human = await device({
      metas: { 'pd-human': 'data:text/javascript,export const ticket = async () => ({ "x-ticket": "not-a-script" })' },
    });
    await old18(human);
    await human.run(() => people.sendCode('human@example.com'));
    ok('the mail goes out with a ticket', tickets.at(-1) === 'not-a-script');
    const stuck = await device({
      metas: { 'pd-human': 'data:text/javascript,export const ticket = () => new Promise(() => { })' },
    });
    await old18(stuck);
    ok(
      'a check that never ends holds nobody up',
      (await stuck.run(() => people.sendCode('stuck@example.com'))).sent && tickets.at(-1) === null,
    );

    /* ---------- the iPhone app ---------- */
    const ios = await device({ app: true, age: { known: true, under: false } });
    ok('the phone knows the age', (await ios.run(() => people.prepare())) === 'email');
    await ios.run(async () => {
      await people.sendCode('ios@example.com');
      await people.enterCode('123456');
      await people.setName('Appley');
    });
    ok(
      'the session is in the keychain',
      await ios.run(
        () => /^[0-9a-f]{64}$/.test(keys.get('session')) && !store.get('pepperdoku1').includes(keys.get('session')),
      ),
    );
    ok(
      'and works',
      await ios.run(() => people.pals().then(p => /^https:\/\/.*\/s\/friend#[a-z0-9]{10}$/.test(p.link))),
    );
    await ios
      .run(async () => {
        E.G = E.R = null;
        E.S.lvl = 60;
        E.S.rush.best = 4;
        center.start(() => 3);
        await pause(1900);
      })
      .catch(e => ok('game center', false, e.message));
    const gc = await ios.run(() => calls);
    ok(
      'Game Center gets awards and scores',
      gc.some(
        c =>
          c[0] === 'unlock' &&
          c[1].includes('pepperdoku.levels50') &&
          c[1].includes('pepperdoku.rush3') &&
          !c[1].includes('pepperdoku.cards16'),
      ) && gc.some(c => c[0] === 'submit' && c[1] === 'pepperdoku.rush' && c[2] === 4),
      gc,
    );
    ok(
      'its button opens it',
      (await ios.run(() => center.open())).live && (await ios.run(() => calls)).some(c => c[0] === 'open'),
    );
    await ios.run(() => people.signOut());
    ok('signed out: the keychain is empty', !(await ios.run(() => keys.has('session'))));
    const young = await device({ app: true, age: { known: true, under: true, ms: 900 } });
    ok('a phone that is slow to say', (await young.run(() => people.prepare())) === 'age');
    await old18(young);
    const cut = await young.run(async () => {
      net('late', '"code"', 900);
      return fails(() => people.sendCode('young@example.com'));
    });
    ok(
      'under 13 after all, while the code was on its way',
      cut?.young &&
        (await young.run(() => people.entry())) === 'young' &&
        (await young.run(() => heard)).some(h => h[0] === 'people'),
      cut,
    );
    const inTime = await device({ app: true, age: { known: true, under: true, hand: true } });
    await inTime.run(() => people.prepare());
    await old18(inTime);
    const cut2 = await inTime.run(async () => {
      await people.sendCode('intime@example.com');
      net('late', '"enter"', 200);
      setTimeout(tellAge, 50);
      return fails(() => people.enterCode('123456'));
    });
    ok(
      'or while signing in: out again, also on the server',
      cut2?.young &&
        !(await inTime.run(() => people.on() || keys.has('session'))) &&
        (await steady(
          async () =>
            !(await sql`select 1 from sessions s join accounts a on a.uid = s.uid where a.email = 'intime@example.com'`)
              .length,
        )),
      cut2,
    );
    const mute = await device({ app: true });
    ok('a phone that never says: the question', (await mute.run(() => people.prepare())) === 'age');

    /* ---------- without a server ---------- */
    const alone = await device({ metas: { 'pd-api': '' } });
    ok(
      'no server: nothing is asked',
      await alone.run(async () => {
        people.changed();
        people.watch(1);
        people.begin(E.dayKey());
        await people.post();
        await people.refresh();
        return !people.api && !people.on() && !sent.length && people.solved(1, 5, 1, [], {}) === null;
      }),
    );
  } catch (e) {
    fails++;
    console.log('FAIL', e.message);
  }
  for (const w of all) await w.terminate();
  server.close();
  console.log(
    `${count} checks`,
    fails ? `FAILS ${fails}` : 'all passed',
    STAND ? '(engine.js is not there yet: a stand-in was used)' : '',
  );
  process.exit(fails ? 1 : 0);
}
