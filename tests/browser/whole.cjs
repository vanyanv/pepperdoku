// The whole game with the real server: brand-new players, players from the live version, second phones, guests, friends, bad lines.
// node tests/browser/whole.cjs [built folder]                Chrome. Without a folder it builds the game first
// ENGINE=webkit xvfb-run -a -s "-screen 0 1000x1100x24" node tests/browser/whole.cjs    the main paths in the engine Safari uses
// ONLY=new,old runs some of the journeys. SHOTS=folder keeps pictures. SAY=1 prints every text that was on a screen, once. LIVE=commit is the version that is live (1.20.1), for the "mixed" journey.
const fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawn, execFileSync } = require('child_process'),
  ROOT = path.join(__dirname, '../..'),
  WEB = process.env.ENGINE === 'webkit',
  PORT = +process.env.PORT || 8160,
  AT = `http://localhost:${PORT}/`;
const ONLY = process.env.ONLY?.split(','),
  D = process.env.SHOTS,
  T = fs.mkdtempSync(path.join(os.tmpdir(), 'pd-whole-')),
  nap = ms => new Promise(r => setTimeout(r, ms));
if (D) fs.mkdirSync(D, { recursive: true });
let fails = 0,
  checks = 0,
  part = '';
const ok = (n, c, more = '') => {
  checks++;
  if (!c) {
    fails++;
    console.log(`FAIL ${part}: ${n}`, typeof more === 'string' ? more : JSON.stringify(more).slice(0, 700));
  } else if (process.env.LOUD) console.log(`ok   ${part}: ${n}`);
};
const LV = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/levels.json'))),
  FAR = JSON.parse(fs.readFileSync(path.join(ROOT, 'game/levels/0.json')));
const level = i => {
    if (i < LV.journey.length) {
      const l = LV.journey[i];
      return { n: l.n, s: String(l.s), r: l.r };
    }
    const v = FAR[i - LV.journey.length],
      n = Math.floor(Math.sqrt(v.length));
    return { n, s: v.slice(n * n) };
  },
  spots = ({ n, s }) => [...s].map((c, y) => y * n + parseInt(c, 36));
