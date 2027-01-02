// The rules without a page: game/state/game.js in Node, with stand-ins for storage, fetch, Worker, the page's visibility and the clock.
// Finished boards are handed to the real server code (site/server/game-api.js) on a Postgres in memory. Usage: node tests/state/engine.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { answerColumn as colOf } from '../../game/rules/board-logic.js';
import { generate } from '../../game/rules/board-generator.js';
import { diceFor as rng } from '../../game/rules/board-dice.js';
import { solve } from '../../game/rules/board-solver.js';
import { cellOf } from '../../game/rules/turned-board.js';
import { levelPoints, worth } from '../../game/rules/points.js';

let bad = 0,
  count = 0;
const ok = (name, c, x) => {
  count++;
  if (!c) bad++;
  console.log(c ? 'ok  ' : 'FAIL', name, c || x === undefined ? '' : JSON.stringify(x));
};
const GAME = new URL('../../game/', import.meta.url),
  KEY = 'pepperdoku1',
  J = JSON.parse(readFileSync(new URL('data/levels.json', GAME)));

/* ---------- the server, before the clock is swapped ---------- */
let server = null,
  sql = null;
// The same "random" turns of a board in every run. Now and then one of them made this player's even pace look like a script's.
Math.random = rng('engine');
try {
  const { PGlite } = await import('../../site/node_modules/@electric-sql/pglite/dist/index.js'),
    db = new PGlite();
  await db.exec('create schema neon_auth; create table neon_auth."user" (id uuid primary key)');
  await db.exec(readFileSync(new URL('../../site/server/schema.sql', import.meta.url), 'utf8'));
  sql = async (s, ...v) =>
    (
      await db.query(
        s.reduce((a, t, i) => a + '$' + i + t),
        v,
      )
    ).rows;
  server = await import('../../site/server/game-api.js');
} catch (e) {
  console.log("no database here, so only the server's own judge is used:", e.message);
}
const { judge, oddity } = await import('../../site/server/play/judge.js');

/* ---------- a clock that only moves when told ---------- */
const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise(r => setImmediate(r));
};
let T = 0,
  ids = 0,
  jobs = new Map();
const BASE = new Date(2026, 11, 24, 10).getTime(),
  RealDate = Date;
let shift = 0;
class FakeDate extends RealDate {
  constructor(...a) {
    if (a.length) super(...a);
    else super(FakeDate.now());
  }
  static now() {
    return BASE + shift + Math.floor(T);
  }
}
globalThis.Date = FakeDate;
Object.defineProperty(globalThis, 'performance', { value: { now: () => T }, configurable: true });
globalThis.setTimeout = (f, ms = 0, ...a) => {
  jobs.set(++ids, { f, a, at: T + ms });
  return ids;
};
globalThis.setInterval = (f, ms, ...a) => {
  jobs.set(++ids, { f, a, at: T + ms, every: ms });
  return ids;
};
globalThis.clearTimeout = globalThis.clearInterval = id => {
  jobs.delete(id);
};
async function wait(ms) {
  // runs what falls due, in order
  const end = T + ms;
  await flush();
  for (;;) {
    const due = [...jobs].filter(([, j]) => j.at <= end).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
    if (!due) break;
    const [id, j] = due;
    T = Math.max(T, j.at);
    if (j.every) j.at += j.every;
    else jobs.delete(id);
    j.f(...j.a);
    await flush();
  }
  T = end;
}
const until = async (p, most = 20000) => {
  let v,
    done = false;
  p.then(x => {
    v = x;
    done = true;
  });
  await flush();
  for (let t = 0; !done && t < most; t += 50) await wait(50);
  assert(done, 'it never answered');
  return v;
};

/* ---------- the browser ---------- */
const disk = new Map();
let full = false,
  denied = false;
globalThis.localStorage = {
  getItem: k => {
    if (denied) throw new Error('denied');
    return disk.has(k) ? disk.get(k) : null;
  },
  setItem: (k, v) => {
    if (full || denied) throw new Error('QuotaExceededError');
    disk.set(k, String(v));
  },
  removeItem: k => {
    disk.delete(k);
  },
};
let net = true;
const asked = [];
globalThis.fetch = async u => {
  asked.push(u);
  if (!net) throw new TypeError('offline');
  const f = new URL(u, GAME);
  return existsSync(f) ? { ok: true, json: async () => JSON.parse(readFileSync(f)) } : { ok: false };
};
let workers = 'good';
globalThis.Worker = class {
  constructor() {
    if (workers === 'none') throw new Error('no workers');
  }
  terminate() {}
  postMessage({ id, opts }) {
    if (workers === 'broken') setTimeout(() => this.onerror?.(), 5);
    else if (workers === 'good') setTimeout(() => this.onmessage({ data: { id, lv: generate(opts) } }), 5);
  }
};
let tabNow = null;
const listen = (type, f) => {
    (tabNow.ears[type] ??= []).push(f);
  },
  page = { hidden: false };
globalThis.window = globalThis;
globalThis.addEventListener = listen;
globalThis.removeEventListener = () => {};
globalThis.document = {
  get hidden() {
    return page.hidden;
  },
  querySelector: () => null,
  addEventListener: listen,
  removeEventListener() {},
};
let tabs = 0;
/** Opens the game, as a tab of its own. o: a save to find there. */
async function open(o) {
  if (o !== undefined) {
    tabNow?.E.quit();
    disk.clear(); // the tab before is closed
    if (o !== null) disk.set(KEY, typeof o === 'string' ? o : JSON.stringify(o));
  }
  const tab = (tabNow = { ears: {}, log: [] });
  tab.E = (await import(new URL(`state/game.js?tab=${++tabs}`, GAME).href)).E;
  await flush();
  for (const n of [
    'start',
    'cells',
    'slip',
    'found',
    'hint',
    'tools',
    'say',
    'busy',
    'toast',
    'win',
    'lose',
    'rushclear',
    'rushend',
    'second',
    'saved',
    'adopt',
    'quit',
  ])
    tab.E.on(n, d => tab.log.push([n, d]));
  tab.got = n => tab.log.filter(e => e[0] === n).map(e => e[1]);
  tab.fire = (type, e = {}) => {
    for (const f of tab.ears[type] || []) f(e);
  };
  tab.hide = v => {
    page.hidden = v;
    tab.fire('visibilitychange');
  };
  tab.link = (p = {}) => {
    const heard = (tab.heard = { tell: [], watch: [], begin: [], solved: [], post: 0, changed: 0 });
    tab.E.link({
      people: {
        api: true,
        tell: (d, l) => heard.tell.push([d, l.length]),
        watch: i => heard.watch.push(i),
        begin: d => heard.begin.push(d),
        post: () => {
          heard.post++;
        },
        scores: () => true,
        dealt: () => false,
        solved: (...a) => {
          heard.solved.push(a);
          return levelPoints(a[0], a[4]);
        },
        changed: () => {
          heard.changed++;
        },
        ...p,
      },
    });
    return tab;
  };
  return tab;
}
const old = () => JSON.parse(disk.get(KEY));
const homeIn = (G, y) => y * G.n + colOf(G.s, y),
  wrongIn = (G, k = 0) =>
    [...G.st.keys()].filter(i => colOf(G.s, (i / G.n) | 0) !== i % G.n && !G.bad[i] && G.st[i] !== 2)[k];
