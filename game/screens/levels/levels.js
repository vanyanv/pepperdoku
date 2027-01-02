// All levels: fifty on a page, or fewer where the squares would get too small for a finger, and more than 15,000 of them.
import { formatNumber } from '../../lib/numbers.js';
import { clamp } from '../../lib/math.js';
import { E } from '../../state/game.js';
import { inkColor } from '../../ui/app-element.js';
import { VIEW, openScreen, goHome } from '../../ui/open-screen.js';
import { onEach } from '../../ui/buttons.js';
import { closeSheet, sheetRow, openSheet } from '../../ui/sheet.js';
import { feel } from '../../ui/touch-feel.js';
import { headAddress, poseAddress } from '../../parts/pepper-pictures.js';
import { toast } from '../../ui/toast.js';
import { roomOnScreen, pageButtons, turnPage, swipePages } from '../../ui/pages.js';
import { scaled } from '../../ui/text-size.js';
import { currentScreen } from '../../ui/current-screen.js';
import { onResize } from '../../ui/window-size.js';

const PAGE_INKS = ['leaf', 'cobalt', 'pink', 'tomato', 'marigold'],
  LEAST_SQUARE = 48, // pixels: what a finger hits
  WIDE_FROM = 480;

const levelCount = () => Math.max(E.total() || 200, E.S.lvl + 1);
/** How many levels a page has, and in how many columns. */
function pageShape() {
  const [width, height] = roomOnScreen(48 + scaled(12)),
    columns = width > 1.1 * height && width >= WIDE_FROM ? 10 : 5,
    perPage = [50, 40, 30, 20].find(n => ((height - 4) * columns) / n >= LEAST_SQUARE) || 15;
  return { columns, perPage };
}
let shownFrom = 0, // the first level on the page that is open
  shownShape = '';

/* ---------- one square ---------- */
const sizeClass = number => (number > 9999 ? 'xl' : number > 999 ? 'l' : '');
function square(level) {
  const { open, stars } = E.levelInfo(level),
    number = level + 1,
    size = sizeClass(number),
    isHard = E.isHard(level),
    isBig = E.isBig(level);
  if (level === E.S.lvl)
    return `<button class="cur ${size}${E.isHalfDone('j', level) ? ' half' : ''}" data-n="${level}" aria-label="Level ${number}, the next one${isHard ? ', hard' : isBig ? ', a big one' : ''}"><span>${number}</span><img src="${headAddress()}" alt=""></button>`;
  const isHalfDone = E.isHalfDone('j', level);
  if (open)
    return `<button class="done ${size}${isHalfDone ? ' half' : ''}" data-n="${level}" aria-label="Level ${number}, ${stars ? `${stars} of 3 hearts` : 'solved'}${isHalfDone ? ', half done again' : ''}"><span>${number}</span>${stars ? `<i class="h${stars}" aria-hidden="true"></i>` : ''}</button>`;
  const tag = isHard ? '<em aria-hidden="true">Hard</em>' : isBig ? '<em aria-hidden="true">Big</em>' : '';
  return `<button class="far ${size}" aria-disabled="true" data-n="${level}" aria-label="Level ${number}, not open yet${isHard ? ', hard' : ''}"><span>${number}</span>${tag}</button>`;
}
/** Pepper asleep in the rows that are still closed. */
function sleepingPepper(from, to, columns, perPage) {
  if (to <= E.S.lvl) return '';
  const solvedRows = Math.max(0, Math.floor((Math.min(to, E.S.lvl) - from) / columns));
  return `<img class="nap" src="${poseAddress('curl')}" alt="" style="--at:${((solvedRows * columns) / perPage + 1) * 50}%">`;
}

/* ---------- not perfect yet ---------- */
/** The solved levels that don't have all three hearts. */
const notPerfect = () =>
  Array.from({ length: E.S.lvl }, (_, level) => level).filter(level => E.levelInfo(level).stars < 3);
/** Shows the next of them after this level, and after the last one the first again. */
function showNotPerfect(after) {
  const levels = notPerfect(),
    next = levels.find(level => level > after) ?? levels[0];
  openScreen('levels', next, next);
}

