// The first board teaches itself, one rule at a time, each with its reason, and most of them by doing.
//   1 the color with one square: she must be there   2 her row: the player crosses it off   3 her column   4 nobody touches her   5 the next color with one free square
// After that the player goes on alone, and Pepper only points when nothing happens for a while or a guess is wrong. A wrong guess costs nothing here.
import { $ } from '../../lib/dom.js';
import { audio } from '../../sound/game-sounds.js';
import { E } from '../../state/game.js';
import { feel } from '../../ui/touch-feel.js';
import { currentScreen } from '../../ui/current-screen.js';
import { calm } from '../../ui/display-mode.js';
import { light, plain, plainLater } from '../../board/board-highlight.js';
import { playScreen } from '../../board/board-markup.js';
import { isHomeSquare } from '../../board/board-moves.js';
import { movePepper } from '../../board/board-pepper.js';
import { lesson } from '../../board/board-slots.js';
import { columnAt, firstFound, isOver, rowAt, squaresWhere, view } from '../../board/board-state.js';
import { letGo } from '../../board/board-touch.js';
import { howManyLeft, say } from '../../board/board-words.js';

/** No lesson on this board any more, and nobody points at anything later. */
export const stopLesson = () => {
  clearTimeout(idleHint);
  lesson.step = 0;
};

let next = null,
  idleHint = 0;

const leadEl = $('#lead'),
  leadB = $('#lead1');

const isBeside = (i, k) => i !== k && Math.abs(rowAt(k) - rowAt(i)) < 2 && Math.abs(columnAt(k) - columnAt(i)) < 2;

/** The one button of the lesson, instead of the tools. Without words it is gone. soft: it is a way out, not the next step. */
function showButton(t, fn, soft) {
  next = t ? fn : null;
  leadEl.classList.toggle('off', !t);
  if (t) {
    leadB.textContent = t;
    leadB.classList.toggle('soft', !!soft);
  }
}

leadB.addEventListener('click', e => {
  if (e.detail && performance.now() - view.touchedAt < 250) return;
  const f = next;
  if (f) {
    feel('light', 1);
    f();
  }
});

/** Lights these squares and fades the rest. mark: the one to press. */
const showOnly = (on, mark = -1) => {
  const s = new Set(on);
  light(k => (k === mark ? ' want one' : s.has(k) ? '' : ' dim'));
};

const crossAll = list => {
  const l = list.filter(k => !view.game.st[k]);
  if (l.length) E.stroke(() => l.forEach(k => E.cross(k)));
};

const oneFree = () => {
  const l = E.lesson();
  return l?.kind === 'place' ? l : null;
};

/** Her row in the second step: what isn't crossed off yet calls for it. */
const showHerRow = () => {
  const row = rowAt(firstFound());
  light(j => (rowAt(j) !== row ? ' dim' : view.game.st[j] ? '' : ' want'));
};

/** The player crosses off her row: the next step comes once it is full. */
export function followStroke() {
  const row = rowAt(firstFound());
  if (squaresWhere(j => rowAt(j) === row && !view.game.st[j]).length) return showHerRow();
  letGo();
  setTimeout(() => {
    if (lesson.step === 2) coach(3);
  }, 450);
}

