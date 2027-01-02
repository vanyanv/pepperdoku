// The other ways to play, side by side on the Modes poster, and how Pepper brings each one up: with one small button after a win, when a player is ready for it.
// A new mode needs an entry in WAYS and more: see docs/how-to.md.
import { E } from '../state/game.js';
import { people } from '../state/account/account.js';
import { RULES } from '../rules/modes.js';
import { openScreen, goHome } from '../ui/open-screen.js';
import { poseAddress, placedPicture } from './pepper-pictures.js';
import { counted } from '../lib/numbers.js';
import { endPoster } from './end-poster.js';
import { onShow } from '../ui/show-screen.js';
import { outfitPicture } from '../art.js';

/** Counts in E.S.met above this say: the player has been there. Below it, they count how often Pepper has brought the mode up. */
const MOST_MENTIONS = 2,
  BEEN_THERE = 9;
const hasBeenTo = id => E.S.met[id] >= BEEN_THERE;

/* what: the line on its band, until there is something better to say (fact, and lit when it can't wait).
   hey: the button after a win, from level `from` on, or sooner. known: the player has been there, so nobody needs to bring it up. */
export const WAYS = [
  {
    id: 'rush',
    name: 'Rush',
    ink: 'marigold',
    art: `<img class="r1" src="${poseAddress('run')}" alt="" loading="lazy"><img class="r2" src="${poseAddress('run2')}" alt="" loading="lazy">`,
    what: 'As many as you can in 3 minutes',
    fact: () => (E.S.rush.best ? `Your best: ${counted(E.S.rush.best, 'board')}` : ''),
    from: 12,
    hey: 'New for you: Rush. 3 minutes, go!',
    known: () => E.S.rush.runs > 0 || E.S.rush.best > 0,
    go: () => (WAYS[0].known() ? E.rush() : rules()),
  },
  {
    id: 'endless',
    name: 'Endless',
    ink: 'pink',
    art: `<img src="${poseAddress('sit2')}" alt="" loading="lazy">`,
    what: 'Pick a size and how hard',
    fact: () =>
      E.S.cur.e ? 'A board is waiting for you' : E.S.endless.won ? `${counted(E.S.endless.won, 'board')} done` : '',
    from: 18,
    hey: 'Can’t stop? Endless has any size.',
    known: () => E.S.endless.won > 0 || hasBeenTo('endless'),
    go: () => openScreen('endless'),
  },
  {
    id: 'duel',
    name: '1v1',
    ink: 'tomato',
    art: `<img class="them" src="${outfitPicture('pirate')}" alt="" loading="lazy"><img class="me" src="${outfitPicture('none')}" alt="" loading="lazy">`,
    what: 'Race a friend, same board',
    on: () => people.duels && !people.young() /* racing friends is not for children */,
    fact: () => (!people.on() ? '' : people.run ? 'A race is waiting' : people.awake ? `${people.awake} is awake` : ''),
    lit: () => people.on() && !!(people.run || people.awake),
    from: 25,
    sooner: () => people.on() && people.me().pals > 0,
    hey: '1v1: same board, who’s faster?',
    known: () => hasBeenTo('duel'),
    go: () => openScreen('rivals'),
  },
  {
    id: 'hard',
    name: 'Hardcore',
    ink: 'hardcore',
    art: `<img src="${poseAddress('sit')}" alt="" loading="lazy">`,
    what: 'One wrong guess ends it',
    fact: () => {
      const h = E.S.hard,
        b = Math.max(h.ever.boards || 0, h.best || 0);
      if (h.wait) return h.open ? 'Your clock is running' : 'Your run waits';
      return b ? `Best run: ${counted(b, 'board')}` : '';
    },
    from: Infinity,
    sooner: () =>
      E.S.lvl > 34 && [1, 2, 3].every(k => E.S.stars[E.S.lvl - k] === 3) /* three perfect boards in a row */,
    hey: 'So sure? Try me: Hardcore, one life.',
    known: () => hasBeenTo('hard'),
    go: () => openScreen('hardcore'),
  },
];
/** The ones this player has. The age may be asked later, so this can change while the page is open. */
export const ways = () => WAYS.filter(w => !w.on || w.on());

/** Before somebody's very first Rush: what it is. The clock waits for Start. */
function rules() {
  endPoster({
    ink: 'marigold',
    big: '3:00',
    art: placedPicture(
      poseAddress('run'),
      '1000/520',
      'min(150cqw,90cqh)',
      'calc(50cqw - var(--w)*.627)',
      'calc(var(--slab) - var(--w)*.02)',
    ),
    numb: 'calc(var(--slab) + min(150cqw,90cqh)*.387)',
    word: 'Rush',
    note: RULES.x.how(),
    main: 'Start',
    go: () => E.rush(),
    back: () => goHome(2),
    tabs: [['Not now', () => goHome(2)]],
  });
}

/* Whoever has opened a mode knows it. */
const ROOM = { endless: 'endless', rivals: 'duel', hardcore: 'hard' };
onShow(id => {
  const k = ROOM[id];
  if (k && !hasBeenTo(k)) {
    E.S.met[k] = BEEN_THERE;
    E.save();
  }
});

/** The mode to bring up after this win, or nothing. One a day, each at most twice, the one that was heard of least first. */
export function meet() {
  const m = E.S.met;
  if (m.day === E.dayKey()) return null;
  return (
    ways()
      .filter(w => !w.known() && m[w.id] < MOST_MENTIONS && (E.S.lvl >= w.from || (E.S.lvl > 4 && w.sooner?.())))
      .sort((a, b) => m[a.id] - m[b.id])[0] || null
  );
}
/** It was on the screen. */
export const heard = w => {
  E.S.met[w.id]++;
  E.S.met.day = E.dayKey();
  E.save();
};