/* ---------- the page ---------- */
function note() {
  const solved = formatNumber(E.S.lvl),
    picture = E.PICS.find(([level]) => level > E.S.lvl);
  if (picture) return `${solved} solved. Level ${formatNumber(picture[0])} comes with a picture.`;
  const perfect = Object.values(E.S.stars).filter(stars => stars > 2).length;
  return `${solved} solved${perfect ? `, ${formatNumber(perfect)} without a mistake` : ''}. ${formatNumber(levelCount())} in all.`;
}
function play(level) {
  if (level > E.S.lvl) {
    feel('error');
    toast(`Solve level ${formatNumber(E.S.lvl + 1)} first, then they open one by one.`);
    return;
  }
  feel('light', 1);
  E.play(level);
}
/** Stands on this level, for somebody who looked for it. */
function pointAt(screen, level) {
  const found = screen.querySelector(`[data-n="${level}"]`);
  found?.classList.add('here');
  found?.focus({ preventScroll: true });
}

/** at: any level on the page to show, or nothing for the next one to play. here: a level to stand on. */
VIEW.levels = (at = E.S.lvl, here) => {
  const { columns, perPage } = pageShape(),
    last = Math.ceil(levelCount() / perPage) - 1,
    current = Math.floor(E.S.lvl / perPage),
    page = clamp(Math.floor(at / perPage), 0, last),
    from = page * perPage,
    to = Math.min(levelCount(), from + perPage),
    color = inkColor(PAGE_INKS[page % PAGE_INKS.length]),
    openPage = number => openScreen('levels', number * perPage);
  shownFrom = from;
  shownShape = `${columns} ${perPage}`;
  const left = notPerfect().length,
    squares = Array.from({ length: to - from }, (_, i) => square(from + i)).join('');
  return {
    ink: 'k',
    title: 'Levels',
    note: note(),
    start: () => goHome(0),
    body: `<div class="pg-box"><div class="lv-top${left ? ' three' : ''}" style="--c:${color}"><b class="${sizeClass(to)}">${formatNumber(from + 1)}<span> to ${formatNumber(to)}</span></b>${left ? `<button class="btn small" data-left>Not perfect: ${formatNumber(left)}</button>` : ''}<button class="btn small" data-find>${left ? 'Find' : 'Find a level'}</button></div><div class="pg"><div class="nums" style="--c:${color};--n:${columns};--r:${perPage / columns}">${sleepingPepper(from, to, columns, perPage)}${squares}</div></div></div>`,
    acts: pageButtons(
      page,
      last + 1,
      openPage,
      page === current
        ? [`Play level ${formatNumber(E.S.lvl + 1)}`, () => E.play(), 'go']
        : ['My level', () => turnPage(() => openScreen('levels'), page > current ? -1 : 1)],
    ),
    wire: screen => {
      screen.querySelector('.nums').onclick = e => {
        const button = e.target.closest('[data-n]');
        if (button) play(+button.dataset.n);
      };
      screen.querySelector('[data-find]').onclick = () => {
        feel('light', 1);
        askForLevel();
      };
      onEach(screen, '[data-left]', () => {
        feel('light', 1);
        showNotPerfect(here ?? from - 1);
      });
      swipePages(screen, page, last + 1, openPage);
      if (here != null) pointAt(screen, here);
      if (!E.total())
        E.ready().then(ok => {
          if (ok && currentScreen === screen && shownFrom === from) openScreen('levels', at);
        });
    },
  };
};
onResize(() => {
  if (currentScreen.id !== 'levels') return;
  const { columns, perPage } = pageShape();
  if (shownShape !== `${columns} ${perPage}`) openScreen('levels', shownFrom);
});

/** A sheet to type a level's number in. */
function askForLevel() {
  const panel = openSheet(
      `<h2>Which level?</h2><form class="ask1"><label><span class="vh">Level number</span><input inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off" enterkeyhint="go" placeholder="${E.S.lvl + 1}"></label></form>${sheetRow('n', 'Never mind')}${sheetRow('y', 'Show me', '', 'go')}`,
      { n: closeSheet, y: () => show() },
    ),
    input = panel.querySelector('input');
  const show = () => {
    const number = parseInt(input.value.replace(/\D/g, ''), 10) || E.S.lvl + 1,
      level = Math.max(0, Math.min(levelCount(), number) - 1);
    closeSheet();
    openScreen('levels', level, level);
  };
  panel.querySelector('form').onsubmit = e => {
    e.preventDefault();
    show();
  };
  input.focus({ preventScroll: true });
}