/** Finds the Peppers one after another, like a person would. */
async function finish(E, pace = 1300) {
  const G = E.G;
  for (let y = 0; y < G.n && E.G === G && !E.over; y++)
    if (G.st[homeIn(G, y)] !== 2) {
      await wait(pace + 170 * (y % 3) + y * 40);
      E.guess(homeIn(G, y));
    }
}
const lose = async E => {
  for (let k = 0; k < 3; k++) {
    await wait(700);
    E.guess(wrongIn(E.G));
  }
  await wait(800);
};

/* ---------- crosses, maybes, undo ---------- */
{
  const t = await open(null),
    { E } = t;
  ok(
    'a new player gets the defaults',
    E.S.lvl === 0 && E.S.hints === 5 && E.S.set.look === 'q' && E.S.set.large === false,
  );
  ok(
    'nothing in play',
    E.G === null &&
      E.R === null &&
      E.elapsed() === 0 &&
      !E.canUndo &&
      !E.cross(0) &&
      E.guess(0) === '' &&
      !E.undo() &&
      E.hint() === null &&
      !E.find(),
  );
  ok(
    'play opens the first level',
    (await until(E.play())) === true && E.G.mode === 'j' && E.G.id === 0 && t.got('start').length === 1,
  );
  const G = E.G,
    n = G.n;
  E.cross(3);
  ok('a cross', G.st[3] === 1 && E.canUndo && t.got('cells').at(-1).why === 'cross');
  ok('crossing twice changes nothing', !E.cross(3) && G.hist.length === 1);
  E.maybe(4);
  ok('a maybe', G.st[4] === 4);
  ok('clearing crosses leaves a maybe', !E.cross(4, false) && G.st[4] === 4);
  E.maybe(4, false);
  ok('and it goes on its own', G.st[4] === 0);
  E.undo();
  ok('undo brings it back', G.st[4] === 4);
  E.undo();
  E.undo();
  ok('undo to the start', !E.canUndo && G.st.every(v => !v));
  t.log.length = 0;
  E.stroke(() => {
    E.cross(0);
    E.cross(1);
    E.cross(2);
  });
  ok(
    'a stroke is one event and one undo',
    t.got('cells').length === 1 && t.got('cells')[0].list.length === 3 && G.hist.length === 1,
  );
  E.stroke(() => E.cross(3), true);
  ok('and can go on', G.hist.length === 1 && G.hist[0].length === 4);
  E.undo();
  ok('all of it goes at once', !G.st.some(Boolean));
  E.stroke(() => E.cross(5), true);
  ok('a stroke that goes on after an undo is a new step', G.hist.length === 1 && G.hist[0].length === 1);
  E.undo();
  E.cross(1);
  E.stroke(() => {
    E.maybe(0);
    E.maybe(1);
    E.maybe(2);
  });
  ok('a dragged maybe spares crosses', G.st[1] === 1 && G.st[0] === 4 && G.st[2] === 4);
  E.undo();
  E.undo();
  const h = homeIn(G, 0);
  E.cross(h);
  E.guess(h, true);
  ok('a double tap is one undo', G.st[h] === 2 && G.hist.length === 1 && G.found === 1);
  E.undo();
  ok('Pepper can be taken back', G.found === 0 && G.st[h] === 0);
  const quiet = t.got('cells').length;
  E.guess(h);
  ok(
    'the first lesson leaves the crosses around its first Pepper to the player',
    !t
      .got('cells')
      .slice(quiet)
      .some(c => c.why === 'fill'),
  );
  E.undo();
  E.S.stars[0] = 3; // from here on as after the lesson
  E.guess(h);
  const by = t.got('cells').at(-1),
    nigh = i => Math.abs(((i / n) | 0) - ((h / n) | 0)) < 2 && Math.abs((i % n) - (h % n)) < 2;
  ok(
    'the squares touching her are crossed off',
    by.why === 'fill' &&
      by.list.every(nigh) &&
      by.list.length === [...Array(n * n).keys()].filter(i => i !== h && nigh(i)).length,
  );
  E.undo();
  ok('in one undo with her', G.st.every(v => !v) && !G.found);
  E.S.set.near = false;
  t.log.length = 0;
  E.guess(h);
  ok('or nothing is', !t.got('cells').some(c => c.why === 'fill'));
  E.undo();
  E.S.set.near = true;
  E.S.set.fill = true;
  E.guess(h);
  const fill = t.got('cells').at(-1);
  ok(
    'easier: crosses what she rules out',
    fill.why === 'fill' && fill.from === h && fill.list.every(i => colOf(G.s, (i / n) | 0) !== i % n),
  );
  E.undo();
  ok(
    'and it is one undo',
    G.st.every(v => !v),
  );
  E.S.set.fill = false;
  delete E.S.stars[0];
  await until(E.play());
  let broke = 0;
  const off = E.on('tools', () => {
    broke++;
    throw new Error('screen');
  });
  E.cross(0);
  ok('a broken screen does not stop the rules', broke === 1 && E.G.st[0] === 1 && [...jobs.values()].length > 0);
  off();
  for (const [id, j] of jobs) if (/throw e/.test(String(j.f))) jobs.delete(id);
  E.cross(1);
  ok('a listener can leave', broke === 1);
}

{
  const near = async s => (await open(s)).E.S.set.near;
  ok(
    'only new players start with crossing on',
    (await near(null)) === true &&
      (await near({ lvl: 4, set: { sound: false } })) === false &&
      (await near({ naps: 2 })) === false &&
      (await near({ lvl: 0 })) === true &&
      (await near({ lvl: 9, set: { near: true } })) === true,
  );
}

