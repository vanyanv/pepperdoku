// All levels: fifty on a page, or fewer where the squares would get too small for a finger, and more than 15,000 of them.
import { formatNumber } from '../../lib/numbers.js';
import { clamp } from '../../lib/math.js';
import { E } from '../../state/game.js';
import * as ui from '../../ui/screens.js';
const { INK, VIEW, closeSheet, feel, go, headOf, home, poseOf, row, sheet, toast } = ui;

const PAGE_INKS = ['leaf', 'cobalt', 'pink', 'tomato', 'marigold'],
  LEAST_SQUARE = 48, // pixels: what a finger hits
  WIDE_FROM = 480;

const levelCount = () => Math.max(E.total() || 200, E.S.lvl + 1);
/** How many levels a page has, and in how many columns. */
function pageShape() {
  const [width, height] = ui.area(48 + ui.large(12)),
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
    return `<button class="cur ${size}" data-n="${level}" aria-label="Level ${number}, the next one${isHard ? ', hard' : isBig ? ', a big one' : ''}"><span>${number}</span><img src="${headOf()}" alt=""></button>`;
  if (open)
    return `<button class="done ${size}" data-n="${level}" aria-label="Level ${number}, ${stars ? `${stars} of 3 hearts` : 'solved'}"><span>${number}</span>${stars ? `<i class="h${stars}" aria-hidden="true"></i>` : ''}</button>`;
  const tag = isHard ? '<em aria-hidden="true">Hard</em>' : isBig ? '<em aria-hidden="true">Big</em>' : '';
  return `<button class="far ${size}" aria-disabled="true" data-n="${level}" aria-label="Level ${number}, not open yet${isHard ? ', hard' : ''}"><span>${number}</span>${tag}</button>`;
}
/** Pepper asleep in the rows that are still closed. */
function sleepingPepper(from, to, columns, perPage) {
  if (to <= E.S.lvl) return '';
  const solvedRows = Math.max(0, Math.floor((Math.min(to, E.S.lvl) - from) / columns));
  return `<img class="nap" src="${poseOf('curl')}" alt="" style="--at:${((solvedRows * columns) / perPage + 1) * 50}%">`;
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
    color = INK(PAGE_INKS[page % PAGE_INKS.length]),
    openPage = number => go('levels', number * perPage);
  shownFrom = from;
  shownShape = `${columns} ${perPage}`;
  const squares = Array.from({ length: to - from }, (_, i) => square(from + i)).join('');
  return {
    ink: 'k',
    title: 'Levels',
    note: note(),
    back: () => home(0),
    body: `<div class="pg-box"><div class="lv-top" style="--c:${color}"><b>${formatNumber(from + 1)} to ${formatNumber(to)}</b><button class="btn small" data-find>Find a level</button></div><div class="pg"><div class="nums" style="--c:${color};--n:${columns};--r:${perPage / columns}">${sleepingPepper(from, to, columns, perPage)}${squares}</div></div></div>`,
    acts: ui.arrows(
      page,
      last + 1,
      openPage,
      page === current
        ? [`Play level ${formatNumber(E.S.lvl + 1)}`, () => E.play(), 'go']
        : ['My level', () => ui.turnTo(() => go('levels'), page > current ? -1 : 1)],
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
      ui.leaf(screen, page, last + 1, openPage);
      if (here != null) pointAt(screen, here);
      if (!E.total())
        E.ready().then(ok => {
          if (ok && ui.cur === screen && shownFrom === from) go('levels', at);
        });
    },
  };
};
ui.onResize(() => {
  if (ui.cur.id !== 'levels') return;
  const { columns, perPage } = pageShape();
  if (shownShape !== `${columns} ${perPage}`) go('levels', shownFrom);
});

/** A sheet to type a level's number in. */
function askForLevel() {
  const panel = sheet(
      `<h2>Which level?</h2><form class="ask1"><label><span class="vh">Level number</span><input inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off" enterkeyhint="go" placeholder="${E.S.lvl + 1}"></label></form>${row('n', 'Never mind')}${row('y', 'Show me', '', 'go')}`,
      { n: closeSheet, y: () => show() },
    ),
    input = panel.querySelector('input');
  const show = () => {
    const number = parseInt(input.value.replace(/\D/g, ''), 10) || E.S.lvl + 1,
      level = Math.max(0, Math.min(levelCount(), number) - 1);
    closeSheet();
    go('levels', level, level);
  };
  panel.querySelector('form').onsubmit = e => {
    e.preventDefault();
    show();
  };
  input.focus({ preventScroll: true });
}
