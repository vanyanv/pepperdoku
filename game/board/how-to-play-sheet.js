// The sheet with the rules. Settings opens it, too.
import { ANYWHERE, RULES } from '../rules/modes.js';
import { E } from '../state/game.js';
import { closeSheet, openSheet, sheetRow } from '../ui/sheet.js';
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

/** from: what Got it goes back to. */
export const how = (from = closeSheet) => {
  const g = view.game && view.game === E.G ? RULES[view.game.mode] : null;
  return openSheet(
    `<h2>${g?.name ? `How ${g.name} works` : 'How to play'}</h2><div class="rules"><figure>${mini('mmcmmcppc', 'xxp..x..x')}<figcaption>One Pepper in every row and column.</figcaption></figure><figure>${mini('mmmmmcccc', 'xpxxx....')}<figcaption>One Pepper in every color.</figcaption></figure><figure>${mini('wlwlllwlw', 'xxxxpxxxx')}<figcaption>Two never touch, even at a corner.</figcaption></figure></div><p><b>Where to start:</b> the color with the fewest free squares. If only one is left, she’s in it.</p><p>Tap squares where she can’t be, or slide across many. ${placesByButtonOnly() ? 'To place Pepper, switch to Pepper below.' : 'Tap a square twice to place Pepper, hold it, or switch to Pepper below.'} ${g ? g.how(costsTime()) : ANYWHERE} ${g && toolButtons[1].hidden ? '' : 'Not sure yet? The Maybe button leaves a paw print. It is only a note for you.'}</p>${sheetRow('ok', 'Got it', '', 'go')}`,
    { ok: from },
  );
};