/* ---------- slips, hush, turned boards, the log ---------- */
{
  const t = (await open({ lvl: 5, stars: { 0: 3 }, hints: 9, finds: 9 })).link(),
    { E } = t;
  await until(E.play());
  let G = E.G;
  await wait(1000);
  const w = wrongIn(G),
    w2 = wrongIn(G, 3);
  ok('a slip costs a life', E.guess(w) === 'slip' && G.treats === 2 && G.bad[w] === 1 && t.got('slip')[0] === w);
  ok('it is saved at once', old().cur.j.treats === 2 && old().cur.j.st[w] === '3');
  E.cross(w2);
  ok(
    'hush: a burst costs one life only',
    E.guess(w2, true) === '' && G.treats === 2 && G.log.length === 1 && G.st[w2] === 0,
  );
  E.undo();
  ok('a wrong square stays', G.st[w] === 1 && G.bad[w] === 1 && !E.cross(w, false) && E.guess(w) === '');
  await wait(299);
  ok('300 ms long, and it says so', E.guess(w2) === '' && /too soon/.test(t.got('say').at(-1)));
  await wait(2);
  ok('and no longer', E.guess(w2) === 'slip' && G.treats === 1);
  ok('slipped', E.slipped());
  await wait(700);
  E.guess(wrongIn(G));
  ok('three slips end the try', E.over && G.lost && !t.got('lose').length && !E.cross(1));
  await wait(760);
  ok('lose comes a moment later', t.got('lose').length === 1);
  const ms = E.elapsed();
  await wait(5000);
  ok('the clock has stopped', E.elapsed() === ms);
  ok('the lost board stays lost after a reload', old().cur.j.treats === 0);
  const log = G.log.length,
    own = G.own;
  await E.restart();
  G = E.G;
  ok(
    'again: turned, three lives, same log and time',
    G.turn > 0 &&
      G.treats === 3 &&
      G.losses === 1 &&
      G.log.length === log &&
      E.elapsed() >= ms &&
      G.own === own &&
      G.st.every(v => !v),
  );
  await wait(900);
  const h = homeIn(G, 1);
  E.guess(h);
  ok(
    "moves are logged in the level's own squares",
    G.log.at(-1)[2] === cellOf(G.turn, G.n, h) && colOf(own.s, (G.log.at(-1)[2] / G.n) | 0) === G.log.at(-1)[2] % G.n,
  );
  await wait(300);
  await E.restart();
  ok('a restart that was not lost gives nothing back', E.G.losses === 1 && E.G.turn === G.turn && E.G.found === 0);
  G = E.G;
  await finish(E);
  const win = t.got('win')[0],
    s = t.heard.solved[0];
  ok(
    'won after a lost try',
    win &&
      win.stars === 2 &&
      !win.perfect &&
      s[4].misses === 3 &&
      win.points === levelPoints(G.id, { misses: 3, hints: 0, finds: 0 }) &&
      E.S.lvl === 6,
    win,
  );
  const r = judge(own.s, win.ms, s[3], Infinity);
  ok("the server's judge agrees", r.misses === 3 && !r.hints && !r.finds, r);
  ok('nothing odd', oddity({ sol: own.s, ms: win.ms, log: s[3], total: r.total, seen: s[3].length }) === null);
  ok('the finished board is gone', !old().cur.j);
}

/* ---------- hints and finds ---------- */
{
  const { E } = await open({ lvl: 20, stars: { 0: 3 }, hints: 1, finds: 9, set: { near: false } });
  await until(E.play());
  const G = E.G,
    homes = [...Array(G.n).keys()].map(y => homeIn(G, y));
  await wait(500);
  let st;
  for (const h of homes) {
    E.guess(h, false, true);
    st = E.hint();
    if (st?.tech === 'seen-by-pepper') break;
    E.closeHint();
    if (E.S.hints < 1) E.S.hints = 1;
  }
  if (st?.tech === 'seen-by-pepper') {
    const [spent, log] = [G.hints, G.log.filter(e => e[1] === 'h').length];
    ok('what a found Pepper rules out is no paid hint', /free/.test(st.text) && E.S.hints === 1);
    E.doHint();
    ok(
      'and does it',
      st.cells.every(i => G.st[i] === 1) && G.hints === spent && G.log.filter(e => e[1] === 'h').length === log,
    );
  } else ok('a reminder came up', false);
  const f = await open({ lvl: 20, stars: { 0: 3 }, finds: 9 });
  await until(f.E.play());
  const g = f.E.G;
  await wait(500);
  const free = [...g.st.keys()].find(i => colOf(g.s, (i / g.n) | 0) !== i % g.n);
  f.E.cross(free);
  f.E.find();
  await wait(900);
  ok('found', g.found === 1);
  while (f.E.undo());
  ok(
    'Undo leaves who was found with help',
    g.found === 1 && g.st.filter(v => v === 2).length === 1 && g.st[free] === 0,
  );
}
{
  const t = (await open({ lvl: 20, stars: { 0: 3 }, hints: 9, finds: 9 })).link(),
    { E } = t;
  await until(E.play());
  const G = E.G;
  await wait(500);
  const p = E.price('hints');
  ok(
    'a hint has a price',
    p.short === `−${worth(G.id) - levelPoints(G.id, { misses: 0, hints: 1, finds: 0 })} points` &&
      /^costs \d+ points$/.test(p.long),
  );
  const st = E.hint();
  ok(
    'a hint',
    st.cells.length &&
      G.hint === st &&
      E.S.hints === 8 &&
      G.hints === 1 &&
      G.log.at(-1)[1] === 'h' &&
      t.got('hint')[0] === st,
  );
  ok('free while it is open', E.price('hints') === null);
  E.closeHint();
  ok('closed', t.got('hint').at(-1) === null);
  ok('the same position again is free', E.price('hints') === null && E.hint() && E.S.hints === 8 && G.log.length === 1);
  E.doHint();
  ok('do it', st.cells.every(i => G.st[i] === (st.kind === 'place' ? 2 : 1)) && G.hint === null);
  E.hint();
  E.hint();
  E.hint();
  E.closeHint();
  ok('three a try', G.used.hints === 3 && E.left('hints') === 0 && E.S.hints === 6);
  const spare = [...G.st.keys()].find(i => !G.st[i] && colOf(G.s, (i / G.n) | 0) !== i % G.n);
  E.cross(spare);
  ok('and no more', E.hint() === null && E.S.hints === 6 && /every hint for this try/.test(t.got('say').at(-1)));
  const f = G.found;
  ok('a find', E.find() && !E.find() && E.S.finds === 9);
  await wait(700);
  ok(
    'one Pepper, one find',
    G.found === f + 1 && E.S.finds === 8 && E.left('finds') === 0 && G.log.at(-2)[1] === 'f' && G.log.at(-1)[1] === 'p',
  );
  ok('once a try', !E.find());
  const bad = [...G.st.keys()].find(i => G.st[i] === 0 && colOf(G.s, (i / G.n) | 0) === i % G.n);
  E.cross(bad);
  await E.quit();
  E.S.hints = 0;
  ok('left without a board', E.left('hints') === 0);
  await until(E.play());
  ok('help stays with the try', E.G.used.hints === 3 && E.G.used.finds === 1 && E.left('finds') === 0 && E.slipped());
  await finish(E);
  const w = t.got('win')[0],
    r = judge(E.G?.own.s ?? G.own.s, w.ms, t.heard.solved[0][3], Infinity);
  ok('the judge counts the same help', r.hints === 3 && r.finds === 1 && w.stars === 2, r);
  await until(E.play());
  const H = E.G;
  E.find();
  await E.quit();
  await wait(900);
  ok('a find that was left behind costs nothing', E.S.finds === 8 && E.G === null && H.found === 0);
  const n = await open({ lvl: 3, stars: { 0: 3 }, hints: 0, finds: 0 });
  await until(n.E.play());
  ok(
    'none left',
    !n.E.hint() &&
      /No hints left/.test(n.got('say').at(-1)) &&
      !n.E.find() &&
      /No finds left/.test(n.got('say').at(-1)),
  );
  const c = await open(null);
  await until(c.E.play());
  ok(
    'the first level teaches, free',
    c.E.teaching && c.E.lesson()?.text && c.E.hint() && c.E.S.hints === 5 && c.E.G.hints === 0,
  );
  c.E.closeHint();
  const home = homeIn(c.E.G, 0);
  c.E.cross(home);
  ok('the lesson may name the wrong cross', c.E.lesson().kind === 'fix' && c.E.lesson().cells[0] === home);
  await until(c.E.play());
  await finish(c.E);
  ok('perfect', c.got('win')[0].perfect && c.got('win')[0].stars === 3 && c.got('win')[0].pic === 0);
  await until(c.E.play());
  c.E.cross(homeIn(c.E.G, 2));
  c.E.cross(wrongIn(c.E.G));
  const fix = c.E.hint();
  ok(
    'a wrong cross: a hint names only its row',
    c.E.lesson() === null && fix.kind === 'fix' && /in this row/.test(fix.text),
  );
}

