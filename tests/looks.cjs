// Does everything still look the same? Writes down how every screen looks, and compares two such records. For work on the code that must not change what players see.
//   node tests/looks.cjs record <game folder or address> <out folder>
//   node tests/looks.cjs compare <folder A> <folder B>          prints what differs, and ends with 1 when anything does
//     ONLY=home0,album    some screens (see SCREENS)       VIEW=phone,night    some views (see VIEWS; `large` and `calm` only when asked for)
//     JOBS=4              pages at the same time, in two browsers                MOST=40    how many lines compare prints       FAST=1   no pictures
// How: clock, chance, server and saved game are made up, every screen opens in a fresh page, and time only moves when this script says so.
// Movements that end are brought to their end, endless ones stand at their start. Then for every element: text, attributes, box and every computed
// property, also of ::before and ::after, of buttons with the class `down`, and the keyframes of what moves. Plus a picture.
// Classes, ids and the order of elements are written down too, so a changed class shows as such. Custom properties are left out: only what they lead to counts.
// Not looked at: what :hover and :focus-visible do, WebGL pictures outside of the view `phone`, the canvas for what flies (#fx), films, sound, what happens in the middle of a movement, and the pictures, not the styles, of what LOOSE names.
// It has its own list of screens and its own pretend server, on purpose: a net must not move together with what it is there to catch.
const fs = require('fs'),
  path = require('path'),
  zlib = require('zlib'),
  http = require('http'),
  paths = require('./paths.cjs'),
  { packRules } = require('./lib/pack-rules.cjs');
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright');

const VIEWS = {
  phone: { size: [390, 844], touch: true },
  night: { size: [390, 844], touch: true, dark: true },
  small: { size: [320, 568], touch: true },
  side: { size: [844, 390], touch: true },
  desk: { size: [1280, 800], touch: false },
  large: { size: [390, 844], touch: true, text: 2 },
  calm: { size: [390, 844], touch: true, calm: true },
};
const USUAL = ['phone', 'night', 'small', 'side', 'desk'];
const nap = ms => new Promise(r => setTimeout(r, ms));
const list = v => v?.split(',').filter(Boolean);

/* ---------- the player and the server ---------- */
const NOW = Date.UTC(2026, 11, 30, 10, 0, 0),
  DAY = 864e5,
  day = i => new Date(NOW - i * DAY).toISOString().slice(0, 10),
  many = (n, f) => Array.from({ length: n }, (_, i) => f(i)),
  how = { perfect: 61, one: 20, more: 9 };
const WEARS = ['pirate', 'samurai', 'astronaut', 'angel', 'queen'];
const SAVE = {
  seen: '99.0.0',
  age: { ok: true, under: 0 },
  join: { lvl: true, rare: 9, day: '' },
  set: { sound: false, music: false },
  lvl: 1057,
  stars: Object.fromEntries(many(1057, i => [i, i % 4 ? 3 : 2])),
  best: { 0: 21000, 7: 40000 },
  fast: { 8: 60000, 9: 120000, 10: 240000, 11: 420000 },
  naps: 9000,
  rush: { best: 12, runs: 4 },
  endless: { n: 8, tier: 2, won: 31 },
  daily: Object.fromEntries(many(60, i => [day(i + 1), { ms: 60000 + i * 1700, stars: 3 }])),
  me: { key: '00112233445566778899aabbccddeeff', name: 'NapInspector' },
  acct: {
    on: true,
    email: 'you@example.com',
    near: false,
    pals: 8,
    asks: 3,
    points: 774,
    levels: 90,
    rank: 214,
    // she has told about them already: no line comes over a page
    knows: true,
    met: ['Asker 1', 'Asker 2', 'WWWWWWWWWWWWWX'],
    how,
  },
};
const PALS = ['WWWWWWWWWWWWWW', 'Mochi', 'BlanketThief99', 'Nova', 'illililiilil', 'Captain Nap', 'Ö', 'Tuna Sock'];
const person = (name, i) => ({
  rank: i + 1,
  name,
  points: 99999 - i * 777,
  perfect: 90 - i,
  extra: i % 3 ? 0 : 30000,
  levels: 200 - i,
  me: false,
  fav: '',
  wear: WEARS[i % WEARS.length],
  total: 61000 + i * 900,
  days: 12,
  helps: i % 3,
});
const DO = {
  me: { ...SAVE.acct, name: 'NapInspector', days: 12, best: 9000, rev: 1 },
  rivals: {
    ok: true,
    calm: false,
    on: null,
    ask: null,
    friends: PALS.map((name, i) => ({ id: 'r' + i, name, awake: i < 3, won: i % 4, lost: i % 3, fav: 'globe' })),
  },
  friends: {
    ok: true,
    shy: false,
    link: 'abcdefghjk',
    friends: PALS.map((name, i) => ({ name, levels: 5, points: 100 * i, fav: 'globe' })),
    takeback: true,
    asks: ['Asker 1', 'Asker 2', 'WWWWWWWWWWWWWX'],
    wears: { 'Asker 1': 'pirate' },
    sent: ['Zoë'],
  },
  invite: { ok: true, code: 'abcdefghjk' },
  review: {
    ok: true,
    at: day(0) + 'T00:00:00.000Z',
    players: many(20, i => ({
      id: 'a' + i,
      name: 'Player ' + i,
      points: 9000 - i,
      levels: 300,
      odd: i % 5 ? null : 'fast',
      today: 4,
      typical: 3000,
      size: 8,
      signs: i % 7 ? [] : [{ why: 'order', c: 9, of: 10 }],
      read: 10,
      more: 0,
    })),
    times: [],
    reports: [],
  },
};
/** What the server says to one question. u: the address, b: what was sent, or null. */
const answer = (u, b) => {
  if (b) return b.do === 'sync' ? { ok: true, rev: (b.rev || 0) + 1 } : DO[b.do] || { ok: true };
  const name = u.searchParams.get('book');
  if (name)
    return {
      name,
      how,
      naps: 1200,
      rank: 12,
      points: 3040,
      levels: 90,
      streak: 26,
      rush: 14,
      own: { moon: 1, globe: 2 },
      shiny: {},
      fav: 'moon globe northern',
    };
  const pals = u.searchParams.get('of') === 'friends';
  return {
    rows: (pals ? PALS : many(40, i => 'Player ' + i)).map(person),
    me: { rank: 214, points: 774, perfect: 12, before: 9, levels: 90, total: 222000, named: true },
    ends: NOW + 2 * DAY,
    of: 300,
  };
};
/** The log of somebody who opened packs until every card was there. */
async function everything(game) {
  const { LIST } = await import(paths.file('data', game)),
    K = await packRules(paths.files(game)),
    C = { list: LIST, seed: '00000000000000aa', from: -1, keys: '', most: 1e9, free: 0 },
    own = K.collection({ ...C, log: '' });
  let log = '';
  const step = s => {
    const r = s && K.step(own, C, s);
    if (r) log += s;
    return r;
  };
  for (let i = 0; i < 900; i++) step('abcdefg'[i % 7]);
  for (let i = 0; i < 4000 && LIST.some(t => !own.own[t.id]); i++) {
    for (const t of LIST) if (!own.own[t.id]) step(K.makingStep(LIST, t)) || step(K.starStep(LIST, t));
    step('e');
  }
  return { seed: C.seed, keys: '', free: 12, log };
}

