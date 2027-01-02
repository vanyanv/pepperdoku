// What stands around the board: its name, the clock, the lives, how many are found, which tool is on, and what help is left.
import { dayInWords, formatClock } from '../lib/dates.js';
import { $ } from '../lib/dom.js';
import { formatNumber, plural } from '../lib/numbers.js';
import { RULES } from '../rules/modes.js';
import { audio } from '../sound/game-sounds.js';
import { people } from '../state/account/account.js';
import { LEARN, TOOLS, early } from '../state/first-steps.js';
import { E } from '../state/game.js';
import * as ui from '../ui/screens.js';
import { foundEl, livesEl, nameEl, playScreen, timeEl, toolButtons } from './board-markup.js';
import { duel, lesson, risk } from './board-slots.js';
import { isDuel, isHardcore, isOver, isRush, view } from './board-state.js';
import { boardsCleared, isNextLevel } from './board-words.js';

export const title = () =>
  isRush()
    ? `${E.R?.n || 0} done`
    : {
        j: () => `Level ${formatNumber(view.game.id + 1)}`,
        d: () => 'Daily',
        l: () => dayInWords(view.game.id),
        e: () => (view.size > 9 ? `${view.size} by ${view.size}` : `${view.size} by ${view.size}`),
        v: () => duel.title || `Round ${view.game.id}`,
        h: () => `Board ${boardsCleared() + 1}`,
      }[view.game.mode]?.() || 'PepperDoku';

/** On a narrow phone a long number stands alone: "9,000" instead of "Level 9,0…". */
let nameNow = '';

export const showTitle = () => {
  const t = title();
  if (t === nameNow) return;
  nameNow = t;
  const m = /^(\D+)([\d,]{5,})$/.exec(t);
  nameEl.innerHTML = m ? `<span>${m[1]}</span>${m[2]}` : t;
  nameEl.classList.toggle('far', !!m);
};

export const noClock = () => (E.S.set.clock === false && !isRush()) || (isNextLevel() && early(TOOLS.clock[0]));

export function hideWhatComesLater() {
  const j = isNextLevel(),
    t = !!E.teaching && E.G === view.game;
  playScreen.classList.toggle('taught', t);
  $('#ask').hidden = !j || t || !early(TOOLS.clock[0]);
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

export const showFound = () => {
  showCount();
  foundEl.classList.toggle('clean', !isRush() && view.game.found > 0 && !E.slipped());
  audio.setParts?.(isRush() ? 1 : view.game.found / view.size);
};

let livesNow = '';

export function showLives(hit) {
  if (isDuel()) return;
  const all = RULES[view.game.mode].lives,
    k = Math.max(0, view.game.treats),
    key = `${all}${k}`;
  if (key === livesNow && !hit) return;
  livesNow = key;
  livesEl.innerHTML = Array.from({ length: all }, (_, i) =>
    ui.HEART.replace('<svg', `<svg class="${i < k ? '' : 'gone'}${hit && i === k ? ' hit' : ''}"`),
  ).join('');
  livesEl.setAttribute('aria-label', `${k} ${plural(k, 'life', 'lives')} left`);
}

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

export const undoButton = $('#undo'),
  helpers = [
    ['hints', $('#hint'), 'Hint'],
    ['finds', $('#find'), 'Find Pepper'],
  ].map(([k, b, t]) => ({ k, b, t, c: b.querySelector('b'), s: b.querySelector('small'), was: '' }));

export function showTools() {
  if (!view.game) return;
  undoButton.setAttribute('aria-disabled', !E.canUndo);
  for (const h of helpers) {
    const gone = !RULES[view.game.mode].help,
      c = gone ? 0 : E.left(h.k),
      learn = E.learning && h.k === 'hints',
      p = c && !(isNextLevel() && early(LEARN)) ? E.price(h.k) : null,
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

export const clockText = timeEl.appendChild(document.createTextNode(''));

export const setClock = t => {
  if (t.length !== timeNow.length) timeEl.style.setProperty('--long', t.length);
  timeNow = t;
  if (clockText.nodeValue !== t) clockText.nodeValue = t;
};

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
    if (!ui.calm.matches)
      timeEl.animate([{ transform: 'scale(1.22)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
  }
}

/** Help and wrong guesses cost time here: on today's daily, the first time. */
export const costsTime = () => view.game.mode === 'd' && people.api && !E.S.daily[view.game.id];

/** What they cost goes on the clock at once, where everybody can see it. */
export const showCost = () => {
  if (!costsTime() || formatClock(E.elapsed() + E.added()) === timeNow) return;
  showTime(true);
  if (!ui.calm.matches)
    timeEl.animate([{ transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
};
