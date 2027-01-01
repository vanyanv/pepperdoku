// NEVER CHANGE. The packs as they were until 2.32, and their odds. Nobody can open them any more, but everything opened by them is worked out from here again on
// every start, and on the server. It looks dead and out of date, and a single changed number would swap cards players own. Today's packs are in todays-packs.js.

/** Treats to make a card, by kind. Babies, megas and outfits couldn't be made. */
export const TREATS_TO_MAKE = { 0: 15, 1: 60, 2: 100, 3: 120, 4: 225, 5: 400, 8: 500 };
/** Stars to choose one, by kind. */
export const OLD_STARS = { 6: 100, 9: 300, 10: 30, 11: 50, 12: 75, 13: 100, 14: 150, 15: 250 };
/** Treats a repeat gave back, by kind. */
export const OLD_REPEAT_TREATS = [1, 3, 8, 8, 20, 30, 60, 0, 40, 60, 15, 20, 30, 40, 50, 60];

// One slot is one card: the chance of each kind, and whatever is left over goes to the pack's lowest kind.
// `outfit` is the chance of any outfit. It is shared out over the kinds of outfit the pack has, by OUTFIT_SHARES.
const fiveSlots = ([most, fourth, last]) => [most, most, most, fourth, last];
const SNOWED_ODDS = [
    { 1: 0.095, 2: 0.012, 3: 0.005, 4: 0.003 },
    { 1: 0.3, 2: 0.1, 3: 0.04, 4: 0.01, 5: 0.005, 6: 1 / 600, outfit: 1.5 / 400 },
    { 1: 0.2, 2: 0.2, 3: 0.12, 4: 0.03, 5: 0.015, 6: 1 / 200, outfit: 1.5 / 200 },
  ],
  CHEST_ODDS = { 1: 0.25, 4: 0.05 },
  NINE_ODDS = [
    { 1: 0.12, 4: 0.004 },
    { 1: 0.4, 4: 0.02, 8: 0.001, outfit: 1.5 / 400 },
    { 1: 0.5, 4: 0.04, 8: 0.003, outfit: 1.5 / 200 },
  ],
  NINE_ODDS_LATER = NINE_ODDS.map(slot => ({ ...slot, 4: slot[4] * 2 }));
/**
 * The packs by number.
 *   was     true or older slots, for a pack that had other odds, or no OUTFIT_WITHIN, when it came out. Such a pack has two letters, see oldPackOf
 *   low     its plainest kind.   by: at the latest, every so many packs of it hold a legendary card
 *   stars   what one gave, also when it was free.   season: only sold then
 */
export const OLD_PACKS = [
  { id: 'snowed', price: 15, stars: 1, low: 0, by: 30, was: true, slots: fiveSlots(SNOWED_ODDS) },
  {
    id: 'christmas',
    price: 15,
    stars: 1,
    low: 0,
    by: 12,
    slots: fiveSlots([CHEST_ODDS, CHEST_ODDS, CHEST_ODDS]),
    season: ['12-01', '01-06'],
  },
  { id: 'after', price: 15, stars: 1, low: 0, by: 30, was: true, slots: fiveSlots(SNOWED_ODDS) },
  { id: 'classic', price: 15, stars: 1, low: 0, by: 12, slots: fiveSlots([CHEST_ODDS, CHEST_ODDS, CHEST_ODDS]) },
  {
    id: 'deluxe',
    price: 60,
    stars: 4,
    low: 2,
    was: true,
    slots: fiveSlots([
      { 3: 0.2 },
      { 3: 0.35, 5: 0.03, 8: 0.02, outfit: 1.5 / 100 },
      { 3: 0.3, 5: 0.1, 8: 0.05, 9: 1 / 200, outfit: 1.5 / 60 },
    ]),
  },
  {
    id: 'tour',
    price: 15,
    stars: 1,
    low: 0,
    by: 30,
    slots: fiveSlots([
      { 1: 0.1, 3: 0.01 },
      { 1: 0.3, 3: 0.05, 4: 0.01 },
      { 1: 0.25, 3: 0.18, 4: 0.05 },
    ]),
  },
  {
    id: 'dream',
    price: 60,
    stars: 4,
    low: 3,
    by: 30,
    slots: fiveSlots([{ 4: 0.03 }, { 4: 0.12, 8: 0.02 }, { 4: 0.3, 8: 0.12 }]),
  },
  { id: 'nine', price: 15, stars: 1, low: 0, by: 30, was: fiveSlots(NINE_ODDS), slots: fiveSlots(NINE_ODDS_LATER) },
  {
    id: 'sin',
    price: 15,
    stars: 1,
    low: 0,
    by: 30,
    was: true,
    slots: fiveSlots([
      { 1: 0.1, 2: 0.02, 3: 0.005, 4: 0.003 },
      { 1: 0.3, 2: 0.1, 3: 0.04, 4: 0.012, 5: 0.004, 8: 0.001, outfit: 1.5 / 400 },
      { 1: 0.22, 2: 0.2, 3: 0.12, 4: 0.03, 5: 0.012, 6: 1 / 250, 8: 0.003, outfit: 1.5 / 200 },
    ]),
  },
];
/** Was a pack sold on a day? */
export const inSeason = ({ season }, day) => {
  if (!season) return true;
  const date = day.slice(5),
    [from, to] = season;
  return from <= to ? date >= from && date <= to : date >= from || date <= to;
};
/** The number of the pack an old letter opens: from "a" on, and for the later odds of a pack from "z" back. */
export const oldPackOf = step => {
  const i = step.toLowerCase().charCodeAt(0) - 97;
  return i > 12 ? 25 - i : i;
};
