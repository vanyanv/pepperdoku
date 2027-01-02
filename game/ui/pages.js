// Pages instead of a long list: what is on a screen fits it, and arrows or a finger lead to the next page.
import { app } from './app-element.js';
import { currentScreen } from './current-screen.js';
import { landscape } from './display-mode.js';
import { pageArrow } from './icons.js';
import { glideIn, onSwipe } from './swipe.js';
import { textSize } from './text-size.js';
import { feel } from './touch-feel.js';
import { onResize } from './window-size.js';

/* ---------- how much fits ---------- */
const edges = {}; // --sl, --st, --sb and --eb: what the phone's own edges take
function edge(name) {
  if (edges[name] == null) {
    const probe = document.createElement('i');
    probe.style.cssText = `position:absolute;height:var(--${name})`;
    app.append(probe);
    edges[name] = probe.offsetHeight;
    probe.remove();
  }
  return edges[name];
}
onResize(() => {
  for (const name in edges) delete edges[name];
});

// Heights and widths from the style sheets, in px: slab.css, acts.css
const NOTE = 40, // the part of a slab that grows with the text
  SLAB = 66,
  SLAB_AND_BUTTONS = 128,
  SLAB_AND_BUTTONS_LARGE = 134,
  SIDE_LEAST = 282, // the black side of a phone that lies on its side
  SIDE_MOST = 370;

/**
 * The room a screen has under what is on top of it, [width, height] in px, without asking the page.
 * top: how high that is. hasButtons: whether it has buttons
 */
export function roomOnScreen(top = 0, hasButtons = true) {
  const size = textSize(),
    width = app.clientWidth,
    height = app.clientHeight - edge('st');
  if (landscape.matches)
    return [
      width - Math.max(SIDE_LEAST, Math.min(innerWidth * 0.4, SIDE_MOST)) - edge('sl'),
      height - edge('eb') - top,
    ];
  const withButtons = size > 1.15 ? SLAB_AND_BUTTONS_LARGE : SLAB_AND_BUTTONS;
  return [width, height - edge('sb') - NOTE * size - (hasButtons ? withButtons : SLAB) - top];
}

/* ---------- turning ---------- */
/** Which button has the focus, so that its successor can have it: a number in the row of buttons, a selector, or null. */
function focusedPlace(screen) {
  const focused = document.activeElement;
  if (!screen.contains(focused)) return null;
  const inRow = [...screen.querySelectorAll('.acts button')].indexOf(focused);
  if (inRow >= 0) return inRow;
  if (focused.matches('[role=tab]')) return '[role=tab][aria-selected=true]';
  return focused.matches('.seg button') ? '.seg [aria-pressed=true]' : null;
}

/** Another tab, order or page of the same screen. openAgain() opens it, and the finger or the keyboard stays on the button it was on. from: see glideIn(). */
export function turnPage(openAgain, from = 0) {
  feel('selection', 1);
  const screen = currentScreen,
    place = focusedPlace(screen);
  openAgain();
  if (currentScreen !== screen) return;
  glideIn(screen.querySelector('.pg'), from);
  if (place == null) return;
  const button =
    typeof place === 'number' ? screen.querySelectorAll('.acts button')[place] : screen.querySelector(place);
  button?.focus({ preventScroll: true });
}

/**
 * The buttons of a page that is one of several: an arrow at each side, and what else there is between them. Only `between` when there is one page.
 * page: counts from 0. openPage(page) opens another one
 */
export function pageButtons(page, pages, openPage, ...between) {
  if (pages < 2) return between;
  const isFirst = !page,
    isLast = page >= pages - 1;
  return [
    [
      `${pageArrow(-1)}<span class="vh">${isFirst ? 'This is the first page' : `Back to page ${page} of ${pages}`}</span>`,
      () => !isFirst && turnPage(() => openPage(page - 1), -1),
      isFirst ? 'ar off' : 'ar',
    ],
    ...between,
    [
      `${pageArrow(1)}<span class="vh">${isLast ? 'This is the last page' : `On to page ${page + 2} of ${pages}`}</span>`,
      () => !isLast && turnPage(() => openPage(page + 1), 1),
      isLast ? 'ar off' : 'ar',
    ],
  ];
}
/** The same by swiping over the page, the element .pg. */
export const swipePages = (screen, page, pages, openPage) => {
  if (pages > 1)
    onSwipe(screen.querySelector('.pg'), way => {
      if (page + way >= 0 && page + way < pages) turnPage(() => openPage(page + way), way);
    });
};
/** " Page 2 of 5.", for the end of a note. Nothing when there is one page. */
export const pageInWords = (page, pages) => (pages > 1 ? ` Page ${page + 1} of ${pages}.` : '');