/* ---------- saves: old ones, stash and resume, full, denied, damaged ---------- */
{
  const was = {
    lvl: 7.5,
    stars: { 0: 3, 1: 2 },
    best: { 0: 9000 },
    daily: { '2026-12-22': { ms: 1, stars: 3 }, '2026-12-23': { ms: 1, stars: 3 } },
    endless: { n: 99, tier: 'x', won: 4 },
    set: { sound: false, prints: true, bold: true, look: 'zz' },
    hints: -3,
    finds: 2,
    cur: {},
    packs: { seed: 'kept' },
    blocked: ['a', 5],
  };
  let t = await open(was),
    { E } = t;
  ok(
    'an old save loads',
    E.S.lvl === 7 &&
      E.S.best[0] === 9000 &&
      E.S.endless.n === 8 &&
      E.S.endless.tier === 2 &&
      E.S.endless.won === 4 &&
      !E.S.set.sound &&
      E.S.set.music === false &&
      E.S.set.prints &&
      E.S.set.bold &&
      E.S.set.look === 'q' &&
      E.S.hints === 5 &&
      E.S.finds === 2 &&
      E.S.blocked.length === 1,
  );
  ok('fields it does not know are kept', E.S.packs.seed === 'kept' && E.saveNow() && old().packs.seed === 'kept');
  ok('streak counts to yesterday', E.streak() === 2);
  for (const [set, want] of [
    [{ look: 'd' }, 'q'],
    [{ look: 'd', own: true }, 'd'],
    [{ look: 'c' }, 'c'],
    [{ look: 'b' }, 'b'],
    [{ look: 'a' }, 'a'],
    [{}, 'q'],
  ]) {
    const o = await open({ lvl: 3, set });
    ok(`board style ${JSON.stringify(set)} opens as ${want}`, o.E.S.set.look === want);
  }
  t = await open(was);
  E = t.E;
  await until(E.play());
  const G = E.G;
  await wait(700);
  E.guess(homeIn(G, 0));
  E.maybe(homeIn(G, 1));
  E.cross(homeIn(G, 2));
  await wait(1000);
  E.guess(wrongIn(G));
  await wait(400);
  const ms = Math.round(E.elapsed()),
    st = [...G.st].join('');
  E.quit();
  ok('leaving writes the board down', E.G === null && t.got('quit').length === 1 && old().cur.j.ms === ms);
  await wait(60000);
  t = await open();
  E = t.E;
  await until(E.play());
  ok(
    'and it comes back as it was',
    [...E.G.st].join('') === st &&
      E.G.treats === 2 &&
      E.G.bad.includes(1) &&
      Math.round(E.elapsed()) === ms &&
      E.G.log.length === 2 &&
      E.paws() === 1,
  );
  {
    // Undo and the tool come back with the board, also after a reload
    t = await open({ lvl: 6, stars: { 0: 3 } });
    E = t.E;
    await until(E.play());
    let g = E.G;
    await wait(700);
    const seen = [[...g.st].join('')],
      h = homeIn(g, 0),
      mark = () => seen.push([...E.G.st].join('')),
      free = [...g.st.keys()].filter(i => colOf(g.s, (i / g.n) | 0) !== i % g.n);
    E.cross(free[0]);
    mark();
    E.stroke(() => {
      E.cross(free[1]);
      E.cross(free[2]);
      E.cross(free[3]);
    });
    mark();
    E.maybe(h);
    mark();
    E.guess(h);
    mark();
    E.cross(free.at(-1));
    mark();
    E.G.tool = 'maybe';
    E.quit();
    await until(E.play());
    ok('Undo is there after Home', E.canUndo && E.G !== g && E.G.hist.length === 5 && E.G.tool === 'maybe');
    E.saveNow();
    t = await open();
    E = t.E;
    await until(E.play());
    ok('and after a reload', E.canUndo && E.G.hist.length === 5 && E.G.tool === 'maybe' && E.G.found === 1);
    const back = [];
    do back.push([...E.G.st].join(''));
    while (E.undo());
    ok('every step goes back, in order', back.join() === seen.reverse().join() && E.G.found === 0 && !E.canUndo, back);
    E.cross(free[0]);
    E.guess(free[5]);
    E.quit();
    await until(E.play());
    while (E.undo());
    ok('a wrong guess still can’t be undone', E.G.bad[free[5]] === 1 && E.G.treats === 2 && E.G.st[free[0]] === 0);
    await until(E.play(2));
    ok('another board has its own', !E.canUndo && !E.G.tool);
    E.quit();
    const { j } = E.S.cur;
    for (const hist of ['zz1', '-10', '00', '002', 'x', 7]) {
      t = await open({ lvl: 6, stars: { 0: 3 }, cur: { j: { ...j, hist } } });
      await until(t.E.play());
      ok(`damaged steps (${hist}) cost only Undo`, !t.E.canUndo && t.E.G.treats === 2);
    }
    t = await open({ lvl: 6 });
    E = t.E;
    await until(E.play());
    g = E.G;
    await wait(700);
    E.guess(wrongIn(g));
    ok('a double tap right after a slip counts', E.guess(homeIn(g, 1), false, true) === 'found');
  }
  // 1.2 kept a replay under a bare letter, and saves from before turned boards have no turn, losses, used or clean
  const lv = J.journey[2],
    h = [...lv.s].map((c, y) => y * lv.n + parseInt(c, 36));
  const st2 = [...'0'.repeat(lv.n ** 2)];
  st2[h[0]] = '2';
  t = await open({
    lvl: 9,
    cur: {
      r: {
        id: 2,
        st: st2.join(''),
        treats: 2,
        hints: 1,
        finds: 0,
        ms: 5000,
        log: [
          [900, 'p', h[0]],
          [1000, 'p', h[0] ? 0 : 1],
        ],
      },
    },
  });
  E = t.E;
  await until(E.play(2));
  ok(
    'a replay from 1.2 goes on',
    E.G.slot === 'r2' &&
      E.G.found === 1 &&
      E.G.treats === 2 &&
      E.G.used.hints === 1 &&
      E.G.losses === 0 &&
      E.paws() === 1 &&
      !E.S.cur.r,
  );
  await finish(E);
  ok('a replay does not open levels', E.S.lvl === 9 && t.got('win')[0].treats === 0 && !t.got('win')[0].first);
  t = await open({ lvl: 3, cur: { j: { id: 3, st: '000', treats: 1 } } });
  await until(t.E.play());
  ok('a damaged board starts fresh', t.E.G.treats === 3);
  t = await open('{"lvl":');
  ok('a damaged save starts fresh', t.E.S.lvl === 0 && t.E.saveNow());
  t = await open('[1,2]');
  ok('so does nonsense', t.E.S.lvl === 0 && !('0' in t.E.S));
  t = await open({ lvl: 4 });
  E = t.E;
  full = true;
  await until(E.play());
  await finish(E);
  ok(
    'full storage: the game goes on',
    E.saveNow() === false && t.got('win').length === 1 && E.S.lvl === 5 && old().lvl === 4,
  );
  await until(E.play());
  ok('also to the next level', E.G.id === 5);
  full = false;
  ok('and saves again when there is room', E.saveNow() && old().lvl === 5);
  {
    const many = v => Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i, v(i)])),
      same = E => disk.get(KEY) === JSON.stringify(E.S),
      hard = full;
    t = await open({ lvl: 12, stars: many(() => 2), best: many(i => 1e8 + i), odd: { from: 'a newer version' } });
    const { E } = t;
    ok('the text of a save is what JSON would write', E.saveNow() && same(E));
    await until(E.play());
    await finish(E);
    E.saveNow();
    ok('after a new level', E.S.lvl === 13 && E.S.stars[12] > 0 && same(E));
    E.quit();
    await until(E.play(3));
    await finish(E);
    E.saveNow();
    ok('after an old one, better than before', E.S.best[3] < 1e8 && E.S.stars[3] === 3 && same(E));
    E.quit();
    E.S.stars = { ...E.S.stars, 5: 1 };
    E.S.best = { 2: 5000 };
    E.S.hints = 2;
    E.saveNow();
    ok('after an account brought its own', same(E) && old().stars[5] === 1 && old().odd.from === 'a newer version');
    full = true;
    await until(E.play());
    await finish(E);
    full = hard;
    ok('and after a while without room', E.saveNow() && same(E) && old().lvl === 14);
    E.quit();
    t = await open({ lvl: 12, stars: { ...many(() => 2), 3: { a: 1, b: 2 } }, best: many(i => 1e8 + i) });
    {
      const { E } = t;
      E.saveNow();
      await until(E.play(3));
      await finish(E);
      E.saveNow();
      ok('a damaged entry among the hearts never makes the save unreadable', same(E));
      E.quit();
    }
  }
  denied = true;
  t = await open();
  ok('storage switched off: still plays', (await until(t.E.play())) && t.E.saveNow() === false);
  denied = false;
  t = await open({ lvl: 40 });
  E = t.E;
  for (let i = 0; i < 33; i++) {
    await until(E.play(i));
    E.cross(0);
    await wait(200);
  }
  E.quit();
  ok('no more than 30 replays wait', Object.keys(E.S.cur).filter(k => /^r/.test(k)).length === 30 && E.S.cur.r32);
  await until(E.play(99));
  ok('locked levels do not open', E.G.id === 40);
  ok('a level that was only looked at leaves nothing', (await until(E.play(39)), E.quit(), !E.S.cur.r39));
}

