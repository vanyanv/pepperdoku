// A player's treats, stars and packs, on top of the saved game: packs.js has the rules, this keeps the save in step with them.
// No page in here. Until begin() is called, the saved game stays as it was and nothing of this is sent anywhere.
//
//   s.jar    { on, was, days }          see newJar in packs.js. on: the new rules have started on this device
//   s.packs  { seed, keys, free, log, more }  seed: only for a game without a server. keys: the server's seeds, with a space between them.
//            more: things the server has written down for this player that the log doesn't show. For an account the log is only a copy: the server writes it
//   s.picks  { wear, wearAt, card, cardAt }  the outfit Pepper wears and the favorite cards, with a space between them, with the moment each was picked
import { BATCH, bookOf, earned, newSeed } from '../../rules/old-chests.js';
import {
  FREE,
  MOST,
  collection,
  dailies,
  earnedIn,
  joinJars,
  openStep,
  packSteps,
  packsIn,
  pay,
  step,
  tidyJar,
} from '../../rules/packs.js';

export const freshPurse = () => ({
  jar: { on: false, was: 0, days: {} },
  packs: { seed: '', keys: '', free: 0, log: '', more: '' },
  picks: { wear: '', wearAt: 0, card: '', cardAt: 0 },
});
const oldTreats = s => earned({ stars: s.stars, daily: s.daily, late: s.late, won: s.endless.won, rushed: s.rushed });
/** Starts the new rules, once: every treat earned so far goes into the jar. Call it when the game starts. */
export function begin(s) {
  if (s.jar.on) return false;
  Object.assign(s.jar, { on: true, was: oldTreats(s), days: {} });
  return true;
}
/** Pays for a finished board and tells how many treats that was. Call it before the result is written into the save. what: "level", "daily", "late", "endless" or "rush". id: the level or the day of a daily. */
export function finished(s, what, id, left, today) {
  if (
    !s.jar?.on ||
    (what === 'level' && s.stars[id] != null) ||
    (what === 'late' && s.late[id]) ||
    (what === 'daily' && s.daily[id])
  )
    return 0; // only a first finish pays
  return pay(s.jar, what === 'daily' ? id : today, what === 'late' ? 'level' : what, left);
}
const memo = { key: null };
/** Everything the player has: { own, stars, free, packs, treats, bare, dull }. bare: packs since the last outfit. dull: since the last legendary. free: free packs left. own holds the cards from old chests, too. */
export function purse(s, list) {
  const C = s.packs,
    key = [
      C.seed,
      C.keys,
      C.free,
      C.log,
      C.more,
      s.cards.seed,
      s.cards.from,
      s.cards.keys,
      s.cards.log,
      earnedIn(s.jar),
    ].join('|');
  if (memo.key === key && memo.list === list) return memo.is;
  const b = rebuild(s, list),
    old = bookOf(s.cards);
  for (const id of C.more ? C.more.split(' ') : []) b.own[id] ||= 1;
  const is = {
    own: b.own,
    stars: b.stars,
    bare: b.bare,
    dull: b.dull,
    free: Math.max(0, C.free - b.free),
    packs: b.packs,
    treats: Math.max(0, earnedIn(s.jar) - old.spent + old.back - b.spent + b.back),
  };
  Object.assign(memo, { key, list, is });
  return is;
}
/** Today's bowl: { treats, most, boards, daily, dailies, toGo }. treats: from everything but levels and the daily, which has a most. boards: levels. toGo: dailies until the next 60 treats on top. */
export function bowl(s, today) {
  const [boards, , daily, treats = 0] = s.jar.days[today] || [0, 0, 0],
    n = dailies(s.jar);
  return { treats, most: MOST, boards, daily: !!daily, dailies: n, toGo: 7 - (n % 7) };
}
/** Puts an outfit on, or picks the favorite cards, with a space between them. what: "wear" or "card". '' takes it off. Only things that were found; won: ids of pieces won by playing. */
export function pick(s, list, what, id, at, won = []) {
  if (
    id &&
    !id
      .split(what === 'wear' ? '|' : ' ')
      .every(
        id =>
          won.includes(id) || (purse(s, list).own[id] && (what === 'wear') === list.find(t => t.id === id)?.kind > 9),
      )
  )
    return false;
  Object.assign(s.picks, { [what]: id, [what + 'At']: at });
  return true;
}
const terms = (s, list) => {
  const old = bookOf(s.cards),
    C = s.packs;
  return {
    list,
    had: [...Object.keys(old.own), ...Object.keys(old.shiny)],
    seed: C.seed,
    from: C.seed ? -1 : 0,
    keys: C.keys,
    free: C.free,
    most: earnedIn(s.jar) - old.spent + old.back,
  };
};
/** What was opened stays, whatever the jar says: treats that went missing never take a card with them. Only the next pack has to be paid for. */
const rebuild = (s, list) => collection({ ...terms(s, list), most: Infinity, free: Infinity, log: s.packs.log });
/**
 * Opens a pack, makes a card or takes something for stars, and writes it into the save. Save the game before showing anything.
 * Answers what came of it: { got: [{ item, fresh, back }] } or { made: item }. null: it can't be, for example without the treats.
 */
