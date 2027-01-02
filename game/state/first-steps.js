// The first steps of a new player: what waits, and until when. Everything here counts solved levels, and only for somebody who started with this:
// `intro` in the save is set by the first Hello. Whoever played before, comes back to an account they have or finishes the last step sees everything.
// `lessons` says that the account on this phone was made during the first steps: those go on, by level, as they do without an account.
import { E } from './game.js';
import { people } from './account/account.js';

const isNew = () => E.S.intro && (E.S.lessons || !people.on());
/** True while a new player has solved fewer than n levels. */
export const early = n => isNew() && E.S.lvl < n;
/** Friends, or somebody who asks to be one: their page can't wait for a level then. */
const hasCompany = () => people.on() && (E.S.acct.pals > 0 || E.S.acct.asks > 0);
/** After how many levels each page of the home screen comes along, and what the button after that win says. */
export const PAGES = {
  level: [0],
  cards: [3],
  daily: [5, 'New: a puzzle for every day'],
  outfits: [8, 'New: her outfits'],
  friends: [10, 'New: play with friends'],
  modes: [12],
};
/** What doesn't wait for a level: the page of somebody's friends, and of the cards they have. An account has free packs from the start. */
const IS_NEEDED = { friends: hasCompany, cards: () => !!E.S.packs.log };
/** Has the player come to this page of the home screen? */
export const page = id => !early(PAGES[id]?.[0] ?? 0) || !!IS_NEEDED[id]?.();
/** The page that came with this win: [words, id], or nothing. Modes brings itself up, see meet() in mode-list.js, and the cards come as a present. */
export const fresh = () => {
  if (!isNew()) return null;
  const id = Object.keys(PAGES).find(name => PAGES[name][0] === E.S.lvl && PAGES[name][1]);
  return id ? [PAGES[id][1], id] : null;
};
/** From which level on a tool is on the board, counted from 0, with what Pepper says about it that first time. */
export const TOOLS = {
  maybe: [6, 'New: Maybe. Mark a square you’re not sure about.'],
  find: [7, 'New: Find Pepper. She shows you one, once a level.'],
  clock: [5],
};
/** What she says first on each of the first levels: one idea at a time. A level without an entry has only the usual ones. */
export const TIPS = [
  [],
  [
    'Start with the smallest color. Tap twice to place Pepper.',
    'The hearts are your lives. A wrong guess costs one.',
    'Slide across squares to cross them off.',
    'Two Peppers never touch, not even at a corner.',
  ],
  ['Stuck? Tap Hint. It shows the next step, and why. It’s free.', 'One Pepper in each row, column and color.'],
  ['Look at the rows and columns. If one has only one color left, that color’s Pepper is in it.'],
  ['If a color only fits in one row or column, no other color can use it.'],
  [
    'New: a clock. No hurry, it only counts.',
    'Don’t guess. There is always a square you can be sure about.',
    'You find How to play under Pause now.',
  ],
  undefined,
  undefined,
  undefined,
  undefined,
  [
    'From here on your hints are counted. You can earn more.',
    'With a hint, a level gives half the leaderboard points.',
  ],
];
