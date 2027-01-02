// One row of tabs on top says what this is about, a second row (.seg) only orders it, and what is under them fits the screen.
// Two kinds. tabRow() and onTabs(): a tap opens the screen anew. tabPanels() and wireTabPanels(): every panel is in the page from the start, and a tap only shows one.
import { formatNumber } from '../lib/numbers.js';
import { inkColor } from './app-element.js';
import { onShow } from './show-screen.js';
import { glideIn, onSwipe } from './swipe.js';
import { fitText } from './text-fit.js';
import { scaled } from './text-size.js';
import { feel } from './touch-feel.js';

/** How high a row of tabs is, in px: --tab in styles/tabs.css. */
export const tabsHeight = () => 40 + scaled(16);

/** tabs: [name, ink, count]. The open one has the color of what is under it. label: what they are about, for screen readers */
export const tabRow = (tabs, open, label) =>
  `<div class="halves" role="tablist" aria-label="${label}">${tabs.map(([name, ink, count], i) => `<button role="tab" aria-selected="${i === open}" tabindex="${i === open ? 0 : -1}" style="--c:${inkColor(ink)}"><span>${name}</span>${count == null ? '' : `<b>${formatNumber(count)}</b>`}</button>`).join('')}</div>`;

/** openTab(i) after a tap on another tab, or the arrow keys. */
export function onTabs(inside, openTab) {
  const tabs = [...inside.querySelectorAll('.halves [role=tab]')];
  tabs.forEach((tab, i) => {
    tab.onclick = () => {
      if (tab.getAttribute('aria-selected') !== 'true') openTab(i);
    };
    tab.onkeydown = event => {
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (!tabs[next]) return;
      event.preventDefault();
      tabs[next].focus({ preventScroll: true });
      if (next !== i) openTab(next);
    };
  });
}

/* ---------- tabs with all their panels in the page ---------- */
const openTabs = new Map(); // key -> the tab that is open, so that coming back from a page behind a tab ends at that tab
onShow(id => {
  if (id === 'home' || id === 'table') openTabs.clear();
});
/** Which tab is open the next time tabPanels(key) is made. */
export const rememberTab = (key, i) => openTabs.set(key, i);

/** tabs: [name, ink, HTML]; one without HTML is left out. key: whose tabs. Its first word is the start of their ids. */
export const tabPanels = (key, tabs) => {
  const shown = tabs.filter(tab => tab[2]),
    open = Math.min(openTabs.get(key) || 0, shown.length - 1),
    id = key.split(' ')[0];
  const buttons = shown.map(
      ([name, ink], i) =>
        `<button role="tab" id="${id}-t${i}" aria-controls="${id}-p${i}" aria-selected="${i === open}" tabindex="${i === open ? 0 : -1}" style="--c:${inkColor(ink)}">${name}</button>`,
    ),
    panels = shown.map(
      ([, ink, html], i) =>
        `<div class="pf-tab${i === open ? ' on' : ''}" role="tabpanel" id="${id}-p${i}" aria-labelledby="${id}-t${i}" style="--c:${inkColor(ink)}">${html}</div>`,
    );
  return `<div class="page tabbed" data-key="${key}"><div class="halves pf-tabs" role="tablist">${buttons.join('')}</div><div class="pf-cols">${panels.join('')}</div></div>`;
};

/** Makes them work: a tap, the arrow keys, or a finger that goes sideways. onOpen(i) after each change. */
export function wireTabPanels(screen, onOpen) {
  const page = screen.querySelector('.tabbed');
  if (!page) return;
  const { key } = page.dataset,
    tabs = [...page.querySelectorAll('[role=tab]')],
    panels = [...page.querySelectorAll('.pf-tab')],
    openNow = () => Math.min(openTabs.get(key) || 0, tabs.length - 1);
  const open = i => {
    const from = openNow();
    if (i === from || !tabs[i]) return;
    openTabs.set(key, i);
    feel('selection', 1);
    tabs.forEach((tab, k) => {
      tab.setAttribute('aria-selected', k === i);
      tab.tabIndex = k === i ? 0 : -1;
    });
    panels.forEach((panel, k) => panel.classList.toggle('on', k === i));
    page.scrollTop = 0;
    panels[i].querySelectorAll('.fit').forEach(box => fitText(box)); // a hidden word has no size to be fitted to
    glideIn(panels[i], i > from ? 1 : -1);
    onOpen?.(i);
  };
  onTabs(page, open);
  onSwipe(page, way => open(openNow() + way));
}
