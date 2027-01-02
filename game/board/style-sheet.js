// The sheet where a player picks how the board looks. Settings and 1v1 open it, too.
import { $ } from '../lib/dom.js';
import { E } from '../state/game.js';
import { closeSheet, openSheet, sheetSwitch, sheetRow } from '../ui/sheet.js';
import { inkColor } from '../ui/app-element.js';
import { headAddress } from '../parts/pepper-pictures.js';
import { feel } from '../ui/touch-feel.js';
import { putClothOn, roomColor } from './board-cloth.js';
import { sample } from './board-drawing.js';
import { LOOKS } from './board-inks.js';
import { playScreen } from './board-markup.js';
import { boardStyle, hasPatterns, view } from './board-state.js';

/** The name of the style this player has. */
export const styleName = () => LOOKS.find(l => l[0] === boardStyle())[1];

/** Pick how the board looks. The board behind changes at once, and nothing about the game does. Also opened from Settings. */
export function styles(from = closeSheet) {
  const k = boardStyle(),
    redraw = () => {
      E.save();
      if (view.game) {
        playScreen.style.setProperty('--ink', inkColor(roomColor()));
        putClothOn();
      }
    };
  openSheet(
    `<h2>Pick your board</h2><div class="looks" role="radiogroup" aria-labelledby="sheetT">${LOOKS.map(([id, t]) => `<button role="radio" aria-checked="${id === k}" tabindex="${id === k ? 0 : -1}" data-look="${id}">${sample(id, hasPatterns(), headAddress())}<span>${t}</span></button>`).join('')}</div><p class="about" role="status">${LOOKS.find(l => l[0] === k)[2]}</p>${sheetSwitch('prints', 'Patterns on the colors', hasPatterns())}${sheetRow('ok', 'Done', '', 'go')}`,
    {
      prints: () => {
        E.S.plain = hasPatterns();
        redraw();
        again('[data-a=prints]');
      },
      ok: from,
    },
  );
  const again = q => {
      styles(from);
      $('#panel ' + q)?.focus({ preventScroll: true });
    },
    all = [...$('#panel .looks').children];
  // the six samples stay as they are: making them again took longer than the board
  all.forEach((b, i) => {
    b.onclick = () => {
      E.S.set.look = b.dataset.look;
      E.S.set.own = true;
      all.forEach(q => {
        q.setAttribute('aria-checked', q === b);
        q.tabIndex = q === b ? 0 : -1;
      });
      $('#panel .about').textContent = LOOKS[i][2];
      b.focus({ preventScroll: true });
      redraw();
      feel('selection', 1);
    };
    b.onkeydown = e => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (d) {
        e.preventDefault();
        all[(i + d + all.length) % all.length].click();
      }
    };
  });
}
