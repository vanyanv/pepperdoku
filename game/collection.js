// The player's treats, stars, cards and outfits, as the screens ask for them. Packs go by their place in PACKS.
// The rules are in packs.js, the saved game's side of them in purse.js, and holding.js keeps both in step.
import { E } from './engine.js';
import { people } from './account.js';
import { LIST, PRIZES, item, secret } from './data.js';
import { createCollection } from './holding.js';
import { KIND, PACKS, odds as shares, openStep, pay as payFor, tidyJar } from './packs.js';
import { act, freshPurse } from './purse.js';

/** Every outfit, for an account that looks after the game and tries them on. Nothing of it goes into the saved collection. */
const LENT = [...LIST, ...PRIZES].filter(t => t.outfit).map(t => t.id);
const plain = v => v && typeof v === 'object' && !Array.isArray(v);
let known = null;
/** The saved game, with the parts of purse.js in it, also when it comes from before there were any or from a damaged save. */
function save() {
  const s = E.S; if (s === known && s.jar && s.packs && s.picks) return s; const f = freshPurse();
  for (const k in f) { if (!plain(s[k])) s[k] = f[k]; else for (const i in f[k]) if (typeof s[k][i] !== typeof f[k][i] || Array.isArray(s[k][i])) s[k][i] = f[k][i]; }
  s.jar.days = tidyJar(s.jar).days; // a damaged day must not stop the game
  if (!s.picks.cardAt && s.cards.fav) Object.assign(s.picks, { card: s.cards.fav.replace('*', ''), cardAt: s.cards.at || 1 }); return known = s; // the favorite from the old card book
}
const mine = createCollection({ list: LIST, state: save, today: () => E.dayKey(), saveNow: () => E.saveNow() !== false, changed: () => { if (people.me?.().on) E.S.acct.dirty = true; setTimeout(() => people.changed?.(), 300); } /* it asks the server for things, which can wait until the tap has been answered. That there is something to send is noted at once, in case the game is closed before that */, fill: () => people.packs?.(), server: !!people.api, won: () => people.me?.().lent ? [...cards.won, ...LENT] : cards.won });
const PACK = p => typeof p === 'number' ? PACKS[p]?.id : p, tell = r => { if (r) E.emit('cards'); return r; }, own = id => id === 'none' ? 1 : mine.own(id);
const SUITS = LIST.filter(t => t.outfit), CARD = LIST.filter(t => !t.outfit), OPEN = PACKS.map((_, p) => CARD.filter(t => t.pack === p && !secret(t)));
const count = l => l.reduce((n, t) => n + (own(t.id) ? 1 : 0), 0), done = (r, was) => { if (!r && E.S === was) E.emit('toast', { text: 'Your phone couldn’t save that, so nothing was spent. Check that it has room left.', ms: 5000 }); return tell(r); };
const one = r => { if (r) cards.fresh = new Set([r.id]); return r; };

export const cards = {
  get treats() { return mine.treats; }, get stars() { return mine.stars; }, get free() { return mine.free; }, get today() { return mine.today; }, get day() { return mine.day; }, get dailies() { return mine.dailies; },
  own,
  /** What was found, the newest first, and what the last pack or wish brought that wasn't there before. */
  get newest() { return [...new Set([...(people.me?.().lent ? LENT : []), ...cards.won, ...mine.order])].reverse(); }, fresh: new Set(),
  /** Cards found, the secret ones too. */
  get found() { return count(CARD); }, get count() { return count(CARD); },
  get outfits() { const won = count(PRIZES.filter(t => t.outfit)); return { have: count(SUITS) + won, all: SUITS.length + won }; },
  /** Found and all of one pack, or of all of them: { have, all }. Without the secret ones. */
  set(p) { const l = p == null ? OPEN.flat() : OPEN[p]; return { have: count(l), all: l.length }; },
  /** Things won by playing, by id, and whether they can be won yet. Until then nobody is told about them. */
  won: [], prizes: false,

  /** Like the calls above, for a pack by its place in PACKS. can: 'free', 'yes' or ''. why: also 'empty', 'wait' and 'closed'. */
  why: p => mine.can(PACK(p)), can(p) { const w = mine.can(PACK(p)); return w === 'free' || w === 'yes' ? w : ''; },
  open(p) { if (!cards.can(p)) return null; const s = E.S, r = done(mine.open(PACK(p)), s); if (r) cards.fresh = new Set(r.got.filter(g => g.fresh).map(g => g.id)); return r; },
  /** What the next pack holds, only so that its pictures are there in time. */
  peek(p) { const w = cards.can(p); if (!w) return null; const s = save(), r = act({ ...s, packs: { ...s.packs } }, LIST, openStep(PACK(p), w === 'free')); return r ? r.got.map(g => ({ id: g.item.id, outfit: g.item.outfit })) : null; },
  price: id => mine.price(id), wish: id => mine.wish(id),
  make(id) { if (own(id) || !mine.price(id) || mine.treats < mine.price(id)) return null; const s = E.S; return one(done(mine.make(id), s)); },
  buy(id) { if (own(id) || !mine.wish(id) || mine.stars < mine.wish(id)) return null; const s = E.S; return one(done(mine.buy(id), s)); },
  /** The odds of a pack: { kinds, outfits: [{ kind, name, chance, each }], any, by }. chance: of one or more in a pack. each: how many in a pack, on average. any: chance of an outfit. */
  odds(p) {
    const o = shares(LIST, p), P = PACKS[p], none = f => o.reduce((n, slot) => n * (1 - f(slot)), 1), dull = P.low ? 0 : o.reduce((n, slot) => n * slot[0], 1); // a pack of five regulars gets a rare in place of the last one
    const row = kind => ({ kind, name: KIND[kind], chance: 1 - none(s => s[kind]) + (kind === 1 ? dull : 0), each: o.reduce((n, s) => n + s[kind], 0) + (kind === 1 ? dull : kind ? 0 : -dull) }), all = KIND.map((_, k) => row(k)).filter(r => r.chance > 1e-9);
    return { kinds: all.filter(r => r.kind < 10), outfits: all.filter(r => r.kind > 9), any: 1 - none(s => s.slice(10).reduce((a, b) => a + b, 0)), by: P.by || 0 };
  },
  get wear() { return mine.wear || 'none'; }, setWear: id => tell(mine.setWear(id === 'none' ? '' : id)),
  /** The ink of what she wears. */
  get ink() { return item(cards.wear)?.ink || 'tomato'; },
  fav: () => mine.fav(), setFav: l => tell(mine.setFav(l)),
  /** Pays for a board that was just finished for the first time, which the engine knows. day: the day it counts for. The engine saves. */
  pay(what, left, day = E.dayKey()) { const s = save(); if (!s.jar.on) return 0; const n = payFor(s.jar, day, what, left); if (n) setTimeout(tell, 0, true); return n; },
};
{ const start = () => { cards.treats; }; start(); E.on('adopt', start); E.on('start', start); } // what an old save brings along is counted before anything new is paid
