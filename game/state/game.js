// The game without its looks: rules, saves, levels, the daily, endless, Rush, help and the clock.
// Nothing in here touches the page. Screens call E, and hear about everything through E.on.
import '../platform/iphone.js'; // the iPhone app may put a newer save back, and that has to happen before load() below
import { VERSION } from '../config.js';
import { answerText, colOf, generate, nextStep, solve } from '../rules/board-logic.js';
import { cellOf, nextTurn, turned } from '../rules/turned-board.js';
import { DAILY as DAY_WORTH, dayPoints, levelPoints, penalty, worth } from '../rules/points.js';
import { freshPurse } from './collection/purse.js';
import { DAILY } from '../rules/packs.js';
import { BONUS, RULES, RUSH, afterSlip, inWords, stuckAfter, stuckFor } from '../rules/modes.js';
import { isBig, isHard } from '../data/hard-levels.js';
import { clash, why } from '../rules/wrong-guess-reasons.js';
import { running } from '../rules/ranks.js';
import { plan } from '../rules/daily-rhythm.js';

const now = () => performance.now();

/* ---------- events ---------- */
const ears = new Map();
/** Hear about something. The answer takes the listener away again. */
function on(name, fn) {
  if (!ears.has(name)) ears.set(name, new Set());
  ears.get(name).add(fn);
  return () => {
    ears.get(name).delete(fn);
  };
}
/** A screen that breaks must never stop the rules half way, so its error surfaces on its own. */
function emit(name, data) {
  for (const fn of [...(ears.get(name) || [])])
    try {
      fn(data);
    } catch (e) {
      setTimeout(() => {
        throw e;
      });
    }
}
const say = text => emit('say', text),
  toast = (text, ms = 2600) => emit('toast', { text, ms });

/* ---------- the server and the cards: main.js links them, and without them the game still plays ---------- */
let people = {
  api: false,
  tell() {},
  watch() {},
  solved: () => null,
  begin() {},
  post() {},
  scores: () => false,
  dealt: () => false,
  deal: () => Promise.reject(new Error('offline')),
  changed() {},
};
let cards = { pay: () => 0, today: 0 };
function link(o) {
  if (o.people) people = o.people;
  if (o.cards) cards = o.cards;
}
const pay = (...a) => Math.max(0, Number(cards.pay?.(...a)) || 0);

/* ---------- saved progress (this browser only) ---------- */
const KEY = 'pepperdoku1',
  LOOKS = 'qedcab',
  SIZES = [6, 7, 8, 9, 10, 11, 12]; // of the boards in endless
const fresh = () => ({
  seen: '',
  intro: false,
  age: { ok: false, under: 0 },
  join: { lvl: false, rare: 0, day: '' },
  met: { day: '', rush: 0, endless: 0, duel: 0, hard: 0 },
  lvl: 0,
  tell: { pic: -1, best: -1 },
  stars: {},
  best: {},
  daily: {},
  endless: { n: 8, tier: 2, won: 0 },
  rush: { best: 0, runs: 0 },
  rushed: 0,
  fast: {},
  cards: { seed: '', from: -1, keys: '', log: '', fav: '', at: 0 },
  ...freshPurse(),
  set: {
    sound: true,
    music: false,
    buzz: true,
    fill: false,
    near: true,
    picked: false,
    prints: false,
    bold: false,
    look: 'q',
    own: false,
    large: false,
    clock: true,
    offered: false,
    night: 'phone',
    nap: false,
    napAt: 19,
    only: false,
    calm: false,
    put: false,
    rated: '',
    center: { on: false, who: '', done: [], points: 0, rush: 0 },
  },
  duel: { n: 8, tier: 3 },
  hard: { run: {}, sent: {}, week: {}, ever: {}, best: 0, wait: false },
  naps: 0,
  hints: 5,
  finds: 5,
  cur: {},
  late: {},
  dealt: {},
  left: {},
  me: { key: '', name: '' },
  post: {},
  wins: {},
  first: {},
  parked: {},
  held: {},
  blocked: [],
  shut: {},
  hid: {}, // met: how often Pepper has brought up each mode, 9 for one the player has opened, see mode-list.js. blocked, shut: the players this one hides, by nickname and by the server's word for them. hid: the same for players who have signed out here. left: what somebody did here after their account had signed them out
  acct: {
    on: false,
    email: '',
    rev: 0,
    dirty: false,
    points: 0,
    perfect: 0,
    over: 0,
    levels: 0,
    rank: 0,
    days: 0,
    best: 0,
    asks: 0,
    pals: -1,
    near: false,
    side: '',
    how: { perfect: 0, one: 0, more: 0 },
    had: -1,
    hadF: -1,
    sent: {},
    owed: [],
    suits: false,
    plain: false,
    mine: { prefs: '', prefsAt: 0, hide: '', hideAt: 0 },
  }, // mine: what was picked here and when, see synced-settings.js
});
// Anything damaged or from an older version falls back to its default, field by field.
const merge = (d, o) => {
  const out = { ...d };
  if (!o || typeof o !== 'object') return out;
  for (const k in d) {
    const a = d[k],
      b = o[k];
    if (typeof a === 'number') {
      if (Number.isFinite(b) && b >= 0) out[k] = b;
    } else if (typeof a === 'boolean' || typeof a === 'string') {
      if (typeof b === typeof a) out[k] = b;
    } else if (Array.isArray(a)) {
      if (Array.isArray(b)) out[k] = b.filter(v => typeof v === 'string').slice(-500);
    } else if (b && typeof b === 'object' && !Array.isArray(b)) out[k] = Object.keys(a).length ? merge(a, b) : b;
  }
  return out;
};
let S = fresh(),
  disk = null; // disk: what this tab last read or wrote; anything else there came from another tab
// A copy of the game from before the packs, still open in another tab, writes the save back without them. So they are kept a second time.
const SPARE = KEY + '-packs';
const forget = () => {
  try {
    localStorage.removeItem(SPARE);
  } catch {}
}; // goes with whoever leaves this device
function rescue() {
  const b = JSON.parse(localStorage.getItem(SPARE));
  if (b && b.key === S.me.key && b.who === S.acct.email)
    for (const k of ['jar', 'packs', 'picks']) S[k] = merge(freshPurse()[k], b[k]);
}
function load() {
  const d = (S = fresh());
  try {
    disk = localStorage.getItem(KEY);
    const o = JSON.parse(disk);
    S = merge(d, o);
    if (o && typeof o === 'object' && !Array.isArray(o))
      for (const k of Object.keys(o)) if (!(k in S) && k !== '__proto__') S[k] = o[k];
    if (o && S.lvl >= 0 && !('jar' in o)) rescue();
    if (typeof o?.set?.near !== 'boolean' && (o?.lvl > 0 || o?.naps > 0 || o?.acct?.on)) S.set.near = false;
  } catch {} // what this copy doesn't know, such as a field of the packs or of a newer version, is kept as it is
  // near: only players who are new since 2.6 start with the squares around her crossed off. picked: it was chosen in Settings, so an account doesn't change it
  S.lvl = Math.floor(S.lvl);
  if (!SIZES.includes(S.endless.n)) S.endless.n = 8;
  if (![2, 3, 4].includes(S.endless.tier)) S.endless.tier = 2;
  if (S.set.look.length !== 1 || !LOOKS.includes(S.set.look) || (S.set.look === 'd' && !S.set.own)) S.set.look = 'q'; // 2.0 saved Clear for everybody who never picked a board: they get the quilt, whoever picked one keeps it
}
load();
// A move is written down when the browser has a moment, at most a second or two later. A slip, a win, a pack, leaving a board and going to
// the background are written at once. After 15,000 levels the hearts and best times are nearly all of the save, and no move changes them,
// so their text is kept. It is in step with them, because only set() changes them, below, and an account or another tab brings new objects, which
// written() sees. `whole` says that the text may be out of date all the same. On the way to the background everything is written out anew, to be sure.
let saveT = 0,
  idleT = 0,
  since = 0,
  whole = true;
