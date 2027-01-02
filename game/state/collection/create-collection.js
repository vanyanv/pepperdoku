// What the screens ask about treats, stars, packs, cards and outfits. Every answer comes from this device at once; the account
// follows by itself afterwards. It knows neither the game nor the page: collection.js connects it to them, and the tests to a made-up save.
import { starStep } from '../../rules/packs/pack-log.js';
import { PACKS, packNumber, starsFor } from '../../rules/packs/prices.js';
import { isOutfitKind } from '../../rules/packs/rarity.js';
import { oddsOfPack } from '../../rules/packs/todays-packs.js';
import {
  doStep,
  hasNextSeed,
  openPack,
  payBoard,
  pickLook,
  purseOf,
  startJar,
  treatsOfDay,
  useOwnSeed,
} from './saved-purse.js';

/** The profile has room for this many favorites. */
const MOST_FAVORITES = 6;
/** A piece as the screens get it: { id, kind, outfit }. */
const shortOf = piece => ({ id: piece.id, kind: piece.kind, outfit: isOutfitKind(piece.kind) });

/**
 * list: everything there is to find, LIST of rules/piece-catalog.js. state: gives the saved game. today: gives the day, "2027-02-01".
 * saveNow: writes the saved game down, true when that worked. changed: tells the account. fill: asks the server for more seeds.
 * server: false in a game that has none. won: gives the ids of pieces won by playing.
 */
export function createCollection({
  list,
  state,
  today,
  saveNow,
  changed = () => {},
  fill = () => {},
  server = true,
  won = () => [],
}) {
  const byId = new Map(list.map(piece => [piece.id, piece]));

  /** The saved game. The first time, all treats earned so far come along. */
  function saved() {
    const s = state();
    if (!s.jar.on) {
      startJar(s);
      if (!server) useOwnSeed(s);
      saveNow();
      changed();
    }
    return s;
  }
  const purse = () => purseOf(saved(), list),
    day = () => treatsOfDay(saved(), today()),
    has = id => (won().includes(id) ? 1 : purse().own[id] || 0);

  /** Makes a change and writes it down before anything is shown, so closing the game half way loses nothing. null: it couldn't be done, or not be saved. */
  function safely(change) {
    const s = saved(),
      log = s.packs.log,
      picks = { ...s.picks },
      result = change(s);
    if (!result) return null;
    const kept = saveNow();
    if (state() !== s) return null; // another tab has moved on
    if (!kept) {
      s.packs.log = log;
      Object.assign(s.picks, picks);
      return null;
    }
    changed();
    return result;
  }

  function can(id) {
    const number = packNumber(id),
      pack = PACKS[number];
    if (!pack?.open || !list.some(piece => piece.pack === number)) return 'closed';
    const { free, treats } = purse(),
      how = free ? 'free' : treats >= pack.price ? 'yes' : 'empty';
    if (how !== 'empty' && !hasNextSeed(saved())) {
      fill();
      return 'wait';
    }
    return how;
  }

  function open(id, free = can(id) === 'free') {
    const how = can(id),
      pack = PACKS[packNumber(id)];
    if ((how !== 'free' && how !== 'yes') || (!free && purse().treats < pack.price)) return null;
    const result = safely(s => openPack(s, list, id, free));
    return (
      result && {
        got: result.got.map(({ item, fresh, back }) => ({ ...shortOf(item), fresh, back })),
        stars: pack.stars,
        back: result.got.reduce((sum, { back }) => sum + back, 0),
      }
    );
  }

  return {
    /** Every pack that can be opened: { id, price, stars }. */
    packs: PACKS.filter(pack => pack.open).map(({ id, price, stars }) => ({ id, price, stars })),
    get treats() {
      return purse().treats;
    },
    get stars() {
      return purse().stars;
    },
    /** Free packs left. */
    get free() {
      return purse().free;
    },
    /** Packs since the last one with an outfit. */
    get bare() {
      return purse().bare;
    },
    /** Packs since the last one with a legendary. */
    get dull() {
      return purse().dull;
    },
    /** Treats from endless, Rush, Hardcore and 1v1 today, 0 to 60. Levels have no limit. */
    get today() {
      return day().treats;
    },
    /** The day in full, see treatsOfDay. */
    get day() {
      return day();
    },
    get dailies() {
      return day().dailies;
    },
    /** Everything found, by id, in the order it was found. */
    get order() {
      return Object.keys(purse().own);
    },
    /** How many of a thing were found. */
    own: has,
    /**
     * Can this pack be opened? "free": with a free pack. "yes": for treats. "empty": too few treats. "closed": it is no longer sold.
     * "wait": the server has to send more seeds first, which only happens after 20 packs or more without a connection.
     */
    can,
    /**
     * Opens a pack: { got: [{ id, outfit, kind, fresh, back }], stars, back }, the most special last: five things, or six with an outfit.
     * null when can() says no, or when the game can't be saved. free: false keeps the free packs and pays with treats.
     */
    open,
    /** The stars a thing costs, or 0 when it can't be chosen. */
    wish: id => (byId.has(id) ? starsFor(byId.get(id)) : 0),
    /** Takes a thing for stars: { id, kind, outfit }, or null. */
    buy(id) {
      const piece = byId.get(id),
        result = piece && safely(s => doStep(s, list, starStep(list, piece)));
      return result ? shortOf(result.made) : null;
    },
    /** The odds to show, see oddsOfPack. */
    odds: id => oddsOfPack(list, packNumber(id)),
    /** The outfit Pepper wears, or ''. setWear('') takes it off. */
    get wear() {
      const id = saved().picks.wear;
      return id && has(id) ? id : '';
    },
    setWear: id => !!safely(s => pickLook(s, list, 'wear', id, Date.now(), won())),
    /** The favorite cards, six at most. The first one stands next to the player's name. */
    fav: () =>
      saved()
        .picks.card.split(' ')
        .filter(id => id && has(id)),
    setFav: ids => !!safely(s => pickLook(s, list, 'card', ids.slice(0, MOST_FAVORITES).join(' '), Date.now(), won())),
    /** Pays for a finished board, see payBoard. */
    pay: (what, left, id) => payBoard(saved(), what, id, left, today()),
  };
}
