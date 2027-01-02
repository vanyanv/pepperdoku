// Which board is raced: the button with its picture on the page "Ready?", the shuffle, and the sheet with size, difficulty and style.
import { clamp } from '../../lib/math.js';
import { randomItem } from '../../lib/random.js';
import { $ } from '../../lib/dom.js';
import { DUEL_SIZES, DUEL_TIERS } from '../../rules/duel-timing.js';
import { E } from '../../state/game.js';
import { audio } from '../../sound/game-sounds.js';
import { onNight } from '../../ui/night-mode.js';
import { calm } from '../../ui/display-mode.js';
import { closeSheet, sheetRow, openSheet } from '../../ui/sheet.js';
import { feel } from '../../ui/touch-feel.js';
import { LOOKS } from '../../board/board-inks.js';
import { styles } from '../../board/style-sheet.js';
import { isOpen } from '../../parts/mode-pieces.js';
import { exampleBoard } from './board-pictures.js';
import { duelState } from './duel-state.js';
import { DIFFICULTY, boardInWords } from './duel-words.js';

const SMALLEST = DUEL_SIZES[0],
  LARGEST = DUEL_SIZES.at(-1);

/** What this player has chosen, as it is saved: { n: size, tier }. */
export function chosenBoard() {
  const choice = E.S.duel;
  if (!DUEL_SIZES.includes(choice.n)) choice.n = 8;
  if (!DUEL_TIERS.includes(choice.tier)) choice.tier = 3;
  return choice;
}
const chosenInWords = () => {
  const { n: size, tier } = chosenBoard();
  return boardInWords(size, tier);
};

/* ---------- the button on "Ready?" ---------- */
/** The board between the two Peppers, as a button. */
export const boardButton = () =>
  `<button class="pickb" aria-label="Change the board, now ${chosenInWords()}"><span>${exampleBoard(chosenBoard().n)}</span><b aria-live="polite">${chosenInWords()}</b></button>`;

const shown = new WeakMap(); // the picture each button has, so the same one is never put there again
/** Says that a button was made with the picture of the chosen board. */
export const hasChosenBoard = button => shown.set(button, exampleBoard(chosenBoard().n));

/** Shows the choice on the button. size and text: something else, while it shuffles. Gives the button, or null when it isn't there. */
export function showChoice(size = chosenBoard().n, text = chosenInWords()) {
  const button = $('#versus .pickb:not(.out,.fix)'),
    picture = exampleBoard(size);
  if (!button) return null;
  if (shown.get(button) !== picture) {
    shown.set(button, picture);
    button.firstChild.innerHTML = picture;
  }
  if (button.lastChild.textContent !== text) button.lastChild.textContent = text;
  button.setAttribute('aria-label', `Change the board, now ${chosenInWords()}`);
  return button;
}
const showChoiceIfOpen = () => {
  if (isOpen('versus') && !duelState.race) showChoice();
};
$('#sheet').addEventListener('click', showChoiceIfOpen); // also after another style, however that sheet was closed
onNight(showChoiceIfOpen);

/* ---------- any board ---------- */
const SHUFFLES = 4,
  SHUFFLE_MS = 95;
let shuffleTimer = 0;
/** The button shows what is chosen again, now. */
export function stopShuffle() {
  clearTimeout(shuffleTimer);
  showChoice();
}

/** The chosen board comes to rest. */
function land() {
  const button = showChoice();
  if (button) {
    feel('success');
    audio.play('tap', { step: 8 });
  }
  return button;
}