/* ---------- the screens: [what opens it, the screen that has to be there, how many ms to wait] ----------
   In reach: E, ui, cards, people, LIST, LV (the answers of the levels), nap, tap(selector, which), until(test) */
const go = (id, ...a) => [`ui.go(${[id, ...a].map(x => JSON.stringify(x)).join()})`, id],
  page = (id, tab) => [`await ui.go('${id}'); await nap(600); tap('#${id} [role=tab]', ${tab})`, id, 1500],
  card = test => [`ui.go('one', LIST.find(t => ${test}).id)`, 'one'],
  board = (lv, more = '') => [`await E.play(${lv}); await until(() => E.G); await nap(1500); ${more}`, 'play'],
  hard = (more, id = 'play') => [
    `E.S.acct.on = false; E.S.hard.run = {}; await ui.go('hardcore'); await nap(700); tap('#hardcore .acts .go'); await until(() => E.G?.mode === 'h'); await nap(1500); ${more}`,
    id,
  ],
  rival = (more, id = 'versus', wait) => [
    `E.S.duel = { n: 8, tier: 3 }; await ui.go('rivals'); await nap(1200); if (!document.querySelector('[data-id=p-zoomy]')) tap('#rivals [role=tab]', -1); await nap(600); for (let i = 0; i < 6 && !document.querySelector('[data-id=p-zoomy]'); i++) { tap('#rivals .acts button', -1); await nap(600); } tap('[data-id=p-zoomy]'); await nap(1200); ${more}`,
    id,
    wait,
  ],
  GUEST = `E.S.acct.on = false; `,
  BARE = `Object.assign(E.S.packs, { log: '', free: 1 }); E.emit('adopt'); await nap(300); `;
