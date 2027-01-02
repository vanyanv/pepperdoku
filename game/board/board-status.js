// What stands around the board: its name, the clock, the lives, how many are found, which tool is on, and what help is left.
import { dayInWords, formatClock } from '../lib/dates.js';
import { $ } from '../lib/dom.js';
import { counted, formatNumber } from '../lib/numbers.js';
import { RULES } from '../rules/modes.js';
import { audio } from '../sound/game-sounds.js';
import { people } from '../state/account/account.js';
import { TOOLS, early } from '../state/first-steps.js';
import { E } from '../state/game.js';
import { LEARNING_LEVELS } from '../state/help.js';
import { HEART } from '../ui/icons.js';
import { calm } from '../ui/display-mode.js';
import { foundEl, livesEl, nameEl, playScreen, timeEl, toolButtons } from './board-markup.js';
import { duel, lesson, risk } from './board-slots.js';
import { isDuel, isHardcore, isOver, isRush, view } from './board-state.js';
import { boardsCleared, isFirstDaily, isNextLevel } from './board-words.js';

/** What the board is called. */
export const title = () =>
  isRush()
    ? `${E.R?.n || 0} done`
    : {
        j: () => `Level ${formatNumber(view.game.id + 1)}`,
        d: () => 'Daily',
        l: () => dayInWords(view.game.id, { month: 'short', day: 'numeric' }), // the long name doesn't fit beside the clock
        e: () => `${view.size} by ${view.size}`,
        v: () => duel.title || `Round ${view.game.id}`,
        h: () => `Board ${boardsCleared() + 1}`,
      }[view.game.mode]?.() || 'PepperDoku';

let nameNow = '';

/** On a narrow phone a long number stands alone: "9,000" instead of "Level 9,0…". */
export const showTitle = () => {
  const t = title();
  if (t === nameNow) return;
  nameNow = t;
  const m = /^(\D+)([\d,]{5,})$/.exec(t);
  nameEl.innerHTML = m ? `<span>${m[1]}</span>${m[2]}` : t;
  nameEl.classList.toggle('far', !!m);
};

/** Is the clock hidden, because the player wants none or doesn't know it yet? */
export const noClock = () => (E.S.set.clock === false && !isRush()) || (isNextLevel() && early(TOOLS.clock[0]));

/** A new player's first levels show only what somebody needs by then: no clock, no Maybe, no Find Pepper, and a way to read the rules. That is there on the first daily, too. */
export function hideWhatComesLater() {
  const j = isNextLevel(),
    t = !!E.teaching && E.G === view.game;
  playScreen.classList.toggle('taught', t);
  $('#ask').hidden = !isFirstDaily() && (!j || t || !early(TOOLS.clock[0]));
  nameEl.classList.toggle('asks', !$('#ask').hidden);
  lesson.hideButton();
  toolButtons[1].hidden = j && early(TOOLS.maybe[0]);
  playScreen.classList.toggle('nofind', j && early(TOOLS.find[0]));
}

/** "6 of 7": the number is a poster's, the rest stands beside it. */
export const showCount = () => {
  const [a, b] = foundEl.children,
    k = String(view.game.found),
    of = ` of ${view.size}`;
  if (a.textContent !== k) {
    a.textContent = k;
    foundEl.classList.toggle('two', k > 9);
  }
  if (b.textContent !== of) b.textContent = of;
};

/** How many are found. The number turns bright while nothing went wrong, and the music grows with it. */
export const showFound = () => {
  showCount();
  foundEl.classList.toggle('clean', !isRush() && view.game.found > 0 && !E.slipped());
  audio.setParts?.(isRush() ? 1 : view.game.found / view.size);
};

let livesNow = '';

/** The hearts. hit: one was just lost, and breaks. */
export function showLives(hit) {
  if (isDuel()) return;
  const all = RULES[view.game.mode].lives,
    k = Math.max(0, view.game.treats),
    key = `${all}${k}`;
  if (key === livesNow && !hit) return;
  livesNow = key;
  livesEl.innerHTML = Array.from({ length: all }, (_, i) =>
    HEART.replace('<svg', `<svg class="${i < k ? '' : 'gone'}${hit && i === k ? ' hit' : ''}"`),
  ).join('');
  livesEl.setAttribute('aria-label', `${counted(k, 'life', 'lives')} left`);
}

