// What a saved game looks like, and how one from another version is read. Nothing in here reads or writes: save.js does.
import { emptyPurse } from './collection/saved-purse.js';

/** What endless may be set to: the size of a board, and how hard it is. */
export const ENDLESS_SIZES = [6, 7, 8, 9, 10, 11, 12];
export const ENDLESS_TIERS = [2, 3, 4];
/** The letters of the boards to pick from in Settings. */
const LOOKS = 'qedcab';
/** A list in the save never gets longer than this. */
const LONGEST_LIST = 500;

/**
 * The save of somebody new. The order of the fields is the order in the file: never sort it.
 * met: how often Pepper has brought up each mode, 9 for one the player has opened, see mode-list.js.
 * blocked, shut: the players this one hides, by nickname and by the server's word for them. hid: the same for players who have signed out here.
 * parked, held: open boards and uncounted wins of players who have signed out here.
 * left: what somebody did here after their account had signed them out.
 * cur: boards that were left, by slot, see open-board.js. late: missed days that were found. dealt: dailies the server has dealt.
 * acct.owed, noes: what the server still has to hear, see account/friends.js. met to knows: what is new among friends, see account/friend-news.js
 * lessons: the first steps go on with an account, see first-steps.js. news: the letters newer than `seen` that were read, see news-read.js.
 * acct.mine: what was picked here and when, see account/synced-settings.js
 */
export const freshSave = () => ({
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
  ...emptyPurse(),
  unseen: { ids: '', at: 0 },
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
  hard: { run: {}, sent: {}, week: {}, ever: {}, best: 0, wait: false, open: false },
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
  hid: {},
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
    noes: [],
    met: [],
    knew: [],
    untold: [],
    fresh: [],
    knows: false,
    suits: false,
    plain: false,
    mine: { prefs: '', prefsAt: 0, hide: '', hideAt: 0 },
  },
  lessons: false,
  news: [],
});

/** Anything damaged or from an older version falls back to its default, field by field. */
export function mergeSave(defaults, saved) {
  const out = { ...defaults };
  if (!saved || typeof saved !== 'object') return out;
  for (const name in defaults) {
    const standard = defaults[name];
    const value = saved[name];
    if (typeof standard === 'number') {
      if (Number.isFinite(value) && value >= 0) out[name] = value;
    } else if (typeof standard === 'boolean' || typeof standard === 'string') {
      if (typeof value === typeof standard) out[name] = value;
    } else if (Array.isArray(standard)) {
      if (Array.isArray(value)) out[name] = value.filter(v => typeof v === 'string').slice(-LONGEST_LIST);
    } else if (value && typeof value === 'object' && !Array.isArray(value))
      out[name] = Object.keys(standard).length ? mergeSave(standard, value) : value;
  }
  return out;
}

/** What this version doesn't know, such as a field of a newer one, is kept as it is. */
export function keepUnknownFields(save, saved) {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return;
  for (const name of Object.keys(saved)) if (!(name in save) && name !== '__proto__') save[name] = saved[name];
}

/** Brings numbers and choices that no screen could show back to something sensible. */
export function repairSave(save) {
  save.lvl = Math.floor(save.lvl);
  if (!ENDLESS_SIZES.includes(save.endless.n)) save.endless.n = 8;
  if (!ENDLESS_TIERS.includes(save.endless.tier)) save.endless.tier = 2;
  const { look, own } = save.set;
  // 2.0 saved Clear for everybody who never picked a board: they get the quilt, whoever picked one keeps it
  if (look.length !== 1 || !LOOKS.includes(look) || (look === 'd' && !own)) save.set.look = 'q';
}