const SCREENS = {
  ...Object.fromEntries(many(6, i => ['home' + i, [`ui.home(${i})`, 'home']])),
  homenew: [`Object.assign(E.S, { lvl: 0, naps: 0, stars: {}, daily: {} }); ${BARE} ui.home(0)`, 'home'],
  menu: [`tap('#more')`, 'home'],
  play: board(150),
  small5: board(0),
  big: ['E.S.lvl = 4321; ' + board(4321)[0], 'play'],
  quilt: ['E.S.lvl = 4549; ' + board(4549)[0], 'play'],
  daily: ['E.playDaily(); await until(() => E.G)', 'play', 2500],
  rush: ['E.rush(); await until(() => E.G)', 'play', 2500],
  found: board(
    150,
    `const s = LV[150], n = s.length; for (let y = 0; y < 3; y++) { E.guess(y * n + +s[y]); await nap(300); } for (let i = 24; i < 40; i++) E.cross(i)`,
  ),
  hint: board(150, 'E.hint()'),
  wrong: board(150, `const s = LV[150]; E.guess((+s[0] + 1) % s.length)`),
  pause: board(150, `tap('#pause')`),
  styles: board(150, `tap('#pause'); await nap(600); tap('[data-a=look]')`),
  ...Object.fromEntries(
    [...'edcba'].map(k => [
      'style' + k,
      [
        `E.S.set.look = '${k}'; E.S.set.own = true; ${board(150, 'for (let i = 7; i < 18; i++) E.cross(i); E.guess(0)')[0]}`,
        'play',
      ],
    ]),
  ),
  win: [
    board(
      0,
      `const s = LV[0]; for (let y = 0; y < s.length; y++) { E.guess(y * s.length + +s[y]); await nap(200); }`,
    )[0],
    'end',
    5000,
  ],
  lose: [
    board(
      150,
      `const s = LV[150], n = s.length; for (let y = 0; y < 3; y++) { E.guess(y * n + ((+s[y] + 2) % n)); await nap(900); }`,
    )[0],
    'end',
    5000,
  ],
  packs: go('packs'),
  pack: [...go('packs', 0), 6000], // the packs beside it come one by one
  packnew: [...go('packs', 8), 6000],
  odds: [
    `await ui.go('packs', 0); await nap(700); [...document.querySelectorAll('#packs .acts button')].find(b => /odds/i.test(b.textContent)).click()`,
    'packs',
  ],
  inside: go('inside', 8),
  opening: [GUEST + `await ui.go('packs', 0); await nap(1200); tap('#packs .acts button')`, 'open', 4000],
  haul: [
    GUEST +
      `await ui.go('packs', 0); await nap(1200); tap('#packs .acts button'); await until(() => ui.cur.id === 'open'); await nap(1500); ui.goBack()`,
    'haul',
    3000,
  ],
  treats: go('treats'),
  stars: go('stars'),
  album: go('album'),
  albumpacks: go('album', -3),
  albumone: go('album', 0),
  albumnew: [BARE + `ui.go('album')`, 'album'],
  wishes: [BARE + `ui.go('wishes', 1)`, 'wishes'],
  theirs: [
    `ui.go('theirs', { name: 'SofaPirate', has: Object.fromEntries(LIST.filter((t, i) => i % 2).map(t => [t.id, 1])) })`,
    'theirs',
  ],
  card: card(`t.id === 'angel'`),
  cardfilm: card(`t.art === 'v'`),
  cardmega: card('t.kind === 9'),
  cardworld: card('t.world'),
  cardlocked: [BARE + `ui.go('one', 'dragon')`, 'one'],
  wardrobe: go('wardrobe'),
  outfit: [...go('wardrobe', 'samurai'), 6000], // the row of small pictures fills bit by bit
  outfitnew: [...go('wardrobe', 'sin_queen'), 6000],
  outfitlocked: [BARE + `ui.go('wardrobe', 'samurai')`, 'wardrobe', 6000],
  who: go('who'),
  ...Object.fromEntries([1, 2, 3, 4].map(i => ['who' + (i + 1), page('who', i)])),
  paws: go('paws'),
  paws2: page('paws', 1),
  records: go('records'),
  records2: page('records', 1),
  sees: go('sees'),
  stats: go('stats'),
  poster: go('poster'),
  stranger: [
    `await ui.go('table'); await until(() => document.querySelector('#table [data-n]')); await nap(500); tap('#table [data-n]')`,
    'who',
  ],
  table: go('table'),
  tableday: go('table', 'day', 'friends'),
  tableall: go('table', 'best', 'all'),
  tablehard: go('table', 'hard'),
  tableguest: [GUEST + `ui.go('table')`, 'table'],
  how: go('how'),
  over: [
    `const j = await fetch('/api/board?by=last&of=friends').then(r => r.json()); j.rows[1].me = true; ui.go('over', { ...j, me: { ...j.rows[1], before: 9 } })`,
    'over',
  ],
  asks: go('asks'),
  asksent: go('asks', 'sent'),
  askfriends: go('asks', 'friends'),
  seek: go('seek'),
  review: go('review'),
  rivals: go('rivals'),
  rivals2: page('rivals', 1),
  versus: rival(''),
  versusboard: rival(`tap('#versus .pickb')`),
  versusround: rival(`tap('#versus .acts .go')`, 'versus', 3000),
  race: rival(`tap('#versus .acts .go')`, 'play', 12500),
  hardcore: go('hardcore'),
  hardboard: hard(''),
  hardasks: hard(
    `tap('[data-m=pepper]'); const c = document.querySelectorAll('#cells .c')[parseInt(E.G.s[0], 36)], r = c.getBoundingClientRect(), o = { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, pointerId: 1, isPrimary: true, button: 0, pointerType: 'mouse' }; c.dispatchEvent(new PointerEvent('pointerdown', o)); c.dispatchEvent(new PointerEvent('pointerup', o))`,
  ),
  hardover: [hard(`E.guess((parseInt(E.G.s[0], 36) + 1) % E.G.n, true)`)[0], 'fallen', 5000],
  levels: go('levels'),
  month: go('month'),
  endless: go('endless'),
  pictures: go('pictures'),
  settings: go('settings'),
  ...Object.fromEntries([1, 2, 3].map(i => ['settings' + (i + 1), [`ui.go('settings', undefined, ${i})`, 'settings']])),
  privacy: go('privacy'),
  hidden: go('hidden'),
  news: go('news'),
  update: go('update'),
  hello: go('hello'),
  tourduel: go('duel'),
  gift: [BARE + `ui.go('gift')`, 'gift'],
  ...Object.fromEntries('age young email code nick hi'.split(' ').map(v => [v, [GUEST + `ui.go('${v}')`, v]])),
  account: go('account'),
  guard: go('guard'),
  gone: go('gone'),
  sharedcard: go('shared', 'angel'),
  sharedlevel: go('shared', 'level.342.68'),
};
/** What is drawn with WebGL. Slow without a graphics chip, so it is only drawn here, and only in the view `phone` (GL=1: in all of them). */
const DRAWN = new Set('card cardfilm cardmega cardworld outfit outfitnew opening sharedcard'.split(' '));
/** With a film in them, which plays by a clock of its own. Everything counts but their pictures. */
const LOOSE = new Set(['cardfilm', 'cardmega']);