/** Goes to step k. */
export function coach(k) {
  clearTimeout(idleHint);
  lesson.step = k;
  showButton('');
  const p = firstFound();
  if (k === 1) {
    const i = squaresWhere(k => view.patches.filter(q => q === view.patches[k]).length === 1)[0];
    lesson.aim = i ?? squaresWhere(isHomeSquare)[0];
    showOnly([lesson.aim], lesson.aim);
    say('Every color hides one Pepper. This color has one square: tap it twice.', true);
    showButton(
      'I know how to play',
      () => {
        lesson.step = 0;
        lesson.aim = -1;
        showButton('');
        plain();
        playScreen.classList.remove('taught');
        say(howManyLeft());
      },
      true,
    );
  } else if (k === 2) {
    lesson.aim = -1;
    const r = squaresWhere(j => rowAt(j) === rowAt(p));
    if (!r.some(j => !view.game.st[j])) return coach(3);
    showHerRow();
    say('Found her! Only one in each row. Slide across the others to cross them off.', true);
  } else if (k === 3) {
    crossAll(squaresWhere(j => columnAt(j) === columnAt(p) && j !== p));
    showOnly(squaresWhere(j => columnAt(j) === columnAt(p)));
    say('Only one in each column, too. So these are out.', true);
    showButton('Next', () => coach(4));
  } else if (k === 4) {
    crossAll(squaresWhere(j => isBeside(p, j)));
    showOnly(squaresWhere(j => j === p || isBeside(p, j)));
    say('And two Peppers never touch, not even at a corner.', true);
    showButton('Next', () => coach(5));
  } else if (k === 5) {
    const s = oneFree();
    if (!s) return alone();
    lesson.aim = s.cells[0];
    showOnly(squaresWhere(j => view.patches[j] === view.patches[lesson.aim]));
    say('Look: this color has only one free square left. Tap it twice!', true);
  }
}

/** From here on the player looks for the next one. */
export function alone(again) {
  lesson.step = 0;
  lesson.aim = -1;
  showButton('');
  plain();
  if (view.game.found === 1) {
    const p = firstFound();
    crossAll(
      squaresWhere(
        j =>
          j !== p &&
          (rowAt(j) === rowAt(p) ||
            columnAt(j) === columnAt(p) ||
            view.patches[j] === view.patches[p] ||
            isBeside(p, j)),
      ),
    );
  }
  const k = view.size - view.game.found;
  if (!k) return;
  if (again) say(k === 1 ? 'One more! Where is it?' : `${k} to go. Which color has one free square now?`, true);
  else say('Your turn! Which color has only one free square?', true);
  nudge(9000);
}

/** Points at the color, not at the square. */
function nudge(ms) {
  clearTimeout(idleHint);
  const g = view.game;
  idleHint = setTimeout(() => {
    if (view.game !== g || isOver() || !E.teaching || lesson.step || currentScreen !== playScreen) return;
    const s = oneFree();
    if (!s) return;
    const q = view.patches[s.cells[0]],
      free = squaresWhere(j => view.patches[j] === q && !view.game.st[j]);
    showOnly(free.length > 1 ? s.why : squaresWhere(j => view.patches[j] === q));
    say('Look here. Only one square is still free, so she’s in it. Tap it twice.', true);
  }, ms);
}

/** A tap that isn't what the lesson is about: the square to press jumps, so nobody thinks the game is stuck. */
function notThat() {
  feel('light', 1);
  const t = lesson.aim >= 0 ? [lesson.aim] : squaresWhere(j => view.cells[j].className.includes('want'));
  if (lesson.step > 2 && next)
    return void (
      calm.matches ||
      leadB.animate([{ transform: 'none' }, { transform: 'scale(1.08)' }, { transform: 'none' }], { duration: 260 })
    );
  if (lesson.step === 1) say('Not that one. Tap the bright square, twice.', true);
  if (lesson.step === 2) say('Slide across the bright squares in her row.', true);
  if (lesson.step === 5) say('Not that one. Tap the free square in the bright color, twice.', true);
  if (!calm.matches)
    for (const j of t)
      view.cells[j].animate(
        [
          { transform: 'none' },
          { transform: 'scale(1.16) rotate(-4deg)' },
          { transform: 'scale(1.16) rotate(4deg)' },
          { transform: 'none' },
        ],
        { duration: 320 },
      );
}

/** A wrong guess on the first board: why not, and no life lost. */
function whyNot(i) {
  const c = E.clash(i);
  say(c.text || 'Not here. Look for a color with only one free square.', true);
  feel('error');
  audio.play('untap');
  movePepper('duck');
  if (c.at >= 0) light(k => (k === i ? ' bad' : k === c.at ? ' at' : ' dim'));
  plainLater(2600);
  nudge(3200);
}

Object.assign(lesson, { notThat, whyNot, hideButton: () => showButton('') });
