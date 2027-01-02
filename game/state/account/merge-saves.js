// The saved game and the account's: what goes to the account, and how the two are brought together.
//
// A new field of progress needs a place here in both forAccountSave() and mergeAccountSave(), and on the server in the list KNOWN (server/account) and
// in better() (server/books), with the query beside it. Forget one, and it doesn't follow the player to the next phone.
import { E } from '../game.js';
import { asObject } from '../../lib/checked-values.js';
import { SEED, hasServerSeeds } from '../../rules/dice.js';
import { bookOf, favourite } from '../../rules/old-chests.js';
import { forAccount as purseForAccount, mergeAccount as mergePurse } from '../collection/purse-sync.js';
import { mergeUnseen } from '../collection/unseen.js';
import { chosen, choose } from './synced-settings.js';

/** Said when packs that were opened here are gone. */
export const TWO_PLACES =
  'You opened packs in two places, so one set of cards stays. The treats and free packs used on the other are back.';
const TWO_BOOKS = 'You had two card books, so one of them stayed. The treats spent on the other are back in your jar.';
const NO_TIME = 1e12; // longer than any time played: for a time that isn't one
const HELP_MOST = 99; // hints or finds somebody can have

/** What the account keeps of a saved game. */
export const forAccountSave = save => ({
  lvl: save.lvl,
  stars: save.stars,
  best: save.best,
  daily: save.daily,
  late: save.late,
  won: save.endless.won,
  naps: save.naps,
  hints: save.hints,
  finds: save.finds,
  rushed: save.rushed,
  rushBest: save.rush.best,
  rushRuns: save.rush.runs,
  fast: save.fast,
  cards: save.cards,
  near: save.set.near,
  unseen: save.unseen,
  ...chosen(save),
  ...purseForAccount(save),
});

/** The number, or `other` when it is none. It stays as it is, not rounded. */
const numberOr = (value, other) => (Number.isFinite(value) && value >= 0 ? value : other);
/** Everything that is in one of two lists. pick: decides where both have something. */
function join(here, there, pick) {
  const both = { ...here };
  for (const key in there) both[key] = key in both ? pick(both[key], there[key]) : there[key];
  return both;
}

/* ---------- the old chests ---------- */
const firstSeed = book => String(book.keys).slice(0, 16);
/** Do both come from the same row of seeds? */
const isSameBook = (mine, theirs) =>
  mine.seed === theirs.seed &&
  (!hasServerSeeds(mine) ||
    !hasServerSeeds(theirs) ||
    (mine.from === theirs.from && firstSeed(mine) === firstSeed(theirs)));
/** The one that knows more of their seeds. */
function withMoreSeeds(mine, theirs) {
  if (!hasServerSeeds(mine)) return theirs;
  if (!hasServerSeeds(theirs)) return mine;
  return String(theirs.keys).length > String(mine.keys).length ? theirs : mine;
}
/** Two card books: the fuller one stays, the account's when they are alike. Treats spent on the other come back by themselves. */
function mergeBooks(mine, theirs) {
  if (typeof theirs.seed !== 'string' || !SEED.test(theirs.seed) || typeof theirs.log !== 'string' || !theirs.log)
    return mine;
  const isSame = isSameBook(mine, theirs);
  if (isSame) {
    const { from, keys } = withMoreSeeds(mine, theirs);
    mine = { ...mine, from, keys };
    theirs = { ...theirs, from, keys };
  }
  // the server fills the account's chests, so a book from elsewhere can't take their place
  const mustBeTheirs = !isSame && (hasServerSeeds(mine) || hasServerSeeds(theirs)),
    isTheirs = mustBeTheirs || bookOf(theirs).spent >= bookOf(mine).spent,
    [kept, other] = isTheirs ? [theirs, mine] : [mine, theirs];
  if (other.log && !(other.seed === kept.seed && kept.log.startsWith(other.log)))
    E.emit('toast', { text: TWO_BOOKS, ms: 6000 });
  // the favorite that was picked, or taken away, last
  const picked = numberOr(theirs.at, 0) > mine.at ? theirs : mine,
    wasTakenAway = picked.at && !picked.fav,
    found = bookOf(kept);
  return {
    seed: kept.seed,
    log: kept.log,
    from: hasServerSeeds(kept) ? kept.from : -1,
    keys: hasServerSeeds(kept) && typeof kept.keys === 'string' ? kept.keys : '',
    fav: wasTakenAway ? '' : favourite(picked.fav, found) || favourite(kept.fav, found),
    at: picked.at || 0,
  };
}

/* ---------- everything else ---------- */
function mergeProgress(save, theirs) {
  const most = (here, there) => Math.max(here, numberOr(there, 0));
  save.lvl = most(save.lvl, theirs.lvl);
  save.stars = join(save.stars, asObject(theirs.stars), Math.max);
  save.best = join(save.best, asObject(theirs.best), Math.min);
  // with the time away, when only one of them knows about it
  save.daily = join(save.daily, asObject(theirs.daily), (here, there) =>
    here?.ms === there?.ms && here?.added > (there?.added || 0) ? here : there,
  );
  save.late = join(save.late, asObject(theirs.late), (here, there) => ({
    ms: Math.min(numberOr(here?.ms, NO_TIME), numberOr(there?.ms, NO_TIME)),
    stars: Math.max(numberOr(here?.stars, 0), numberOr(there?.stars, 0)),
  }));
  save.endless.won = most(save.endless.won, theirs.won);
  save.naps = most(save.naps, theirs.naps);
  save.rushed = most(save.rushed, theirs.rushed);
  save.rush.best = most(save.rush.best, theirs.rushBest);
  save.rush.runs = most(save.rush.runs, theirs.rushRuns);
}
/** The account's supply counts, plus what this phone earned or spent since it last agreed with it. */
function mergeHelp(save, theirs) {
  const { acct } = save;
  const sent = acct.sent[theirs.tag];
  if (Array.isArray(sent)) [acct.had, acct.hadF] = sent; // our own save, whose answer never arrived
  acct.sent = {};
  for (const [field, agreed] of [
    ['hints', 'had'],
    ['finds', 'hadF'],
  ]) {
    const since = acct[agreed] >= 0 ? save[field] - acct[agreed] : 0;
    save[field] = Math.max(0, Math.min(HELP_MOST, numberOr(theirs[field], save[field]) + since));
    acct[agreed] = numberOr(theirs[field], save[field]);
  }
}

/** Brings the account's progress into this device's, keeping the better of each. */
export function mergeAccountSave(answer) {
  const save = E.S,
    theirs = asObject(answer);
  // a new phone does what the player is used to
  if (!save.set.picked && numberOr(theirs.lvl, 0) > save.lvl) save.set.near = theirs.near === true;
  mergeProgress(save, theirs);
  if (choose(save, theirs)) E.emit('chosen');
  save.fast = join(save.fast, asObject(theirs.fast), (here, there) =>
    Math.min(numberOr(here, NO_TIME), numberOr(there, NO_TIME)),
  );
  save.cards = mergeBooks(save.cards, asObject(theirs.cards));
  if (mergePurse(save, theirs)) E.emit('toast', { text: TWO_PLACES, ms: 6000 });
  mergeUnseen(save, theirs.unseen);
  mergeHelp(save, theirs);
}