/* ---------- in the page, before anything of the game ---------- */
/** Takes over clock and chance. window.looks moves time on. Runs in frames, too. */
function still({ now, save, text, gl }) {
  if (window === top)
    try {
      localStorage.clear();
      localStorage.pepperdoku1 = save;
    } catch {}
  if (text && window === top) {
    const size = () => {
      if (document.documentElement) document.documentElement.style.fontSize = text * 100 + '%';
      return !!document.documentElement;
    };
    if (!size())
      new MutationObserver((_, o) => {
        if (size()) o.disconnect();
      }).observe(document, { childList: true });
  }
  const real = {
    frame: requestAnimationFrame.bind(window),
    later: setTimeout.bind(window),
    now: performance.now.bind(performance),
  };
  let seed = 1;
  const chance = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  Math.random = chance;
  crypto.getRandomValues = a => {
    for (let i = 0; i < a.length; i++) a[i] = Math.floor(chance() * 4294967296);
    return a;
  };

  /* see DRAWN. Everything around the drawing goes on as always */
  const nothing = () => {};
  for (const P of [window.WebGL2RenderingContext, window.WebGLRenderingContext])
    if (P && !gl)
      for (const f of 'drawArrays drawElements drawArraysInstanced drawElementsInstanced finish'.split(' '))
        P.prototype[f] = nothing;

  let at = 1000,
    id = 0,
    frames = [];
  const timers = new Map(),
    Old = Date;
  window.Date = class extends Old {
    constructor(...a) {
      if (a.length) super(...a);
      else super(now + at);
    }
    static now() {
      return Math.floor(now + at);
    }
  };
  performance.now = () => at;
  const set = (fn, ms, every, a) => {
    timers.set(++id, { at: at + Math.max(1, +ms || 0), every: every && Math.max(1, +ms || 0), fn, a });
    return id;
  };
  window.setTimeout = (fn, ms, ...a) => set(fn, ms, 0, a);
  window.setInterval = (fn, ms, ...a) => set(fn, ms, 1, a);
  window.clearTimeout = window.clearInterval = i => void timers.delete(i);
  window.requestAnimationFrame = fn => (frames.push([++id, fn]), id);
  window.cancelAnimationFrame = i => {
    frames = frames.filter(f => f[0] !== i);
  };
  window.requestIdleCallback = fn => set(() => fn({ didTimeout: false, timeRemaining: () => 40 }), 1, 0, []);
  window.cancelIdleCallback = i => void timers.delete(i);

  /* what is under way outside of the page's own time */
  let open = 0;
  const count = (on, most = 4000) => {
    open++;
    let out = false;
    const done = () => {
      if (!out) {
        out = true;
        open = Math.max(0, open - 1);
      }
    };
    on(done);
    real.later(done, most);
  };
  const ask = window.fetch;
  window.fetch = (...a) => {
    const p = ask(...a);
    count(done => p.then(r => r.clone().arrayBuffer()).then(done, done));
    return p;
  };
  const Hand = window.Worker;
  window.Worker = class extends Hand {
    waiting = [];
    constructor(...a) {
      super(...a);
      const next = () => this.waiting.shift()?.();
      this.addEventListener('message', next);
      this.addEventListener('error', next);
    }
    postMessage(...a) {
      super.postMessage(...a);
      count(done => this.waiting.push(done), 2500);
    }
  };
  const turn = () =>
    new Promise(r => {
      const c = new MessageChannel();
      c.port1.onmessage = r;
      c.port2.postMessage(0);
    });
  const run = fn => {
    try {
      fn();
    } catch (e) {
      reportError(e);
    }
  };
  const ends = a => a.timeline === document.timeline && a.effect && a.effect.getComputedTiming().endTime !== Infinity;
  const finish = () => {
    for (const a of document.getAnimations())
      if (a.playState === 'running' && ends(a))
        try {
          a.finish();
        } catch {}
  };
  const late = new WeakSet(); // pictures that didn't come in time are not waited for again
  const pictures = () =>
    [...document.images].filter(
      i => i.src && !i.complete && !late.has(i) && i.loading !== 'lazy' && i.getClientRects().length,
    );
  /** Until nothing is under way any more, at most four seconds. */
  const quiet = async () => {
    const from = real.now();
    for (let n = 0; n < 2; n++) {
      await turn();
      while (open || pictures().length) {
        if (real.now() - from > 4000) {
          pictures().forEach(i => late.add(i));
          open = 0;
          break;
        }
        n = 0;
        await new Promise(r => real.later(r, 4));
      }
    }
  };
  const inner = () => [...document.querySelectorAll('iframe')].map(f => f.contentWindow?.looks).filter(Boolean);
  /** Time goes on by so many ms, in one picture. */
  const step = async (ms = 40) => {
    const to = at + ms;
    for (;;) {
      let first = null;
      for (const [i, t] of timers) if (t.at <= to && (!first || t.at < first[1].at)) first = [i, t];
      if (!first) break;
      const [i, t] = first;
      at = Math.max(at, t.at);
      if (t.every) t.at += t.every;
      else timers.delete(i);
      if (typeof t.fn === 'function') run(() => t.fn(...t.a));
      await turn();
    }
    at = to;
    const l = frames;
    frames = [];
    for (const [, fn] of l) run(() => fn(at));
    await turn();
    finish();
    for (const f of inner()) await f.step(ms);
    // a frame that can't be seen gets no pictures from the browser, so its page doesn't wait for one
    if (window === top)
      await new Promise(r => {
        real.frame(r);
        real.later(r, 300);
      });
    await quiet();
  };
  window.looks = {
    step,
    quiet,
    pass: async (ms, each = 80) => {
      for (let t = 0; t < ms; t += each) await step(each);
    },
    again: () => {
      seed = 1;
    },
    /** Endless movements stand at their start, films at their first picture. */
    stop: () => {
      for (const a of document.getAnimations())
        if (a.timeline === document.timeline && !ends(a))
          try {
            a.pause();
            a.currentTime = 0;
          } catch {}
      document.querySelectorAll('video').forEach(v => v.pause());
      inner().forEach(f => f.stop());
    },
    finish,
  };
}

