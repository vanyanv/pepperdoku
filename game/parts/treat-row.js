// The way from one board to the next: the row of treats, the one piece of news after a win, and what Pepper still has to tell.
//
// The row is the same on the win screen and on home: treatRow() makes it, wireTreats() gives its button something to do.
//   .treats            the row. .ready when a pack can be opened
//   .treats .cell      fifteen of them, one for each treat a pack costs. .on: the player has it. .new: this board brought it
//   .treats [data-open]  Open, only while .ready
import { formatNumber, counted } from '../lib/numbers.js';
import { PACK_PRICE } from '../rules/packs/prices.js';
import { E } from '../state/game.js';
import { cards } from '../state/collection/collection.js';
import { page } from '../state/first-steps.js';
import { FISH } from '../ui/icons.js';
import { textSize } from '../ui/text-size.js';
import { feel } from '../ui/touch-feel.js';
import { loadForPlayer } from '../ui/screen-loader.js';
import { goHome, openScreen } from '../ui/open-screen.js';
import { colorAround, showScreen } from '../ui/show-screen.js';

const NEAR = 10; // from that many treats on, home shows the row, too
/** paid: what this board brought. On home the whole row is a button until there is something to open. */
export function treatRow({ paid = 0, home } = {}) {
  const have = cards.treats,
    free = cards.free,
    packs = (have / PACK_PRICE) | 0,
    ready = packs > 0 || free > 0,
    on = Math.min(PACK_PRICE, have),
    was = have - paid;
  const words =
      packs > 1
        ? `${formatNumber(packs)} packs ready`
        : packs
          ? 'Pack ready'
          : free > 1
            ? `${free} free packs`
            : free
              ? 'Free pack ready'
              : `${PACK_PRICE - have} more<br>for a pack`,
    said = `${paid ? `${counted(paid, 'treat')} earned. ` : ''}You have ${counted(have, 'treat')}. ${ready ? words : `${PACK_PRICE - have} more for a pack`}.`;
  const tag = home && !ready ? 'button' : 'div',
    inside = `${FISH}<b>${paid ? `+${paid}` : formatNumber(have)}</b><span class="cells">${Array.from({ length: PACK_PRICE }, (_, i) => `<i class="cell${i < on ? ' on' : ''}${i < on && i >= was ? ' new' : ''}"></i>`).join('')}</span><small>${words}</small>`;
  return `<${tag} class="treats${ready ? ' ready' : ''}"${tag === 'button' ? ` aria-label="${said} See the packs"` : ''}>${tag === 'button' ? inside : `<span class="vh">${said}</span><span class="what" aria-hidden="true">${inside}</span>`}${ready ? '<button class="btn small" data-open aria-label="Open a pack">Open</button>' : ''}</${tag}>`;
}
/** How high the row is, in px: --tr in treat-row.css. */
export const treatRowHeight = () => 40 + 18 * textSize();
/** Open shows the pack up close, where it is paid. go: { main: [words, fn], back }, how it goes on after the pack. */
const open = async go => {
  feel('light', 1);
  (await loadForPlayer('shop'))?.openFromRow(go);
};
/** The row on a poster that end() made. main: what its big button says and does, which is what comes after the pack, too. The X there leads back to the poster. */
export function wireTreats(s, main) {
  const b = s.querySelector('.treats [data-open]'),
    poster = s.firstChild;
  if (!b) return;
  b.onclick = () =>
    open({
      main,
      back: () => {
        if (s.firstChild !== poster) return goHome();
        colorAround(s.style.getPropertyValue('--ink'));
        showScreen('end', true);
        s.querySelector('.treats').outerHTML = treatRow();
        wireTreats(s, main);
      },
    });
}
/** The row on home, in its place. Answers true when it came or went. */
export function homeTreats(slot) {
  const html = page('cards') && cards.treats >= NEAR ? treatRow({ home: true }) : '';
  if (slot.now === html) return false;
  const was = !!slot.now;
  slot.now = html;
  slot.innerHTML = html;
  const e = slot.firstElementChild,
    b = slot.querySelector('[data-open]'),
    back = () => goHome(0);
  if (b) b.onclick = () => open({ back });
  else if (e)
    e.onclick = () => {
      feel('light', 1);
      openScreen('packs', null, back);
    };
  return was !== !!html;
}

/* ---------- one piece of news after a win ---------- */
const ARROW =
  '<svg viewBox="0 0 14 22" aria-hidden="true"><path d="M3 3l8 8-8 8" fill="none" stroke="currentColor" stroke-width="4.5"/></svg>';
/** l: [words, what it opens, 'stay' when it opens nothing], the most important first. Only the first one there is gets told. */
export const news = l => l.find(Boolean) || null;
export const newsTag = n =>
  !n
    ? ''
    : `<div class="extras">${n[1] ? `<button data-news><span>${n[0]}</span>${n[2] === 'stay' ? '' : ARROW}</button>` : `<span>${n[0]}</span>`}</div>`;
export const wireNews = (s, n) => {
  const b = s.querySelector('[data-news]');
  if (b)
    b.onclick = e => {
      e.stopPropagation();
      n[1](b);
    };
};
/** What waits for a win with room for it: the last new picture, and the last level with a new best time. It is kept in the save. */
export const later = () => E.S.tell;

/** Help that a win brought. The win says it, and Pepper once more on the next board, where it is used. */
let gift = '';
export const gave = t => {
  gift = t;
};
/** isAhead: that board is only laid out, and nobody sees it yet. */
export const thanks = isAhead => {
  const t = gift;
  if (!isAhead) gift = '';
  return !t
    ? ''
    : /^You earned a hint$/.test(t)
      ? `You earned a hint. Now you have ${E.S.hints}.`
      : /[.!]$/.test(t)
        ? t
        : `${t}.`;
};
