// The player's treats, stars, cards and outfits, as the screens ask for them: `cards`. Packs go by their number here, their place in pack-list.js.
// The rules are in rules/packs/, the saved fields in saved-purse.js, and create-collection.js makes every change safely.
// This file connects that to the running game, and to the server, which opens the packs of everybody with an account.
import { E } from '../game.js';
import { people } from '../account/account.js';
import { starStep } from '../../rules/packs/pack-log.js';
import { PACKS } from '../../rules/packs/prices.js';
import { isOutfitKind } from '../../rules/packs/rarity.js';
import { oddsOfPack, openStep } from '../../rules/packs/todays-packs.js';
import { payTreats, tidyJar } from '../../rules/packs/treats.js';
import { LIST, PRIZES, PRIZES_CAN_BE_WON, pieceById } from '../../rules/piece-catalog.js';
import { createCollection } from './create-collection.js';
import { doStep, emptyPurse } from './saved-purse.js';
import { addUnseen, dropUnseen, isUnseen } from './unseen.js';

const CANT_SAVE = 'Your phone couldn’t save that, so nothing was spent. Check that it has room left.';
const TOAST_MS = 5000;
/** Another device may be quicker; after this many tries a step is given up. */
const MOST_TRIES = 3;

const OUTFITS = LIST.filter(piece => piece.outfit),
  CARDS = LIST.filter(piece => !piece.outfit),
  CARDS_OF_PACK = PACKS.map((_, number) => CARDS.filter(card => card.pack === number));
/** Every outfit, for an account that looks after the game and tries them on. Nothing of it goes into the saved collection. */
const LENT = [...LIST, ...PRIZES].filter(piece => piece.outfit).map(piece => piece.id);
const lent = () => (people.me?.().lent ? LENT : []);

/* ---------- the saved game ---------- */

const isPlain = value => value && typeof value === 'object' && !Array.isArray(value);
/** Puts in what is missing or of another type. */
function repair(s) {
  const empty = emptyPurse();
  for (const part in empty) {
    if (!isPlain(s[part])) {
      s[part] = empty[part];
      continue;
    }
    for (const field in empty[part]) {
      const value = s[part][field];
      if (typeof value !== typeof empty[part][field] || Array.isArray(value)) s[part][field] = empty[part][field];
    }
  }
  s.jar.days = tidyJar(s.jar).days; // a damaged day must not stop the game
  // the favorite from the old card book
  if (!s.picks.cardAt && s.cards.fav)
    Object.assign(s.picks, { card: s.cards.fav.replace('*', ''), cardAt: s.cards.at || 1 });
}
let repaired = null;
/** The saved game, with the fields of saved-purse.js in it, also when it comes from before there were any or from a damaged save. */
function savedGame() {
  const s = E.S;
  if (s === repaired && s.jar && s.packs && s.picks) return s;
  repair(s);
  repaired = s;
  return s;
}

const mine = createCollection({
  list: LIST,
  state: savedGame,
  today: () => E.dayKey(),
  saveNow: () => E.saveNow() !== false,
  changed: () => {
    people.changed?.();
  },
  fill: () => people.packs?.(),
  server: !!people.api,
  won: () => [...cards.won, ...lent()],
});

/* ---------- changes, here or on the server ---------- */

/** With an account the server opens the packs and keeps what was found, so that needs a connection. */
const isOnServer = () => !!people.api && !!people.on?.(),
  isOffline = () => navigator.onLine === false;
/** A pack by its number, or by its id as it is. */
const idOfPack = pack => (typeof pack === 'number' ? PACKS[pack]?.id : pack);
const canOpen = why => why === 'free' || why === 'yes';
const sumOfBack = got => got.reduce((sum, { back }) => sum + back, 0);

/** Tells every screen that something changed, if it did. */
function announce(result) {
  if (result) E.emit('cards');
  return result;
}
/** Makes a change on this device. Says so when the phone couldn't save it. */
function onDevice(change) {
  const before = E.S,
    result = change();
  if (!result && E.S === before) E.emit('toast', { text: CANT_SAVE, ms: TOAST_MS });
  return announce(result);
}
/** The server's word for a thing that was found, as create-collection.js gives it. */
function fromServer([id, fresh, back]) {
  const { kind } = pieceById(id);
  return { id, kind, outfit: isOutfitKind(kind), fresh, back };
}
/** Asks the server for one step. nextStep: gives the step, or '' when it can't be done any more, for another device may have been quicker. */
async function onServer(nextStep) {
  for (let i = 0; i < MOST_TRIES; i++) {
    const step = nextStep();
    if (!step) return null;
    const got = await people.step(step);
    if (got) return got.map(fromServer);
  }
  return null;
}
/** Notes what was not there before, so it says "New" until the player has looked at it. */
function markNew(result, ids) {
  if (!result) return result;
  addUnseen(E.S, ids(result), Date.now());
  E.save();
  return result;
}
const markPack = opened => markNew(opened, ({ got }) => got.filter(piece => piece.fresh).map(piece => piece.id)),
  markPiece = piece => markNew(piece, ({ id }) => [id]);

/** How many of a thing the player has. Everybody has Pepper without an outfit. */
const own = id => (id === 'none' ? 1 : mine.own(id)),
  countOwn = pieces => pieces.filter(piece => own(piece.id)).length;