/** Opens a screen: loads everything, lets the start go by, runs the line, lets time pass. Returns the screen that is there. */
async function enter({ code, wait, urls }) {
  while (!window.pd) await looks.step();
  const { E, ui, cards, people } = pd,
    { LIST } = await import(urls.data),
    LV = (await fetch(urls.levels).then(r => r.json())).journey.slice(0, 200).map(l => String(l.s));
  await ui.lazy('play'); // first, as main.js does it: motion looks for the board's parts when it loads
  const loaded = await Promise.allSettled(
    'motion menus news shop album wardrobe profile social signin tour shared duel hardcore'
      .split(' ')
      .map(m => ui.lazy(m)),
  );
  await document.fonts.ready;
  await looks.pass(4000, 160);
  looks.again();
  const nap = ms => new Promise(r => setTimeout(r, ms)),
    until = async (test, most = 20000) => {
      for (let t = 0; t < most && !test(); t += 40) await nap(40);
      if (!test()) throw Error('never came: ' + test);
    },
    tap = (q, n = 0) => {
      const e = [...document.querySelectorAll(q)].at(n);
      if (!e) throw Error('nothing to tap: ' + q);
      e.click();
    };
  let over = false,
    wrong = loaded
      .filter(r => r.status === 'rejected')
      .map(r => String(r.reason))
      .join('; ');
  const AF = (async () => {}).constructor;
  new AF('E', 'ui', 'cards', 'people', 'LIST', 'LV', 'nap', 'until', 'tap', code)(
    E,
    ui,
    cards,
    people,
    LIST,
    LV,
    nap,
    until,
    tap,
  ).then(
    () => (over = true),
    e => {
      over = true;
      wrong = String(e?.message || e);
    },
  );
  for (let i = 0; i < 1500 && !over; i++) await looks.step();
  if (!over) wrong = 'the line never ended';
  await looks.pass(wait);
  document.querySelectorAll('img[loading=lazy]').forEach(i => (i.loading = 'eager')); // or it depends on the speed of the computer which ones are there
  await looks.pass(80);
  looks.stop();
  return { at: ui.cur.id, wrong };
}

