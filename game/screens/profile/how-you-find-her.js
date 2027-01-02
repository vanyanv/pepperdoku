// How the player finds her: without help, with one slip, or with more. And what Pepper thinks of it.
import { counted, formatNumber } from '../../lib/numbers.js';
import { E } from '../../state/game.js';
import { inkColor } from '../../ui/app-element.js';
import { PAW } from '../../ui/icons.js';
import { openScreen } from '../../ui/open-screen.js';
import { ownPlayer } from './own-player.js';
import { PERFECT_MEANS, quip, section } from './page-pieces.js';

const LAST_LEVELS = 10,
  SHORTEST_BAR = 7; // percent, so that one level can be seen
const ROWS = [
  ['Perfect', 'leaf'],
  ['One mistake or hint', 'marigold'],
  ['More help', 'pink'],
];

/** What Pepper says. how: levels solved perfectly, with one slip, with more. */
export function remark([perfect, one, more]) {
  const all = perfect + one + more,
    share = perfect / all;
  if (!all) return 'We haven’t played yet. I’ll go and hide.';
  if (share >= 0.9 && perfect > 9) return 'You hardly ever need help. I should hide better.';
  if (share >= 0.6)
    return `You found me without help ${perfect === 1 ? 'once' : `${formatNumber(perfect)} times`}. I’m impressed.`;
  return 'You’re getting warmer. I’ll be napping right here.';
}

function bars(how) {
  const most = Math.max(...how, 1),
    widthOf = count => (count ? Math.max(SHORTEST_BAR, (count / most) * 100) : 0);
  return ROWS.map(
    ([name, ink], i) =>
      `<div class="pf-row"><span>${name}</span><i aria-hidden="true"><i style="width:${widthOf(how[i])}%;background:${inkColor(ink)}"></i></i><b>${formatNumber(how[i])}</b></div>`,
  ).join('');
}
function lastLevels() {
  const count = Math.min(LAST_LEVELS, E.S.lvl),
    levels = Array.from({ length: count }, (_, i) => E.S.stars[E.S.lvl - count + i] >= 3),
    perfect = levels.filter(Boolean).length;
  if (!count) return '';
  return `<h3>${perfect} of your last ${count} ${perfect === 1 ? 'was' : 'were'} perfect</h3><div class="pf-ten" role="img" aria-label="Your last ${count} levels, the newest on the right: ${perfect} perfect">${levels.map(isPerfect => `<i class="${isPerfect ? 'p' : ''}">${PAW}</i>`).join('')}</div>`;
}

/** The view for go('stats'). */
export function howYouFindHer(_, back = () => openScreen('who')) {
  const { how, perfect, on } = ownPlayer(),
    all = how.reduce((sum, count) => sum + count),
    withDailies = perfect > how[0] ? ` With your dailies that’s ${counted(perfect, 'perfect board')}.` : '';
  return {
    ink: 'leaf',
    cls: 'pf',
    title: counted(all, 'level'),
    back,
    note:
      on && E.S.lvl > all ? 'The ones your account has counted. Only you see this page.' : 'Only you see this page.',
    body: `<div class="page">${section('paper', 'How you find her', `${bars(how)}${lastLevels()}<p class="pf-p roomy">${PERFECT_MEANS}${withDailies}</p>`)}${quip(remark(how))}</div>`,
    acts: [[`Play level ${formatNumber(E.S.lvl + 1)}`, () => E.play(), 'go']],
  };
}
