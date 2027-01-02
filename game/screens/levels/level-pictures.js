// The picture album: one picture for every milestone among the levels.
import { albumPicture, albumThumb } from '../../art.js';
import { formatNumber } from '../../lib/numbers.js';
import { E } from '../../state/game.js';
import { $ } from '../../lib/dom.js';
import { VIEW, openScreen, goHome } from '../../ui/open-screen.js';
import { closeSheet, sheetRow, openSheet } from '../../ui/sheet.js';
import { onEach } from '../../ui/buttons.js';
import { feel } from '../../ui/touch-feel.js';
import { roomOnScreen } from '../../ui/pages.js';
import { onResize } from '../../ui/window-size.js';
import { currentScreen } from '../../ui/current-screen.js';

/** In how many columns the tiles come out nearest to squares. */
function columnsFor(count) {
  const [width, height] = roomOnScreen(0, false),
    offSquare = n => Math.abs(Math.log(width / n / (height / Math.ceil(count / n))));
  return [3, 4, 5, 6, 7, 8].reduce((best, n) => (offSquare(n) < offSquare(best) ? n : best));
}
const tile = ([level, name], i) =>
  E.S.lvl >= level
    ? `<button data-p="${i}" aria-label="${name}"><img decoding="async" src="${albumThumb(i + 1)}" alt=""></button>`
    : `<div aria-label="A picture at level ${formatNumber(level)}" role="img"><b>${formatNumber(level)}</b><span>Level</span></div>`;
function showLarge(i) {
  const name = E.PICS[i][1];
  openSheet(
    `<div class="pic1"><img src="${albumPicture(i + 1)}" alt="Pepper: ${name}"></div><h2>${name}</h2>${sheetRow('ok', 'Lovely', '', 'quiet')}`,
    { ok: closeSheet },
    { ink: 'k' },
  );
}

/** open: the number of a picture to show large at once, from 0. */
VIEW.pictures = open => {
  const all = E.PICS,
    have = all.filter(([level]) => E.S.lvl >= level).length,
    next = all.find(([level]) => E.S.lvl < level);
  return {
    ink: 'k',
    title: 'Pictures',
    note: `You have ${have} of ${all.length}. You get them by solving levels.${next ? ` The next one comes at level ${formatNumber(next[0])}.` : ''}`,
    back: () => goHome(),
    body: `<div class="pics" style="--n:${columnsFor(all.length)}">${all.map(tile).join('')}</div>`,
    wire: screen => {
      onEach(screen, '[data-p]', button => {
        feel('light', 1);
        showLarge(+button.dataset.p);
      });
      if (open != null && all[open] && E.S.lvl >= all[open][0]) showLarge(+open);
    },
  };
};
onResize(() => {
  if (currentScreen.id === 'pictures' && $('#sheet').hidden) openScreen('pictures');
});