/* ---------- two tabs ---------- */
{
  const a = await open({ lvl: 6, hints: 5 });
  await until(a.E.play());
  await wait(700);
  a.E.pause();
  await wait(300); // a is in the background, b is played
  const b = await open();
  await until(b.E.play());
  await wait(700);
  b.E.guess(wrongIn(b.E.G));
  a.fire('storage', { key: KEY, newValue: disk.get(KEY) });
  ok(
    'the other tab caught up',
    a.E.G === null &&
      a.E.S.cur.j.treats === 2 &&
      a.got('adopt').length === 1 &&
      /another tab/.test(a.got('toast').at(-1).text),
  );
  await wait(3000);
  ok('and leaves this one alone', b.E.G && !b.got('adopt').length);
  b.E.pause();
  await wait(300);
  await until(a.E.play());
  await wait(700); // a's first save finds what b wrote last, and catches up once more
  if (!a.E.G) await until(a.E.play());
  ok('lives do not come back', a.E.G.treats === 2);
  await wait(700);
  a.E.guess(wrongIn(a.E.G));
  ok('spent here', a.E.G.treats === 1);
  a.E.pause();
  await wait(300);
  b.E.cross(1);
  await wait(200);
  ok(
    'no event, as in a page iOS had frozen: the next save notices',
    b.E.G === null && b.E.S.cur.j.treats === 1 && old().cur.j.treats === 1,
  );
  await until(b.E.play());
  await wait(300);
  b.E.pause();
  await wait(300);
  const c2 = await open();
  await until(c2.E.play());
  await wait(700);
  c2.E.guess(homeIn(c2.E.G, 0));
  c2.E.saveNow();
  const starts = b.got('start').length;
  ok(
    'a level opened over a stale board starts nothing',
    (await until(b.E.play(1))) === false &&
      b.E.G === null &&
      b.got('start').length === starts &&
      b.E.S.cur.j.st.includes('2'),
  );
  const n = b.got('adopt').length;
  b.fire('storage', { key: 'other', newValue: 'x' });
  b.fire('storage', { key: KEY, newValue: null });
  ok('other keys and a cleared storage change nothing', b.got('adopt').length === n);
  c2.E.quit();
  const c = await open();
  await until(c.E.play());
  c.E.adopt('Welcome back.');
  ok(
    'a late copy from iOS',
    c.E.G === null && c.got('adopt')[0].why === 'late' && c.got('toast')[0].text === 'Welcome back.',
  );
}

/* ---------- the clock ---------- */
{
  const t = await open({ lvl: 5 }),
    { E } = t;
  await until(E.play());
  const z = E.elapsed();
  await wait(4000);
  ok('it runs', E.elapsed() - z === 4000 && t.got('second').at(-1) >= 3);
  t.hide(true);
  const a = E.elapsed();
  await wait(60000);
  ok('not while hidden', E.elapsed() === a && old().cur.j?.ms === Math.round(a));
  t.hide(false);
  await wait(1000);
  ok('and goes on', E.elapsed() === a + 1000);
  E.pause();
  await wait(9000);
  t.hide(true);
  t.hide(false);
  await wait(9000);
  ok('a pause outlasts the background', E.elapsed() === a + 1000);
  E.resume();
  await wait(500);
  ok('until it ends', E.elapsed() === a + 1500);
  E.pause();
  await wait(500);
  E.cross(0);
  await wait(500);
  ok('a move ends a forgotten pause', E.elapsed() === a + 2000);
  E.rest();
  await wait(500);
  E.wake();
  ok("the app's own signal", E.elapsed() === a + 2000);
  E.quit();
  page.hidden = true;
  await until(E.play());
  const h = E.elapsed();
  await wait(3000);
  ok('a board that arrives while hidden waits', E.elapsed() === h);
  t.hide(false);
  await wait(100);
  ok('for the player', E.elapsed() === h + 100);
  const n = jobs.size;
  E.quit();
  await wait(1000);
  ok('no timer is left running', ![...jobs.values()].some(j => j.every), n);
}

/* ---------- loading ---------- */
{
  let t = await open({ lvl: 500 }),
    { E } = t;
  ok(
    'sizes that are known',
    E.levelInfo(0).n === J.journey[0].n &&
      E.levelInfo(500).n === undefined &&
      !E.levelInfo(501).open &&
      E.total() === J.journey.length + 15000,
  );
  await until(E.play());
  const v = JSON.parse(readFileSync(new URL(`data/levels/${Math.floor((500 - J.journey.length) / 500)}.json`, GAME)))[
    (500 - J.journey.length) % 500
  ];
  ok('a level from a pack', E.G.r === v.slice(0, E.G.n ** 2) && E.levelInfo(500).n === E.G.n);
  net = false;
  t = await open({ lvl: 5 });
  E = t.E;
  ok(
    'offline before the first puzzles',
    (await until(E.play())) === false && E.G === null && /did not load/.test(t.got('toast').at(-1).text),
  );
  net = true;
  ok('and online again', await until(E.play()));
  t = await open({ lvl: 5 });
  E = t.E;
  const [x, y] = [E.play(1), E.play(2)];
  ok(
    'two taps: the last one counts',
    (await until(x)) === false && (await until(y)) === true && E.G.id === 2 && t.got('start').length === 1,
  );
  const p = E.play(3);
  E.quit();
  ok('leaving calls off a puzzle on its way', (await until(p)) === false && E.G === null);
  t = await open({ lvl: 20000 });
  await until(t.E.play());
  ok('past the last pack they are made', t.E.G.n >= 9);
}

