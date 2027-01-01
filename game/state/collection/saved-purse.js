// A player's treats, stars and packs inside the saved game: what the saved fields are, and every change to them that playing makes.
// The rules are in rules/packs/. What comes from the server and the account goes through purse-sync.js. No page or browser in here.
//
//   s.jar    { on, was, days }   see newJar in rules/packs/treats.js. on: the rules with packs have started on this device. Until then nothing here is sent anywhere
//   s.packs  { seed, keys, free, log, more }
//            seed  only for a game without a server
//            keys  the server's seeds, with a space between them
//            free  free packs the player was given
//            log   every step so far, see rules/packs/pack-log.js. With an account it is only a copy: the server writes it
//            more  ids the server has written down for this player that the log doesn't show
//   s.picks  { wear, wearAt, card, cardAt }   the outfit Pepper wears and the favorite cards, with a space between them, with the moment each was picked
// These names are in every saved game and every account, so they never change.
import { PACKS_PER_SEED, newSeed } from '../../rules/dice.js';
import { bookOf, earned } from '../../rules/old-chests.js';
import { packSteps, packsInLog } from '../../rules/packs/pack-log.js';
import { isOutfitKind } from '../../rules/packs/rarity.js';
import { replayLog, takeStep } from '../../rules/packs/replay.js';
import { openStep } from '../../rules/packs/todays-packs.js';
import { MODE_TREATS_A_DAY, dailiesIn, payTreats, treatsIn } from '../../rules/packs/treats.js';

/** The fields of a player who has nothing yet. */
export const emptyPurse = () => ({
  jar: { on: false, was: 0, days: {} },
  packs: { seed: '', keys: '', free: 0, log: '', more: '' },
  picks: { wear: '', wearAt: 0, card: '', cardAt: 0 },
});

/* ---------- treats ---------- */

/** The treats a saved game had earned before there was a jar. */
export const treatsBeforeJar = s =>
  earned({ stars: s.stars, daily: s.daily, late: s.late, won: s.endless.won, rushed: s.rushed });

/** Starts the jar, once: every treat earned so far goes into it. Call it when the game starts. Answers whether it did. */
export function startJar(s) {
  if (s.jar.on) return false;
  Object.assign(s.jar, { on: true, was: treatsBeforeJar(s), days: {} });
  return true;
}

/** Only the first finish of a board pays. */
const wasFinished = (s, what, id) =>
  (what === 'level' && s.stars[id] != null) || (what === 'late' && s.late[id]) || (what === 'daily' && s.daily[id]);

/**
 * Pays for a finished board and tells how many treats that was. Call it before the result is written into the save.
 * what: "level", "daily", "late", "endless" or "rush". id: the level, or the day of a daily. left: what was left of the three lives.
 */
export function payBoard(s, what, id, left, today) {
  if (!s.jar?.on || wasFinished(s, what, id)) return 0;
  return payTreats(s.jar, what === 'daily' ? id : today, what === 'late' ? 'level' : what, left);
}

/**
 * The treats of one day: { treats, most, boards, daily, dailies, toGo }. treats: from everything but levels and the daily, which has a most.
 * boards: levels. dailies: all so far. toGo: dailies until the next present for seven.
 */
export function treatsOfDay(s, day) {
  const [boards, , daily, treats = 0] = s.jar.days[day] || [0, 0, 0],
    dailies = dailiesIn(s.jar);
  return { treats, most: MODE_TREATS_A_DAY, boards, daily: !!daily, dailies, toGo: 7 - (dailies % 7) };
}

/* ---------- what the player has ---------- */

/** What the log of packs is worked out with: the seeds, the old cards, and the treats there are to spend. */
function termsOf(s, list) {
  const old = bookOf(s.cards),
    { seed, keys, free } = s.packs;
  return {
    list,
    had: [...Object.keys(old.own), ...Object.keys(old.shiny)],
    seed,
    from: seed ? -1 : 0,
    keys,
    free,
    most: treatsIn(s.jar) - old.spent + old.back,
  };
}

/** The book of everything opened. It stays, whatever the jar says: treats that went missing never take a card with them. Only the next pack has to be paid for. */
const bookOfPacks = (s, list) => replayLog({ ...termsOf(s, list), most: Infinity, free: Infinity, log: s.packs.log });

/** The last answer of purseOf. The screens ask many times a second, and only a change in one of these fields changes it. */
const last = { key: null, list: null, purse: null };
const keyOf = ({ packs, cards, jar }) =>
  [
    packs.seed,
    packs.keys,
    packs.free,
    packs.log,
    packs.more,
    cards.seed,
    cards.from,
    cards.keys,
    cards.log,
    treatsIn(jar),
  ].join('|');

/**
 * Everything the player has: { own, stars, free, packs, treats, bare, dull }. own: how many of each, by id, with the cards from old chests.
 * free: free packs left. packs: opened so far. bare: packs since the last outfit. dull: since the last legendary.
 */
export function purseOf(s, list) {
  const key = keyOf(s);
  if (last.key === key && last.list === list) return last.purse;
  const book = bookOfPacks(s, list),
    old = bookOf(s.cards);
  for (const id of s.packs.more ? s.packs.more.split(' ') : []) book.own[id] ||= 1;
  const purse = {
    own: book.own,
    stars: book.stars,
    bare: book.bare,
    dull: book.dull,
    free: Math.max(0, s.packs.free - book.free),
    packs: book.packs,
    treats: Math.max(0, treatsIn(s.jar) - old.spent + old.back - book.spent + book.back),
  };
  Object.assign(last, { key, list, purse });
  return purse;
}

/**
 * Puts an outfit on, or picks the favorite cards. what: "wear" or "card". ids: an outfit, or cards with a space between them; '' takes it off.
 * Only things that were found count, and won: the ids of pieces won by playing. Answers whether it could.
 */
export function pickLook(s, list, what, ids, at, won = []) {
  const wantsOutfit = what === 'wear',
    isOutfit = id => isOutfitKind(list.find(piece => piece.id === id)?.kind),
    canPick = id => won.includes(id) || (purseOf(s, list).own[id] && isOutfit(id) === wantsOutfit);
  if (ids && !(wantsOutfit ? [ids] : ids.split(' ')).every(canPick)) return false;
  Object.assign(s.picks, { [what]: ids, [what + 'At']: at });
  return true;
}

/* ---------- opening packs ---------- */

/** Can the next pack be opened without asking the server for more seeds first? */
export const hasNextSeed = s =>
  !!s.packs.seed || packsInLog(s.packs.log) < PACKS_PER_SEED * (s.packs.keys ? s.packs.keys.split(' ').length : 0);

/** A game without a server makes its own seed, and has no free packs. */
export function useOwnSeed(s) {
  s.packs.seed ||= newSeed();
  s.packs.free = 0;
}

/**
 * Opens a pack or takes something for stars, and writes it into the save. Save the game before showing anything.
 * Answers what came of it: { got: [{ item, fresh, back }] } or { made: item }. null: it can't be, for example without the treats.
 */
export function doStep(s, list, step) {
  const book = bookOfPacks(s, list),
    steps = packSteps(s.packs.log);
  if (book.steps < steps.length) {
    if (!hasNextSeed(s)) return null;
    // nothing after a step that can't be would ever count, so the next one must not go behind it
    s.packs.log = steps.slice(0, book.steps).join('');
  }
  const result = takeStep(book, termsOf(s, list), step);
  if (result) s.packs.log += step;
  return result;
}

/** Opens the pack with this id, with a free pack or for treats. Answers like doStep. */
export const openPack = (s, list, id, isFree) => doStep(s, list, openStep(id, isFree));
