// The sheet with the rules. Settings opens it, too.
import { ANYWHERE, RULES } from '../rules/modes.js';
import { E } from '../state/game.js';
import { closeSheet, openSheet, sheetRow } from '../ui/sheet.js';
import { onTabs, tabRow } from '../ui/tabs.js';
import { feel } from '../ui/touch-feel.js';
import { toolButtons } from './board-markup.js';
import { view } from './board-state.js';
import { costsTime } from './board-status.js';
import { placesByButtonOnly } from './board-words.js';

/** A picture of a few squares. cs: a letter for each color, m: what is in each square. */
const mini = (cs, m) =>
  `<div class="mini" aria-hidden="true">${cs
    .split('')
    .map(
      (c, i) =>
        `<i class="${{ x: 'x', p: 'p', b: 'b' }[m[i]] || ''}" style="background-color:${{ m: 'var(--marigold)', c: 'var(--cobalt)', p: 'var(--pink)', w: 'var(--paper)', l: 'var(--leaf)' }[c]}"></i>`,
    )
    .join('')}</div>`;

/* ---------- two tabs ---------- */
function rulesTab(g) {
  return `<div class="rules"><figure>${mini('mmcmmcppc', 'xxp..x..x')}<figcaption>One Pepper in every row and column.</figcaption></figure><figure>${mini('mmmmmcccc', 'xpxxx....')}<figcaption>One Pepper in every color.</figcaption></figure><figure>${mini('wlwlllwlw', 'xxxxpxxxx')}<figcaption>Two never touch, even at a corner.</figcaption></figure></div><p><b>Where to start:</b> the color with the fewest free squares. If only one is left, she’s in it.</p><p>Tap squares where she can’t be, or slide across many. ${placesByButtonOnly() ? 'To place Pepper, switch to Pepper below.' : 'Tap a square twice to place Pepper, hold it, or switch to Pepper below.'} ${g ? g.how(costsTime()) : ANYWHERE} ${g && toolButtons[1].hidden ? '' : 'Not sure yet? The Maybe button leaves a paw print. It is only a note for you.'}</p>`;
}
const hasKeys = matchMedia('(hover: hover) and (pointer: fine)');
function stuckTab(g) {
  const help =
    '<p><b>Hint</b> shows the next step, and why. <b>Find Pepper</b> shows you one of them. Three new levels bring a hint, and a daily puzzle brings one of each.</p><p><b>No lives left?</b> You try again with three new ones. For the leaderboard, one mistake or hint leaves half the points. A second one or Find Pepper leaves none.</p>';
  return `<p><b>Look at the rows and columns.</b> If one has only one color left, that color’s Pepper is in it.</p><p><b>Look at the colors.</b> If one only fits in one row or column, no other color can use it.</p>${!g || g.help ? help : ''}${
    hasKeys.matches
      ? `<p><b>With a keyboard:</b> the arrows move, X crosses off, Enter places Pepper and Z takes back.${!g || g.help ? ' H is Hint and F is Find Pepper.' : ''}</p>`
      : ''
  }`;
}

/** from: what Got it goes back to. tab: 0 the rules, 1 what helps somebody who is stuck. */
export const how = (from = closeSheet, tab = 0) => {
  const g = view.game && view.game === E.G ? RULES[view.game.mode] : null,
    tabs = [
      ['The rules', 'marigold'],
      ['Stuck?', 'sky'],
    ];
  const panel = openSheet(
    `<h2>${g?.name ? `How ${g.name} works` : 'How to play'}</h2>${tabRow(tabs, tab, 'How to play')}<div class="howto" role="tabpanel">${tab ? stuckTab(g) : rulesTab(g)}</div>${sheetRow('ok', 'Got it', '', 'go')}`,
    { ok: from },
  );
  onTabs(panel, i => {
    feel('selection', 1);
    how(from, i);
    panel.querySelectorAll('[role=tab]')[i].focus({ preventScroll: true });
  });
  return panel;
};