export function act(s, list, what) {
  const b = rebuild(s, list),
    all = packSteps(s.packs.log);
  if (b.steps < all.length) {
    if (!filled(s)) return null;
    s.packs.log = all.slice(0, b.steps).join('');
  } // nothing after a step that can't be would ever count, so the next one must not go behind it
  const r = step(b, terms(s, list), what);
  if (r) s.packs.log += what;
  return r;
}
export const open = (s, list, id, free) => act(s, list, openStep(id, free));
/** Can the next pack be opened without asking the server for more seeds first? */
export const filled = s =>
  !!s.packs.seed || packsIn(s.packs.log) < BATCH * (s.packs.keys ? s.packs.keys.split(' ').length : 0);
/** A game without a server makes its own seed. */
export const alone = s => {
  s.packs.seed ||= newSeed();
  s.packs.free = 0;
};
/** What the server answered to { do: 'packs' }. It knows best which seeds, free packs and old treats are the player's. Answers false when it is no use, and 'anew' when the packs opened here were from somebody else's seeds, so they can't stay. */
export function dealt(s, j) {
  if (
    !Array.isArray(j?.keys) ||
    !j.keys.length ||
    !j.keys.every(k => typeof k === 'string' && /^[0-9a-f]{16}$/.test(k))
  )
    return false;
  const keys = j.keys.join(' '),
    had = s.packs.keys;
  const anew = !!had && !!s.packs.log && first(had) !== first(keys);
  if (anew) s.packs.log = ''; // a guest's packs, and an account with packs of its own
  s.packs.seed = '';
  s.packs.keys = had.startsWith(keys) ? had : keys;
  /* seeds that packs were opened with never go away */ s.packs.free = Number.isInteger(j.free)
    ? Math.max(0, Math.min(FREE, j.free))
    : 0;
  if (Number.isFinite(j.was) && j.was >= 0) s.jar.was = Math.floor(j.was);
  return anew ? 'anew' : true;
}

/** The server's own word for an account: its log takes the place of the copy here. Answers the places in the list of what was given since, and whether packs that only this device knew are gone. */
/* sure: the answer to what was just sent. Otherwise packs that were opened here before, and that the server hasn't heard of yet, stay until it has. */
export function settled(s, j, sure = false) {
  if (typeof j?.log !== 'string') return { given: [], lost: false };
  const was = s.packs.log;
  if (!sure && was.length > j.log.length && was.startsWith(j.log)) return { given: [], lost: false };
  const news = j.log.startsWith(was) ? packSteps(j.log.slice(was.length)) : [];
  s.packs.log = j.log;
  if (Array.isArray(j.more)) s.packs.more = j.more.filter(id => typeof id === 'string').join(' ');
  return { given: news.filter(t => t[0] === '=').map(t => parseInt(t.slice(1), 36)), lost: !j.log.startsWith(was) };
}

/* ---------- the account ---------- */
const first = keys => (typeof keys === 'string' ? keys.slice(0, 16) : '');
/** The part that is kept with the account. of: which player's seeds the packs were opened with. */
export const packed = s =>
  s.jar?.on
    ? {
        jar: { was: s.jar.was, days: s.jar.days },
        packs: { log: s.packs.log, of: first(s.packs.keys) },
        picks: s.picks,
      }
    : {};
/** Brings in what the account has. Of two different logs only one can stay; the treats spent on the other come back by themselves. Answers true when packs opened here are gone. */
export function absorb(s, k) {
  if (k && !k.jar && s.jar?.on)
    s.jar.was = Math.max(
      s.jar.was,
      oldTreats({ stars: {}, daily: {}, late: {}, rushed: 0, ...k, endless: { won: k.won || 0 } }),
    ); // the account was last saved before there were packs, and its treats come along
  if (!k?.jar || !s.jar) return false;
  const theirs = tidyJar(k.jar);
  if (s.jar.on) Object.assign(s.jar, joinJars(s.jar, theirs));
  else Object.assign(s.jar, theirs, { on: true });
  for (const w of ['wear', 'card'])
    if (k.picks?.[w + 'At'] > s.picks[w + 'At'] && typeof k.picks[w] === 'string') {
      s.picks[w] = k.picks[w];
      s.picks[w + 'At'] = k.picks[w + 'At'];
    } // the one picked last
  const log = typeof k.packs?.log === 'string' ? k.packs.log : '',
    of = first(k.packs?.of),
    mine = s.packs.log;
  if (!log || log === mine) return false;
  if (of === first(s.packs.keys) && packSteps(mine).length > packSteps(log).length) return !mine.startsWith(log);
  s.packs.log = log;
  if (of !== first(s.packs.keys)) {
    s.packs.keys = '';
    s.packs.seed = '';
  }
  return !!mine && !log.startsWith(mine);
}
