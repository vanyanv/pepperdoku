// The News page: one update on a page, the newest first. What each one brought is in data/news.js, what a player has read in state/news-read.js.
// Others get at those through this file, because it is the one that loads late.
import { NEWS } from '../../data/news.js';
import { pageHero } from '../../parts/page-head.js';
import { openNews } from '../../parts/open-news.js';
import { items, read, unread, wordsOf } from '../../state/news-read.js';
import * as ui from '../../ui/screens.js';
const { INK, VIEW, each, go, home, topper } = ui;

export { NEWS, items, read, unread };
// TEMPORARY, for screens/account/sign-in-steps.js
export { numberWord as word } from '../../lib/numbers.js';
export { FREE_PACKS_END as GIFT_UNTIL } from '../../rules/calendar.js';

/* The update that was open stays open until home, and what was new stays marked. */
let at = 0,
  marked = new Set();
ui.onShow(id => {
  if (id !== 'home') return;
  at = 0;
  marked = new Set();
});

const row = item => {
  const { name, text } = wordsOf(item);
  return `<button class="line two2"><span>${name}<small>${text}</small></span>${marked.has(item) ? '<em>New</em>' : ''}</button>`;
};

VIEW.news = (back = () => home()) => {
  unread()
    .flatMap(items)
    .forEach(item => marked.add(item));
  const all = NEWS.filter(version => items(version).length);
  at = Math.min(at, all.length - 1);
  const version = all[at],
    lines = items(version),
    isLast = at === all.length - 1;
  const show = i => {
    at = i;
    go('news', back);
  };
  return {
    ink: 'cobalt',
    cls: 'sign news snug',
    title: `New in ${version.v.replace(/\.0$/, '')}`,
    note: `${at ? 'Update' : 'The newest update.'} ${at + 1} of ${all.length}.`,
    back,
    body: `<div class="page pg" style="--c:${INK('cobalt')}">${pageHero('News', topper('mail', 112, -30, 58))}${lines.map(row).join('')}</div>`,
    acts: [
      ['Newer', () => at && ui.turnTo(() => show(at - 1), -1), at ? '' : 'off'],
      ['Older', () => at < all.length - 1 && ui.turnTo(() => show(at + 1), 1), isLast ? 'off' : ''],
    ],
    wire: screen => {
      each(screen, '.line', (_, i) => openNews(lines[i]));
      ui.leaf(screen, at, all.length, show);
      ui.after(read);
    },
  };
};