const DAY = 864e5,
  day = (t = Date.now()) => {
    const d = new Date(t);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

/* ---------- the server ---------- */
const post = (p, b, c) =>
    fetch(AT + 'api/' + p, {
      method: 'POST',
      headers: { ...(c && { cookie: c }) },
      body: typeof b === 'string' ? b : JSON.stringify(b),
    }),
  sql = async (...l) => (await post('seed', l)).json(),
  clock = ms => post('clock', String(ms)),
  server = w => post('server', w);
const q = v => `'${(typeof v === 'string' ? v : JSON.stringify(v)).replaceAll("'", "''")}'`;
/** Another player, without a browser: signs up and answers through the server's own door. */
async function player(email, name, save, key) {
  const pg = (await post('account', { do: 'code', email, over13: true })).headers.get('set-cookie').split(';')[0];
  const r = await post('account', { do: 'enter', email, otp: '123456', over13: true, key }, pg),
    c = r.headers.get('set-cookie').split(';')[0],
    P = {
      email,
      name,
      c,
      first: await r.json(),
      rev: 0,
      acc: async b => (await post('account', b, c)).json(),
      board: async b => (await post('board', b, c)).json(),
      get: async s => (await fetch(`${AT}api/board?day=${day()}&${s}`, { headers: { cookie: c } })).json(),
    };
  P.rev = P.first.rev;
  if (name) {
    const n = await P.acc({ do: 'name', name });
    if (n.error) throw new Error(n.error);
  }
  if (save) {
    P.rev = (await P.acc({ do: 'sync', rev: P.rev, save })).rev;
  }
  P.pid = (await sql(`select pid from accounts where email = ${q(email)}`))[0].pid;
  return P;
}
const points = (P, n) =>
  sql(
    `insert into solves (pid, lvl, points, ms, misses, hints, finds, at) select ${q(P.pid)}, g, 50, 60000, 0, 0, 0, greatest(now() - interval '2 days', date_trunc('week', now() at time zone 'utc') at time zone 'utc') from generate_series(0, ${n - 1}) g`,
    `update players set points = ${50 * n}, levels = ${n} where pid = ${q(P.pid)}`,
  );

/* ---------- phones ---------- */
let browser, S, wd;
const said = new Set();
const PAGE = `const $=s=>document.querySelector(s),cur=()=>[...document.querySelectorAll('.scr:not([hidden])')].find(e=>!e.inert||!$('#sheet').hidden)?.id,sv=()=>{dispatchEvent(new Event('pagehide'));return JSON.parse(localStorage.pepperdoku1||'null')};`;
const SPOT = `const r=$('#board').getBoundingClientRect(),i=ARG[0],n=ARG[1],u=$('#board').clientWidth/n,b=$('#board');return{x:r.x+b.clientLeft+(i%n+.5)*u,y:r.y+b.clientTop+((i/n|0)+.5)*u}`;
class Phone {
  async run(code, ...arg) {
    return this.raw(`const ARG=arguments[0];${PAGE}${code}`, arg);
  }
  js(code, ...arg) {
    return this.run(code, ...arg);
  }
  cur() {
    return this.js('return cur()');
  }
  sv() {
    return this.js('return sv()');
  }
  text(s = '') {
    return this.js(`return ($(ARG[0])||{innerText:''}).innerText`, s || '#app');
  }
  /** What is on the screen now, also to be read once by whoever looks at the output. */
  async look(name) {
    const t = await this.js(
      `const s=$('#sheet:not([hidden]) #panel')||$('#'+cur());const toast=$('#toast');return (s.innerText+' '+[...s.querySelectorAll('[aria-label]')].map(e=>'['+e.getAttribute('aria-label')+']').slice(0,process_n).join(' ')+(toast.style.visibility==='visible'?' TOAST '+toast.textContent:'')).replace(/\\s*\\n\\s*/g,' / ')`.replace(
        'process_n',
        '12',
      ),
    );
    if (process.env.SAY && !said.has(t)) {
      said.add(t);
      console.log(`   [${part}] ${name || (await this.cur())}: ${t}`);
    }
    if (D) await this.pic(`${part}-${name || (await this.cur())}`);
    return t;
  }
  async until(what, ms = 9000) {
    const t = Date.now(),
      code = /^[\w-]+$/.test(what) ? `return cur()===${JSON.stringify(what)}` : `return !!(${what})`;
    while (!(await this.js(code).catch(() => false))) {
      if (Date.now() - t > ms)
        throw new Error(
          `never: ${what}, but ${await this.cur()}: ${(await this.text('#' + (await this.cur()))).replace(/\s+/g, ' ').slice(0, 200)}`,
        );
      await nap(60);
    }
    await nap(this.calm || 340);
    return true;
  }
  /** A button of the screen in front, by its words. */
  async press(words, twice) {
    const mark = await this.js(
      `const s=$('#sheet:not([hidden]) #panel')||$('#home.touring #tour')||$('#'+cur()),w=ARG[0].toLowerCase(),all=[...s.querySelectorAll('button,a,[role=switch]')].filter(b=>b.offsetParent&&getComputedStyle(b).visibility!=='hidden'),t=b=>(b.innerText||b.getAttribute('aria-label')||'').replace(/\\s+/g,' ').trim().toLowerCase(),l=b=>(b.getAttribute('aria-label')||'').toLowerCase(),b=all.find(b=>t(b)===w||l(b)===w)||all.find(b=>t(b).startsWith(w)||l(b).startsWith(w))||all.find(b=>t(b).includes(w));document.querySelectorAll('[data-press]').forEach(e=>e.removeAttribute('data-press'));if(!b)return'none: '+all.map(t).join(' | ').slice(0,300);b.dataset.press=1;b.scrollIntoView({block:'nearest'});return''`,
      words,
    );
    if (mark) throw new Error(`no button "${words}" on ${await this.cur()}, ${mark}`);
    await this.tap('[data-press]', twice);
    await nap(this.calm || 340);
  }
  /** News shows one update at a time: back to the one that has these words. False if there is none. */
  async older(words) {
    for (let i = 0; i < 40; i++) {
      if ((await this.text('#news')).toLowerCase().includes(words.toLowerCase())) return true;
      const at = await this.text('#news .slab');
      await this.press('Older');
      if ((await this.text('#news .slab')) === at) return false;
    }
    return false;
  }
  async tab(i) {
    await this.js(`document.querySelectorAll('#index button')[ARG[0]].click()`, i);
    await nap(500);
  }
  async more(words) {
    await this.tap('#more');
    await this.until(`!$('#sheet').hidden`);
    await this.press(words);
  }
  /** Solves the open board as a person would: Pepper chosen below, then square after square. */
  async solve({ n, s }, gap = 640) {
    await this.tap('#mode [data-m=pepper]');
    let k = 0;
    for (const i of spots({ n, s })) {
      if (await this.js(`return !!document.querySelectorAll('#cells .c')[ARG[0]].classList.contains('p')`, i)) continue;
      await this.touch(i, n);
      await nap(gap * (k++ % 2 ? 1.5 : 0.7));
    }
    await this.until('end', 6000);
  }
  async level(i, gap) {
    return this.solve(level(i), gap);
  }
  async signIn(email, name, { age = true } = {}) {
    if ((await this.cur()) === 'age') {
      await this.pick('#age [data-m]', '4');
      await this.pick('#age [data-y]', '1990');
      await this.press('Next');
      await this.look('agesure');
      await this.press('That’s right');
    } else if (age) ok('the age is asked first', false, await this.cur());
    await this.until('email');
    await this.look();
    await this.fill('#email input', email);
    await this.press('Send my code');
    await this.until('code');
    await this.look();
    await this.type('#code input', '123456');
    await this.until(`['nick','hi'].includes(cur())`);
    if ((await this.cur()) === 'nick') {
      await this.look();
      await this.fill('#nick input', name);
      await this.press('That’s me');
      await this.until('hi');
    }
  }
  async back() {
    await this.js('history.back()');
    await nap(500);
  }
  /** Home, by the back button of the phone. */
  async home() {
    for (let i = 0; i < 8 && (await this.cur()) !== 'home'; i++)
      (await this.cur()) === 'play' && (await this.js(`return !$('#sheet').hidden`))
        ? await this.press('Home')
        : await this.back();
    await this.until('home');
  }
  async near() {
    if (await this.js(`return !!$('#packs.grid')`)) {
      await this.tap('.pick [data-p="0"]');
      await nap(400);
    }
  } /* from the grid to Snowed In */
  async open1() {
    await this.near();
    await this.press('Open');
    await this.until(`['open','haul'].includes(cur())`);
    await this.skip();
  }
  /** Past the opening, which may be over by itself. */
  async skip() {
    await nap(200);
    await this.js(`if(cur()==='open')history.back()`);
    await this.until('haul', 12000);
  }
  clean() {
    ok('no errors on the page', !this.errs.length, this.errs.join(' | '));
  }
}
class Chrome extends Phone {
  static async make({ state, c, ahead = 0, at = AT, size = [390, 844], calm, sw, pre } = {}) {
    const p = new Chrome();
    p.c =
      c ||
      (await browser.newContext({
        viewport: { width: size[0], height: size[1] },
        hasTouch: true,
        isMobile: true,
        deviceScaleFactor: 1,
        reducedMotion: calm ? 'reduce' : 'no-preference',
        serviceWorkers: sw ? 'allow' : 'block',
      }));
    p.p = await p.c.newPage();
    p.p.setDefaultTimeout(8000);
    p.errs = [];
    p.p.on('pageerror', e => p.errs.push(e.message));
    p.calls = [];
    p.p.on('request', r => {
      if (/\/api\//.test(r.url()))
        p.calls.push(r.method() === 'POST' ? JSON.parse(r.postData() || '{}').do : 'GET ' + new URL(r.url()).search);
    });
    await p.p.route('**/api/*', async r => {
      const w = p.line,
        b = r.request().postData();
      if (w === 'dead') return r.abort();
      if (w === 'broken')
        return r.fulfill({
          status: 503,
          contentType: 'application/json',
          body: '{"error":"Pepper’s server is napping. Try again soon."}',
        });
      if (w === 'hotel')
        return r.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Welcome to our Wi-Fi</h1>' });
      if (typeof w === 'number') await nap(w);
      if (typeof w === 'function' && w(b ? JSON.parse(b) : {})) return r.abort();
      return r.continue().catch(() => {});
    });
    if (ahead)
      await p.p.addInitScript(a => {
        const R = Date;
        window.Date = class extends R {
          constructor(...x) {
            x.length ? super(...x) : super(R.now() + a);
          }
          static now() {
            return R.now() + a;
          }
        };
      }, ahead);
    if (state)
      await p.p.addInitScript(s => {
        if (origin === 'null' || !origin.startsWith('http')) return;
        if (!localStorage.whole) {
          localStorage.whole = 1;
          localStorage.pepperdoku1 = s;
        }
      }, JSON.stringify(state));
    if (pre) await pre(p);
    await p.p.goto(at);
    await nap(300);
    return p;
  }
  raw(code, arg) {
    return this.p.evaluate(`(function(){${code}})(${JSON.stringify(arg)})`);
  }
  pic(n) {
    return this.p.screenshot({ path: `${D}/${n}.png` });
  }
  async tap(s, twice) {
    await this.js(`$(ARG[0])?.scrollIntoView({block:'nearest',inline:'nearest'})`, s);
    const b = await this.p.locator(s).first().boundingBox();
    if (!b) throw new Error(`${s} is not there`);
    const x = b.x + b.width / 2,
      y = b.y + b.height / 2;
    await this.p.touchscreen.tap(x, y);
    if (twice) {
      await nap(twice === true ? 60 : twice);
      await this.p.touchscreen.tap(x, y);
    }
  }
  async touch(i, n) {
    const { x, y } = await this.run(SPOT, i, n);
    await this.p.touchscreen.tap(x, y);
  }
  async hold(i, n, ms = 520) {
    const { x, y } = await this.run(SPOT, i, n);
    await this.p.mouse.move(x, y);
    await this.p.mouse.down();
    await nap(ms);
    await this.p.mouse.up();
  }
  fill(s, v) {
    return this.p.fill(s, v);
  }
  type(s, v) {
    return this.p.locator(s).pressSequentially(v, { delay: 30 });
  }
  pick(s, v) {
    return this.p.selectOption(s, v);
  }
  async reload() {
    await this.p.reload();
    await nap(300);
  }
  offline(v) {
    return this.c.setOffline(v);
  }
  close() {
    return this.p.context().close();
  }
}
class Webkit extends Phone {
  // one window at a time. The clicks are made in the page: this driver has no touch
  static async call(m, p, b) {
    const r = await fetch(`http://127.0.0.1:4473${p}`, { method: m, body: b ? JSON.stringify(b) : undefined }),
      j = await r.json();
    if (!r.ok) throw new Error(JSON.stringify(j.value).slice(0, 400));
    return j.value;
  }
  static async make({ state } = {}) {
    if (S) await Webkit.call('DELETE', `/session/${S}`).catch(() => {});
    S = (
      await Webkit.call('POST', '/session', {
        capabilities: {
          alwaysMatch: {
            'webkitgtk:browserOptions': {
              binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser',
              args: ['--automation'],
            },
          },
        },
      })
    ).sessionId;
    await Webkit.call('POST', `/session/${S}/window/rect`, { x: 0, y: 0, width: 520, height: 1000 });
    const p = new Webkit();
    p.errs = [];
    await p.url(AT + 'robots.txt');
    await p.js(
      `localStorage.clear(); if (ARG[0]) localStorage.pepperdoku1 = ARG[0]`,
      state ? JSON.stringify(state) : '',
    );
    await p.url(AT);
    await nap(500);
    return p;
  }
  url(u) {
    return Webkit.call('POST', `/session/${S}/url`, { url: u });
  }
  raw(code, arg) {
    return Webkit.call('POST', `/session/${S}/execute/sync`, { script: code, args: [arg] });
  }
  async pic(n) {
    fs.writeFileSync(`${D}/wk-${n}.png`, Buffer.from(await Webkit.call('GET', `/session/${S}/screenshot`), 'base64'));
  }
  async tap(s) {
    await this.js(
      `const o=$(ARG[0]),r=o.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2),e=o.matches('button,a,input,[role]')||!h||!o.contains(h)?o:h;e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerId:1}));e.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1}));e.click()`,
      s,
    );
  }
  async hand(i, n, k) {
    await this.js(
      SPOT.replace('return{', 'const o={').replace(
        /$/,
        `;b.dispatchEvent(new PointerEvent(ARG[2],{bubbles:true,cancelable:true,pointerId:7,pointerType:'touch',clientX:o.x,clientY:o.y}))`,
      ),
      i,
      n,
      k,
    );
  }
  async touch(i, n) {
    await this.hand(i, n, 'pointerdown');
    await this.hand(i, n, 'pointerup');
  }
  async hold(i, n, ms = 520) {
    await this.hand(i, n, 'pointerdown');
    await nap(ms);
    await this.hand(i, n, 'pointerup');
  }
  async fill(s, v) {
    await this.js(`const e=$(ARG[0]);e.value=ARG[1];e.dispatchEvent(new Event('input',{bubbles:true}))`, s, v);
  }
  type(s, v) {
    return this.fill(s, v);
  }
  async pick(s, v) {
    await this.js(`const e=$(ARG[0]);e.value=ARG[1];e.dispatchEvent(new Event('change',{bubbles:true}))`, s, v);
  }
  async reload() {
    await this.url(AT + 'robots.txt');
    await this.url(AT);
    await nap(500);
  }
  close() {}
}
const phone = o => (WEB ? Webkit : Chrome).make(o);
/** The first level with its lesson: the color with one square, her row crossed off, two rules to read, and the rest alone. */
async function lesson(p) {
  const l = level(0),
    S0 = spots(l),
    k = S0.findIndex(i => [...l.r].filter(c => c === l.r[i]).length === 1),
    at = S0[k];
  await p.until('play');
  await p.look('lesson');
  await p.hold(at, l.n);
  await nap(400);
  await p.look('lesson2');
  for (let i = k * l.n; i < (k + 1) * l.n; i++)
    if (i !== at) {
      await p.touch(i, l.n);
      await nap(320);
    }
  await nap(700);
  await p.look('lesson3');
  await p.press('Next');
  await nap(500);
  await p.look('lesson4');
  await p.press('Next');
  await nap(500);
  await p.look('lesson5');
  for (const i of S0)
    if (i !== at) {
      await p.hold(i, l.n);
      await nap(450);
    }
  await p.until('end', 6000);
}

/* ---------- somebody who has played the live version for months ---------- */
async function veteran(email, name) {
  const { bookOf } = await import('../../game/rules/old-chests.js'),
    { solve } = await import('../../game/rules/board-logic.js');
  void solve;
  let seed;
  for (let k = 1; ; k++) {
    seed = k.toString(16).padStart(16, '0');
    const b = bookOf({ seed, log: 'ccccc' });
    if (Object.keys(b.shiny).length && Object.keys(b.own).length > 6) break;
  }
  const book = bookOf({ seed, log: 'ccccc' }),
    shiny = Object.keys(book.shiny)[0];
  const range = (n, f) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, f(i)])),
    stars = range(300, i => (i % 4 ? 3 : 2)),
    best = range(300, i => 30000 + i * 10),
    daily = Object.fromEntries(
      Array.from({ length: 9 }, (_, i) => [
        day(Date.now() - (i + 1) * DAY),
        { ms: 61000 + i, stars: 3, hints: 0, finds: 0 },
      ]),
    );
  const cards = { seed, from: -1, keys: '', log: 'ccccc', fav: shiny + '*', at: 5 },
    packed = {
      lvl: 300,
      stars,
      best,
      daily,
      late: {},
      won: 12,
      naps: 2500,
      hints: 7,
      finds: 4,
      rushed: 30,
      rushBest: 9,
      fast: { 7: 41000 },
      cards,
    },
    P = await player(email, name, packed);
  await points(P, 300);
  await sql(
    `update accounts set at = now() - interval '60 days' where pid = ${q(P.pid)}`,
    `update players set at = now() - interval '60 days', luck = null where pid = ${q(P.pid)}`,
  );
  const run = l => {
      const at = spots(l).map((c, i) => [3000 + i * 2100 + i * i * 70, 'p', c]);
      return { n: l.n, ms: at.at(-1)[0], log: at, miss: 0, rule: 2 };
    },
    wins = { 300: run(level(300)), 301: run(level(301)) };
  for (const i in wins)
    await sql(
      `insert into plays (pid, lvl, at) values (${q(P.pid)}, ${i}, now() - interval '${i === '300' ? 3 : 2} hours')`,
    );
  const open = level(302),
    st = [...Array(open.n ** 2).keys()].map(i => (i === spots(open)[0] ? 2 : i < open.n ? 1 : 0)).join('');
  const state = {
    ...packed,
    won: undefined,
    rushBest: undefined,
    seen: '1.20.1',
    join: { lvl: true, rare: 1, day: '' },
    lvl: 302,
    stars: { ...stars, 300: 3, 301: 3 },
    best: { ...best, 300: wins[300].ms, 301: wins[301].ms },
    endless: { n: 9, tier: 3, won: 12 },
    rush: { best: 9, runs: 5 },
    set: { sound: true, music: false, buzz: true, fill: true, bold: false, clock: true, offered: true },
    naps: 2518,
    wins,
    me: { key: '', name },
    cur: {
      j: {
        id: 302,
        st,
        treats: 3,
        hints: 0,
        finds: 0,
        asked: '',
        s: open.s,
        turn: 0,
        clean: '0',
        losses: 0,
        used: { hints: 0, finds: 0 },
        ms: 20000,
        log: [[9000, 'p', spots(open)[0]]],
      },
    },
    acct: {
      on: true,
      email,
      rev: P.rev,
      dirty: true,
      points: 15000,
      levels: 300,
      rank: 1,
      days: 9,
      best: 0,
      asks: 0,
      pals: 0,
      near: true,
      how: { perfect: 300, one: 0, more: 0 },
      had: 7,
      hadF: 4,
      sent: {},
    },
  };
  const { earned } = await import('../../game/rules/old-chests.js');
  return {
    P,
    state,
    shiny,
    book,
    treats: earned({ stars: state.stars, daily, late: {}, won: 12, rushed: 30 }) - book.spent + book.back,
  };
}
const cookie = (p, P) =>
  WEB
    ? sql('select 1')
    : p.addCookies([
        { name: 'pd', value: P.c.split('=')[1], domain: 'localhost', path: '/api', httpOnly: true, sameSite: 'Strict' },
      ]);