/* ---------- a missed day, found in the calendar ---------- */
{
  const { running } = await import('../../game/rules/ranks.js'),
    T = Date.UTC(2026, 11, 24) / 864e5,
    set = (...l) => Object.fromEntries(l.map(k => [new Date((T - k) * 864e5).toISOString().slice(0, 10), {}])),
    run = (d, l = []) => {
      const { days, gap, mend } = running(T, set(...d), set(...l));
      return [days, mend && gap.slice(8), mend].join();
    };
  for (const [name, d, l, want] of [
    ['nothing yet', [], [], '0,0,0'],
    ['no gap', [0, 1, 2], [], '3,0,0'],
    ['yesterday was missed', [0, 2, 3, 4], [], '1,23,5'],
    ['before today’s is done', [2, 3], [], '0,23,3'],
    ['found, it counts', [0, 2, 3, 4], [1], '5,0,0'],
    ['two in a row can’t be mended', [0, 3, 4, 5], [], '1,0,0'],
    ['nor two in a week', [0, 2, 3, 4, 6, 7], [1], '5,0,0'],
    ['both found, one counts', [0, 2, 3, 4, 6, 7], [1, 5], '5,0,0'],
    ['a week apart both do', [0, 2, 3, 4, 5, 6, 7, 9], [1, 8], '10,0,0'],
    ['too long ago to ask', [0, 1, 2, 3, 4, 5, 6, 7, 9, 10], [], '8,0,0'],
    ['a day alone is no streak', [0, 2], [], '1,23,3'],
  ])
    ok('streak: ' + name, run(d, l) === want, run(d, l));
  const days = Object.fromEntries(['19', '20', '21', '22'].map(d => ['2026-12-' + d, { ms: 1, stars: 3 }])),
    t = await open({ lvl: 5, daily: days }),
    { E } = t;
  ok('the game offers yesterday', E.streak() === 0 && E.mend().day === '2026-12-23' && E.mend().days === 5, E.mend());
  await until(E.playLate('2026-12-23'));
  await finish(E);
  ok(
    'and says it is mended',
    t.got('win')[0].mended === 5 && E.streak() === 5 && !E.mend() && !t.got('win')[0].treats,
    t.got('win')[0],
  );
  await until(E.playLate('2026-12-10'));
  await finish(E);
  ok('another late day mends nothing', !t.got('win')[1].mended);
}
{
  const begun = { id: '2026-12-23', st: '012'.padEnd(64, '0'), treats: 3, ms: 5000 },
    { E } = await open({ lvl: 5, cur: { d: begun } });
  ok(
    'yesterday’s daily is half done in the calendar before today’s was opened',
    E.isHalfDone('l', '2026-12-23') && !E.isHalfDone('d', '2026-12-24') && !E.isHalfDone('l', '2026-12-22'),
  );
  ok('without a server the clock of a daily stops', !E.clockGoesOn('2026-12-24'));
  let isYoung = false;
  E.link({ people: { api: true, young: () => isYoung } });
  const isOn = E.clockGoesOn('2026-12-24');
  isYoung = true;
  ok('with one it goes on, but not for a child', isOn && !E.clockGoesOn('2026-12-24'));
}

/* ---------- the daily, on the phone's own list ---------- */
{
  const day = '2026-12-24',
    days = Object.fromEntries(['18', '19', '20', '21', '22', '23'].map(d => ['2026-12-' + d, { ms: 1, stars: 3 }]));
  const paid = [],
    cards = {
      today: 12,
      pay: (...a) => {
        paid.push(a);
        return a[0] === 'daily' ? 15 : a[1];
      },
    };
  {
    const { E, got } = await open({ lvl: 5 });
    E.link({ cards: { ...cards, pay: () => 75 } });
    await until(E.playDaily());
    await finish(E);
    paid.length = 0;
    ok('the seventh nap says so, in a row or not', got('win')[0].seventh && got('win')[0].treats === 75, got('win')[0]);
  }
  let t = (await open({ lvl: 5, daily: days, hints: 5, finds: 5 })).link(),
    { E } = t;
  E.link({ cards });
  await until(E.playDaily());
  ok('today', E.G.mode === 'd' && E.G.id === day && E.dayKey() === day && t.heard.begin.join() === day);
  ok(
    'its help costs minutes',
    E.price('hints').short === 'adds 20 s' && E.price('finds').short === 'adds 20 s',
    E.price('hints'),
  );
  await wait(500);
  E.guess(homeIn(E.G, 0));
  ok('every guess is told', t.heard.tell.length === 1);
  await finish(E);
  const w = t.got('win')[0];
  ok(
    'the seventh day in a row, without a word of treats the bowl doesn’t pay',
    !w.seventh &&
      w.earn === '7 days in a row! Pepper brought extra hints and a find.' &&
      E.S.hints === 8 &&
      E.S.finds === 7 &&
      E.streak() === 7,
    w,
  );
  ok('pays', w.treats === 15 && w.bowl === 12 && paid.length === 1 && paid[0][0] === 'daily' && paid[0][2] === day);
  const g = E.S.post;
  ok(
    'handed in',
    t.heard.post === 1 &&
      g.id === day &&
      judge(solve(...(({ n, r }) => [n, r])(E.G.own)), g.ms, g.log, Infinity, 800, day).total === g.ms,
  );
  await until(E.playDaily());
  await finish(E);
  ok(
    'playing it again brings nothing',
    t.heard.post === 1 &&
      E.S.hints === 8 &&
      paid.length === 1 &&
      t.got('win')[1].treats === 0 &&
      !t.got('win')[1].seventh,
  );
  await until(E.playLate('2026-12-10'));
  ok('a late day', E.G.mode === 'l' && E.G.slot === 'l2026-12-10');
  await finish(E);
  ok(
    'is noted as late, and is no streak',
    E.S.late['2026-12-10'].stars === 3 && !E.S.daily['2026-12-10'] && E.streak() === 7 && paid.length === 1,
  );
  t = (await open({ lvl: 5 })).link();
  E = t.E;
  E.link({ cards });
  shift = 13.9 * 36e5;
  await until(E.playDaily());
  await wait(900);
  E.guess(homeIn(E.G, 0));
  shift += 36e5;
  ok('midnight', E.dayKey() === '2026-12-25');
  await finish(E);
  ok(
    'a nap finished after midnight counts for its own day',
    E.S.daily[day] && E.streak() === 1 && paid.at(-1)[2] === day,
  );
  shift = 0;
  t = (await open({ lvl: 5 })).link();
  E = t.E;
  await until(E.playDaily());
  await wait(900);
  E.guess(homeIn(E.G, 0));
  E.quit();
  shift = 864e5;
  await until(E.playDaily());
  ok("yesterday's board makes room", E.G.id === '2026-12-25' && E.S.cur['l' + day].st.includes('2'));
  E.quit();
  shift = 0;
  await until(E.playDaily());
  ok('and comes back with the date', E.G.id === day && E.G.found === 1 && !E.S.cur['l' + day]);
  E.quit();
  await until(E.playLate(day));
  ok('or from the calendar', E.G.mode === 'l' && E.G.found === 1 && !E.S.cur.d);
}

