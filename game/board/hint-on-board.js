// A hint on the board: the squares it is about, its words, and the two buttons that take the place of the tools.
import { $ } from '../lib/dom.js';
import { audio } from '../sound/game-sounds.js';
import { currentScreen } from '../ui/current-screen.js';
import { feel } from '../ui/touch-feel.js';
import { explains, forget, light, plain } from './board-highlight.js';
import { playScreen } from './board-markup.js';
import { isOver, squareName, view } from './board-state.js';
import { showCost } from './board-status.js';
import { aside, howManyLeft, say, saySoon } from './board-words.js';

const bars = [$('#hintbar'), $('#tools')];

/** The two buttons of a hint instead of the tools. what: what the first one does. */
export const showHintBar = (on, what) => {
  if (what) $('#doit').textContent = what;
  bars[0].classList.toggle('off', !on);
  bars[1].classList.toggle('off', on);
};

const squaresInWords = c => (c.length > 4 ? ` ${c.length} squares.` : c.map(i => ` ${squareName(i)}.`).join(''));

let hinting = false;

/** A hint ends with its board, without a word. */
export const dropHint = () => {
  if (!hinting) return;
  hinting = false;
  showHintBar(false);
};

/** Is a hint open? */
export const isHinting = () => hinting;

/** Shows the engine's hint, or with null puts it away. */
export function showHint(h) {
  if (!view.game) return;
  if (!h) {
    if (!hinting) return;
    hinting = false;
    plain();
    const had = bars[0].contains(document.activeElement);
    showHintBar(false);
    // not inside the tap: moving the focus makes the browser work out the whole board at once
    if (had)
      setTimeout(() => {
        if (
          !hinting &&
          currentScreen === playScreen &&
          !playScreen.inert &&
          (document.activeElement === document.body || bars[0].contains(document.activeElement))
        )
          $('#hint').focus({ preventScroll: true });
      }, 60);
    if (!isOver()) saySoon(howManyLeft());
    return;
  }
  if (explains()) forget(); // the hint is the next touch, whoever asked for it
  hinting = true;
  const t = new Set(h.cells),
    w = new Set(h.why);
  setTimeout(() => {
    if (hinting && view.game.hint === h)
      light(i =>
        t.has(i) ? ` tgt${h.kind === 'place' ? ' gp' : h.kind === 'mark' ? ' gx' : ''}` : w.has(i) ? '' : ' dim',
      );
  }, 16); // the words first, the squares one frame later: both at once are too much for one
  showCost();
  say(h.text, true);
  aside(squaresInWords(h.cells));
  showHintBar(
    true,
    h.kind === 'place'
      ? 'Place her'
      : h.kind === 'mark'
        ? h.cells.length > 1
          ? 'Cross them off'
          : 'Cross it off'
        : h.cells.length > 1
          ? 'Clear them'
          : 'Clear it',
  );
  setTimeout(() => {
    if (hinting) $('#doit').focus({ preventScroll: true });
  }, 60);
  audio.play('hint');
  feel('light');
}
