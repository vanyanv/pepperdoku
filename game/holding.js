// What the screens ask about treats, stars, packs, cards and outfits. Every answer comes from this device at once; the account
// follows by itself afterwards. The rules are in packs.js, the saved game's side of them in purse.js.
import { KIND, MAKING, PACKS, STARS, inSeason, makingStep, odds as shares, starStep } from './packs.js';
import { act, alone, begin, bowl, filled, finished, open as openPack, pick, purse } from './purse.js';

/**
 * list: everything there is to find, [{ id, pack, kind }], see packs.js. state: gives the saved game. today: gives the day, "2027-02-01".
 * saveNow: writes the saved game down, true when that worked. changed: tells the account. fill: asks the server for more seeds.
 * server: false in a game that has none. won: gives the ids of pieces won by playing.
 */
export function createCollection({ list, state, today, saveNow, changed = () => { }, fill = () => { }, server = true, won = () => [] }) {
  const byId = new Map(list.map(t => [t.id, t])), at = id => PACKS.findIndex(p => p.id === id), as = t => ({ id: t.id, kind: t.kind, outfit: t.kind > 9 });
  function S() { const s = state(); if (!s.jar.on) { begin(s); if (!server) alone(s); saveNow(); changed(); } return s; } // the first time, all treats earned so far come along
  const is = () => purse(S(), list), has = id => won().includes(id) ? 1 : is().own[id] || 0;
  /** Makes a change and writes it down before anything is shown, so closing the game half way loses nothing. */
  function safely(change) {
    const s = S(), log = s.packs.log, picks = { ...s.picks }, r = change(s); if (!r) return null; const kept = saveNow(); if (state() !== s) return null; // another tab has moved on
    if (!kept) { s.packs.log = log; Object.assign(s.picks, picks); return null; } changed(); return r;
  }
  function can(pack) {
    const P = PACKS[at(pack)], p = is(); if (!P || !list.some(t => t.pack === at(pack))) return 'closed'; if (!inSeason(P, today())) return 'closed';
    const how = p.free && P.price <= 15 ? 'free' : p.treats >= P.price ? 'yes' : 'empty'; if (how !== 'empty' && !filled(S())) { fill(); return 'wait'; } return how;
  }
  return {
    /** Every pack: { id, price, stars, by }. by: at the latest, every so many hold a legendary card. */
    packs: PACKS.map(({ id, price, stars, by }) => ({ id, price, stars, by })),
    get treats() { return is().treats; }, get stars() { return is().stars; }, get free() { return is().free; }, /** Packs since the last one with an outfit. */ get bare() { return is().bare; },
    /** Treats from endless, Rush, Hardcore and 1v1 today, 0 to 60. Levels have no limit. */
    get today() { return bowl(S(), today()).treats; },
    /** The day in full: { treats, most, boards, daily, dailies, toGo }. toGo: dailies until the next 60 on top. */
    get day() { return bowl(S(), today()); }, get dailies() { return bowl(S(), today()).dailies; },
    /** Everything found, by id, in the order it was found. */
    get order() { return Object.keys(is().own); },
    /** How many of a thing were found. */
    own: has,
    /** "free": opens with a free pack. "yes": for treats. "empty": too few treats. "wait": the server has to send more seeds first, which only happens after 20 packs or more without a connection. "closed": out of season. */
    can,
    /** { got: [{ id, outfit, kind, fresh, back }], stars, back }, the most special last. null when can() says no, or when the game can't be saved. free: false keeps the free packs and pays with treats. */
    open(pack, free = can(pack) === 'free') {
      const how = can(pack); if (how !== 'free' && how !== 'yes' || !free && is().treats < PACKS[at(pack)].price) return null; const r = safely(s => openPack(s, list, pack, free));
      return r && { got: r.got.map(g => ({ ...as(g.item), fresh: g.fresh, back: g.back })), stars: PACKS[at(pack)].stars, back: r.got.reduce((n, g) => n + g.back, 0) };
    },
    /** What making or choosing a thing costs, or 0 when it can't be done. */
    price: id => MAKING[byId.get(id)?.kind] || 0, wish: id => STARS[byId.get(id)?.kind] || 0,
    /** Makes a card from treats, or takes a thing for stars: { id, kind, outfit }, or null. */
    make(id) { const t = byId.get(id), r = t && safely(s => act(s, list, makingStep(list, t))); return r ? as(r.made) : null; },
    buy(id) { const t = byId.get(id), r = t && safely(s => act(s, list, starStep(list, t))); return r ? as(r.made) : null; },
    /** The odds to show: for each kind in the pack { kind, name, chance }. chance: of at least one in a pack. */
    odds(pack) { const k = at(pack), o = shares(list, k); return KIND.map((name, kind) => ({ kind, name, chance: 1 - o.reduce((p, slot) => p * (1 - slot[kind]), 1) })).filter(x => x.chance > 0); },
    /** The outfit Pepper wears, or ''. setWear('') takes it off. */
    get wear() { const id = S().picks.wear; return id && has(id) ? id : ''; }, setWear: id => !!safely(s => pick(s, list, 'wear', id, Date.now(), won())),
    /** The favorite cards, six at most. The first one stands next to the player's name. */
    fav: () => S().picks.card.split(' ').filter(id => id && has(id)), setFav: ids => !!safely(s => pick(s, list, 'card', ids.slice(0, 6).join(' '), Date.now(), won())),
    /** Pays for a finished board and tells how many treats that was. Call it before the result goes into the saved game, because only a first finish pays. what: "level", "daily", "late", "endless", "rush". left: treats left. id: the level, or the day of a daily. */
    pay: (what, left, id) => finished(S(), what, id, left, today()),
  };
}