const LONG = ['stars', 'best'],
  texts = {};
const soon = () => {
  const t = now();
  if (!since) since = t;
  else if (t - since > 1500) return;
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    if (globalThis.requestIdleCallback) {
      cancelIdleCallback(idleT);
      idleT = requestIdleCallback(write, { timeout: 800 });
    } else write();
  }, 150);
};
const save = () => soon();
/** true: written. false: this browser isn't saving right now. undefined: another tab had moved on, and this one caught up with it. */
const saveNow = () => write();
function write() {
  clearTimeout(saveT);
  if (idleT) cancelIdleCallback(idleT);
  saveT = idleT = since = 0;
  stash();
  try {
    const there = localStorage.getItem(KEY);
    if (there !== null && there !== disk) return adopt();
    const s = written();
    localStorage.setItem(KEY, s);
    disk = s;
    whole = false;
    if (S.jar.on)
      localStorage.setItem(
        SPARE,
        JSON.stringify({ key: S.me.key, who: S.acct.email, jar: S.jar, packs: S.packs, picks: S.picks }),
      );
  } catch {
    return false;
  }
  emit('saved');
  return true;
}
function written() {
  for (const k of LONG)
    if (whole || texts[k]?.of !== S[k])
      texts[k] = { of: S[k], text: JSON.stringify(S[k]), plain: Object.values(S[k]).every(Number.isFinite) }; // plain: only numbers, which set() counts on
  let out = '';
  for (const k of Object.keys(S)) {
    const v = LONG.includes(k) ? texts[k].text : JSON.stringify(S[k]);
    if (v !== undefined) out += `${out ? ',' : '{'}${JSON.stringify(k)}:${v}`;
  }
  return out + '}';
}
/** One number in a long list. Its text is changed along with it, when that is easy, so that winning doesn't write out 15,000 levels again. */
function set(k, id, v) {
  const o = S[k],
    t = texts[k],
    was = o[id];
  o[id] = v;
  if (!t || t.of !== o || !t.plain || whole) {
    whole = true;
    return;
  }
  if (was === v) return;
  const key = `"${id}":`,
    at = t.text.indexOf(key);
  if (at >= 0) {
    const from = at + key.length,
      end = /[,}]/g;
    end.lastIndex = from;
    t.text = t.text.slice(0, from) + v + t.text.slice(end.exec(t.text).index);
    return;
  }
  const last = /"(\d+)":[^,"]*\}$/.exec(t.text.slice(-60));
  if (last && +last[1] < id) t.text = `${t.text.slice(0, -1)},${key}${v}}`;
  else whole = true;
}
// Two tabs must not overwrite each other, or lives and hints spent in one would come back in the other. The last one used wins.
function adopt(why) {
  const had = !!G;
  clearTimeout(saveT);
  drop();
  load();
  emit('adopt', { why: why ? 'late' : 'tab', had });
  if (why || had) toast(why || 'PepperDoku was used in another tab, so this one caught up.', 4500);
}
/** Signed out, or the account is gone. Open boards, and levels the server hasn't counted yet, wait for the same player, so signing out is not a fresh try. more: progress that the account doesn't have yet, which waits, too. */
function reset(who, more) {
  quit();
  forget();
  const { seen, age, join, met, set, blocked, shut, hid, cur, parked, held, wins, left } = S;
  S = fresh();
  if (who && more) {
    left[who] = more;
    const all = Object.keys(left);
    if (all.length > 5) delete left[all[0]];
  }
  Object.assign(S, {
    seen,
    age,
    left,
    join: { ...join, lvl: true },
    met,
    set,
    hid: who && blocked.length ? { ...hid, [who]: { blocked, shut } } : hid,
    parked: who ? { ...parked, [who]: cur } : parked,
    held: who && Object.keys(wins).length ? { ...held, [who]: wins } : held,
  });
  saveNow();
  emit('adopt', { why: 'reset', had: false });
}
function unpark(who) {
  const c = S.parked[who];
  if (c) {
    S.cur = { ...S.cur, ...c };
    delete S.parked[who];
  }
  if (S.held[who]) {
    S.wins = { ...S.wins, ...S.held[who] };
    delete S.held[who];
  }
  const h = S.hid[who];
  if (h) {
    if (Array.isArray(h.blocked))
      S.blocked = [...new Set([...S.blocked, ...h.blocked.filter(n => typeof n === 'string')])].slice(-500);
    S.shut = { ...S.shut, ...h.shut };
    delete S.hid[who];
  }
  const more = S.left[who];
  delete S.left[who];
  return more;
}
/** Erasing is not a second go at today's puzzle, or a refill. */
function erase() {
  quit();
  forget();
  const { seen, age, join, met, set, hints, finds, daily, late, cur, me, post, blocked, shut, hid, left } = S,
    k = dayKey();
  people.forget?.();
  S = fresh();
  Object.assign(S, {
    seen,
    age,
    join,
    met,
    set,
    blocked,
    shut,
    hid,
    left,
    me,
    post,
    hints: Math.min(5, hints),
    finds: Math.min(5, finds),
  });
  if (daily[k]) S.daily[k] = daily[k];
  if (late[k]) S.late[k] = late[k];
  if (cur.d?.id === k) S.cur.d = cur.d;
  if (cur['l' + k]) S.cur['l' + k] = cur['l' + k];
  saveNow();
  emit('adopt', { why: 'erase', had: false });
}

/* ---------- levels ---------- */
let L = null,
  loading = null;
const patience = () => (globalThis.AbortSignal?.timeout ? { signal: AbortSignal.timeout(12000) } : {}); // a connection that never answers
const ready = () =>
  L
    ? Promise.resolve(true)
    : (loading ??= fetch('levels.json', patience())
        .then(r => {
          if (!r.ok) throw 0;
          return r.json();
        })
        .then(j => {
          L = j;
          return true;
        })
        .catch(() => false)
        .finally(() => {
          loading = null;
        }));
// Levels past the first file come in packs, fetched when they are close. "levels/" holds PACKS files of 500.
const PACKS = 30,
  PACK = 500,
  packs = new Map(),
  here = new Map(),
  total = () => (L ? L.journey.length + PACKS * PACK : 0),
  packOf = i => Math.floor((i - L.journey.length) / PACK),
  sizeOf = v => Math.floor(Math.sqrt(v.length));