/* ---------- the daily, dealt and checked by the real server ---------- */
if (server) {
  const day = '2026-12-27';
  shift = 3 * 864e5;
  const b = server.gameApi({
      sql,
      days: async () => J.daily.map(d => String(d.s)),
      now: () => Date.now(),
      since: '2026-12-26',
    }),
    call = async o => {
      const r = await b.POST(
          new Request('http://x/api/board', {
            method: 'POST',
            headers: { 'x-forwarded-for': '1.1.1.1' },
            body: JSON.stringify(o),
          }),
        ),
        j = await r.json();
      if (!r.ok) throw new Error(j.error);
      return j;
    };
  const link = key => {
    let sent = 0,
      busy = Promise.resolve(),
      t;
    const p = {
      dealt: d => d >= '2026-12-26',
      deal: day => call({ do: 'deal', key, day }),
      tell: (id, log) => {
        busy = busy
          .then(async () => {
            const moves = log.slice(sent);
            if (moves.length) sent = (await call({ do: 'move', key, day: id, from: sent, moves })).have;
          })
          .catch(e => {
            p.error = e.message;
          });
      },
      post: () => {
        const { id, ms, log } = t.E.S.post;
        p.done = busy
          .then(() => call({ do: 'finish', key, day: id, ms, log }))
          .catch(e => ({ ok: false, error: e.message }));
      },
      set tab(v) {
        t = v;
      },
    };
    return p;
  };
  let p = link('a'.repeat(32)),
    t = (await open({ lvl: 5 })).link(p),
    { E } = t;
  p.tab = t;
  await until(E.playDaily());
  ok('the server deals the day', E.G.id === day && E.G.own.s === solve(E.G.n, E.G.r) && !t.heard.begin.length);
  ok(
    'help costs two and four minutes',
    E.price('hints').short === 'adds 2 min' && E.price('finds').long === 'adds 4 minutes',
  );
  await wait(1500);
  E.hint();
  E.closeHint();
  await lose(E);
  await E.restart();
  const turn = E.G.turn;
  await wait(1100);
  E.find();
  await wait(700);
  await finish(E);
  let r = await until(p.done);
  const g = E.S.post;
  ok(
    'a run with a lost try, a hint and a find is accepted',
    !p.error && r.ok && r.me?.total >= g.ms + 120000 * 4 + 240000 && turn > 0,
    [p.error, r],
  );
  const [row] = await sql`select misses, hints, finds, odd from scores`;
  ok(
    'counted alike, and nothing odd',
    row?.misses === 3 && row.hints === 1 && row.finds === 1 && row.odd === null,
    row,
  );
  p = link('b'.repeat(32));
  t = (await open({ lvl: 5 })).link(p);
  E = t.E;
  p.tab = t;
  await until(E.playDaily());
  for (let k = 0; k < 4; k++) {
    await wait(900);
    if (E.over) {
      await wait(800);
      await E.restart();
      await wait(700);
    }
    E.guess(wrongIn(E.G));
  }
  await wait(700);
  E.guess(homeIn(E.G, 0));
  await wait(100);
  await flush();
  const n = E.G.log.length,
    ms = E.G.log.at(-1)[0];
  const again = link('b'.repeat(32)); // the phone was erased: only the server remembers
  let sent = n;
  again.tell = (id, log) => {
    const moves = log.slice(sent),
      from = sent;
    sent = log.length;
    again.last = (again.last || Promise.resolve())
      .then(() => call({ do: 'move', key: 'b'.repeat(32), day: id, from, moves }))
      .catch(e => {
        again.error = e.message;
      });
  };
  again.post = () => {
    const { id, ms, log } = t.E.S.post;
    again.done = (again.last || Promise.resolve())
      .then(() => call({ do: 'finish', key: 'b'.repeat(32), day: id, ms, log }))
      .catch(e => ({ ok: false, error: e.message }));
  };
  t = (await open(null)).link(again);
  E = t.E;
  await until(E.playDaily());
  ok(
    'a day begun elsewhere goes on from what the server heard',
    E.G.log.length === n &&
      E.G.treats === 2 &&
      E.G.losses === 1 &&
      E.G.turn > 0 &&
      E.G.found === 0 &&
      Math.floor(E.G.ms) === ms,
    [E.G.log.length, n, E.G.treats, E.G.losses],
  );
  await finish(E);
  r = await until(again.done);
  ok('and is accepted', !again.error && r.ok, [again.error, r]);
  E.quit();
  net = false;
  t = await open();
  t.link({ dealt: () => true, deal: () => Promise.reject(new Error('offline')) });
  net = true;
  ok('a dealt day also opens offline', (await until(t.E.playDaily())) && t.E.G.id === day);
  shift += 864e5;
  ok(
    'a new one needs a connection',
    (await until(t.E.playDaily())) === false && /did not load/.test(t.got('toast').at(-1).text),
  );
  shift = 0;
}

/* ---------- endless ---------- */
{
  const t = await open({ lvl: 5, endless: { n: 6, tier: 2, won: 2 } }),
    { E } = t;
  await until(E.playEndless());
  const r = E.G.r;
  ok('a quilt of the size asked for', E.G.mode === 'e' && E.G.n === 6);
  await wait(500);
  E.guess(wrongIn(E.G));
  E.quit();
  await until(E.playEndless());
  ok('it waits for you', E.G.r === r && E.G.treats === 2);
  await finish(E);
  ok('counted', E.S.endless.won === 3 && t.got('win')[0].mode === 'e' && !E.S.cur.e);
  await until(E.playEndless());
  ok('then a new one', E.G.r !== r);
  const lost = E.G.r;
  await lose(E);
  await until(E.restart());
  ok('after a loss too', E.G.r !== lost && E.G.treats === 3 && E.G.turn === 0);
  workers = 'broken';
  const b = await open({ endless: { n: 6, tier: 2, won: 0 } });
  ok('without a working worker', (await until(b.E.playEndless(true))) && b.E.G.n === 6);
  workers = 'none';
  const c = await open({ endless: { n: 6, tier: 2, won: 0 } });
  ok('without workers', await until(c.E.playEndless(true)));
  workers = 'good';
}

