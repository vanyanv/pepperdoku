// What Pepper says over the board, and what is said for ears only.
import { LEARNING_LEVELS } from '../state/help.js';
import { counted } from '../lib/numbers.js';
import { RULES, inWords } from '../rules/modes.js';
import { HINT } from '../rules/points.js';
import { BIG_TREATS, HARD_TREATS } from '../rules/packs/treats.js';
import { people } from '../state/account/account.js';
import { TIPS, TOOLS, early } from '../state/first-steps.js';
import { E } from '../state/game.js';
import { thanks } from '../parts/treat-row.js';
import { duelLine, messageEl } from './board-markup.js';
import { lesson } from './board-slots.js';
import { isDuel, isHardcore, isOver, view } from './board-state.js';

let sayT = 0;

/** Puts words over the board. loud: larger. mark: 'wrong' or 'good', a sign in front of them. In a race they go under the two lanes. */
export const say = (t, loud, mark) => {
  clearTimeout(sayT);
  if (isDuel()) {
    if (duelLine.textContent !== t) duelLine.textContent = t;
    return;
  }
  if (messageEl.textContent !== t) messageEl.textContent = t;
  messageEl.className = `${loud ? 'loud' : ''}${t.length > 80 ? ' long lots' : t.length > 58 ? ' long' : t.length > 38 ? ' mid' : ''}`;
  const s = messageEl.parentNode;
  if (s.className !== (mark || '')) s.className = mark || '';
};

/** The same two frames later. Setting type is the dearest thing a move does, and what the finger asked for goes first. The last words win, whichever way they came. */
export const saySoon = (t, loud, mark) => {
  clearTimeout(sayT);
  sayT = setTimeout(() => say(t, loud, mark), 16);
};

/** Hardcore: how many boards of the run are cleared. */
export const boardsCleared = () => +view.game.id.split('.')[1];

/** Is this the level a player has come to, and not one played again? */
export const isNextLevel = () => view.game?.mode === 'j' && view.game.id === E.S.lvl;

/** Today's puzzle, for somebody who hasn't solved one yet. */
export const isFirstDaily = () => view.game?.mode === 'd' && !Object.keys(E.S.daily).length;

/** The first words on a board. */
export const greet = () => {
  if (view.tool === 'pepper')
    say(isHardcore() ? 'Pepper is still on. A tap picks her square.' : 'Pepper is still on. A tap places her.');
  else if (E.R?.n || view.game.found) say(E.R?.n ? 'Next one. Go!' : howManyLeft());
  else recite();
};

/** How to play, in one line. */
export const howToCross = () =>
  isHardcore()
    ? 'Tap or slide to cross. Double tap to place Pepper.'
    : placesByButtonOnly()
      ? 'Tap or slide to cross. Choose Pepper below to place her.'
      : 'Tap or slide to cross. Double tap to place Pepper.';

const BASICS = ['One Pepper in each row, column and color.', 'Two Peppers never touch, not even at a corner.'],
  RULE_MS = 5000;

let reciteT = 0;

/** The rules, one after the other, until she is found or something else has to be said. The one about touching is easily missed, so every other level starts with it. */
function recite() {
  const g = view.game,
    l = view.game.mode === 'j' && view.game.id % 2 ? [BASICS[1], BASICS[0]] : [...BASICS];
  if ((E.S.lvl < 3 && !E.S.intro) || (isHardcore() && !boardsCleared())) l.unshift(howToCross());
  const tip =
      isNextLevel() && early(LEARNING_LEVELS + 1)
        ? TIPS[view.game.id] ||
          Object.values(TOOLS)
            .filter(t => t[0] === view.game.id && t[1])
            .map(t => t[1])
        : null,
    slow = tip ? 8000 : RULE_MS;
  if (tip) l.splice(0, TIPS[view.game.id] ? 9 : 0, ...tip);
  if (isHardLevel() || isBigLevel()) {
    const what = isBigLevel() ? 'A big one' : 'A hard one';
    l.unshift(
      view.game.slot === 'j'
        ? `${what}. It pays ${isBigLevel() ? BIG_TREATS : HARD_TREATS} treats.`
        : `${what}. Take your time.`,
    );
  }
  if (view.game.slot === 'j' && people.on() && !early(LEARNING_LEVELS))
    l.splice(
      isHardLevel() || isBigLevel() ? 1 : l.length,
      0,
      `Without a slip it pays ${counted(E.worth(view.game.id), 'point')}.`,
    );
  {
    const t = RULES[view.game.mode].help && thanks(!!view.laying);
    if (t) l.unshift(t);
  }
  if (isFirstDaily() && E.S.set.clock !== false)
    l.unshift(
      people.api
        ? `New: this clock counts. A hint or a mistake adds ${inWords(HINT)}.`
        : 'New: a clock. No hurry, it only counts.',
    );
  const next = was => {
    if (view.game !== g || (was && (messageEl.textContent !== was || g.found || isOver()))) return;
    const t = l.shift();
    if (!t) return;
    say(t);
    clearTimeout(reciteT);
    reciteT = setTimeout(() => next(t), slow);
  };
  next();
}

/** Levels that are known to be hard, and the Big quilts. */
export const isHardLevel = () => view.game.mode === 'j' && E.isHard(view.game.id);
/** Levels on a board larger than usual. */
export const isBigLevel = () => view.game.mode === 'j' && E.isBig(view.game.id);

/** "3 still napping." */
export const howManyLeft = () => {
  const k = view.size - view.game.found;
  return !k ? 'That’s all of them.' : k === 1 ? 'One more nap spot.' : `${k} still napping.`;
};

const spoken = messageEl.parentNode.appendChild(Object.assign(document.createElement('p'), { className: 'vh one' }));

spoken.setAttribute('role', 'status');

let asideT = 0;

/** For ears only: what a glance at the board already tells. */
export const aside = t => {
  clearTimeout(asideT);
  asideT = setTimeout(() => {
    spoken.textContent = t;
  }, 90);
}; // in a frame of its own: setting type is the dearest thing a move does

/** Nothing of it is read any more. */
export const silenceAside = () => {
  clearTimeout(asideT);
  spoken.textContent = '';
};

/** The switch in Settings: a double tap and a hold place nobody, only the Pepper button does. */
export const placesByButtonOnly = () => E.S.set.only && !lesson.step;