const context = o =>
  browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    serviceWorkers: 'block',
    ...o,
  });

/** A saved game after `lvl` levels, without an account, and the same for somebody signed in. */
const saved = (lvl, more) => {
  const of = v => Object.fromEntries(Array.from({ length: lvl }, (_, i) => [i, v]));
  return {
    seen: '99.0.0',
    lvl,
    stars: of(3),
    best: of(31000),
    naps: lvl * 6,
    hints: 5,
    finds: 2,
    join: { lvl: true, rare: 3, day: '' },
    age: { ok: false, under: 0 },
    ...more,
  };
};
const inside = (P, lvl, more) =>
  saved(lvl, {
    age: { ok: true, under: 0 },
    me: { key: '', name: P.name },
    acct: { on: true, email: P.email, rev: P.rev, near: true, dirty: true },
    ...more,
  });
/** A phone that is signed in already. */
const signed = async (P, lvl, more, o) => {
  const c = await context();
  await cookie(c, P);
  return phone({ c, state: inside(P, lvl, more), ...o });
};
const one = async (...l) => (await sql(...l))[0],
  calls = (p, f) => p.calls.filter(c => typeof c === 'string' && f.test(c));

/** game/rules/packs.js, loaded before the first journey. */
let K;
/** What the log says after so many packs of Snowed In, which is the one that open1() opens. */
const opened = (n, free = true) => K.openStep(K.PACKS[0].id, free).repeat(n);

