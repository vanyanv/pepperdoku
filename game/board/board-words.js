// What Pepper says over the board, and what is said for ears only.
import { counted } from '../lib/numbers.js';
import { RULES } from '../rules/modes.js';
import { BIG_TREATS, HARD_TREATS } from '../rules/packs/treats.js';
import { people } from '../state/account/account.js';
import { LEARN, TIPS, TOOLS, early } from '../state/first-steps.js';
import { E } from '../state/game.js';
import { thanks } from '../parts/treat-row.js';
import { duelLine, messageEl } from './board-markup.js';
import { lesson } from './board-slots.js';
import { isDuel, isHardcore, isOver, view } from './board-state.js';

let sayT = 0;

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
}; // mark: 'wrong' or 'good', in front of the words

/** The same two frames later. Setting type is the dearest thing a move does, and what the finger asked for goes first. The last words win, whichever way they came. */
export const saySoon = (t, loud, mark) => {
  clearTimeout(sayT);
  sayT = setTimeout(() => say(t, loud, mark), 16);
};

export const boardsCleared = () => +view.game.id.split('.')[1]; // hardcore: how many boards of the run are cleared

/** A new player's first levels show only what somebody needs by then: no clock, no Maybe, no Find Pepper, and a way to read the rules. */
export const isNextLevel = () => view.game?.mode === 'j' && view.game.id === E.S.lvl;

/** The first words on a board. */
export const greet = () => {
  if (view.tool === 'pepper')
    say(isHardcore() ? 'Pepper is still on. A tap picks her square.' : 'Pepper is still on. A tap places her.');
  else if (E.R?.n || view.game.found) say(E.R?.n ? 'Next one. Go!' : howManyLeft());
  else recite();
};

/** The rules, one after the other, until she is found or something else has to be said. The one about touching is easily missed, so every other level starts with it. */
export const howToCross = () =>
  isHardcore()
    ? 'Tap or slide to cross. Double tap to place Pepper.'
    : placesByButtonOnly()
      ? 'Tap or slide to cross. Choose Pepper below to place her.'
      : 'Tap or slide to cross. Double tap to place Pepper.';

const BASICS = ['One Pepper in each row, column and color.', 'Two Peppers never touch, not even at a corner.'],
  RULE_MS = 5000;

let reciteT = 0;

function recite() {
  const g = view.game,
    l = view.game.mode === 'j' && view.game.id % 2 ? [BASICS[1], BASICS[0]] : [...BASICS];
  if ((E.S.lvl < 3 && !E.S.intro) || (isHardcore() && !boardsCleared())) l.unshift(howToCross());
  const tip =
      isNextLevel() && early(LEARN + 1)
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
  if (view.game.slot === 'j' && people.on())
    l.splice(
      isHardLevel() || isBigLevel() ? 1 : l.length,
      0,
      `Without a slip it pays ${counted(E.worth(view.game.id), 'point')}.`,
    );
  {
    const t = RULES[view.game.mode].help && thanks();
    if (t) l.unshift(t);
  }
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

export const isHardLevel = () => view.game.mode === 'j' && E.isHard(view.game.id);

export const isBigLevel = () => view.game.mode === 'j' && E.isBig(view.game.id);

export const howManyLeft = () => {
  const k = view.size - view.game.found;
  return !k ? 'That’s all of them.' : k === 1 ? 'One more nap spot.' : `${k} still napping.`;
};

const spoken = messageEl.parentNode.appendChild(Object.assign(document.createElement('p'), { className: 'vh one' }));

spoken.setAttribute('role', 'status');

/** For ears only: what a glance at the board already tells. */
let asideT = 0;

export const aside = t => {
  clearTimeout(asideT);
  asideT = setTimeout(() => {
    spoken.textContent = t;
  }, 90);
}; // in a frame of its own: setting type is the dearest thing a move does

export const silenceAside = () => {
  clearTimeout(asideT);
  spoken.textContent = '';
};

export const placesByButtonOnly = () => E.S.set.only && !lesson.step; // the switch: a double tap and a hold place nobody