const pack = k => {
  if (!packs.has(k))
    packs.set(
      k,
      fetch('levels/' + k + '.json', patience())
        .then(r => {
          if (!r.ok) throw 0;
          return r.json();
        })
        .then(j => {
          here.set(k, j);
          return j;
        })
        .catch(e => {
          packs.delete(k);
          throw e;
        }),
    );
  return packs.get(k);
};
async function level(i) {
  if (i >= total()) return makeQuilt({ n: 9 + (i % 2), tier: 4, seed: 'journey' + i });
  const soon = packOf(i + 60);
  if (soon >= 0 && soon < PACKS) pack(soon).catch(() => {}); // the next pack is stored before it is needed, so playing offline carries on
  if (i < L.journey.length) return L.journey[i];
  const v = (await pack(packOf(i)))[(i - L.journey.length) % PACK],
    n = sizeOf(v);
  return { n, r: v.slice(0, n * n), s: v.slice(n * n), t: 4 };
}
/** The board of a level when it is already here, so the screen can be laid out ahead. */
const peek = (i = S.lvl) => {
  if (L && i === 'd') {
    const k = dayKey();
    return people.dealt(k) ? S.dealt[k] || null : dailyLevel(k);
  }
  if (!L || i >= total()) return null;
  const lv = i < L.journey.length ? L.journey[i] : here.get(packOf(i))?.[(i - L.journey.length) % PACK];
  if (!lv?.length) return lv || null;
  const n = sizeOf(lv);
  return { n, r: lv.slice(0, n * n) };
};
/** Fetches what the next level needs, when that isn't here yet. */
const near = fn => {
  if (S.lvl < total() && !peek())
    level(S.lvl).then(
      () => {
        if (peek()) fn();
      },
      () => {},
    );
};
/** What is known about a level right now. n is undefined until its pack has been fetched. */
function levelInfo(i) {
  let n;
  if (L) {
    if (i < L.journey.length) n = L.journey[i]?.n;
    else if (i >= total()) n = 9 + (i % 2);
    else {
      const v = here.get(packOf(i))?.[(i - L.journey.length) % PACK];
      if (v) n = sizeOf(v);
    }
  }
  return { n, open: i <= S.lvl, stars: Math.min(3, S.stars[i] || 0), best: S.best[i] ?? null };
}
// Every start and every quit moves this on, so a slow puzzle never drags the player back.
let nav = 0;
async function fetched(make) {
  // resolves to the level, or null if it failed or the player moved on
  const my = ++nav;
  let lv = null,
    told = false;
  const busy = setTimeout(() => {
    if (my === nav) {
      told = true;
      emit('busy', true);
    }
  }, 250);
  try {
    if (await ready()) lv = await make();
  } catch {
    lv = null;
  }
  clearTimeout(busy);
  if (told) emit('busy', false);
  if (my !== nav) return null;
  if (!lv) toast('The puzzles did not load. Check your connection and tap again.', 5000);
  return lv;
}
const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayNo = k => {
  const [y, m, d] = k.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 864e5);
};
const dailyLevel = k => {
  const len = L.daily.length;
  return L.daily[(((dayNo(k) - dayNo('2026-01-05')) % len) + len) % len];
}; // a Monday, the easiest day
async function dailyOf(k) {
  // the server's dailies are kept once dealt, so a started day also plays offline
  if (!people.dealt(k)) return dailyLevel(k);
  let d = S.dealt[k];
  if (!d) {
    const { n, r, t, trail } = await people.deal(k);
    d = S.dealt[k] = { n, r, t };
    const old = Object.keys(S.dealt).sort();
    if (old.length > 40) delete S.dealt[old[0]];
    save();
    d = { ...d, trail };
  }
  return { ...d, s: solve(d.n, d.r) };
}
// A day already begun, on another phone or before this one was erased, goes on from the guesses the server has heard.
function heard({ n, s, trail }) {
  if (!trail?.length) return null;
  let miss = 0,
    hints = 0,
    finds = 0,
    used = { hints: 0, finds: 0 };
  for (const [, k, c] of trail)
    if (k === 'h') {
      hints++;
      used.hints++;
    } else if (k === 'f') {
      finds++;
      used.finds++;
    } else if (colOf(s, (c / n) | 0) !== c % n && ++miss % 3 === 0) used = { hints: 0, finds: 0 };
  const losses = (miss / 3) | 0;
  return {
    st: '0'.repeat(n * n),
    log: trail,
    ms: trail.at(-1)[0],
    treats: 3 - (miss % 3),
    losses,
    turn: losses ? nextTurn(0, n) : 0,
    hints,
    finds,
    used,
  };
}
const streak = () => running(dayNo(dayKey()), S.daily, S.late).days;
/** A missed day that would join the streak again when it is found in the calendar: { day, days }, or null. */
const mend = () => {
  const r = running(dayNo(dayKey()), S.daily, S.late);
  return r.mend ? { day: r.gap, days: r.mend } : null;
};
/** What is known about today's board before it is opened: { n, t }, its size and kind of clue. */
const today = () => {
  const k = dayKey();
  if (people.dealt(k)) {
    const [n, t] = plan(dayNo(k));
    return S.dealt[k] || { n, t };
  }
  return L ? dailyLevel(k) : null;
};
let worker = null,
  asked = 0;
const waiting = new Map();
function makeQuilt(opts) {
  return new Promise(res => {
    const slow = () => setTimeout(() => res(generate(opts)), 20),
      id = ++asked;
    try {
      if (!worker) {
        worker = new Worker(new URL('../rules/board-maker-worker.js', import.meta.url), { type: 'module' });
        worker.onmessage = e => {
          const w = waiting.get(e.data.id);
          waiting.delete(e.data.id);
          if (w) w.res(e.data.lv);
        };
        worker.onerror = () => {
          worker = null;
          const all = [...waiting.values()];
          waiting.clear();
          all.forEach(w => w.slow());
        };
      }
      waiting.set(id, { res, slow });
      worker.postMessage({ id, opts });
    } catch {
      waiting.delete(id);
      slow();
    }
  });
}

/* ---------- the board in play ---------- */
const CROSS = 1,
  FOUND = 2,
  MAYBE = 4; // a maybe is a note to yourself, never checked
const HUSH = 300,
  HELP = { hints: 3, finds: 1 }; // the most help one try can use, so stored hints and finds can't finish a level alone
let G = null,
  R = null; // R is the Rush being played, or null. Its boards are ordinary ones in mode 'x', which is never saved, logged or scored
let step = null,
  last = null; // step: the crosses of the stroke being drawn, all one Undo. last: the stroke before, which may still go on
let rolling = false; // the find is on its way
const over = () => !G || !!G.won || G.lost,
  racing = () => G?.mode === 'v',
  oneLife = () => G?.mode === 'h',
  shared = () => racing() || oneLife(),
  stuck = () => (racing() ? Math.max(0, G.stuck - now()) : 0); // 'v' is a 1v1. Its clock is the one both players share, so nothing stops it, and duel.js knows the rest. 'h' is a board of a hardcore run, see hardcore.js: one life, no help, and the server's clock

/* The clock runs only while the board can be seen: not paused, and not in the background. */
let clockOn = false,
  clockFrom = 0,
  paused = false,
  asleep = false,
  beat = 0,
  lastSec = -1;
const elapsed = () =>
  shared()
    ? Math.max(0, G.won ? Math.round(G.won - G.zero) : now() - G.zero)
    : G
      ? G.ms + (clockOn ? now() - clockFrom : 0)
      : 0;
function runClock(on) {
  if (on === clockOn || !G) return;
  if (on) clockFrom = now();
  else G.ms += now() - clockFrom;
  clockOn = on;
  clearTimeout(beat);
  if (on) next(120);
}
/** Wakes up when the second on the clock changes, and not in between. */
function next(ms = (R ? timeLeft() % 1000 || 1000 : 1000 - (elapsed() % 1000)) + 2) {
  beat = setTimeout(() => {
    if (!clockOn) return;
    next();
    tick();
  }, ms);
}
const run = () => {
  if (!over() && !paused && !asleep) runClock(true);
};
function pause() {
  if (shared()) return;
  paused = true;
  if (G) {
    runClock(false);
    soon();
  }
}
function resume() {
  paused = false;
  run();
}
function rest() {
  asleep = true;
  if (G && !shared()) runClock(false);
  whole = true;
  write();
} // to the background. The app hears it from iOS as well as from the page
function wake() {
  asleep = false;
  run();
}
/** Whoever makes a move is looking at the board, so a pause nobody ended can't stop the clock for them. */
function moving() {
  if (!clockOn && !over()) {
    paused = false;
    asleep = !!globalThis.document?.hidden;
    run();
  }
}
function tick() {
  if (over()) return;
  const s = R ? Math.ceil(timeLeft() / 1000) : (elapsed() / 1000) | 0;
  if (s === lastSec) return;
  lastSec = s;
  emit('second', s);
  if (!R) {
    if (s % 5 === 0) soon();
    return;
  }
  if (!s) return timeUp();
  if (s === 30 || s === 10) say(`${s} seconds left`);
}
globalThis.addEventListener?.('storage', e => {
  if (e.key === KEY && e.newValue !== null && e.newValue !== disk) adopt();
});
globalThis.addEventListener?.('pagehide', () => {
  whole = true;
  write();
});
globalThis.document?.addEventListener?.('visibilitychange', () => {
  if (document.hidden) rest();
  else wake();
});

