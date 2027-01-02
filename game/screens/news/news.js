// The News page: one update on a page, the newest first. What each one brought is in data/news-list.js, what a player has read in state/news-read.js.
// Others get at those through this file, because it is the one that loads late.
import { NEWS } from '../../data/news-list.js';
import { pageHero } from '../../parts/page-head.js';
import { openNews } from '../../parts/open-news.js';
import { items, read, unread, wordsOf } from '../../state/news-read.js';
import { inkColor } from '../../ui/app-element.js';
import { VIEW, openScreen, goHome } from '../../ui/open-screen.js';
import { onEach } from '../../ui/buttons.js';
import { pepperOnTop } from '../../parts/pepper-pictures.js';
import { onShow } from '../../ui/show-screen.js';
import { turnPage, swipePages } from '../../ui/pages.js';
import { afterPaint } from '../../ui/after-paint.js';

export { NEWS, items, read, unread };

/* The update that was open stays open until home, and what was new stays marked. */
let at = 0,
  marked = new Set();
onShow(id => {
  if (id !== 'home') return;
  at = 0;
  marked = new Set();
});

const row = item => {
  const { name, text } = wordsOf(item);
  return `<button class="line two2"><span>${name}<small>${text}</small></span>${marked.has(item) ? '<em>New</em>' : ''}</button>`;
};

VIEW.news = (back = () => goHome()) => {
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
    openScreen('news', back);
  };
  return {
    ink: 'cobalt',
    cls: 'sign news snug',
    title: `New in ${version.v.replace(/\.0$/, '')}`,
    note: `${at ? 'Update' : 'The newest update.'} ${at + 1} of ${all.length}.`,
    back,
    body: `<div class="page pg" style="--c:${inkColor('cobalt')}">${pageHero('News', pepperOnTop('mail', 112, -30, 58))}${lines.map(row).join('')}</div>`,
    acts: [
      ['Newer', () => at && turnPage(() => show(at - 1), -1), at ? '' : 'off'],
      ['Older', () => at < all.length - 1 && turnPage(() => show(at + 1), 1), isLast ? 'off' : ''],
    ],
    wire: screen => {
      onEach(screen, '.line', (_, i) => openNews(lines[i]));
      swipePages(screen, at, all.length, show);
      afterPaint(read);
    },
  };
};