/* ---------- Rush ---------- */
{
  const paid = [];
  let t = (await open({ lvl: 5, hints: 4, rush: { best: 1, runs: 0 } })).link(),
    { E } = t;
  E.link({
    cards: {
      today: 1,
      pay: (...a) => {
        paid.push(a[0]);
        return 1;
      },
    },
  });
  const was = JSON.stringify([E.S.lvl, E.S.stars, E.S.best, E.S.hints, E.S.fast]);
  const [a, b] = [E.rush(), E.rush()];
  ok('two taps, one run', (await until(a)) && (await until(b)) && E.S.rush.runs === 1 && t.got('start').length === 1);
  ok('three minutes, one life', E.G.treats === 1 && E.timeLeft() > 179000 && E.R.n === 0 && E.R.was === 1);
  ok('no help', !E.hint() && !E.find() && E.S.hints === 4);
  const sizes = [];
  for (let k = 0; k < 3; k++) {
    sizes.push(E.G.n);
    const G = E.G;
    await finish(E, 200);
    const left = E.R.left;
    ok('5 more seconds', t.got('rushclear').at(-1).n === k + 1 && left === E.timeLeft());
    E.pause();
    await wait(500);
    ok('a pause between boards holds', E.G !== G && E.timeLeft() === left);
    E.resume();
  }
  ok('boards grow', sizes.join() === '5,5,6', sizes);
  ok('the best is kept as it happens', old().rush.best === 3 && old().rushed === 3 && E.S.naps === 16);
  E.guess(wrongIn(E.G));
  ok('one slip ends it', E.over && !t.got('rushend').length);
  await wait(800);
  ok(
    'with the numbers',
    JSON.stringify(t.got('rushend')) === JSON.stringify([{ n: 3, best: true, was: 1, why: 'guess', treats: 3 }]) &&
      paid.length === 3,
    t.got('rushend'),
  );
  ok(
    'nothing else changed',
    JSON.stringify([E.S.lvl, E.S.stars, E.S.best, E.S.hints, E.S.fast]) === was &&
      !Object.keys(E.S.cur).length &&
      !t.heard.solved.length &&
      !t.heard.tell.length,
  );
  await until(E.rush());
  const l = E.timeLeft();
  t.hide(true);
  await wait(30000);
  ok('hidden time is free', E.timeLeft() === l);
  t.hide(false);
  await wait(150500);
  ok('30 seconds left', t.got('say').includes('30 seconds left'));
  await wait(32000);
  ok('time runs out', t.got('rushend').at(-1).why === 'time' && t.got('rushend').at(-1).best === false && E.G.lost);
  await until(E.restart());
  ok('again', E.R.n === 0 && !E.G.lost);
  T += 200000;
  E.guess(homeIn(E.G, 0));
  ok('a Pepper after 0:00 does not count', E.G.found === 0 && E.G.lost);
  E.quit();
  await wait(1000);
  ok('leaving before the end: no end', E.R === null && t.got('rushend').length === 2);
  workers = 'silent';
  t = await open({ lvl: 5 });
  ok(
    'a worker that never answers',
    (await until(t.E.rush())) && t.E.G.n === 5 && t.got('busy').join() === 'true,false',
  );
  t.E.quit();
  const q = t.E.rush();
  t.E.quit();
  ok('leaving while it is made', (await until(q)) === false && t.E.G === null);
  workers = 'good';
}

/* ---------- signing out and erasing ---------- */
{
  let t = await open({ lvl: 9, cards: { log: 'abc' }, packs: { x: 1 }, wins: { 3: { n: 5 } }, set: { music: true } }),
    { E } = t;
  await until(E.play());
  await wait(600);
  E.guess(wrongIn(E.G));
  E.reset('p1');
  ok(
    'signed out: a clean save',
    E.S.lvl === 0 &&
      !E.S.cards.log &&
      !E.S.packs.log &&
      E.S.set.music &&
      E.G === null &&
      !Object.keys(E.S.cur).length &&
      t.got('adopt').at(-1).why === 'reset',
  );
  ok('the board waits for its player', E.S.parked.p1.j.treats === 2 && E.S.held.p1[3]);
  E.S.lvl = 9;
  E.unpark('p1');
  await until(E.play());
  ok('and comes back', E.G.treats === 2 && E.S.wins[3] && !E.S.parked.p1);
  t = await open({
    lvl: 9,
    hints: 9,
    finds: 1,
    daily: { '2026-12-24': { ms: 5, stars: 3 }, '2026-12-23': { ms: 5, stars: 3 } },
    me: { key: 'k', name: '' },
  });
  E = t.E;
  let gone = 0;
  E.link({
    people: {
      ...{ api: true, changed() {}, dealt: () => false },
      forget: () => {
        gone++;
      },
    },
  });
  E.erase();
  ok(
    'erased, but no second go today and no refill',
    E.S.lvl === 0 &&
      E.S.hints === 5 &&
      E.S.finds === 1 &&
      E.S.daily['2026-12-24'] &&
      !E.S.daily['2026-12-23'] &&
      gone === 1 &&
      old().lvl === 0,
  );
}

/* ---------- starting over keeps what Find Pepper showed ---------- */
{
  let t = await open({ lvl: 42, hints: 6, finds: 4, set: { near: true } }),
    { E } = t;
  t.link();
  await E.play(42);
  await wait(900);
  E.find();
  await wait(900);
  const her = [...E.G.st.keys()].find(square => E.G.st[square] === 2),
    withHer = [...E.G.st].join(''),
    own = homeIn(E.G, ((her / E.G.n) | 0) === 0 ? 1 : 0),
    moves = () => E.G.log.length;
  ok('Find Pepper puts her down, with the crosses around her', withHer.includes('1') && E.G.found === 1, withHer);
  E.guess(own);
  await wait(700);
  E.cross([...E.G.st.keys()].find(square => !E.G.st[square]));
  const was = moves();
  await E.restart();
  ok('Restart keeps her and those crosses, and nothing else', [...E.G.st].join('') === withHer && E.G.found === 1);
  ok('the finds stay paid, and the moves stay for the server', E.S.finds === 3 && E.G.finds === 1 && moves() === was);
  await wait(900);
  E.quit();
  E = (t = await open()).E;
  t.link();
  await E.play(42);
  await wait(900);
  E.cross([...E.G.st.keys()].find(square => !E.G.st[square]));
  await E.restart();
  ok('also after the game was closed in between', [...E.G.st].join('') === withHer);
  await lose(E);
  await E.restart();
  ok('a board whose lives are gone starts empty, as before', E.G.losses === 1 && E.G.st.every(v => !v));
  await wait(900);
  await finish(E);
  await wait(900);
  ok('and it can be solved', t.got('win').length === 1);
}

/* ---------- a win says what it brought ---------- */
{
  const t = await open({ lvl: 41, hints: 5, finds: 2 }),
    { E } = t;
  t.link();
  const won = [];
  for (const level of [41, 42]) {
    const before = E.S.hints + E.S.finds;
    await E.play(level);
    await finish(E);
    await wait(900);
    const { gifts } = t.got('win').at(-1);
    won.push([gifts.hints + gifts.finds, E.S.hints + E.S.finds - before]);
  }
  ok('a win counts the hints and finds it brought', won.every(([said, got]) => said === got) && won[0][0] > 0, won);
  E.S.endless.n = 6;
  E.S.endless.tier = 1;
  await until(E.playEndless(true));
  E.guess(wrongIn(E.G));
  E.quit();
  ok('a board of Endless remembers how hard it was asked for', E.S.cur.e?.lv.tier === 1, E.S.cur.e?.lv);
}

console.log(bad ? `\n${bad} of ${count} FAILED` : `\nall ${count} passed`);
process.exit(bad ? 1 : 0);