const note = (...e) => {
  // the leaderboard replays these to check a time
  if ((G.mode !== 'd' && G.mode !== 'j') || !G.log || G.log.length >= 590) return;
  G.log.push([Math.floor(elapsed()), ...e]);
  if (G.mode === 'd' && !S.daily[G.id]) people.tell(G.id, G.log);
  if (G.mode === 'j' && G.id < total()) people.watch(G.id);
};
const slotOf = (mode, id) => (mode === 'j' && id < S.lvl ? 'r' + id : mode === 'l' ? 'l' + id : mode); // replays and missed days keep their own place, and never touch the level in progress
const saved = (slot, id, lv) => {
  const c = S.cur[slot];
  return c && c.id === id && typeof c.st === 'string' && c.st.length === lv.n * lv.n && (!c.s || c.s === String(lv.s))
    ? c
    : null;
};
const kept = (slot, old, id, lv) => {
  const c = saved(slot, id, lv) || saved(old, id, lv);
  if (S.cur[old]?.id === id) delete S.cur[old];
  return c;
}; // 1.2 kept one replay and one missed day under a bare letter
function drop() {
  nav++;
  if (G) runClock(false);
  step = last = null;
  rolling = false;
  G = R = null;
}
/** The board that is open is written down before anything is read back. False when another tab had moved on: then nothing starts. */
const settled = () => !G || write() !== undefined;
function start(mode, id, own, from) {
  const wait = mode === 'x' && G?.won && paused;
  if (G) runClock(false);
  if (mode !== 'x') R = null;
  step = last = null;
  rolling = false;
  const turn = from?.turn || 0,
    lv = turned(own, turn),
    n = lv.n,
    m = n * n;
  G = {
    mode,
    id,
    slot: slotOf(mode, id),
    n,
    r: lv.r,
    s: lv.s,
    t: lv.t,
    own,
    turn,
    losses: 0,
    used: { hints: 0, finds: 0 },
    hush: 0,
    st: new Uint8Array(m),
    bad: new Uint8Array(m),
    hist: [],
    tool: '',
    treats: RULES[mode].lives || 3,
    added: 0,
    zero: 0,
    stuck: 0,
    hints: 0,
    finds: 0,
    asked: '',
    ms: 0,
    found: 0,
    clean: new Set(),
    hint: null,
    why: null,
    last: -1,
    won: 0,
    lost: false,
    log: [],
  }; // why, last: the reason of the last wrong guess, and its square
  if (from) {
    from.st.split('').forEach((c, i) => {
      if (c === '3') {
        G.st[i] = CROSS;
        G.bad[i] = 1;
      } else G.st[i] = +c;
    });
    G.found = G.st.reduce((c, v) => c + (v === FOUND), 0);
    for (const k of ['treats', 'hints', 'finds', 'asked', 'ms', 'zero', 'stuck']) G[k] = from[k] ?? G[k];
    G.treats = Math.min(3, Math.floor(G.treats)) || 0;
    G.losses = from.losses ?? (from.refill ? 1 : 0);
    G.used = { ...(from.used || { hints: G.hints, finds: G.finds }) };
    G.log = Array.isArray(from.log) ? from.log : null;
    cleanFrom(from);
    G.hist = steps(from.hist, m);
    if (typeof from.tool === 'string') G.tool = from.tool;
  }
  clockOn = false;
  lastSec = -1;
  paused = wait;
  asleep = !!globalThis.document?.hidden;
  run(); // a Rush paused between two boards stays paused
  emit('start', G);
  if (mode === 'j' && id < total()) people.watch(id);
  if (G?.treats <= 0) lose();
  return true;
}
/** Undo, kept with the board: each step is a word, each square in it two digits for where it is and one for what it was. A wrong guess is never in there. */
const word = ev => ev.map(([i, v]) => i.toString(36).padStart(2, '0') + v).join('');
function steps(s, m) {
  if (typeof s !== 'string' || !s) return [];
  const out = s.split(' ').map(w => (w.match(/.{1,3}/g) || []).map(q => [parseInt(q.slice(0, 2), 36), +q[2], 0]));
  return out.every(ev => ev.length && ev.every(([i, v]) => i >= 0 && i < m && (v === 0 || v === CROSS || v === MAYBE)))
    ? out
    : []; // damaged: the board stays, only Undo starts over
}
function stash() {
  if (!G || G.mode === 'x' || racing()) return;
  const key = G.slot,
    gone = () => {
      if (S.cur[key]?.id === G.id) delete S.cur[key];
    };
  if (G.won || (oneLife() && G.lost)) return gone();
  let st = '';
  for (let i = 0; i < G.st.length; i++) st += G.bad[i] ? 3 : G.st[i];
  if (
    !/[1-4]/.test(st) &&
    key !== 'd' &&
    !(G.hints || G.finds || G.losses || G.treats < 3 || G.log?.length || elapsed() > 2000)
  )
    return gone(); // anything spent stays spent, also on an empty board
  S.cur[key] = {
    id: G.id,
    st,
    treats: G.treats,
    hints: G.hints,
    finds: G.finds,
    asked: G.asked,
    s: String(G.own.s),
    turn: G.turn,
    clean: answerText(G.clean),
    losses: G.losses,
    used: G.used,
    ms: Math.round(elapsed()),
    hist: G.hist.length ? G.hist.map(word).join(' ') : undefined,
    tool: G.tool || undefined,
    log: (G.mode === 'd' || G.mode === 'j') && G.log ? G.log : undefined,
    lv: key === 'e' ? G.own : undefined,
  };
  const old = Object.keys(S.cur).filter(k => /^[rl]./.test(k));
  if (old.length > 30) delete S.cur[old.find(k => k !== key)];
}
async function play(i = S.lvl) {
  i = Math.max(0, Math.min(S.lvl, Math.floor(i) || 0));
  const lv = await fetched(() => level(i));
  if (!lv || !settled()) return false;
  return start('j', i, lv, kept(slotOf('j', i), 'r', i, lv));
}
async function playDaily() {
  const k = dayKey(),
    lv = await fetched(() => dailyOf(k));
  if (!lv || !settled()) return false;
  const c = S.cur.d;
  if (c && c.id !== k) {
    S.cur['l' + c.id] = c;
    delete S.cur.d;
  } // an unfinished day keeps its board, also when the phone's date moves back and forth
  const v = saved('d', k, lv) || saved('l' + k, k, lv) || (S.daily[k] ? null : heard(lv));
  delete S.cur['l' + k];
  if (!start('d', k, lv, v)) return false;
  if (!S.daily[k] && !people.dealt(k)) people.begin(k);
  return true;
}
async function playLate(k) {
  const lv = await fetched(() => dailyOf(k));
  if (!lv || !settled()) return false;
  if (S.cur.d?.id === k) {
    S.cur['l' + k] = S.cur.d;
    delete S.cur.d;
  }
  return start('l', k, lv, kept(slotOf('l', k), 'l', k, lv));
}
/** A quilt made before it is asked for, while the player still picks: a big one takes a slow phone a few seconds. */
let early = null;
const endlessKey = () => `${S.endless.n} ${S.endless.tier}`;
async function bakeEndless() {
  const k = endlessKey();
  if (early?.k === k) return;
  const seed = ((Math.random() * 1e9) | 0) + 1,
    e = (early = { k, seed, lv: null });
  e.lv = ready()
    .then(ok => (ok && early === e ? makeQuilt({ n: S.endless.n, tier: S.endless.tier, seed }) : null))
    .catch(() => null);
  if (!(await e.lv) && early === e) early = null;
}
/** again: a new quilt, also when one is waiting. Its size and kind of clue are S.endless.n and S.endless.tier. */
async function playEndless(again) {
  if (!again) {
    if (!settled()) return false;
    const c = S.cur.e;
    if (c?.lv?.r) {
      nav++;
      return start('e', c.id, c.lv, saved('e', c.id, c.lv));
    }
  }
  const e = early?.k === endlessKey() ? early : null;
  early = null;
  let seed = e?.seed || ((Math.random() * 1e9) | 0) + 1;
  const lv = await fetched(async () => (await e?.lv) || makeQuilt({ n: S.endless.n, tier: S.endless.tier, seed }));
  return !!lv && settled() && start('e', seed, lv);
}
function quit() {
  nav++;
  step = last = null;
  rolling = false;
  R = null;
  if (!G) return;
  runClock(false);
  if (write() === undefined) return;
  G = null;
  emit('quit');
}
// Starting over clears the board and nothing else: lives, help, time and mistakes stay with the level.
// Only losing brings new lives, and then the board comes back turned.
async function restart() {
  if (!G || G.won || shared()) return false;
  if (R) return G.lost ? rush() : false;
  if (G.lost && G.mode === 'e') {
    delete S.cur.e;
    runClock(false);
    G = null;
    return playEndless(true);
  }
  const { mode, id, n, own, hints, finds, asked, log, losses, treats, used, turn, clean } = G,
    lost = treats <= 0;
  const keep = {
    st: '0'.repeat(n * n),
    hints,
    finds,
    log,
    clean: answerText(clean),
    ms: elapsed(),
    ...(lost
      ? { treats: 3, losses: losses + 1, used: { hints: 0, finds: 0 }, turn: nextTurn(turn, n) }
      : { treats, losses, used, turn, asked }),
  };
  delete S.cur[G.slot];
  runClock(false);
  G = null;
  const up = start(mode, id, own, keep);
  save();
  return up;
}