export const cards = {
  get treats() {
    return mine.treats;
  },
  get stars() {
    return mine.stars;
  },
  /** Free packs left. */
  get free() {
    return mine.free;
  },
  /** Packs since the last one with an outfit. */
  get bare() {
    return mine.bare;
  },
  /** Packs since the last one with a legendary. */
  get dull() {
    return mine.dull;
  },
  /** Treats from playing today, without levels and the daily. */
  get today() {
    return mine.today;
  },
  /** The treats of today in full, see treatsOfDay in saved-purse.js. */
  get day() {
    return mine.day;
  },
  get dailies() {
    return mine.dailies;
  },
  own,

  /* ---------- what was found ---------- */

  /** What was found, by id, the newest first. */
  get newest() {
    return [...new Set([...lent(), ...cards.won, ...mine.order])].reverse();
  },
  /** Was it found, and has the player not looked at it yet? */
  isNew: id => isUnseen(E.S, id) && !!own(id),
  /** The player looks at it, large. */
  look(id) {
    if (!dropUnseen(E.S, id, Date.now())) return;
    E.save();
    people.changed?.();
  },
  /** Cards found. */
  get found() {
    return countOwn(CARDS);
  },
  get count() {
    return countOwn(CARDS);
  },
  /** Outfits found and all there are: { have, all }. Won ones count only once they are there. */
  get outfits() {
    const won = countOwn(PRIZES.filter(piece => piece.outfit));
    return { have: countOwn(OUTFITS) + won, all: OUTFITS.length + won };
  },
  /** Cards found and all of one pack, or of all of them: { have, all }. The family is a set of its own. */
  set(number) {
    const pieces = number == null ? CARDS_OF_PACK.flat() : CARDS_OF_PACK[number];
    return { have: countOwn(pieces), all: pieces.length };
  },
  /** Things won by playing, by id, and whether they can be won yet. Until then nobody is told about them. */
  won: [],
  prizes: PRIZES_CAN_BE_WON,

  /* ---------- packs ---------- */

  /** Whether a pack can be opened, and why not: 'free', 'yes', 'empty', 'wait' or 'closed', see can() in create-collection.js. */
  why(pack) {
    const why = mine.can(idOfPack(pack));
    return canOpen(why) && isOnServer() && isOffline() ? 'wait' : why;
  },
  /** 'free', 'yes' or ''. */
  can(pack) {
    const why = cards.why(pack);
    return canOpen(why) ? why : '';
  },
  /** Opens a pack: { got, stars, back }, or null. With an account that comes from the server, so then the answer is a promise. */
  open(pack) {
    const id = idOfPack(pack);
    if (!cards.can(pack)) return null;
    if (!isOnServer()) return markPack(onDevice(() => mine.open(id)));
    const nextStep = () => {
      const can = cards.can(pack);
      return can && openStep(id, can === 'free');
    };
    return onServer(nextStep).then(got =>
      announce(markPack(got && { got, stars: PACKS[pack].stars, back: sumOfBack(got) })),
    );
  },
  /** What the next pack holds: [{ id, outfit }], only so that its pictures are there in time. Nothing is opened. */
  peek(pack) {
    const can = cards.can(pack);
    if (!can) return null;
    const s = savedGame(),
      copy = { ...s, packs: { ...s.packs } },
      result = doStep(copy, LIST, openStep(idOfPack(pack), can === 'free'));
    return result ? result.got.map(({ item }) => ({ id: item.id, outfit: item.outfit })) : null;
  },
  /** The odds of a pack: [{ rung, name, chance }]. chance: of one or more in a pack. */
  odds: number => oddsOfPack(LIST, number),

  /* ---------- stars ---------- */

  /** The stars a thing costs, or 0 when it can't be chosen. */
  wish: id => mine.wish(id),
  /** Takes a card or an outfit for stars. With an account the answer is a promise. */
  buy(id) {
    const cannot = () => own(id) || !mine.wish(id) || mine.stars < mine.wish(id);
    if (cannot()) return null;
    if (!isOnServer()) return markPiece(onDevice(() => mine.buy(id)));
    const nextStep = () => (cannot() ? '' : starStep(LIST, pieceById(id)));
    return onServer(nextStep).then(got => announce(markPiece(got && got[0])));
  },

  /* ---------- what she wears, and the favorites ---------- */

  get wear() {
    return mine.wear || 'none';
  },
  setWear: id => announce(mine.setWear(id === 'none' ? '' : id)),
  /** The ink of what she wears. */
  get ink() {
    return pieceById(cards.wear)?.ink || 'tomato';
  },
  fav: () => mine.fav(),
  setFav: ids => announce(mine.setFav(ids)),

  /** Pays for a board that was just finished for the first time, which the engine knows. day: the day it counts for. The engine saves. */
  pay(what, left, day = E.dayKey()) {
    const { jar } = savedGame();
    if (!jar.on) return 0;
    const treats = payTreats(jar, day, what, left);
    if (treats) setTimeout(announce, 0, true);
    return treats;
  },
};

// What somebody gave, or what was bought. places: where the things are in LIST
E.on('given', places => {
  const pieces = places.map(place => LIST[place]).filter(Boolean),
    [first] = pieces;
  if (!first) return;
  const text =
    pieces.length > 1
      ? `${pieces.length} presents for you. They’re in your collection.`
      : `A present for you: ${first.name}. ${first.outfit ? 'It hangs in your wardrobe.' : 'She’s in your album.'}`;
  E.emit('toast', { text, ms: TOAST_MS });
  markNew(pieces, all => all.map(piece => piece.id));
  announce(true);
});

/** What an old save brings along is counted before anything new is paid: asking for the treats starts the jar. */
const countOldTreats = () => void cards.treats;
countOldTreats();
E.on('adopt', countOldTreats);
E.on('start', countOldTreats);
