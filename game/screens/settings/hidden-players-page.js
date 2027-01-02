// The players somebody has hidden from their lists, and the way to show them again.
import { pageHead } from '../../parts/page-head.js';
import { people } from '../../state/account/account.js';
import { VIEW, openScreen } from '../../ui/open-screen.js';
import { pepperInPose } from '../../parts/pepper-pictures.js';
import { onEach } from '../../ui/buttons.js';
import { escapeHtml } from '../../lib/text.js';
import { feel } from '../../ui/touch-feel.js';
import { counted } from '../../lib/numbers.js';
import { toast } from '../../ui/toast.js';

const hiddenRow = (name, i) =>
  `<button class="line" data-i="${i}" aria-label="Show ${escapeHtml(name)} again"><span>${escapeHtml(name)}</span><small>Show again</small></button>`;

// back: where its corner leads, when that isn't the page before
VIEW.hidden = back => {
  const names = people.hiddenNames();
  return {
    ink: 'paper',
    title: names.length ? counted(names.length, 'hidden player') : 'Nobody',
    note: names.length ? 'You don’t see them. They aren’t told.' : 'You see every player.',
    back,
    start: () => openScreen('settings'),
    body: `<div class="list plain">${pageHead('Out of sight', pepperInPose('box', 84, -8), 'cobalt')}${names.map(hiddenRow).join('')}</div>`,
    wire: screen =>
      onEach(screen, '[data-i]', (_, i) => {
        feel('light', 1);
        people.show(names[i]);
        openScreen('hidden', back);
        toast(`${names[i]} is back. Ask again to be friends.`, 4000);
      }),
  };
};