/* ---------- moves ---------- */
const cells = (list, why, from) => {
  if (list.length) emit('cells', { list, why, ...(from != null && { from }) });
};
function put(i, v, ev, bad = 0) {
  ev.push([i, G.st[i], G.bad[i]]);
  G.st[i] = v;
  G.bad[i] = bad;
}
function commit(ev) {
  if (ev.length) {
    G.hist.push(ev);
    if (G.hist.length > 300) G.hist.shift();
  }
  emit('tools');
  soon();
}
/** One square, or part of a stroke. A maybe dragged along only lands on empty squares, so it can't wipe out crosses on its way. */
function mark(i, v, was) {
  if (over() || stuck() || !(i >= 0 && i < G.st.length)) return false;
  moving();
  closeHint();
  const at = G.st[i],
    more = step && step.k++ > 0;
  if (at === FOUND || G.bad[i] || at === v || (v ? v === MAYBE && more && at : at !== was)) return false;
  if (step) {
    put(i, v, step.ev);
    step.list.push(i);
    step.why ||= v === MAYBE ? 'maybe' : v ? 'cross' : 'clear';
  } else {
    const ev = [];
    put(i, v, ev);
    cells([i], v === MAYBE ? 'maybe' : v ? 'cross' : 'clear');
    commit(ev);
  }
  return true;
}
const cross = (i, on = true) => mark(i, on ? CROSS : 0, CROSS),
  maybe = (i, on = true) => mark(i, on ? MAYBE : 0, MAYBE);
/** Everything fn crosses off is one Undo and one event. more: the same finger is still moving, so it joins the stroke before. */
function stroke(fn, more) {
  if (over() || step) return;
  const g = G,
    on = more && last?.g === g ? last : null,
    s = (step = { g, ev: on ? on.ev : [], k: on ? on.k : 0, list: [], why: '' });
  try {
    fn();
  } finally {
    step = null;
  }
  if (G !== g) return;
  last = s;
  if (!s.list.length) return;
  cells(s.list, s.why);
  if (on && G.hist.includes(s.ev)) {
    if (G.hist.at(-1) === s.ev) {
      emit('tools');
      return soon();
    }
  }
  commit(on && s.ev.length > s.list.length ? (s.ev = s.ev.splice(-s.list.length)) : s.ev); // undone, or something else came in between: what is new is a step of its own
}
/** Say Pepper naps here. tapped: the tap just before crossed this square on the way to a double tap, so both are one Undo. meant: a double tap or a hold, which nobody does by accident, so it counts right after a slip too. Answers 'found', 'slip' or ''. */
function guess(i, tapped, meant) {
  if (over() || stuck() || step || !(i >= 0 && i < G.st.length)) return '';
  moving();
  const h = G.hist.at(-1);
  let ev = [];
  if (tapped && h?.length && h.every(e => e[0] === i)) {
    ev = G.hist.pop();
  }
  return place(i, ev, meant);
}
/** stays: Find Pepper paid for her, so Undo never takes her away again. */
function place(i, ev = [], sure, stays) {
  if (over() || G.st[i] === FOUND || G.bad[i]) {
    if (G) commit(ev);
    return '';
  }
  if (!sure && now() < G.hush) {
    for (const [j, v, b] of [...ev].reverse()) {
      G.st[j] = v;
      G.bad[j] = b;
    }
    cells(
      ev.map(e => e[0]),
      'undo',
    );
    commit([]);
    say('That tap came too soon. Tap once more.');
    return '';
  } // a burst of single taps can't cost more than one life. The same words for a right and a wrong square
  if (R && !timeLeft()) {
    timeUp();
    return '';
  }
  closeHint();
  const n = G.n,
    y = (i / n) | 0,
    x = i % n;
  note('p', cellOf(G.turn, n, i));
  last = null;
  const at = Math.floor(elapsed());
  if (colOf(G.s, y) !== x) {
    const g = G;
    put(i, CROSS, [], 1);
    if (racing()) {
      G.stuck = now() + stuckFor(slips(), G.t);
      cells([i], 'slip');
      emit('slip', i);
      emit('guess', [at, i]);
      return 'slip';
    }
    const was = added();
    G.hush = now() + HUSH;
    G.treats--;
    if (!G.treats) {
      G.lost = true;
      runClock(false);
    }
    G.why = why(G, i);
    G.last = i;
    const said = afterSlip(G.mode, { why: G.why.text, lost: G.lost, hints: left('hints'), added: added() - was });
    cells([i], 'slip');
    G.said = said;
    emit('slip', i);
    emit('tools');
    if (oneLife()) emit('risk', [at, i]);
    write();
    if (G !== g) return 'slip'; // saving can find that another tab has moved on
    say(said);
    if (!G.treats)
      setTimeout(() => {
        if (G === g) lose();
      }, 750);
    return 'slip';
  }
  put(i, FOUND, ev);
  G.found++;
  S.naps++;
  if (!slipped()) G.clean.add(rowOf(i));
  cells([i], 'found');
  if (oneLife()) stays = true;
  /* the server knows her now, so she stays */ if (racing()) emit('guess', [at, i]);
  else if (RULES[G.mode].crosses && (S.set.fill || S.set.near) && !(teaching() && G.found === 1)) {
    // the first lesson crosses off around its first Pepper together with the player
    // in a race both do their own crossing off. Else cross off the squares around her, or with fill every square she rules out
    const all = S.set.fill;
    const out = [];
    for (let j = 0; j < n * n; j++)
      if (!G.st[j] || G.st[j] === MAYBE) {
        const Y = (j / n) | 0,
          X = j % n;
        if ((all && (Y === y || X === x || G.r[j] === G.r[i])) || (Math.abs(Y - y) < 2 && Math.abs(X - x) < 2)) {
          put(j, CROSS, ev);
          out.push(j);
        }
      }
    cells(out, 'fill', i);
  }
  if (stays) {
    ev = ev.filter(e => e[0] !== i);
    G.hist = G.hist.map(h => h.filter(e => e[0] !== i)).filter(h => h.length);
  }
  emit('found', i);
  commit(ev);
  if (oneLife()) emit('risk', [at, i]);
  const k = n - G.found;
  say(k ? `Found her. ${k} still napping.` : 'That’s all of them.');
  if (!k) win(at);
  return 'found';
}
function undo() {
  if (over() || stuck() || step || !G.hist.length) return false;
  moving();
  closeHint();
  const list = [];
  for (const [i, v, b] of [...G.hist.pop()].reverse()) {
    if (G.bad[i]) continue;
    if (G.st[i] === FOUND) G.found--;
    G.st[i] = v;
    G.bad[i] = b;
    list.push(i);
  }
  cells([...new Set(list)], 'undo');
  emit('tools');
  soon();
  return true;
}
/* Perfect Paws: one print for every Pepper found before the first miss, hint or find. What was spent stays with the level, so a slip does too. */
/** Wrong guesses on this board, as the server will count them. */
const missed = () => (G.log || []).filter(e => e[1] === 'p' && colOf(G.own.s, (e[2] / G.n) | 0) !== e[2] % G.n).length;
const slipped = () => !!G && !!(G.treats < 3 || G.losses || G.hints || G.finds);
const rowOf = i => (cellOf(G.turn, G.n, i) / G.n) | 0; // in the level's own rows, so a turned board keeps them
function cleanFrom({ clean, log }) {
  if (typeof clean === 'string')
    return clean.split('').forEach(y => {
      y = parseInt(y, 36);
      if (y < G.n) G.clean.add(y);
    });
  for (const e of Array.isArray(log) ? log : []) {
    const c = e?.[2];
    if (e?.[1] !== 'p' || colOf(G.own.s, (c / G.n) | 0) !== c % G.n) break;
    G.clean.add((c / G.n) | 0);
  } // an older save: its guesses tell, up to the first slip
  if (!slipped())
    G.st.forEach((v, i) => {
      if (v === FOUND) G.clean.add(rowOf(i));
    });
}
const paws = () => {
  let k = 0;
  if (G && !R)
    G.st.forEach((v, i) => {
      if (v === FOUND && G.clean.has(rowOf(i))) k++;
    });
  return k;
};