/** Writes down everything that can be seen: { props, values, looks, all: [element] }. */
function read() {
  const values = [],
    index = new Map(),
    kinds = [],
    kindOf = new Map(),
    where = new Map(),
    all = [];
  const own = s =>
    s
      .replace(/blob:[^"')\s]+/g, 'blob')
      .replace(/url\("(?!data:)[^"]*\/([^"/]*)"\)/g, 'url("$1")')
      .replaceAll(location.origin, '');
  const val = s => {
    let i = index.get(s);
    if (i === undefined) {
      i = values.push(own(s)) - 1;
      index.set(s, i);
    }
    return i;
  };
  const cs0 = getComputedStyle(document.documentElement),
    props = [...cs0].filter(p => !p.startsWith('--'));
  const style = (e, pseudo) => {
    const c = getComputedStyle(e, pseudo);
    if (pseudo && (c.content === 'none' || c.content === 'normal' || c.display === 'none')) return null;
    const v = props.map(p => val(c.getPropertyValue(p))),
      key = v.join();
    let i = kindOf.get(key);
    if (i === undefined) {
      i = kinds.push(v) - 1;
      kindOf.set(key, i);
    }
    return i;
  };
  const round = n => Math.round(n * 10) / 10,
    SKIP = /^(SCRIPT|STYLE|NOSCRIPT|LINK|META|HEAD|TEMPLATE)$/;
  const walk = (e, at) => {
    const s = getComputedStyle(e),
      o = { at, c: e.getAttribute('class') || '' };
    all.push(o);
    where.set(e, at);
    if (s.display === 'none' || (e.hidden && e.matches('.scr'))) {
      o.off = 1;
      return;
    } // the two screens that keep their place while they are away are not looked at there
    const b = e.getBoundingClientRect();
    o.b = [b.x, b.y, b.width, b.height].map(round).join(' ');
    o.s = style(e);
    for (const p of ['before', 'after']) {
      const k = style(e, '::' + p);
      if (k !== null) o[p] = k;
    }
    o.a = [...e.attributes]
      .filter(a => !/^(class|style|loading)$/.test(a.name))
      .map(
        a =>
          `${a.name}=${/^(src|href|srcset|poster)$/.test(a.name) ? own(a.value).replace(/^(?!data:)\S*\//, '') : own(a.value)}`,
      )
      .sort()
      .join(' | ');
    const t = [...e.childNodes]
      .filter(n => n.nodeType === 3)
      .map(n => n.data)
      .join('|')
      .replace(/\s+/g, ' ')
      .trim();
    if (t) o.t = t;
    if (e.value && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)) o.t = e.value;
    const n = {};
    for (const k of e.children) {
      if (SKIP.test(k.tagName) || k.id === 'fx') continue; // #fx is the canvas for what flies: whether its last picture is over depends on the moment
      const name = k.tagName.toLowerCase();
      n[name] = (n[name] || 0) + 1;
      walk(
        k,
        k.id && document.querySelectorAll('#' + CSS.escape(k.id)).length < 2 ? '#' + k.id : `${at}>${name}${n[name]}`,
      );
    }
    if (e.tagName === 'IFRAME' && e.contentDocument?.body) walk(e.contentDocument.body, at + '>page');
  };
  walk(document.documentElement, 'html');
  /* buttons under the finger */
  const keys = [...document.querySelectorAll('button,a,[role=button],[role=switch]')].filter(
      e => e.getClientRects().length && !e.closest('.scr[hidden],#cells'),
    ),
    lie = keys.map(e => e.classList.contains('down'));
  keys.forEach(e => e.classList.add('down'));
  looks.finish();
  const down = [];
  for (const e of keys)
    for (const k of [e, ...e.children])
      if (where.has(k)) down.push([k, style(k), style(k, '::before'), style(k, '::after')]);
  keys.forEach((e, i) => lie[i] || e.classList.remove('down'));
  looks.finish();
  for (const [k, s, before, after] of down)
    all.push({
      at: `pressed ${where.get(k)}`,
      c: k.getAttribute('class') || '',
      s,
      ...(before !== null && { before }),
      ...(after !== null && { after }),
    });
  /* what moves for ever, or with the scrolling */
  const moving = [
    ...new Set(
      document
        .getAnimations()
        .filter(a => a.animationName && a.effect?.target?.getClientRects().length)
        .map(a => {
          const { target, pseudoElement } = a.effect,
            t = a.effect.getTiming();
          return `${target.id ? '#' + target.id : target.tagName.toLowerCase() + '.' + (target.getAttribute('class') || '')}${pseudoElement || ''} ${a.animationName} ${t.duration} ${t.delay} ${t.iterations} ${t.direction} ${t.easing} ${JSON.stringify(a.effect.getKeyframes())}`;
        }),
    ),
  ].sort();
  return { props, values, kinds, all, moving: moving.map(own) };
}

/* ---------- record ---------- */
const TYPES = {
  html: 'text/html',
  js: 'text/javascript',
  mjs: 'text/javascript',
  json: 'application/json',
  css: 'text/css',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  mp4: 'video/mp4',
  mp3: 'audio/mpeg',
  woff2: 'font/woff2',
};
const META =
  '<meta name="pd-api" content="/api/board"><meta name="pd-duel" content="1"><meta name="pd-pages" content="1">';
const serve = game =>
  new Promise(done => {
    const s = http.createServer((q, r) => {
      const u = new URL(q.url, 'http://x'),
        f = u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname.slice(1)),
        p = path.join(game, f);
      if (!p.startsWith(game) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) {
        r.writeHead(404);
        return r.end();
      }
      r.writeHead(200, {
        'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream',
        'cache-control': 'max-age=600',
      });
      r.end(fs.readFileSync(p));
    });
    s.listen(0, '127.0.0.1', () => done(s));
  });
async function record(from, out) {
  if (!from || !out) throw Error('record <game folder or address> <out folder>');
  const web = /^https?:/.test(from),
    game = web
      ? paths.GAME
      : fs.existsSync(path.join(from, 'game/index.html'))
        ? path.resolve(from, 'game')
        : path.resolve(from);
  const server = web ? null : await serve(game),
    address = web ? from : 'http://localhost/',
    urls = web ? await paths.urlsAt(address) : paths.urls(game),
    save = JSON.stringify({ ...SAVE, jar: { on: true, was: 9999, days: {} }, packs: await everything(game) }),
    views = list(process.env.VIEW) || USUAL,
    only = list(process.env.ONLY);
  for (const v of views) if (!VIEWS[v]) throw Error(`no view called ${v}: ${Object.keys(VIEWS).join()}`);
  for (const s of only || []) if (!SCREENS[s]) throw Error(`no screen called ${s}: ${Object.keys(SCREENS).join()}`);
  fs.mkdirSync(out, { recursive: true });
  const jobs = Object.keys(SCREENS)
      .filter(s => !only || only.includes(s))
      .flatMap(s => views.map(v => [v, s])),
    total = jobs.length,
    bad = [],
    began = Date.now();
  const first = (
    server ? fs.readFileSync(path.join(game, 'index.html'), 'utf8') : await (await fetch(address)).text()
  ).replace('</title>', '</title>' + META);
  const browsers = await Promise.all(
    [0, 1].map(() =>
      chromium.launch({
        executablePath: process.env.CHROME || '/usr/bin/google-chrome',
        args: [
          ...(server ? [`--host-resolver-rules=MAP localhost:80 127.0.0.1:${server.address().port}`] : []), // the address is written on some pages, so it is always the same
          '--no-sandbox',
          '--enable-unsafe-swiftshader',
          '--disable-frame-rate-limit',
          '--disable-gpu-vsync',
          '--font-render-hinting=none',
        ],
      }),
    ),
  );
  const one = async (b, view, name) => {
    const V = VIEWS[view],
      [width, height] = V.size,
      c = await b.newContext({
        viewport: { width, height },
        deviceScaleFactor: 1,
        isMobile: V.touch,
        hasTouch: V.touch,
        colorScheme: V.dark ? 'dark' : 'light',
        reducedMotion: V.calm ? 'reduce' : 'no-preference',
        timezoneId: 'UTC',
        locale: 'en-US',
        serviceWorkers: 'block',
      });
    try {
      await c.addInitScript(still, {
        now: NOW,
        save,
        text: V.text,
        gl: DRAWN.has(name) && (view === 'phone' || !!process.env.GL),
      });
      await c.route(
        u =>
          u.origin === new URL(address).origin &&
          (u.pathname === new URL(address).pathname || /\/api\//.test(u.pathname)),
        async r => {
          const u = new URL(r.request().url());
          if (/\/api\//.test(u.pathname)) {
            const sent = r.request().postData();
            return r.fulfill({ contentType: TYPES.json, body: JSON.stringify(answer(u, sent && JSON.parse(sent))) });
          }
          return r.fulfill({ contentType: TYPES.html, body: first });
        },
      );
      const p = await c.newPage(),
        errors = [],
        [code, id, wait = 1800] = SCREENS[name];
      p.on('pageerror', e => errors.push(e.message.split('\n')[0]));
      await p.goto(address);
      const r = await Promise.race([
        p.evaluate(enter, { code, wait, urls }),
        nap(120000).then(() => {
          throw Error('not there after two minutes');
        }),
      ]);
      if (r.wrong) errors.push(r.wrong);
      if (r.at !== id) errors.push(`${r.at} is there and not ${id}`);
      const d = await p.evaluate(read);
      d.errors = errors;
      if (!process.env.FAST) {
        await p.addStyleTag({ content: 'video{visibility:hidden!important}' });
        await p.screenshot({ path: path.join(out, `${view}-${name}.png`) });
      }
      fs.writeFileSync(path.join(out, `${view}-${name}.json.gz`), zlib.gzipSync(JSON.stringify(d), { level: 4 }));
      if (errors.length) {
        bad.push(`${view} ${name}`);
        console.log(`!    ${view} ${name}: ${errors.join('; ')}`);
      }
    } catch (e) {
      bad.push(`${view} ${name}`);
      console.log(`FAIL ${view} ${name}: ${e.message.split('\n')[0]}`);
    }
    await c.close();
  };
  await Promise.all(
    many(+process.env.JOBS || 4, async i => {
      for (let j; (j = jobs.shift());) await one(browsers[i % 2], ...j);
    }),
  );
  await Promise.all(browsers.map(b => b.close()));
  server?.close();
  console.log(
    `${total} looks in ${Math.round((Date.now() - began) / 1000)} s, in ${out}${bad.length ? `. ${bad.length} with something wrong` : ''}`,
  );
  return bad.length;
}

/* ---------- compare ---------- */
const load = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
/** Every difference of two looks: [element, what, before, after]. */
function differ(a, b) {
  const out = [],
    say = (at, what, x, y) => out.push([at, what, String(x ?? 'nothing'), String(y ?? 'nothing')]);
  if (a.errors.join() !== b.errors.join()) say('the page', 'errors', a.errors.join('; '), b.errors.join('; '));
  const mA = new Set(a.moving),
    mB = new Set(b.moving),
    key = m => m.split(' {')[0].slice(0, 160);
  const gone = a.moving.filter(m => !mB.has(m)),
    more = b.moving.filter(m => !mA.has(m));
  for (let i = 0; i < Math.max(gone.length, more.length); i++)
    say('what moves', 'keyframes', gone[i] && key(gone[i]), more[i] && key(more[i]));
  const B = new Map(b.all.map(e => [e.at, e])),
    A = new Map(a.all.map(e => [e.at, e])),
    label = e =>
      `${e.at.startsWith('pressed ') ? 'pressed ' : ''}${e.at.replace('pressed ', '').split('>').slice(-3).join('>')}${e.c ? ' .' + e.c.trim().replace(/\s+/g, '.') : ''}`,
    styles = (e, x, y, what) => {
      if (x === undefined || y === undefined) {
        if (x !== y)
          say(label(e), what || 'style', x === undefined ? 'nothing' : 'there', y === undefined ? 'nothing' : 'there');
        return;
      }
      const X = a.kinds[x],
        Y = b.kinds[y];
      a.props.forEach((p, i) => {
        const v = a.values[X[i]],
          w = b.values[Y[b.place[p]]];
        if (v !== w) say(label(e), what + p, v, w);
      });
    };
  b.place = Object.fromEntries(b.props.map((p, i) => [p, i]));
  for (const e of a.all) {
    const f = B.get(e.at);
    if (!f) {
      if (B.has(e.at.replace(/>[^>]*$/, '')) || !e.at.includes('>')) say(label(e), 'element', 'there', 'gone');
      continue;
    }
    if (e.c !== f.c) say(label(e), 'class', e.c, f.c);
    if (e.off !== f.off) {
      say(label(e), 'shown', e.off ? 'no' : 'yes', f.off ? 'no' : 'yes');
      continue;
    }
    if (e.off) continue;
    if (e.t !== f.t) say(label(e), 'text', e.t, f.t);
    if (e.a !== f.a) say(label(e), 'attributes', e.a, f.a);
    if (e.b !== f.b) say(label(e), 'box', e.b, f.b);
    styles(e, e.s, f.s, '');
    styles(e, e.before, f.before, '::before ');
    styles(e, e.after, f.after, '::after ');
  }
  for (const e of b.all)
    if (!A.has(e.at) && (A.has(e.at.replace(/>[^>]*$/, '')) || !e.at.includes('>')))
      say(label(e), 'element', 'nothing', 'new');
  return out;
}
/** In the page: how much of two pictures is different, in parts of a thousand. Up to 1.5 is how the browser happened to draw the fur; anything small that is not a drawing shows in the styles. */
const pixels = async ([a, b]) => {
  const [x, y] = await Promise.all(
    [a, b].map(async s => {
      const i = new Image();
      i.src = 'data:image/png;base64,' + s;
      await i.decode();
      const c = new OffscreenCanvas(i.width, i.height).getContext('2d');
      c.drawImage(i, 0, 0);
      return c.getImageData(0, 0, i.width, i.height);
    }),
  );
  if (x.width !== y.width || x.height !== y.height) return 1000;
  const far = (i, j) => Math.max(...[0, 1, 2].map(k => Math.abs(x.data[i + k] - y.data[j + k]))) > 24,
    row = x.width * 4,
    near = [-row - 4, -row, -row + 4, -4, 4, row - 4, row, row + 4];
  let n = 0;
  // fur is put half a dot further left or right now and then, so a dot only counts when none beside it has its color either
  for (let i = 0; i < x.data.length; i += 4) if (far(i, i) && near.every(d => !(i + d in y.data) || far(i, i + d))) n++;
  return (n / (x.data.length / 4)) * 1000;
};
async function compare(A, B) {
  if (!A || !B) throw Error('compare <folder A> <folder B>');
  const views = list(process.env.VIEW),
    only = list(process.env.ONLY),
    wanted = f => {
      const [, v, s] = /^(\w+)-(\w+)\./.exec(f) || [];
      return v && (!views || views.includes(v)) && (!only || only.includes(s));
    },
    names = d => fs.readdirSync(d).filter(f => f.endsWith('.json.gz') && wanted(f)),
    a = names(A),
    b = names(B),
    groups = new Map(),
    wrong = new Set(),
    shots = [];
  const note = (screen, [at, what, x, y]) => {
    wrong.add(screen);
    const k = [at, what, x, y].join('\u0000');
    if (!groups.has(k)) groups.set(k, { at, what, x, y, on: new Set() });
    groups.get(k).on.add(screen);
  };
  for (const f of new Set([...a, ...b])) {
    const s = f.replace('.json.gz', '');
    if (!a.includes(f) || !b.includes(f)) {
      note(s, ['the screen', 'record', a.includes(f) ? 'there' : 'missing', b.includes(f) ? 'there' : 'missing']);
      continue;
    }
    differ(load(path.join(A, f)), load(path.join(B, f))).forEach(d => note(s, d));
    const [x, y] = [A, B].map(d => path.join(d, s + '.png'));
    if (fs.existsSync(x) && fs.existsSync(y) && !LOOSE.has(s.split('-')[1])) {
      const [p, q] = [x, y].map(f => fs.readFileSync(f));
      if (!p.equals(q)) shots.push([s, p, q]);
    }
  }
  if (shots.length) {
    const c = await chromium.launch({
        executablePath: process.env.CHROME || '/usr/bin/google-chrome',
        args: ['--no-sandbox'],
      }),
      p = await c.newPage();
    for (const [s, x, y] of shots) {
      const n = await p.evaluate(pixels, [x.toString('base64'), y.toString('base64')]);
      if (n > 1.5) note(s, ['the picture', 'pixels', 'same', `${(n / 10).toFixed(1)}% differ`]);
    }
    await c.close();
  }
  const most = +process.env.MOST || 40,
    cut = t => (t.length > 90 ? t.slice(0, 87) + '…' : t),
    lines = [...groups.values()].map(g => ({ ...g, on: [...g.on] })).sort((p, q) => q.on.length - p.on.length);
  for (const g of lines.slice(0, most))
    console.log(
      `${g.at}  ${g.what}: ${cut(g.x)} -> ${cut(g.y)}   [${g.on.length > 3 ? `${g.on.slice(0, 3).join(', ')} and ${g.on.length - 3} more` : g.on.join(', ')}]`,
    );
  if (lines.length > most) console.log(`… and ${lines.length - most} more (MOST=${lines.length} shows all)`);
  const n = new Set([...a, ...b]).size;
  if (!n) throw Error('nothing to compare');
  console.log(
    wrong.size
      ? `looks: ${wrong.size} of ${n} differ: ${[...wrong].slice(0, 30).join(', ')}`
      : `looks: ${n} are the same`,
  );
  return wrong.size;
}

module.exports = { SCREENS, VIEWS, SAVE, NOW, answer, still, enter };
if (require.main === module) {
  const [what, x, y] = process.argv.slice(2),
    fn = { record, compare }[what];
  if (!fn) {
    console.log(
      'node tests/looks.cjs record <game folder or address> <out folder>   or   compare <folder A> <folder B>',
    );
    process.exit(2);
  }
  fn(x, y).then(
    n => process.exit(n ? 1 : 0),
    e => {
      console.log('FAIL', e.message);
      process.exit(2);
    },
  );
}