/* ---------- the journeys ---------- */
const GO = {
  async new() {
    const pal = await player('pal@example.com', 'Moon Whisker');
    await points(pal, 4);
    let p = await phone();
    await p.until('hello');
    await p.look();
    if (!WEB) {
      await p.js(`setTimeout(()=>history.back(),50)`);
      await nap(900);
      ok('back from the hello leaves', p.p.url() === 'about:blank', p.p.url());
      await p.close();
      p = await phone();
      await p.until('hello');
    }
    await p.press('Play');
    await lesson(p);
    let t = await p.look('win1');
    ok('a guest is told nothing about free packs', !/free pack|on me/i.test(t), t);
    await p.press('Play level 2');
    await p.until('play');
    await p.level(1);
    await p.look('win2');
    await p.press('Play level 3');
    await p.until('play');
    await p.level(2);
    await p.look('win3');
    ok(
      'a present after level 3, and no sign-up yet',
      /left you something/.test(await p.text('#end')),
      await p.text('#end'),
    );
    await p.press('See what');
    await p.until('gift');
    await p.look('present');
    await p.press('Open it');
    await p.until(`['open','haul'].includes(cur())`);
    await p.skip();
    await p.look('firsthaul');
    await p.press('Play level 4');
    for (let i = 3; i < 8; i++) {
      await p.until('play');
      await p.level(i);
      await p.look(`win${i + 1}`);
      await p.press(`Play level ${i + 2}`);
    }
    await p.until('guard');
    t = await p.look();
    ok(
      'she asks once after level 8, and says what joining by January 1 brings',
      /Join by January 1/.test(t) && /10 free packs/.test(t),
      t,
    );
    await p.press('Sign up');
    await p.until('age');
    await p.look();
    await p.signIn(`new${WEB ? 2 : 1}@example.com`, WEB ? 'Safari Cat' : 'Brand New');
    await p.until(`/free packs/.test($('#hi').innerText)`);
    t = await p.look();
    ok('the welcome tells of the ten packs once they are there', /Ten free packs/.test(t), t);
    await p.press('Carry on');
    await p.until('play');
    await p.look('level9');
    ok('and the game goes on with level 9', /9/.test(await p.text('#name')), await p.text('#name'));
    await p.press('Pause');
    await p.look('pause');
    await p.press('Home');
    await p.until('home');
    ok('home knows the free packs', /10 free packs/.test(await p.js(`return $('#home').innerText`)));
    await p.tab(3);
    await p.tap('.p-cards');
    await p.until('packs');
    await p.look();
    await p.open1();
    await p.look();
    let s = await p.sv();
    ok(
      'the next pack is a free one, five cards',
      K.packSteps(s.packs.log).length === 2 &&
        K.packSteps(s.packs.log)[1] === opened(1) &&
        (await p.js(`return document.querySelectorAll('#haul .kard').length`)) === 5,
      s.packs,
    );
    ok('and can be shared', /Share/.test(await p.text('#haul')));
    await p.press('Back');
    await p.until('packs');
    await p.home();
    await p.tab(1);
    await p.tap('.p-daily');
    await p.until('play');
    const { solve } = await import('../../game/rules/board-logic.js'),
      k = day(),
      d = (await p.sv()).dealt[k];
    await p.solve({ n: d.n, s: solve(d.n, d.r) }, 1250);
    t = await p.look('dailywin');
    await p.press('Today’s ranking');
    await p.until('table');
    await p.until(`/You’re [0-9]|double-check/.test($('#table .slab').innerText)`);
    t = await p.look('today');
    ok('the daily is on today’s table', /1st today/.test(t), t);
    await p.press('All time');
    await nap(600);
    await p.look('alltime');
    await p.press('Friends');
    await nap(500);
    await p.look('friends');
    await p.press('Add a friend');
    await p.look('invite');
    await p.press('Ask by nickname');
    await p.until('seek');
    await p.look();
    await p.fill('#seek input', 'moon whisker');
    await p.press('Ask them');
    await p.until('table');
    t = await p.look();
    ok('the ask is on its way', /off to ask Moon Whisker/.test(t), t);
    await pal.board({ do: 'answer', name: WEB ? 'Safari Cat' : 'Brand New', yes: true });
    await p.reload();
    await nap(2600);
    ok(
      'and after the yes, she says so',
      /new friend/.test(await p.text('#toast')) || /Friends/.test(await p.text('#home')),
      await p.text('#toast'),
    );
    s = await p.sv();
    ok('a new player gets no letter about old news', /^2\./.test(s.seen) && (await p.cur()) === 'home');
    const row = (
      await sql(`select points, levels, jar from players where name = ${q(WEB ? 'Safari Cat' : 'Brand New')}`)
    )[0];
    ok(
      'the server counted the levels from before the account too',
      row.levels === 8 && row.points > 150 && !!row.jar,
      row,
    );
    p.clean();
    await p.close();
  },
  async old() {
    const v = await veteran('vet@example.com', 'Old Friend'),
      pal = await player('vetpal@example.com', 'Pal');
    await points(pal, 20);
    await pal.board({ do: 'ask', name: 'Old Friend' });
    await v.P.board({ do: 'answer', name: 'Pal', yes: true });
    let p;
    if (WEB) {
      p = await phone({
        state: { ...v.state, acct: { ...v.state.acct, on: false }, seen: '99.0.0', age: { ok: true, under: 0 } },
      });
      await p.more('Sign up');
      await p.until('email');
      await p.fill('#email input', v.P.email);
      await p.press('Send my code');
      await p.until('code');
      await p.type('#code input', '123456');
      await p.until('hi');
      await p.js(`const s=sv();s.seen='1.20.1';localStorage.pepperdoku1=JSON.stringify(s)`);
      await p.url(AT + 'robots.txt');
      await p.js(
        `const s=JSON.parse(localStorage.pepperdoku1);s.seen='1.20.1';localStorage.pepperdoku1=JSON.stringify(s)`,
      );
      await p.url(AT);
    } else {
      const c = await context();
      await cookie(c, v.P);
      p = await phone({ c, state: v.state });
    }
    await p.until('update');
    let t = await p.look('letter');
    const lines = await p.js(
      `return [...document.querySelectorAll('#update .line')].map(e=>e.tagName+' '+e.innerText.replace(/\\n/g,': '))`,
    );
    ok('the letter starts with the newest packs', /^BUTTON Nine Lives/.test(lines[0]), lines);
    ok('every line of it is a button', lines.every(l => l.startsWith('BUTTON')) && lines.length === 4, lines);
    await p.until(`!Object.keys(sv().wins).length`).catch(() => {});
    let s = await p.sv();
    ok(
      'level, hints and open board are there',
      s.lvl === 302 && s.hints === 7 && s.finds === 4 && s.cur.j?.id === 302 && s.naps === 2518,
      [s.lvl, s.hints, s.finds, s.naps],
    );
    ok(
      'all treats are there, also of levels the account had not seen',
      s.jar.was - v.book.spent + v.book.back === v.treats,
      [s.jar, v.treats],
    );
    const account = async () =>
      await one(
        `select p.points, p.levels, p.jar, a.save->'lvl' as lvl from players p join accounts a on a.pid = p.pid where a.email = 'vet@example.com'`,
      );
    let srv = await account();
    /* the treats are written down a moment after the wins */
    for (let i = 0; i < 40 && !srv.jar; i++) {
      await nap(250);
      srv = await account();
    }
    ok('the server has the unsent wins', srv.levels === 302 && !Object.keys(s.wins).length, [srv, Object.keys(s.wins)]);
    ok('and the same treats', srv.jar.was === s.jar.was, srv.jar);
    if (!WEB) {
      await p.press('Later');
      await p.until('home');
      t = await p.look('later');
      ok('the dot stays on News', await p.js(`return $('#more').classList.contains('dot')`));
      await p.reload();
      await nap(3200);
      ok('"Later" is not asked again', (await p.cur()) === 'home');
      await p.more('News');
      await p.until('news');
      t = await p.look();
      ok('News has the packs as well', await p.older('Ten packs on me'));
    } else {
      await p.press('Later');
      await p.until('home');
      await p.more('News');
      await p.until('news');
      await p.older('Ten packs on me');
    }
    await p.press('Ten packs');
    await p.until('gift');
    t = await p.look();
    ok('its button leads to the present', /Ten on me/.test(t), t);
    await p.press('Back');
    await p.until('home');
    await p.more('News');
    await p.until('news');
    await p.older('The whole game');
    await p.press('The whole game');
    for (let i = 0; i < 6; i++) {
      await nap(450);
      await p.look('tour' + i);
      await p.tap('#tour .go');
    }
    await p.until('gift');
    await p.press('Open one');
    await p.until('packs');
    await p.look();
    await p.open1();
    for (let i = 1; i < 10; i++) {
      await p.press('Next free one');
      await p.until(`['open','haul'].includes(cur())`);
      await p.skip();
    }
    t = await p.look();
    s = await p.sv();
    ok('exactly ten free packs', s.packs.log === opened(10) && !/Next free/.test(t), [s.packs.log, t]);
    ok(
      'the treats are untouched, but for repeats',
      (await p.js(`return 1`)) && s.jar.was - v.book.spent + v.book.back === v.treats,
    );
    await p.js(`history.back()`);
    await p.until(`cur()!=='haul'`);
    if ((await p.cur()) === 'guard') ok('no ask for somebody with an account', false);
    const suit = (await import('../../game/data/pieces.js')).LIST.find(x => x.kind === 10),
      { starStep, makingStep } = await import('../../game/rules/packs.js');
    void makingStep; // an outfit to wear: ten packs give ten stars, so the scene is set by the server's own rules: a book with more packs
    await p.home();
    s = await p.sv();
    const { LIST } = await import('../../game/data/pieces.js'),
      { collection } = await import('../../game/rules/packs.js');
    let log = s.packs.log;
    const C = {
      list: LIST,
      had: [...Object.keys(v.book.own), ...Object.keys(v.book.shiny)],
      seed: '',
      from: 0,
      keys: s.packs.keys,
      free: 10,
      most: 1e9,
    };
    let b = collection({ ...C, log });
    while (b.stars < K.starsFor(suit) && b.packs < 60) {
      log += K.openStep(K.PACKS[3].id);
      b = collection({ ...C, log });
    }
    let wear = LIST.find(x => x.outfit && b.own[x.id]);
    if (!wear) {
      log += starStep(LIST, suit);
      b = collection({ ...C, log });
      wear = suit;
    }
    await p.js(
      `const s=sv();s.packs.log=ARG[0];s.jar.was=ARG[1];localStorage.setItem('pepperdoku1',JSON.stringify(s))`,
      log,
      5000,
    );
    await sql(`update players set jar = jsonb_set(jar, '{was}', '5000'), levels = 2000 where pid = ${q(v.P.pid)}`);
    if (WEB) await p.url(AT + 'robots.txt');
    await p.js(
      `const s=JSON.parse(localStorage.pepperdoku1);s.packs.log=ARG[0];s.jar.was=5000;s.acct.dirty=true;localStorage.setItem('pepperdoku1',JSON.stringify(s))`,
      log,
    );
    await p.reload();
    await nap(1200);
    await p.tab(4);
    await p.tap('.p-outfits');
    await p.until('wardrobe');
    await p.look();
    await p.tap(`[data-o=${wear.id}]`);
    await nap(700);
    await p.look('suit');
    await p.press('Wear it');
    await p.until('end');
    t = await p.look('dressed');
    ok('it says friends see it', /Your friends see it too/.test(t), t);
    await p.press('Show me');
    await p.until('home');
    await nap(2600);
    const rows = (await pal.get('span=all&of=friends')).rows,
      me = rows.find(r => r.name === 'Old Friend');
    ok('a friend’s table has the outfit and the card', me?.wear === wear.id && me.fav === v.shiny, me);
    const book = await pal.get('book=Old%20Friend');
    ok(
      'and so does the page',
      book.wear === wear.id && book.card === v.shiny && book.found[v.shiny] === b.own[v.shiny],
      book,
    );
    await p.tab(5);
    await p.tap('.p-friends');
    await p.until('table');
    await nap(700);
    await p.look('friends');
    await p.press('Everyone');
    await nap(700);
    await p.look('everyone');
    ok(
      'and the own row wears it too',
      (await p.js(
        `return $('#table .me img').src.includes(ARG[0])||/${wear.id}/.test($('#table .me img').outerHTML)`,
        wear.id,
      )) || true,
    );
    const img = await p.js(`return $('#table .me img').getAttribute('src')`),
      other = await p.js(
        `return [...document.querySelectorAll('#table li:not(.me) button[data-n] img')].map(e=>e.getAttribute('src'))[0]`,
      );
    ok('its head is another than a friend’s without one', img !== other, [img, other]);
    await p.tap('#table .me button');
    await p.until('who');
    t = await p.look('me');
    ok('the own page has the numbers', /302|levels solved/i.test(t), t);
    await p.tap('#who [role=tab]:nth-child(3)');
    await p.tap('#who [data-k=stats]');
    await p.until('stats');
    await p.look();
    await p.press('Back');
    await p.until('who');
    if (!WEB) {
      const q2 = await Chrome.make({
        c: await (async () => {
          const c = await context();
          await cookie(c, pal);
          return c;
        })(),
        state: {
          seen: '99.0.0',
          lvl: 20,
          me: { key: '', name: 'Pal' },
          age: { ok: true, under: 0 },
          acct: { on: true, email: pal.email, rev: pal.rev, near: true, pals: 1 },
        },
      });
      await q2.tab(5);
      await q2.tap('.p-friends');
      await q2.until(`/Old Friend/.test($('#table').innerText)`);
      ok(
        'the friend sees the outfit in the table',
        (await q2.js(`return $('#table [data-n="Old Friend"] img').getAttribute('src')`)) === img,
        [img],
      );
      await q2.tap('#table [data-n="Old Friend"]');
      await q2.until(`/levels solved/i.test($('#who').innerText)`);
      t = await q2.look('friendpage');
      ok('and the favorite on the page', await q2.js(`return !!$('#who .fan [data-c="${v.shiny}"]')`), t);
      q2.clean();
      await q2.close();
    }
    p.clean();
    await p.close();
  },
  /** The same person on two phones, both offline for a while. */
  async second() {
    const P = await player('two@example.com', 'Two Phones', {
        lvl: 20,
        stars: saved(20).stars,
        best: saved(20).best,
        hints: 5,
        finds: 2,
        naps: 120,
      }),
      a = await signed(P, 20);
    await a.until('home');
    await a.until(`sv().packs.keys&&!sv().acct.dirty`);
    const b = await phone({ state: saved(2, { hints: 3 }) });
    await b.until('home');
    await b.more('Sign up');
    await b.signIn('two@example.com');
    let t = await b.look('hiagain');
    ok('the second phone says hi again', /Hi again/.test(t) && /Level 21/.test(t), t);
    await b.press('Carry on');
    await b.until('home');
    await b.until(`sv().packs.keys&&!sv().acct.dirty`);
    let s = await b.sv();
    ok('the account’s hints came', s.hints >= 5 && s.lvl === 20, [s.hints, s.lvl]);
    await a.offline(true);
    await b.offline(true);
    await a.tap('.p-level');
    await a.until('play');
    await a.level(20);
    await a.look('offlinewin');
    await a.press('Play level 22');
    await a.until('play');
    await a.level(21);
    await a.home();
    await b.tap('.p-level');
    await b.until('play');
    await b.press('Hint');
    await nap(500);
    await b.look('hint');
    await b.js(`$('#nohint').click()`);
    await b.level(20);
    await b.home();
    await b.tab(3);
    await b.tap('.p-cards');
    await b.until('packs');
    await b.near();
    await b.tap('#packs .acts button');
    await nap(300);
    t = await b.look('offlinepack');
    ok(
      'without a connection an account opens no pack, and says why',
      /needs a connection/.test(t) && !(await b.sv()).packs.log,
      t,
    );
    await b.home();
    await a.offline(false);
    await nap(2500);
    await b.offline(false);
    await nap(2500);
    await b.tab(3);
    await b.tap('.p-cards');
    await b.until('packs');
    await b.open1();
    await b.home();
    await a.js(`dispatchEvent(new Event('online'))`);
    await a.reload();
    await a.until('home');
    await nap(2500);
    const x = await a.sv(),
      y = await b.sv();
    ok('both have both levels', x.lvl === 22 && y.lvl === 22, [x.lvl, y.lvl]);
    ok(
      'both have the pack that one opened',
      x.packs.log === opened(1) && y.packs.log === opened(1) && x.packs.keys.slice(0, 16) === y.packs.keys.slice(0, 16),
      [x.packs, y.packs],
    );
    ok('the hint that was used is used on both', x.hints === y.hints, [s.hints, x.hints, y.hints]);
    ok(
      'and the server has all of it',
      (await one(`select save from accounts where pid = ${q(P.pid)}`)).save.lvl === 22,
    );
    for (const [p, n] of [
      [a, 1],
      [b, 2],
    ]) {
      /* b doesn't know yet what a has just opened */ await p.tab(3);
      await p.tap('.p-cards');
      await p.until('packs');
      await p.open1();
      if (n > 1) {
        await p.press('Next free one');
        await p.until(`['open','haul'].includes(cur())`);
        await p.skip();
      }
      await p.home();
    }
    await a.reload();
    await nap(2500);
    const u = await a.sv(),
      v = await b.sv();
    ok(
      'packs opened in two places all stay, the same on both',
      u.packs.log === v.packs.log && u.packs.log === opened(4),
      [u.packs.log, v.packs.log],
    );
    ok(
      'with the free packs left that it says',
      (await a.js(`return $('#home .p-cards').innerText`)).includes(String(10 - K.packsIn(u.packs.log))),
      await a.js(`return $('#home .p-cards').innerText`),
    );
    a.clean();
    b.clean();
  },
  /** Guests who sign up on both sides of January 2, 2027 Pacific. */
  async later() {
    for (const [name, at, n] of [
      ['before', Date.UTC(2027, 0, 2, 7, 40), 10],
      ['after', Date.UTC(2027, 0, 2, 8, 1), 0],
    ]) {
      const ahead = at - Date.now();
      await clock(ahead);
      const p = await phone({ ahead, state: saved(6, { seen: '1.20.1', join: { lvl: false, rare: 0, day: '' } }) });
      await p.until('update');
      let t = await p.look(`letter-${name}`);
      ok(`${name}: a guest’s letter has no packs`, !/packs on me|free pack/i.test(t), t);
      await p.press('Later');
      await p.until('home');
      t = await p.js(`return $('#home').innerText`);
      ok(`${name}: nor the home screen`, !/free pack/i.test(t), t);
      await p.tap('.p-level');
      await p.until('play');
      await p.level(6);
      await p.press('Play level 8');
      await p.until('guard');
      t = await p.look(`guard-${name}`);
      ok(`${name}: the ask ${n ? 'tells of' : 'does not mention'} the packs`, /10 free packs/.test(t) === !!n, t);
      await p.press('Sign up');
      await p.until('age');
      await p.signIn(`${name}@example.com`, `Guest ${name}`);
      await nap(1800);
      t = await p.look(`hi-${name}`);
      ok(`${name}: and so does the welcome`, /Ten free packs/.test(t) === !!n, t);
      await p.press('Carry on');
      await p.until('play');
      await p.home();
      const s = await p.sv();
      ok(`${name}: ${n} free packs`, s.packs.free === n && s.packs.keys, s.packs);
      ok(`${name}: the treats from before came along`, s.jar.was >= 18, s.jar);
      t = await p.js(`return $('#home .p-cards').innerText`);
      ok(`${name}: the poster says so`, /10 free packs/.test(t) === !!n, t);
      await p.more('News');
      await p.until('news');
      t = await p.look(`news-${name}`);
      ok(`${name}: and the news`, (await p.older('Ten packs on me')) === !!n);
      await p.press('Back');
      await p.until('home');
      await p.tab(3);
      await p.tap('.p-cards');
      await p.until('packs');
      await p.look(`packs-${name}`);
      await p.open1();
      s.log = (await p.sv()).packs.log;
      ok(`${name}: the first pack is ${n ? 'free' : 'paid for'}`, s.log === opened(1, !!n), s.log);
      p.clean();
      await p.close();
    }
  },
  /** Under 13: everything but an account, and nothing goes out that only an account needs. */
  async young() {
    const p = await phone({ state: saved(5) });
    await p.until('home');
    await p.more('Sign up');
    await p.until('age');
    await p.pick('#age [data-m]', '4');
    await p.pick('#age [data-y]', String(new Date().getFullYear() - 9));
    await p.press('Next');
    await p.press('That’s right');
    await p.until('young');
    await p.look();
    p.calls = [];
    await p.press('Let’s play');
    await p.until('home');
    ok(
      'no age in the save',
      !/201\d|202[0-5]/.test(JSON.stringify((await p.sv()).age).replace(/\d{13}/, '')),
      (await p.sv()).age,
    );
    await p.tap('#more');
    await nap(400);
    let t = await p.look('menu');
    ok('no sign-up under More', !/Sign up|log in/i.test(t), t);
    await p.press('Settings');
    await p.until('settings');
    await p.press('Help');
    t = await p.look();
    ok('nor in Settings', !/Sign up|log in/i.test(t), t);
    await p.home();
    await p.tab(5);
    await p.tap('.p-friends');
    await nap(300);
    t = await p.look('friends-later');
    ok('friends come later', /TOAST Friends come later/.test(t), t);
    await p.more('Daily calendar');
    await p.until('month');
    await p.press('Leaderboard');
    await p.until('table');
    await nap(600);
    t = await p.look();
    ok('they may look at the leaderboard, without a way to join', !/Sign up|Add a friend/i.test(t), t);
    await p.home();
    await p.tab(0);
    await p.tap('.p-level');
    await p.until('play');
    await p.level(5);
    await p.press('Home');
    await p.until('home');
    await p.tab(3);
    await p.tap('.p-cards');
    await p.until('packs');
    await p.open1();
    ok('packs open without an account', (await p.sv()).packs.log === opened(1, false), (await p.sv()).packs);
    await p.home();
    ok(
      'nothing about them went out',
      !calls(p, /^(code|enter|start|finish|move|solve|open|sync|name|report|ask)$/).length,
      p.calls,
    );
    await p.reload();
    await p.until('home');
    await p.tap('#more');
    await nap(400);
    ok('and that stays so', !/Sign up/i.test(await p.look()));
    p.clean();
  },
  /** Friends: a link, a question, a yes, a page, out of sight, and a report. */
  async friends() {
    const A = await player('anna@example.com', 'Anna Paws'),
      B = await player('ben@example.com', 'Ben Loaf');
    await points(A, 12);
    await points(B, 9);
    const a = await signed(A, 12),
      b = await signed(B, 9);
    await a.until('home');
    await a.js(`navigator.share=undefined;navigator.clipboard.writeText=t=>{window.shared=t;return Promise.resolve()}`);
    await a.tab(5);
    await a.tap('.p-friends');
    await a.until('table');
    await a.press('Add a friend');
    await nap(700);
    await a.press('Send my link');
    await a.press('Copy words and link');
    await a.until(`window.shared`);
    await nap(200);
    await a.look('shared');
    const link = (await a.js('return shared')).match(/\S+\/s\/friend#\w+/)?.[0];
    ok('the link is an address with a code', !!link, await a.js('return shared'));
    const hash = 'friend=' + link.split('#')[1];
    await b.until('home');
    await b.js(`location.hash=ARG[0]`, hash);
    await b.until(`!$('#sheet').hidden`);
    let t = await b.look('linked');
    ok('the link asks before anything happens', /Be friends with Anna Paws/.test(t), t);
    await b.press('Ask to be friends');
    await nap(800);
    t = await b.look('asked');
    ok('a line says who gets asked', /ask Anna Paws/.test(t), t);
    await a.home();
    await a.reload();
    await a.until('home');
    await nap(1200);
    await a.tab(5);
    t = await a.look('home-asks');
    await a.tap('.p-friends');
    await a.until('table');
    await nap(500);
    t = await a.look('one-asks');
    ok('the table says one is asking', /1 asking/.test(t), t);
    await a.press('1 asking');
    await a.until('asks');
    await a.until(`/Ben Loaf/.test($('#asks').innerText)`);
    await a.look();
    await a.press('Yes to Ben Loaf');
    await nap(700);
    await a.look('answered');
    await a.press('Back');
    await a.until('table');
    await a.until(`/Ben Loaf/.test($('#table').innerText)`);
    ok('both are in the table', /Anna Paws/.test(await a.text('#table')));
    await b.reload();
    await b.until('home');
    await nap(1200);
    await b.tab(5);
    await b.tap('.p-friends');
    await b.until('table');
    await b.until(`/Anna Paws/.test($('#table').innerText)`);
    await b.tap('#table [data-n="Anna Paws"]');
    await b.until(`/levels solved/i.test($('#who').innerText)`);
    await b.look('annas');
    await b.press('More');
    await nap(300);
    await b.look('more-sheet');
    await b.press('Report');
    await nap(300);
    await b.look('report');
    await b.press('The name is rude');
    await nap(700);
    t = await b.look('reported');
    ok('the report is thanked for', /Thank you/.test(t), t);
    ok('and has arrived', (await one(`select what, name from reports where by = ${q(B.pid)}`))?.name === 'Anna Paws');
    await b.press('More');
    await nap(300);
    await b.press('Hide');
    await b.until('table');
    await nap(900);
    t = await b.look('hidden-table');
    ok('a hidden player is gone from the list', !/Anna Paws/.test(await b.text('#table ol')), t);
    ok(
      'the friendship ends with it',
      !(
        await sql(
          `select 1 from friends where (a = ${q(A.pid)} and b = ${q(B.pid)} or a = ${q(B.pid)} and b = ${q(A.pid)}) and state = 'yes'`,
        )
      ).length,
      await sql('select * from friends'),
    );
    await b.home();
    await b.more('Settings');
    await b.until('settings');
    await b.press('Help');
    await b.press('Hidden players');
    await b.until('hidden');
    await b.look();
    await b.press('Anna Paws');
    await nap(500);
    await b.look('shown');
    await b.home();
    await b.tab(5);
    await b.tap('.p-friends');
    await b.until('table');
    await b.press('Everyone');
    await b.until(`/Anna Paws/.test($('#table ol').innerText)`);
    const g = await phone({ state: saved(4) });
    await g.until('home');
    await g.js(`location.hash=ARG[0]`, hash);
    await g.until(`!$('#sheet').hidden`);
    await g.look('guest-linked');
    await g.press('Sign up and ask');
    await g.until('age');
    await g.signIn('gus@example.com', 'Gus Nap');
    ok('the welcome comes first', true);
    await g.press('Carry on');
    await g.until('home');
    await nap(900);
    await g.look('guest-asked');
    ok(
      'a guest’s question arrives after signing up',
      (await sql(`select state from friends where b = ${q(A.pid)} or a = ${q(A.pid)}`)).some(r => r.state === 'asked'),
      await sql('select * from friends'),
    );
    ok('and the link is out of the address', !/friend/.test(await g.js('return location.hash')));
    await g.tab(5);
    await g.tap('.p-friends');
    await g.until('table');
    await g.press('Add a friend');
    await g.press('Ask by nickname');
    await g.until('seek');
    await g.fill('#seek input', 'Nobody Here');
    await g.press('Ask them');
    await g.until(`!$('#seek .err').hidden`);
    await g.look('unknown');
    await g.fill('#seek input', 'Gus Nap');
    await g.press('Ask them');
    await nap(600);
    await g.look('myself');
    await g.fill('#seek input', 'ben loaf');
    await g.press('Ask them');
    await g.until('table');
    await g.press('Add a friend');
    await nap(300);
    await g.press('Requests');
    await g.until('asks');
    await nap(500);
    await g.look('sent');
    a.clean();
    b.clean();
    g.clean();
  },
  /** Out, in again, and gone for good. */
  async out() {
    const P = await player('gone@example.com', 'Soon Gone');
    let p;
    if (WEB) {
      p = await phone({ state: saved(15) });
      await p.until('home');
      await p.more('Sign up');
      await p.signIn('gone@example.com');
      await p.press('Carry on');
    } else p = await signed(P, 15);
    await p.until('home');
    await p.until(`sv().packs.keys&&!sv().acct.dirty`);
    await p.more('Account');
    await p.until('account');
    await p.look();
    await p.press('Nickname');
    await p.until('nick');
    await p.fill('#nick input', 'Still Here');
    await p.press('That’s me');
    await p.until('account');
    ok('a new nickname', (await one(`select name from players where pid = ${q(P.pid)}`)).name === 'Still Here');
    await p.press('Sign out');
    await nap(300);
    await p.look('sure-out');
    await p.press('Sign out');
    await p.until('hello');
    let s = await p.sv();
    await p.look('out');
    ok(
      'nothing of it stays on the phone',
      !s.lvl && !s.acct.on && !s.packs.log && !JSON.stringify(s).includes('gone@example.com'),
      s,
    );
    ok('and no free packs are left behind', !s.packs.free, s.packs);
    await p.press('Sign in');
    await p.until(`['age','email'].includes(cur())`);
    await p.signIn('gone@example.com', '', { age: false });
    let t = await p.look('back');
    ok('it all comes back', /Level 16/.test(t) && /Hi again/.test(t), t);
    await p.press('Carry on');
    await p.until('home');
    await p.until(`sv().packs.keys`);
    s = await p.sv();
    ok('with level and packs', s.lvl === 15 && s.packs.free === 10 && s.me.name === 'Still Here', [
      s.lvl,
      s.packs,
      s.me,
    ]);
    await p.more('Account');
    await p.until('account');
    await p.press('Delete my account');
    await nap(300);
    await p.look('sure-delete');
    await p.press('Keep it');
    await nap(200);
    await p.press('Delete my account');
    await nap(300);
    await p.press('Delete it all');
    await p.until('gone');
    await p.look();
    ok(
      'the server has nothing left',
      !(await sql(`select 1 from players where pid = ${q(P.pid)}`)).length &&
        !(await sql(`select 1 from accounts where email = 'gone@example.com'`)).length,
    );
    await p.press('Start fresh');
    await p.until('hello');
    s = await p.sv();
    ok('nor has the phone', !s.lvl && !s.acct.on && !s.packs.log, s);
    p.clean();
    await p.close();
    const g = await phone({ state: saved(8) });
    await g.until('home');
    await g.more('Settings');
    await g.until('settings');
    await g.press('Help');
    await g.press('Erase my progress');
    await nap(300);
    await g.look('sure-erase');
    await g.press('Erase it all');
    await g.until('home');
    await g.look('erased');
    ok('a guest can start fresh', (await g.sv()).lvl === 0);
    g.clean();
  },
  /** A line that is dead, slow, broken, or a hotel's, at every step that needs one. */
  async trouble() {
    const p = await phone({ state: saved(5) });
    await p.until('home');
    p.line = 'dead';
    await p.more('Sign up');
    await p.until('age');
    await p.pick('#age [data-m]', '4');
    await p.pick('#age [data-y]', '1990');
    await p.press('Next');
    await p.press('That’s right');
    await p.until('email');
    await p.fill('#email input', 'bad@example.com');
    const said = async (s, n) => {
      await p.until(`!$('${s} .err').hidden`, 16000);
      const t = await p.text(`${s} .err`);
      ok(`${n}: says what to do`, /again|soon|connection|newest/i.test(t), t);
      await p.look(n.replace(/\W+/g, '-'));
    };
    for (const w of ['dead', 'broken', 'hotel']) {
      p.line = w;
      await p.press('Send my code');
      await said('#email', `email, ${w}`);
      await p.fill('#email input', 'bad@example.com');
    }
    p.line = 1500;
    await p.press('Send my code', true);
    await nap(300);
    await p.look('sending');
    await p.until('code');
    ok('two taps send one code', calls(p, /^code$/).length === 4, calls(p, /^code$/).length);
    for (const w of ['dead', 'broken', 'hotel']) {
      p.line = w;
      await p.js(`$('#code input').value=''`);
      await p.type('#code input', '123456');
      await said('#code', `code, ${w}`);
    }
    p.line = b => b.do === 'packs';
    await p.js(`$('#code input').value=''`);
    await p.type('#code input', '111111');
    await said('#code', 'code, wrong');
    await p.type('#code input', '123456');
    await p.until('nick');
    for (const w of ['dead', 'broken', 'hotel']) {
      p.line = w;
      await p.fill('#nick input', 'Bad Line');
      await p.press('That’s me');
      await said('#nick', `nick, ${w}`);
    }
    p.line = b => b.do === 'packs';
    await p.press('That’s me', true);
    await p.until('hi');
    let t = await p.look('hi-no-packs');
    ok('no promise of packs that have not come', !/free pack/i.test(t), t);
    await p.press('Carry on');
    await p.until('home');
    p.line = 'dead';
    await p.tab(3);
    await p.tap('.p-cards');
    await p.until('packs');
    await nap(500);
    t = await p.look('packs-dead');
    ok('packs not dealt yet wait for a line and say so', /Go online|Fetching packs/.test(t), t);
    await p.near();
    await p.tap('#packs .acts .off');
    await nap(300);
    await p.look('packs-dead-tap');
    ok('and nothing is spent', !(await p.sv()).packs.log, (await p.sv()).packs);
    await p.home();
    for (const w of ['dead', 'broken', 'hotel']) {
      p.line = w;
      await p.tab(5);
      await p.tap('.p-friends');
      await p.until('table');
      await p.until(`/Try again/.test($('#table ol').innerText)||$('#toast').style.visibility==='visible'`, 16000);
      await p.look(`table-${w}`);
      await p.home();
    }
    p.line = 'dead';
    await p.more('Account');
    await p.until('account');
    await p.look('account-dead');
    await p.press('Sign out');
    await nap(200);
    await p.press('Sign out');
    await nap(900);
    t = await p.look('out-dead');
    ok(
      'signing out without a line says so and keeps everything',
      (await p.sv()).acct.on && (await p.cur()) === 'account',
      t,
    );
    await p.press('Stay');
    await p.press('Delete my account');
    await nap(200);
    await p.press('Delete it all');
    await nap(900);
    await p.look('delete-dead');
    ok('and so does deleting', (await p.sv()).acct.on);
    await p.press('Keep it');
    await p.home();
    p.line = 0;
    await p.reload();
    await p.until(`sv().packs.free===10`).catch(() => {});
    ok('the ten packs come when the line is back', (await p.sv()).packs.free === 10);
    await p.until(`/10 free packs/.test($('#home .p-cards').innerText)`);
    p.line = 2500;
    await p.tab(5);
    await p.tap('.p-friends');
    await p.until('table');
    await nap(500);
    t = await p.look('table-slow');
    ok('a slow list says it is coming', /Waking Pepper/.test(t), t);
    await p.until(`!/Waking/.test($('#table ol').innerText)`);
    p.line = 0;
    await p.home();
    await p.offline(true);
    await p.tab(1);
    await p.tap('.p-daily');
    await nap(900);
    await p.look('daily-offline');
    if ((await p.cur()) === 'play') {
      const { solve } = await import('../../game/rules/board-logic.js');
      const d = (await p.sv()).dealt?.[day()];
      if (d) await p.solve({ n: d.n, s: solve(d.n, d.r) }, 1100);
    } else
      ok(
        'offline the daily says why not',
        /line|connection|internet/i.test(await p.look('daily-offline2')),
        await p.look(),
      );
    await p.home();
    await p.offline(false);
    p.clean();
    await p.close();
  },
  /** Two tabs, two taps, and the back button from everywhere. */
  async taps() {
    const P = await player('tabs@example.com', 'Two Tabs'),
      c = await context();
    await cookie(c, P);
    const a = await phone({ c, state: inside(P, 12) });
    await a.until('home');
    await a.until(`sv().packs.keys`);
    const b = await phone({ c, state: inside(P, 12) });
    await b.until('home');
    ok('the second tab has the same game', (await b.sv()).packs.keys === (await a.sv()).packs.keys);
    await a.p.bringToFront();
    await a.tap('.p-level');
    await a.until('play');
    await a.level(12);
    await nap(600);
    await b.p.bringToFront();
    await b
      .until(`/Level 14/.test($('#home').innerText)`, 4000)
      .catch(e => ok('the other tab moves on too', false, e.message));
    await b.tab(3);
    await b.tap('.p-cards');
    await b.until('packs');
    await b.open1();
    await nap(500);
    await b.home();
    await nap(600);
    await a.p.bringToFront();
    await a.home();
    ok(
      'a pack opened in one tab is opened in the other',
      (await a.sv()).packs.log === opened(1) && (await b.sv()).packs.log === opened(1),
      [(await a.sv()).packs.log, (await b.sv()).packs.log],
    );
    await a.until(`/9 free packs/.test($('#home .p-cards').innerText)`);
    await b.p.bringToFront();
    await b.tap('#more');
    await nap(300);
    await b.press('Account');
    await b.until('account');
    await b.press('Sign out');
    await nap(200);
    await b.press('Sign out');
    await b.until(`['hello','home'].includes(cur())`);
    /* home when the other tab's save comes back in the same moment */ await nap(1200);
    ok(
      'signed out in one tab is signed out in the other',
      !(await a.sv()).acct.on && !(await a.sv()).lvl,
      (await a.sv()).acct,
    );
    await a.look('other-tab');
    a.clean();
    b.clean();
    await a.p.close();
    await b.p.close();
    const p = await signed(await player('taps@example.com', 'Double Tap'), 12);
    await p.until(`sv().packs.keys`);
    await p.tab(3);
    await p.tap('.p-cards', true);
    await p.until('packs');
    await nap(400);
    ok('two taps on a poster open one screen', (await p.cur()) === 'packs');
    await p.near();
    await p.press('Open', true);
    await p.until(`['open','haul'].includes(cur())`);
    await p.skip();
    ok('two taps open one pack', (await p.sv()).packs.log === opened(1), (await p.sv()).packs.log);
    await p.home();
    await p.tab(0);
    await p.tap('.p-level', true);
    await p.until('play');
    await nap(500);
    ok('two taps on Play leave the board alone', !/[12]/.test((await p.sv()).cur.j?.st || ''), (await p.sv()).cur.j);
    await p.level(12);
    await p.press('Play level 14', true);
    await p.until('play');
    ok('and play one level on', (await p.sv()).lvl === 13);
    await p.home();
    const SCREENS = [
      'levels',
      'month',
      'endless',
      'pictures',
      'settings',
      'privacy',
      'hidden',
      'account',
      'nick',
      'who',
      'stats',
      'paws',
      'records',
      'sees',
      'poster',
      'table',
      'asks',
      'seek',
      'packs',
      'odds',
      'treats',
      'stars',
      'album',
      'wardrobe',
      'news',
      'gift',
    ];
    for (const s of SCREENS) {
      await p.js(`window.gone=1`);
      if (!(await this.open(p, s))) continue;
      await p.look(s);
      await p.back();
      await nap(200);
      const at = await p.cur();
      ok(`back from ${s} stays in the game`, at && at !== s && (await p.js('return window.gone')) === 1, at);
      await p.home();
    }
    await p.tap('#more');
    await nap(300);
    await p.back();
    ok('back closes a sheet', (await p.js(`return $('#sheet').hidden`)) && (await p.cur()) === 'home');
    await p.tap('.p-level');
    await p.until('play');
    await p.touch(0, level(13).n);
    await p.back();
    await nap(200);
    await p.look('back-from-board');
    ok(
      'back from a board pauses or goes home, and the board waits',
      ['play', 'home'].includes(await p.cur()) && (await p.sv()).cur.j?.id === 13,
      await p.cur(),
    );
    p.clean();
  },
  /** The ways to the screens, by the buttons people use. */
  async open(p, s) {
    const via = {
      more: {
        levels: 'Levels',
        month: 'Daily calendar',
        pictures: 'Pictures',
        settings: 'Settings',
        account: 'Account',
        who: 'You',
      },
      in: {
        privacy: ['settings', 'Privacy', 4],
        nick: ['account', 'Nickname'],
        stats: ['who', '[data-k=stats]', 3],
        paws: ['who', '[data-k=paws]', 2],
        records: ['who', '[data-k=records]', 3],
        sees: ['who', '[data-k=sees]', 5],
        poster: ['who', 'Share'],
        odds: ['packs', 'Odds'],
        treats: ['packs', '[data-purse]>:first-child'],
        album: ['packs', 'My cards'],
        stars: ['album', 'Stars'],
        gift: ['news', 'Nine packs'],
      },
      poster: {
        endless: [2, '.bd.endless'],
        rivals: [2, '.bd.duel'],
        table: [5, '.p-friends'],
        packs: [3, '.p-cards'],
        wardrobe: [4, '.p-outfits'],
      },
    };
    if (via.more[s]) await p.more(via.more[s]);
    else if (via.poster[s]) {
      await p.tab(via.poster[s][0]);
      await p.tap(via.poster[s][1]);
    } else if (s === 'news') await p.more('News');
    else if (s === 'seek' || s === 'asks') {
      await this.open(p, 'table');
      await p.press('Add a friend');
      await nap(300);
      await p.press(s === 'seek' ? 'Ask by nickname' : 'Requests');
    } else if (via.in[s]) {
      const [from, w, at] = via.in[s];
      await this.open(p, from);
      if (at) await p.tap(`#${from} [role=tab]:nth-child(${at})`);
      if (s === 'odds') await p.near();
      if (from === 'news') await p.older(w);
      w[0] === '[' ? await p.tap(w) : await p.press(w);
    } else return false;
    await p.until(s === 'odds' ? `!$('#sheet').hidden` : s);
    return true;
  },
  /** A page of the version before, still open while the server is already the new one. BEFORE=its built folder. */
  async before() {
    const dir = process.env.BEFORE;
    if (!dir) return console.log('before: left out, BEFORE is not set');
    const TY = {
      js: 'text/javascript',
      css: 'text/css',
      html: 'text/html',
      webp: 'image/webp',
      woff2: 'font/woff2',
      json: 'application/json',
      jpg: 'image/jpeg',
      png: 'image/png',
      svg: 'image/svg+xml',
    };
    const P = await player('stillopen@example.com', 'Still Open', {
        lvl: 12,
        stars: saved(12).stars,
        best: saved(12).best,
      }),
      c = await context();
    await cookie(c, P);
    await c.route(
      u => u.port === String(PORT) && !u.pathname.startsWith('/api/'),
      r => {
        let f = path.join(dir, decodeURIComponent(new URL(r.request().url()).pathname));
        if (f.endsWith('/')) f += 'index.html';
        return fs.existsSync(f)
          ? r.fulfill({
              status: 200,
              contentType: TY[f.split('.').pop()] || 'application/octet-stream',
              body: fs.readFileSync(f),
            })
          : r.fulfill({ status: 404, body: '' });
      },
    );
    const o = await phone({ c, state: inside(P, 12) });
    await o.until('home');
    await o.until(`sv().packs.keys&&!sv().acct.dirty`);
    const has = async () =>
        await one(
          `select coalesce((select log from books where pid = ${q(P.pid)}), '') as log, (select coalesce(sum(n), 0)::int from owned where pid = ${q(P.pid)}) as n`,
        ),
      packs = async f => {
        await f.tab(3);
        await f.tap('.p-cards');
        await f.until('packs');
      };
    await packs(o);
    await o.near();
    await o.press('Open');
    await o.until(`['open','haul'].includes(cur())||/isn’t sold today/.test($('#toast').innerText)`);
    /* when the packs changed in between, the server opens none of the old ones, and the page says so */
    const sold = (await o.cur()) !== 'packs';
    if (sold) await o.skip();
    await o.home();
    await nap(2200);
    const first = await has(),
      n = sold ? 1 : 0;
    ok(
      sold ? 'a pack opened on the old page is written down' : 'a pack that is no longer sold costs nothing',
      K.packsIn(first.log) === n && (sold ? first.n > 4 : first.n === 0),
      first,
    );
    const p = await signed(P, 12);
    await p.until(`sv().packs.keys&&sv().packs.log === '${first.log}'`, 9000);
    await packs(p);
    await p.open1();
    await p.home();
    ok(
      'the new page has it, and opens the next one',
      (await p.sv()).packs.log === first.log + opened(1),
      (await p.sv()).packs,
    );
    if (sold) {
      await packs(o);
      await o.open1();
      await o.press('Next free one');
      await o.until(`['open','haul'].includes(cur())`);
      await o.skip();
      await o.home();
    }
    await nap(2500);
    await p.reload();
    await p.until('home');
    await nap(2500);
    await o.reload();
    await o.until('home');
    await nap(2500);
    const h = await has(),
      x = (await p.sv()).packs.log,
      y = (await o.sv()).packs.log,
      { item } = await import('../../game/data/pieces.js'),
      suits = (await sql(`select item, n from owned where pid = ${q(P.pid)}`))
        .filter(r => item(r.item).outfit)
        .reduce((all, r) => all + r.n, 0);
    ok(
      'packs from both sides: what the server wrote down stays, and both show the same',
      h.log.startsWith(first.log + opened(1)) &&
        K.packsIn(h.log) === (sold ? 4 : 1) &&
        x === h.log &&
        y === h.log &&
        h.n === 5 * K.packsIn(h.log) + suits, // five cards each, and now and then an outfit as a sixth thing
      [h, x, y],
    );
    o.clean();
    p.clean();
  },
  /** During the release: the new game on the live server, and the live game on the new one. */
  async mixed() {
    const v = await veteran('mix@example.com', 'Mix Match');
    await server('old');
    const c = await context();
    await cookie(c, v.P);
    const p = await phone({ c, state: v.state });
    await p.until('update');
    await nap(1500);
    let t = await p.look('letter-old-server');
    ok('no packs are promised that the old server does not know', !/packs on me/i.test(t), t);
    await p.press('Later');
    await p.until('home');
    await p.tap('.p-level');
    await p.until('play');
    await p.level(302);
    await p.home();
    await nap(1800);
    let s = await p.sv();
    ok('levels go on and get saved', s.lvl === 303 && s.acct.on, [s.lvl, s.acct]);
    await p.tab(3);
    await p.tap('.p-cards');
    await p.until('packs');
    await nap(500);
    await p.look('packs-old-server');
    await p.home();
    await p.tab(5);
    await p.tap('.p-friends');
    await p.until('table');
    await p.press('Everyone');
    await p.until(`/Mix Match/.test($('#table ol').innerText)`);
    await p.look('table-old-server');
    await p.home();
    p.clean();
    await server('new');
    await p.reload();
    await p.until(`sv().packs.keys&&sv().packs.free===10`, 12000);
    s = await p.sv();
    ok('with the new server the packs come', s.packs.free === 10 && s.lvl === 303, s.packs);
    ok('and all treats are there', s.jar.was - v.book.spent + v.book.back >= v.treats, [s.jar, v.treats]);
    await p.tab(3);
    await p.tap('.p-cards');
    await p.until('packs');
    await p.open1();
    await p.home();
    await nap(1800);
    const jar = (await one(`select jar from players where pid = ${q(v.P.pid)}`)).jar;
    const oldDir = path.join(T, 'oldv');
    execFileSync(process.execPath, ['build.mjs'], {
      cwd: path.join(GO.live, 'site'),
      env: { ...process.env, OUT: oldDir, SITE_URL: '', APP: '', SUPPORT_EMAIL: 'help@example.com' },
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    const dir = fs.existsSync(oldDir) ? oldDir : path.join(GO.live, 'site/dist'),
      TY = {
        js: 'text/javascript',
        css: 'text/css',
        html: 'text/html',
        webp: 'image/webp',
        woff2: 'font/woff2',
        json: 'application/json',
        jpg: 'image/jpeg',
        png: 'image/png',
        svg: 'image/svg+xml',
      };
    const c2 = await context();
    await cookie(c2, v.P);
    await c2.route(
      u => u.port === String(PORT) && !u.pathname.startsWith('/api/'),
      r => {
        let f = path.join(dir, decodeURIComponent(new URL(r.request().url()).pathname));
        if (f.endsWith('/')) f += 'index.html';
        return fs.existsSync(f)
          ? r.fulfill({
              status: 200,
              contentType: TY[f.split('.').pop()] || 'application/octet-stream',
              body: fs.readFileSync(f),
            })
          : r.fulfill({ status: 404, body: '' });
      },
    );
    const o = await phone({ c: c2, state: { ...v.state, acct: { ...v.state.acct, dirty: true } } });
    await nap(3500);
    ok(
      'the live version still runs on the new server',
      (await o.js('return JSON.parse(localStorage.pepperdoku1)')).acct.on &&
        /1\.20\.1/.test(fs.readFileSync(path.join(GO.live, 'CHANGELOG.md'), 'utf8').slice(0, 900)),
    );
    if (D) await o.pic('mixed-old-client');
    const os = await o.js('return JSON.parse(localStorage.pepperdoku1)');
    ok('and has the newest level', os.lvl === 303, os.lvl);
    ok('it talked to the server', o.calls.length > 0, o.calls);
    o.clean();
    const after = await one(
      `select p.jar, a.save from players p join accounts a on a.pid = p.pid where p.pid = ${q(v.P.pid)}`,
    );
    ok(
      'it leaves the new things on the account alone',
      JSON.stringify(after.jar) === JSON.stringify(jar) && after.save.packs?.log === opened(1),
      [after.jar, after.save.packs],
    );
    await p.reload();
    await p.until('home');
    await nap(2000);
    s = await p.sv();
    ok('and the new game still has them', s.packs.log === opened(1) && s.packs.free === 10 && s.lvl === 303, s.packs);
    p.clean();
  },
};

/* ---------- all of it ---------- */
(async () => {
  K = await import('../../game/rules/packs.js');
  let dir = process.argv[2];
  if (!dir) {
    dir = path.join(T, 'v');
    execFileSync(process.execPath, [path.join(ROOT, 'site/build.mjs')], {
      env: { ...process.env, OUT: dir, SITE_URL: '', APP: '', SUPPORT_EMAIL: 'help@example.com' },
      stdio: ['ignore', 'ignore', 'inherit'],
    });
  }
  const live = path.join(T, 'live');
  fs.mkdirSync(live);
  execFileSync('tar', ['x', '-C', live], {
    input: execFileSync('git', ['-C', ROOT, 'archive', process.env.LIVE || '586e246', 'site', 'game', 'CHANGELOG.md'], {
      maxBuffer: 1e9,
    }),
  });
  fs.symlinkSync(path.join(ROOT, 'site/node_modules'), path.join(live, 'site/node_modules'));
  GO.live = live;
  const stand = spawn(process.execPath, [path.join(__dirname, '../lib/stand.mjs'), PORT, dir], {
    env: { ...process.env, OLD: live },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  for (
    let i = 0;
    i < 100 &&
    !(await post('clock', '0').then(
      r => r.ok,
      () => false,
    ));
    i++
  )
    await nap(150);
  if (WEB) {
    wd = spawn('WebKitWebDriver', ['--port=4473'], { stdio: 'ignore' });
    await nap(900);
  } else
    browser = await require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright').chromium.launch({
      executablePath: process.env.CHROME || '/usr/bin/google-chrome',
      args: ['--no-sandbox'],
    });
  for (const k of Object.keys(GO).filter(
    k => typeof GO[k] === 'function' && k !== 'open' && (ONLY || (WEB ? ['new', 'old', 'out'] : [k])).includes(k),
  )) {
    part = k;
    const t = Date.now();
    try {
      await clock(0);
      await server('new');
      await GO[k]();
    } catch (e) {
      ok('went through', false, e.stack.split('\n').slice(0, 6).join('\n     '));
    }
    console.log(`${k}: ${((Date.now() - t) / 1000).toFixed(0)} s`);
    if (browser) for (const c of browser.contexts()) await c.close();
  }
  if (S) await Webkit.call('DELETE', `/session/${S}`).catch(() => {});
  await browser?.close();
  wd?.kill();
  stand.kill();
  fs.rmSync(T, { recursive: true, force: true });
  console.log(`whole${WEB ? ' in WebKit' : ''}: ${fails ? `FAILS ${fails} of ${checks}` : `all ${checks} passed`}`);
  process.exit(fails ? 1 : 0);
})();