/* ---------- help ---------- */
/** The first ten levels of a new player: hints don't run out while somebody learns. They still count, so a board with one isn't perfect. */
const learning = () => S.intro && !!G && G.mode === 'j' && G.id < 10 && G.id === S.lvl;
const left = k =>
  k === 'hints' && learning() ? 9 : Math.max(0, G ? Math.min(S[k], HELP[k] - G.used[k]) : Math.min(S[k], HELP[k]));
// What this level still pays, or what the daily adds, so the price of help is on the button before it is pressed.
const spent = () => ({ misses: 3 * G.losses + 3 - G.treats, hints: G.hints, finds: G.finds });
/** What help and wrong guesses have put on the clock of today's daily so far, in milliseconds. c: that board as it was left. Only the first time counts, so playing it again is free. */
const added = c =>
  c
    ? people.api && !S.daily[c.id]
      ? penalty(c.id, { misses: 3 * (c.losses || 0) + 3 - (c.treats ?? 3), hints: c.hints || 0, finds: c.finds || 0 })
      : 0
    : G?.mode !== 'd'
      ? 0
      : G.won
        ? G.added
        : added(G);
const pays = () => !!people.api && !!G.log && G.mode === 'j' && G.slot === 'j' && G.id < total() && people.scores(G.id);
const teaching = () => !!G && G.mode === 'j' && G.id === 0 && S.stars[0] == null; // the very first level teaches itself, and its hints are free
const spotKey = () => G.st.join('').replaceAll('4', '0'),
  freeHint = () => !!G.hint || teaching() || (!!G.asked && G.asked === spotKey()); // asking again about the same position is free
function price(k) {
  if (over() || !RULES[G.mode].help || (k === 'hints' && freeHint())) return null;
  const was = spent(),
    then = { ...was, [k]: was[k] + 1 };
  if (pays()) {
    const p = levelPoints(G.id, was) - levelPoints(G.id, then);
    return p
      ? { short: `−${p} ${p === 1 ? 'point' : 'points'}`, long: `costs ${p} ${p === 1 ? 'point' : 'points'}` }
      : null;
  }
  if (people.api && G.mode === 'd' && !S.daily[G.id]) {
    const ms = penalty(G.id, then) - penalty(G.id, was);
    return { short: `adds ${inWords(ms, true)}`, long: `adds ${inWords(ms)}` };
  }
  return null; // nothing is counted here, so help is free
}
/** The next thing a player could work out. teach: for the first lesson, which may name the wrong cross itself. */
/** What a Pepper on the board still rules out. Looked for before anything else, and without the answer: were it only given when no cross is wrong, it would tell for free that none is. */
function reminder() {
  const n = G.n,
    sees = (p, i) => {
      const y = (p / n) | 0,
        x = p % n,
        Y = (i / n) | 0,
        X = i % n;
      return Y === y || X === x || G.r[i] === G.r[p] || (Math.abs(Y - y) < 2 && Math.abs(X - x) < 2);
    };
  for (let p = 0; p < G.st.length; p++)
    if (G.st[p] === FOUND) {
      const cells = [...G.st.keys()].filter(i => (!G.st[i] || G.st[i] === MAYBE) && sees(p, i));
      if (cells.length)
        return {
          kind: 'mark',
          tech: 'seen-by-pepper',
          cells,
          why: [p],
          text: 'Her row, column, color and the squares around her are out.',
        };
    }
  return null;
}
function nextHint(teach) {
  const st =
    (!teach && !freeHint() && reminder()) ||
    nextStep({ n: G.n, r: G.r, s: G.s, state: G.st.map(v => (v === MAYBE ? 0 : v)) });
  if (!st) return null;
  st.why ||= [];
  if (st.kind === 'fix') {
    if (teach) {
      st.cells = st.cells.slice(0, 1);
      st.text = 'This cross is in the wrong place. Clear it.';
    } else {
      const y = (st.cells[0] / G.n) | 0;
      st.cells = [...Array(G.n).keys()].map(x => y * G.n + x).filter(i => G.st[i] === CROSS && !G.bad[i]);
      st.text =
        st.cells.length > 1
          ? 'One of the crosses in this row is wrong. Clear them and look again.'
          : 'The cross in this row is wrong. Clear it and look again.';
    } // the row only: naming the square would give Pepper away
  }
  return st;
}
/** The first lesson's next step, free and without opening a hint. null anywhere else. */
const lesson = () => (!over() && teaching() ? nextHint(true) : null);
const none = what =>
  say(
    S[what]
      ? what === 'hints'
        ? 'That’s every hint for this try. You can do it.'
        : 'Find only helps once per try.'
      : what === 'hints'
        ? 'No hints left. A daily puzzle or three new levels earns one.'
        : 'No finds left. A daily puzzle earns one.',
  );
