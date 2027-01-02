// A wrong guess: the reason, what it cost, and in a race how long she sits in the yarn.
import { counted } from '../lib/numbers.js';
import { RULES, stuckFor, tagOf } from '../rules/modes.js';
import { audio } from '../sound/game-sounds.js';
import { E } from '../state/game.js';
import { feel } from '../ui/touch-feel.js';
import { poseAddress } from '../parts/pepper-pictures.js';
import { boardAnswer, explain, explainsSquare, light, plain } from './board-highlight.js';
import { playScreen, stampEl } from './board-markup.js';
import { loadEarly, movePepper } from './board-pepper.js';
import { duel } from './board-slots.js';
import { nameOf } from './board-squares.js';
import { isDuel, isOver, view } from './board-state.js';
import { showCost, showFound, showLives, showTools } from './board-status.js';
import { letGo } from './board-touch.js';
import { aside, say } from './board-words.js';

let stuckT = 0;

/** She is free again. */
export const unstick = () => {
  clearTimeout(stuckT);
  if (!playScreen.classList.contains('stuck')) return;
  playScreen.classList.remove('stuck');
  stampEl.hidden = true;
  plain();
};

/** After a wrong guess in a race: how long she still sits in the yarn. */
function stick() {
  const s = Math.ceil(E.stuck() / 1000);
  if (!s || isOver()) {
    unstick();
    if (!isOver()) duel.word();
    return;
  }
  playScreen.classList.add('stuck');
  stampEl.textContent = `Stuck: ${s}`;
  stampEl.hidden = false;
  stuckT = setTimeout(stick, (E.stuck() % 1000) + 5);
}

/** A wrong guess on square i. */
export function showSlip(i) {
  if (!view.game) return;
  view.slipped = true;
  letGo();
  let w = view.game.why || E.why(i);
  if (isDuel() && w.rule === 'full') w = { rule: 'none', at: -1, cells: [] }; // no help in a race
  const full = w.rule === 'full',
    on = new Set(w.cells),
    out = new Set(full ? w.out : []);
  light(k =>
    k === i
      ? ' bad'
      : k === w.at
        ? ' at'
        : !on.size || on.has(k)
          ? out.has(k) && !view.game.st[k]
            ? ' out'
            : ''
          : ' dim',
  );
  explain(i);
  const g = view.game,
    left = g.treats;
  setTimeout(() => {
    if (!explainsSquare(i) || view.game !== g) return;
    if (full) boardAnswer.frame(view.size, w.cells);
    boardAnswer.cost(
      view.size,
      i,
      tagOf(g.mode, left, stuckFor(E.slips(), g.t)),
      RULES[g.mode].lives > 1,
      w.at < 0 ? w.cells : [w.at],
      w.cells,
      view.place.w,
    );
  }, 16); // the squares and the words first, the tag one frame later: see hint-on-board.js
  view.cells[i].setAttribute('aria-label', nameOf(i));
  if (isDuel()) {
    stick();
    movePepper('duck');
    feel('error');
    audio.play('wrong');
    return;
  }
  showLives(true);
  showTools();
  showFound();
  movePepper('duck');
  say(view.game.said, true, 'wrong');
  showCost();
  aside(RULES[view.game.mode].lives < 2 ? '' : `${counted(view.game.treats, 'life', 'lives')} left.`);
  feel('error');
  audio.play('wrong');
  setTimeout(() => audio.play('treat'), 160);
  if (view.game.treats <= 1) loadEarly(poseAddress('yarn'));
}
