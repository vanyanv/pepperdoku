// The players somebody has hidden from their lists, and the way to show them again.
import { pageHead } from '../../parts/page-head.js';
import { people } from '../../state/account/account.js';
import * as ui from '../../ui/screens.js';
const { VIEW, cat, each, esc, feel, go, some, toast } = ui;

const hiddenRow = (name, i) =>
  `<button class="line" data-i="${i}" aria-label="Show ${esc(name)} again"><span>${esc(name)}</span><small>Show again</small></button>`;

VIEW.hidden = () => {
  const names = people.hiddenNames();
  return {
    ink: 'paper',
    title: names.length ? some(names.length, 'hidden player') : 'Nobody',
    note: names.length ? 'You don’t see them. They aren’t told.' : 'You see every player.',
    back: () => go('settings'),
    body: `<div class="list plain">${pageHead('Out of sight', cat('box', 84, -8), 'cobalt')}${names.map(hiddenRow).join('')}</div>`,
    wire: screen =>
      each(screen, '[data-i]', (_, i) => {
        feel('light', 1);
        people.show(names[i]);
        go('hidden');
        toast(`${names[i]} is back.`);
      }),
  };
};