/** Shows a hint. Asked again while one is open, it does what the hint says. */
function hint() {
  if (over() || !RULES[G.mode].help || step) return null;
  moving();
  if (G.hint) {
    doHint();
    return null;
  }
  const st = nextHint();
  if (!st) return null;
  if (st.tech === 'seen-by-pepper' && !freeHint())
    st.text += ' This one is free.'; // what a Pepper on the board rules out is the rules, not help
  else if (!freeHint()) {
    if (!left('hints')) {
      none('hints');
      return null;
    }
    if (!learning()) S.hints--;
    G.hints++;
    G.used.hints++;
    note('h');
    G.asked = spotKey();
    people.changed();
  }
  G.hint = st;
  emit('hint', st);
  emit('tools');
  soon();
  return st;
}
function closeHint() {
  if (G?.hint) {
    G.hint = null;
    emit('hint', null);
    emit('tools');
  }
}
function doHint() {
  const h = G?.hint;
  if (!h || over()) return;
  moving();
  closeHint();
  if (h.kind === 'place') return void place(h.cells[0], [], true);
  const ev = [];
  for (const i of h.cells) put(i, h.kind === 'mark' ? CROSS : 0, ev);
  last = null;
  cells([...h.cells], h.kind === 'mark' ? 'cross' : 'clear');
  commit(ev);
}
/** Finds one Pepper for the player. She turns up a moment later, and only then is it spent. */
function find() {
  if (over() || rolling || !RULES[G.mode].help || step) return false;
  moving();
  if (!left('finds')) {
    none('finds');
    return false;
  }
  closeHint();
  rolling = true;
  say('Looking for her…');
  const g = G;
  setTimeout(() => {
    if (G !== g) return;
    rolling = false;
    if (over()) return;
    const rows = [...Array(G.n).keys()].filter(y => G.st[y * G.n + colOf(G.s, y)] !== FOUND),
      y = rows[(Math.random() * rows.length) | 0];
    S.finds--;
    G.finds++;
    G.used.finds++;
    note('f');
    people.changed();
    place(y * G.n + colOf(G.s, y), [], true, true);
  }, 640);
  return true;
}

/* ---------- winning and losing ---------- */
const PICS = [
  [1, 'On duty'],
  [3, 'Incoming'],
  [6, 'Best shelf in the house'],
  [10, 'The berry'],
  [15, 'The blep'],
  [20, 'One pat, please'],
  [30, 'Bird report'],
  [40, 'Snack inspection'],
  [55, 'Four treats'],
  [75, 'Heard a noise'],
  [100, 'Private suite'],
  [150, 'Puddle patrol'],
  [200, 'Quilt inspector'],
  [300, 'A visitor'],
  [400, 'Paw cookies'],
  [500, 'First snow'],
  [750, 'Captain Pepper'],
  [1000, 'One more chapter'],
  [1500, 'Up, up and a nap'],
  [2500, 'Berry farmer'],
  [5000, 'Evening concert'],
  [10000, 'Space cat'],
  [15000, 'Queen Pepper'],
];
const give = both => {
  const got = [];
  if (S.hints < 9) {
    S.hints++;
    got.push('a hint');
  }
  if (both && S.finds < 9) {
    S.finds++;
    got.push('a Find Pepper');
  }
  return got.length ? `You earned ${got.join(' and ')}` : '';
};
/** at: when the last one was found, as it was noted down. A hardcore board stops at that very moment, because it is what the run's time is added up from. */
function win(at) {
  if (R) return cleared();
  if (racing()) {
    G.won = now();
    runClock(false);
    return emit('raced', elapsed());
  }
  if (oneLife()) {
    G.won = G.zero + at;
    runClock(false);
    write();
    return emit('safe', elapsed());
  }
  G.added = added();
  G.won = now();
  runClock(false);
  const g = G,
    ms = Math.round(G.ms),
    stars = Math.max(1, Math.min(G.treats, G.losses || G.hints + G.finds ? 2 : 3));
  let pic = null,
    best = false,
    earn = '',
    anew = !G.losses && (G.mode === 'j' ? S.stars[G.id] == null : G.mode === 'e' || (!S.daily[G.id] && !S.late[G.id])),
    points = 0,
    counts = false,
    away = false,
    treats = 0,
    hard = false,
    big = false;
  const again = G.mode === 'j' ? G.slot !== 'j' : /[dl]/.test(G.mode) && !!(S.daily[G.id] || S.late[G.id]);
  if (G.mode === 'j' && G.id < total()) {
    const p = people.solved(G.id, G.n, ms, G.log, { misses: missed(), hints: G.hints, finds: G.finds });
    if (people.api && G.log && G.slot === 'j') {
      if (p == null) away = true;
      else {
        points = p;
        counts = true;
      }
    }
  }
  if (G.mode === 'j') {
    best = S.best[G.id] != null && ms < S.best[G.id];
    set('best', G.id, Math.min(ms, S.best[G.id] ?? 1e12));
    set('stars', G.id, Math.max(stars, S.stars[G.id] || 0));
    if (G.id === S.lvl) {
      S.lvl++;
      if (S.lvl % 3 === 0) earn = give(false);
      const p = PICS.findIndex(p => p[0] === S.lvl);
      if (p >= 0) pic = p;
      hard = isHard(G.id);
      big = isBig(G.id);
      treats = pay(big ? 'big' : hard ? 'hard' : 'level', stars, dayKey());
    } // only a first solve pays
  }
  if (G.mode === 'd' && !S.daily[G.id]) {
    const first = !S.late[G.id];
    if (first) earn = give(true);
    S.daily[G.id] = { ms, stars, hints: G.hints, finds: G.finds, misses: spent().misses, added: G.added };
    const k = streak(); // a day already solved from the calendar has no time to hand in
    if (first && k && k % 7 === 0) {
      const h = S.hints,
        f = S.finds;
      S.hints = Math.max(h, Math.min(9, h + 2));
      S.finds = Math.max(f, Math.min(9, f + 1));
      earn = `${k} days in a row! ${S.hints > h || S.finds > f ? 'Pepper brought extra hints and a find.' : 'Your hints and finds are full.'}`;
    }
    if (first) treats = pay('daily', stars, G.id); // for the day of the puzzle, which past midnight is no longer today
    if (people.api) {
      if (G.log && first) {
        S.post = { id: G.id, ms, log: G.log, at: Date.now() };
        people.post();
      } else S.daily[G.id].off = true;
    }
  }
  if (G.mode === 'd' && people.api && !S.daily[G.id].off && S.daily[G.id].ms === ms) {
    counts = true;
    points = dayPoints({ misses: missed(), hints: G.hints, finds: G.finds });
  }
  let mended = 0;
  if (G.mode === 'l') {
    const was = streak();
    S.late[G.id] = { ms: Math.min(ms, S.late[G.id]?.ms ?? 1e12), stars: Math.max(stars, S.late[G.id]?.stars || 0) };
    const is = streak();
    if (is > was) mended = is;
  }
  if (G.mode === 'e') {
    S.endless.won++;
    treats = pay('endless', stars, dayKey());
  }
  if (anew && !G.hints && !G.finds) S.fast[G.n] = Math.min(ms, S.fast[G.n] ?? 1e12);
  /* a board known by heart, or with help, is no quickest find */ people.changed();
  write();
  if (G !== g) return;
  emit('win', {
    mode: G.mode,
    id: G.id,
    ms,
    added: G.added,
    time: ms + G.added,
    /* what is shown */ stars,
    perfect: !slipped(),
    ...spent(),
    losses: G.losses,
    again,
    /* played before */ best,
    pic,
    earn,
    seventh: G.mode === 'd' && treats > DAILY,
    /* the bowl counts every seventh nap, the streak only naps in a row */ points,
    counts,
    worth: G.mode === 'j' ? worth(G.id) : DAY_WORTH,
    mended,
    away,
    treats,
    hard,
    big,
    bowl: cards.today || 0,
    first: G.slot === 'j',
  });
}
function lose() {
  if (!G) return;
  G.lost = true;
  runClock(false);
  if (oneLife()) {
    save();
    return emit('fallen');
  }
  if (!R) return emit('lose');
  stock(0);
  emit('rushend', { n: R.n, best: R.n > R.was, was: R.was, why: R.why, treats: R.treats });
}

