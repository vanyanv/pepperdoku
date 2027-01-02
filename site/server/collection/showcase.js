// What others can see of a player's cards, outfit and small records. Nothing here is taken from the phone as it is: a card book is replayed from
// the seeds and the log, so it can only hold what a seed and enough treats would have given.
import { asCount, asObject } from '../../../game/lib/checked-values.js';
import { DAY_MS, utcDay } from '../../../game/lib/dates.js';
import { pieceById } from '../../../game/rules/piece-catalog.js';
import { CHEST_LOG_MOST } from '../../../game/rules/limits.js';
import { bookOf, chestsIn, earned, favourite, stepsOf } from '../../../game/rules/old-chests.js';
import {
  TREATS_ON_THE_WAY,
  UNCHECKED_TREATS_A_DAY,
  believedTreats,
  mostPaidByLevels,
  tidyJar,
} from '../../../game/rules/packs/treats.js';
import { replayLog } from '../../../game/rules/packs/replay.js';
import { freePacks } from '../../../game/rules/packs/prices.js';
import { hiddenPlayersIn } from '../friends/hidden-from.js';
import { SEALED, inChristmasSeason, isFestiveChest, isFestivePack } from './christmas.js';
import { chestSeed, packSeed } from './seeds.js';

/** Goes up when the rules for what others see change, so it is worked out again. */
const SHOWN = 2;
/** Books from before 1.15 made their own seed. They are taken over as they are until this day, and stay as they are for good. */
export const TAKEOVER = '2027-01-10';

/** list: everything the five-card packs hold, see rules/packs/. */
export function showcases({ now, list }) {
  const today = () => utcDay(now());
  /** A player's cards as others see them, worked out from the secret here and only the log from the save. */
  function shown({ luck, old, steps, save }, most) {
    const cards = asObject(save.cards);
    if (!luck || !old) return today() < TAKEOVER ? bookOf({ seed: cards.seed, log: cards.log }, most) : bookOf();
    const log =
        typeof cards.log === 'string' && cards.log.length <= CHEST_LOG_MOST && cards.log.startsWith(old.log)
          ? cards.log
          : old.log,
      from = chestsIn(old.log),
      start = stepsOf(old.log).length;
    return bookOf(
      { seed: old.seed || chestSeed(luck, 'first'), log, from, keys: k => chestSeed(luck, k) },
      most,
      (s, i) => (old.late && i < start) || (today() >= SEALED && i >= steps && isFestiveChest(s)),
    );
  }
  /** What a player has from five-card packs, as others see it. at: when the account was made. old: their book of old chests. cap: treats the server can believe. */
  function found({ pid, luck, kept, jar, save, at, snow, levels = 0 }, old, cap = Infinity) {
    const P = asObject(save.packs),
      had = [...Object.keys(old.own), ...Object.keys(old.shiny)];
    if (!luck || !jar) return replayLog({ list, had, log: '' });
    const treats = believedTreats(
      tidyJar({ ...asObject(save.jar), was: jar.was }, { from: jar.from, to: utcDay(now() + DAY_MS) }),
      levels,
    ); // a day that has not begun anywhere pays nothing
    return replayLog({
      list,
      had,
      seed: '',
      from: 0,
      keys: k => packSeed({ pid, luck, kept }, k),
      log: P.log,
      most: Math.min(cap, treats) - old.spent + old.back,
      free: freePacks(at),
      blank: inChristmasSeason(today()) ? undefined : (s, i) => i >= (snow || 0) && isFestivePack(s),
    });
  }
  /** The cards somebody chose to show, without those that they don't have. owns(id, outfit): is this thing theirs? */
  const chosenCards = (text, own, owns) =>
    String(text || '')
      .split(' ')
      .filter(id => owns(id, false) || (Object.hasOwn(own, id) && !list.some(t => t.id === id)))
      .join(' ');
  /**
   * Everything others can see of a player. a: the player and the account, as the database has them. a.since: when the server first saw the player,
   * which can be before the account was made. Levels work offline and the save comes from the phone, so the treats are capped by what this server
   * has seen of the player. In the answer, steps is how far the log of the packs could be followed.
   */
  function showcase(a) {
    a = { ...a, save: asObject(a.save) };
    const days = Math.max(0, Math.ceil((now() - Math.min(a.at, a.since ?? a.at)) / DAY_MS));
    const old = shown(a, Math.min(150 + 3 * a.levels + 60 * days, earned(a.save))),
      liked = favourite(asObject(a.save.cards).fav, old),
      hides = hiddenPlayersIn(a.save.hide);
    // naps and Rush are counted on the phone, so they are capped at what somebody could have done
    const all = {
      v: SHOWN,
      n: list.length,
      day: today(),
      lv: a.levels,
      own: old.own,
      shiny: old.shiny,
      fav: liked,
      head: liked,
      naps: asCount(a.save.naps, 2000 + 12 * a.levels + 2000 * days),
      rush: asCount(a.save.rushBest, 60),
      ...(hides.length && { hides }), // for the server alone, see friends/hidden-from.js
    };
    if (!list.length || !a.jar) return all; // Five-card packs, once there is a list of what they hold. Playing by their rules, a day pays up to 30 for the daily and what believedTreats() takes for the rest
    const { own, steps } = found(
        a,
        old,
        150 +
          TREATS_ON_THE_WAY +
          Math.max(3 * a.levels, mostPaidByLevels(a.levels)) +
          (UNCHECKED_TREATS_A_DAY + 30) * days,
      ),
      picks = asObject(a.save.picks),
      owns = (id, outfit) => Object.hasOwn(own, id) && list.some(t => t.id === id && t.kind > 9 === outfit),
      card = chosenCards(picks.card, own, owns);
    return {
      ...all,
      steps,
      found: own,
      // whoever looks after the game may try every outfit
      wear: (a.boss && pieceById(picks.wear)?.outfit) || owns(picks.wear, true) ? picks.wear : '',
      card,
      head: card.split(' ')[0] || liked,
    };
  }
  return {
    shown,
    found,
    showcase,
    /** Is what others see of a player out of date? s: { v, n, day, lv } from the last time, levels: how many they have now. */
    stale: (s, levels) => !s || s.v !== SHOWN || s.n !== list.length || s.day !== today() || levels - s.lv >= 10,
  };
}
