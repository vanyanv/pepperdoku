// A sheet over the page: its rows catch up with it.
import { $$ } from '../lib/dom.js';
import { moves } from '../ui/motion-slot.js';
import { slideIn, SOFT } from './springs.js';

/** The rows come from further and further below. After 200 ms all of them are where they stay, so none moves away under a finger. ui.moves.sheet. */
export function sheetRises(panel) {
  if (!moves.on) return;
  if (panel.scrollHeight <= panel.clientHeight) {
    panel.classList.add('rising');
    setTimeout(() => panel.classList.remove('rising'), 320);
  }
  $$('h2,p,.row,.looks button', panel)
    .slice(0, 12)
    .forEach((row, i) => slideIn(row, `0 ${50 + i * 12}px`, 300, SOFT));
}