/* ---------- 1v1 ---------- */
/** How many wrong guesses this board has seen. */
const slips = () => (G ? G.bad.reduce((a, b) => a + b, 0) : 0);
/** One round of a race. tier: how hard its board is. zero: when it started, on this page's clock. trail: guesses already made, [ms, square, right?], after a reload. */
function race({ n, r, tier = 3, round, zero, trail = [] }) {
  if (!settled()) return false;
  const st = Array(n * n).fill('0');
  for (const [, i, hit] of trail) st[i] = hit ? '2' : '3';
  const s = stuckAfter(
    trail.map(m => m[2]),
    tier,
  );
  nav++;
  start(
    'v',
    round,
    { n, r, s: solve(n, r), t: tier },
    { st: st.join(''), log: null, zero, stuck: s && zero + trail.at(-1)[0] + s },
  );
  return !!G;
}
/** A board of a hardcore run. id: the run and how many boards it has cleared, "3f…9.4". zero: when its clock began, on this page's clock. trail: the guesses the server knows of, [ms, square, right?]. The crosses are kept on this device. */
function brave({ id, n, r, zero, trail = [] }) {
  if (!settled()) return false;
  const lv = { n, r, s: solve(n, r) },
    old = saved('h', id, lv),
    st = old ? [...old.st].map(c => (c === '2' || c === '3' ? '0' : c)) : Array(n * n).fill('0');
  for (const [, i, hit] of trail) st[i] = hit ? '2' : '3';
  nav++;
  if (
    !start('h', id, lv, {
      ...(old && { hist: old.hist, tool: old.tool }),
      st: st.join(''),
      log: null,
      treats: trail.some(m => !m[2]) ? 0 : 1,
      zero,
    })
  )
    return false;
  return true;
}
/** The two clocks are matched again with every answer. A quicker answer is a better match, so the start only ever moves back. */
const match = zero => {
  if (racing() && !G.won && zero < G.zero) {
    G.stuck -= G.stuck ? G.zero - zero : 0;
    G.zero = zero;
  }
};
/** A race that was won pays, and so does a cleared hardcore board, inside what boards pay a day. */
const prize = (what = 'race') => {
  const got = pay(what, 1, dayKey());
  people.changed();
  save();
  return got;
};

/* ---------- Pepper Rush: small boards against the clock ---------- */
const shelf = {}; // boards made ahead, by their place in a run
const LADDER = [
  [5, 1],
  [5, 2],
  [6, 1],
  [6, 2],
  [7, 2],
  [7, 3],
  [8, 2],
  [8, 3],
  [8, 3],
  [8, 4],
  [8, 4],
  [9, 3],
  [9, 4],
];
const stitchUp = k =>
  (shelf[k] ??= (async () => {
    const [n, tier] = LADDER[Math.min(k, LADDER.length - 1)],
      opts = { n, tier, seed: 'rush' + Math.random() };
    let t = 0;
    try {
      return (
        (await Promise.race([
          makeQuilt(opts),
          new Promise((_, no) => {
            t = setTimeout(no, 3000);
          }),
        ])) || generate(opts)
      );
    } catch {
      return generate(opts);
    } finally {
      clearTimeout(t);
    } // a worker that never answers can't hold up a run
  })());
const stock = k => {
  for (let j = k; j < k + 3; j++)
    stitchUp(j).catch(() => {
      delete shelf[j];
    });
};
const nextQuilt = k => {
  stock(k);
  const q = shelf[k];
  delete shelf[k];
  return q.catch(() => null);
};
const timeLeft = () => (R ? Math.max(0, R.left - elapsed()) : 0);
let starting = null; // a second tap on Start waits for the first
function rush() {
  if (starting?.nav === nav) return starting.up;
  const my = ++nav;
  const up = (async () => {
    const lv = await fetchedQuilt(my);
    if (my !== nav) return false;
    starting = null;
    if (!settled()) return false;
    if (!lv) {
      quit();
      toast('That quilt did not work out. Tap Rush to try again.', 5000);
      return false;
    }
    if (G) {
      runClock(false);
      G = null;
    }
    R = { n: 0, left: RUSH, was: S.rush.best, why: 'guess', treats: 0 };
    S.rush.runs++;
    const ok = start('x', 0, lv);
    save();
    return ok;
  })();
  starting = { nav: my, up };
  return up;
}
async function fetchedQuilt(my) {
  let told = false;
  const t = setTimeout(() => {
      if (my === nav) {
        told = true;
        emit('busy', true);
      }
    }, 250),
    lv = await nextQuilt(0);
  clearTimeout(t);
  if (told) emit('busy', false);
  return lv;
}
function cleared() {
  const g = G;
  G.won = now();
  runClock(false);
  R.left = timeLeft() + BONUS;
  G.ms = 0;
  R.n++;
  S.rushed++;
  S.rush.best = Math.max(S.rush.best, R.n);
  R.treats += pay('rush', 1, dayKey());
  people.changed();
  saveNow();
  if (G !== g) return; // the best counts at once, so leaving keeps it
  const next = nextQuilt(R.n);
  emit('rushclear', { n: R.n, left: R.left });
  say(`Found them all! ${BONUS / 1000} more seconds.`);
  setTimeout(async () => {
    const lv = await next;
    if (G !== g) return;
    if (!lv) {
      quit();
      return toast('That quilt did not work out. Your best is saved.', 5000);
    }
    start('x', R.n, lv);
  }, 400);
}
function timeUp() {
  if (over()) return;
  const g = G;
  closeHint();
  G.lost = true;
  runClock(false);
  step = last = null;
  R.why = 'time';
  emit('tools');
  say('Time’s up!');
  setTimeout(() => {
    if (G === g) lose();
  }, 750);
}

on('opened', i => {
  if (G?.mode === 'j' && G.id === i && !over()) emit('tools');
}); // the server saw this level being opened. It counts now, so help has a price
on('people', () => {
  if (!over()) emit('tools');
});
ready();

export const E = {
  get S() {
    return S;
  },
  get G() {
    return G;
  },
  get R() {
    return R;
  },
  get over() {
    return over();
  },
  get canUndo() {
    return !over() && G.hist.length > 0;
  },
  get teaching() {
    return teaching();
  },
  get learning() {
    return learning();
  },
  VERSION,
  PICS,
  on,
  emit,
  link,
  save,
  saveNow,
  fresh,
  reset,
  erase,
  unpark,
  adopt,
  ready,
  play,
  playDaily,
  playLate,
  playEndless,
  bakeEndless,
  SIZES,
  rush,
  stockRush: () => stock(0),
  quit,
  restart,
  pause,
  resume,
  rest,
  wake,
  cross,
  maybe,
  guess,
  undo,
  stroke,
  hint,
  doHint,
  closeHint,
  lesson,
  find,
  left,
  price,
  clash: i => (G ? clash(G, i) : null),
  why: i => (G ? why(G, i) : null),
  race,
  brave,
  match,
  prize,
  stuck,
  slips,
  quilt: makeQuilt,
  elapsed,
  added,
  timeLeft,
  isHard,
  isBig,
  worth,
  dayKey,
  streak,
  mend,
  today,
  total,
  slipped,
  paws,
  levelInfo,
  peek,
  near,
};
