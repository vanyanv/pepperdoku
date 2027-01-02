// The 1v1s with friends on your own page. They come from the server and may arrive while the page is open.
import { $ } from '../../lib/dom.js';
import { formatNumber } from '../../lib/numbers.js';
import { escapeHtml } from '../../lib/text.js';
import { openPlayer, wornBy } from '../../parts/open-player.js';
import { people } from '../../state/account/account.js';
import { E } from '../../state/game.js';
import * as ui from '../../ui/screens.js';
import { settled } from '../account/sign-in-steps.js';
import { FRIENDS_INK, face, notYet, section } from './page-pieces.js';

const { each, go } = ui;
const MOST_SHOWN = 3;

/** The friends you raced most, once state/matches.js has heard about them. */
function racedMost() {
  const races = people.on() && people.races?.of === E.S.acct.email ? people.races.list : [];
  return races
    .filter(friend => friend.won + friend.lost && !people.hiddenNames().includes(friend.name))
    .sort((a, b) => b.won + b.lost - a.won - a.lost)
    .slice(0, MOST_SHOWN);
}
function raceButton(friend) {
  const name = escapeHtml(friend.name);
  return `<button data-n="${name}" aria-label="${name}: you won ${friend.won}, they won ${friend.lost}">${face(wornBy(friend))}<b>${formatNumber(friend.won)} : ${formatNumber(friend.lost)}</b><span>${name}</span></button>`;
}
/** HTML, or nothing where there are no races. */
export function racesSection() {
  if (!people.duels || people.young()) return '';
  const friends = racedMost();
  if (!friends.length)
    return section(
      FRIENDS_INK,
      '1v1',
      notYet('rivals', 'Your first race', 'Two players, the same board. Who finds her first?'),
      '',
      'races',
    );
  return section(
    FRIENDS_INK,
    '1v1 with friends',
    `<div class="pf-duels">${friends.map(raceButton).join('')}</div>`,
    'Your wins first',
    'races',
  );
}

E.on('races', async () => {
  const isOpen = () => ui.cur.id === 'who';
  if (!isOpen()) return;
  await settled();
  const old = isOpen() && $('#who .races');
  if (!old) return;
  const template = document.createElement('template');
  template.innerHTML = racesSection();
  const fresh = template.content.firstElementChild;
  if (!fresh || fresh.innerHTML === old.innerHTML) return;
  const back = $('#who>.corner').onclick;
  each(fresh, '[data-n]', button => openPlayer(button.dataset.n, () => go('who', null, back)));
  each(fresh, '[data-k]', () => go('rivals'));
  old.replaceWith(fresh);
});
