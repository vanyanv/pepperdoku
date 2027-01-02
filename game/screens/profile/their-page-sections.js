// The parts of somebody else's page: how the two of you race, and both of you side by side. Each gives HTML.
import { formatNumber } from '../../lib/numbers.js';
import { escapeHtml } from '../../lib/text.js';
import { outfitOrPlain, wornBy } from '../../parts/open-player.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { ownPlayer } from './own-player.js';
import { FRIENDS_INK, LOCK, face, notYet, section } from './page-pieces.js';

const LONG_NAME = 11, // letters. The widest ones would break in the middle of a line, and they are on top of the page anyway
  COUNT_WORDS = ['', '', 'two', 'three', 'four', 'five'];

/** Whether a line has room for this name. */
export const fitsInLine = name => name.length <= LONG_NAME;

function scoreHtml(player, won, lost) {
  const name = escapeHtml(player.name),
    mine = outfitOrPlain(cards.wear).id,
    // both wear the same: then one of them stands on another color
    side = (outfitId, text) =>
      `<span>${face(outfitId, outfitId === wornBy(player) && outfitId === cards.wear ? 'sky' : '')}<em>${text}</em></span>`;
  return `<div class="pf-score" role="img" aria-label="You won ${won}, ${name} won ${lost}">${side(mine, 'You')}<b>${formatNumber(won)} : ${formatNumber(lost)}</b>${side(player.wear, name)}</div>`;
}
/** last: true for each race you won, the newest first. */
function lastRaces(player, last) {
  const title = last.length > 1 ? `Who won the last ${COUNT_WORDS[last.length]}, newest first` : 'Who won it',
    mine = outfitOrPlain(cards.wear).id,
    firstName = escapeHtml(player.name.split(' ')[0]);
  return `<h3>${title}</h3><ol class="pf-last">${last.map(isMine => `<li>${face(isMine ? mine : player.wear)}<span>${isMine ? 'You' : firstName}</span></li>`).join('')}</ol>`;
}
export function youTwoSection(player) {
  if (!player.duel || !people.duels) return '';
  const { won = 0, lost = 0, last = [] } = player.duel;
  if (!won && !lost)
    return section(
      FRIENDS_INK,
      'You two',
      notYet('race', 'No 1v1 yet', `Two players, the same board. Can you beat ${escapeHtml(player.name)}?`),
    );
  return section(FRIENDS_INK, 'You two', scoreHtml(player, won, lost) + lastRaces(player, last), `${LOCK}Only you two`);
}

/** player.as: it is your own page as others see it, so there is nobody to compare with. */
export function compareSection(player) {
  const me = ownPlayer(),
    name = escapeHtml(player.name),
    numbers = [
      ['perfect boards', me.perfect, player.perfect],
      ['best days in a row', me.streak, player.streak],
      ['boards in one Rush', me.rush, player.rush],
      ['cards', me.cards, player.cards],
      ['outfits', cards.outfits.have, player.suits],
    ],
    yours = number => (player.as ? '' : `<dd><span class="vh">You: </span>${formatNumber(number)}</dd>`),
    lines = numbers.map(
      ([what, mine, theirs]) =>
        `<div><dt>${what}</dt>${yours(mine)}<dd><span class="vh">${name}: </span>${formatNumber(theirs)}</dd></div>`,
    );
  return section(
    'paper',
    player.as ? 'Your numbers' : 'Side by side',
    `<dl class="pf-vs ${player.as ? 'one' : ''}">${lines.join('')}</dl>`,
    player.as ? '' : `You, then ${fitsInLine(player.name) ? name : 'your friend'}`,
  );
}