/** Any size, any difficulty, never what is there now. The board shuffles and lands, and Race is still theirs to press. */
export function surprise() {
  const choice = chosenBoard(),
    before = `${choice.n}${choice.tier}`;
  do {
    choice.n = randomItem(DUEL_SIZES);
    choice.tier = randomItem(DUEL_TIERS);
  } while (`${choice.n}${choice.tier}` === before);
  E.save();
  clearTimeout(shuffleTimer);
  if (calm.matches) {
    land();
    return;
  }
  const others = DUEL_SIZES.filter(size => size !== choice.n);
  let step = 0;
  const next = () => {
    if (step === SHUFFLES) {
      land()?.firstChild.animate(
        [{ transform: 'scale(.86) rotate(-7deg)' }, { transform: 'scale(1.08) rotate(3deg)' }, { transform: 'none' }],
        { duration: 260, easing: 'ease-out' },
      );
      return;
    }
    const button = showChoice(others[step++], '?');
    if (!button) return;
    feel('selection', 1);
    audio.play('tap', { step });
    button.firstChild.animate([{ transform: `rotate(${step % 2 ? 8 : -8}deg) scale(.94)` }, { transform: 'none' }], {
      duration: 90,
    });
    shuffleTimer = setTimeout(next, SHUFFLE_MS);
  };
  next();
}

/* ---------- the sheet ---------- */
const sizeRow = size =>
  `<div class="size" role="group" aria-label="How big"><button data-a="less" aria-label="Smaller"></button><b aria-live="polite">${size} by ${size}</b><button data-a="plus" aria-label="Bigger"></button></div>`;

const difficultyRow = chosen =>
  `<div class="seg" role="radiogroup" aria-label="How hard">${DUEL_TIERS.map(
    tier =>
      `<button role="radio" data-t="${tier}" aria-checked="${tier === chosen}" tabindex="${tier === chosen ? 0 : -1}">${DIFFICULTY[tier]}</button>`,
  ).join('')}</div>`;

/** The buttons for how hard: a tap picks one, and the arrow keys go round. */
function wireDifficulty(panel, choice) {
  const buttons = [...panel.querySelectorAll('[data-t]')];
  buttons.forEach((button, place) => {
    button.onclick = () => {
      buttons.forEach(other => {
        other.setAttribute('aria-checked', other === button);
        other.tabIndex = other === button ? 0 : -1;
      });
      choice.tier = +button.dataset.t;
      E.save();
      feel('selection', 1);
      button.focus({ preventScroll: true });
      showChoice();
    };
    button.onkeydown = event => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      buttons[(place + step + buttons.length) % buttons.length].click();
    };
  });
}

/** Two questions, and the board answers at once. */
export function openBoardSheet() {
  const choice = chosenBoard(),
    styleName = LOOKS.find(([id]) => id === E.S.set.look)?.[1] || 'Quilt';
  stopShuffle();
  openSheet(
    `<h2 class="ask2">The board</h2><div class="live">${exampleBoard(choice.n)}</div>${sizeRow(choice.n)}${difficultyRow(choice.tier)}${sheetRow('style', 'Style', styleName)}${sheetRow('ok', 'Done', '', 'quiet')}`,
    {
      less: () => changeSize(-1),
      plus: () => changeSize(1),
      style: () => styles(() => openBoardSheet()),
      ok: closeSheet,
    },
  );
  const panel = $('#panel');

  const markEnds = () => {
    panel.querySelector('[data-a=less]').setAttribute('aria-disabled', choice.n === SMALLEST);
    panel.querySelector('[data-a=plus]').setAttribute('aria-disabled', choice.n === LARGEST);
  };
  function changeSize(by) {
    const size = clamp(choice.n + by, SMALLEST, LARGEST);
    if (size === choice.n) return;
    choice.n = size;
    E.save();
    feel('selection', 1);
    panel.querySelector('.size b').textContent = `${size} by ${size}`;
    const live = panel.querySelector('.live');
    live.innerHTML = exampleBoard(size);
    if (!calm.matches)
      live.firstChild.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1.03)' }, { transform: 'none' }], {
        duration: 180,
        easing: 'ease-out',
      });
    markEnds();
    showChoice();
  }
  wireDifficulty(panel, choice);
  markEnds();
}