/** What the hearts mean, for whoever taps them. */
export const livesInWords = () => {
  const { treats, mode } = view.game;
  return `${counted(Math.max(0, treats), 'life', 'lives')} left. ${RULES[mode].atZero}`;
};

/** Picks what a tap does: 'cross', 'maybe' or 'pepper'. */
export const setTool = m => {
  view.tool = m;
  for (const b of toolButtons) {
    const on = String(b.dataset.m === m);
    if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on);
  }
};

/** The tool stays with the board, so it is still in hand after a visit to Home. */
export const keepTool = () => {
  if (view.game && view.game === E.G) {
    view.game.tool = view.tool;
    E.save();
  }
};

/** The Undo button. */
export const undoButton = $('#undo');
/** Hint and Find Pepper, each with its button, its number (c), its price (s) and what was last written there (was). */
export const helpers = [
  ['hints', $('#hint'), 'Hint'],
  ['finds', $('#find'), 'Find Pepper'],
].map(([k, b, t]) => ({ k, b, t, c: b.querySelector('b'), s: b.querySelector('small'), was: '' }));

/** What the buttons under the board say: how much help is left, and what it costs. */
export function showTools() {
  if (!view.game) return;
  undoButton.setAttribute('aria-disabled', !E.canUndo);
  for (const h of helpers) {
    const gone = !RULES[view.game.mode].help,
      c = gone ? 0 : E.left(h.k),
      learn = E.learning && h.k === 'hints',
      p = c && !(isNextLevel() && early(LEARNING_LEVELS)) ? E.price(h.k) : null,
      key = `${gone}${learn}${c}${p?.short}`;
    if (key === h.was) continue;
    h.was = key;
    h.b.hidden = gone;
    h.c.textContent = learn ? '' : c;
    h.s.textContent = p?.short || '';
    h.s.hidden = !p;
    h.b.setAttribute('aria-disabled', !c);
    h.b.setAttribute('aria-label', `${h.t}${learn ? '' : `, ${c} left`}${p ? `, ${p.long}` : ''}`);
  }
}

let timeNow = '';
const clockText = timeEl.appendChild(document.createTextNode(''));

/** Puts a time on the clock. */
export const setClock = t => {
  if (t.length !== timeNow.length) timeEl.style.setProperty('--long', t.length);
  timeNow = t;
  if (clockText.nodeValue !== t) clockText.nodeValue = t;
};

/** The time of a rush is over. The next second would bring the clock back if it still ran. */
export const stopClockAtZero = () => {
  clockText.nodeValue = '0:00';
};

/** The clock as it is now. force: also when it says the same as before. */
export function showTime(force) {
  if (!view.game) return;
  const s = isRush() ? Math.ceil(E.timeLeft() / 1000) : 0,
    t = formatClock(isRush() ? s * 1000 : E.elapsed() + (isHardcore() ? risk.sum : E.added()));
  if (t === timeNow && !force) return;
  setClock(t);
  if (!isRush() || isOver()) return;
  timeEl.classList.toggle('hurry', s <= 10);
  if (s <= 10 && s > 0) {
    audio.play('tap', { step: 20 - s });
    if (!calm.matches)
      timeEl.animate([{ transform: 'scale(1.22)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
  }
}

/** Help and wrong guesses cost time here: on today's daily, the first time. */
export const costsTime = () => view.game.mode === 'd' && people.api && !E.S.daily[view.game.id];

/** Does leaving the board not stop its clock? The server adds the time away to a daily that counts, 5 minutes at most, and a hardcore board never stops. */
export const clockGoesOn = () => isHardcore() || (costsTime() && !people.young() && !E.S.late[view.game.id]);

/** What they cost goes on the clock at once, where everybody can see it. */
export const showCost = () => {
  if (!costsTime() || formatClock(E.elapsed() + E.added()) === timeNow) return;
  showTime(true);
  if (!calm.matches)
    timeEl.animate([{ transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
};
