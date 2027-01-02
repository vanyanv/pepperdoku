// The quick tour: Pepper's words over the real posters of the home screen, one stop for each.
import { numberWord } from '../../lib/numbers.js';
import { people } from '../../state/account/account.js';
import { cards } from '../../state/collection/collection.js';
import { E } from '../../state/game.js';
import { $ } from '../../lib/dom.js';
import { feel } from '../../ui/touch-feel.js';
import { openScreen, goHome } from '../../ui/open-screen.js';
import { fitTitle, fitScreen } from '../../ui/text-fit.js';
import { pager } from '../../ui/app-element.js';
import { toast } from '../../ui/toast.js';
import { refreshHome } from '../../ui/home-slot.js';
import { landscape } from '../../ui/display-mode.js';

/** By the poster's name: [title, words]. */
const STOPS = {
  level: ['Swipe', () => 'Every part of the game is a poster now. Swipe sideways, or tap a button at the bottom.'],
  daily: [
    'Streak',
    () =>
      `${E.streak() > 1 ? `${E.streak()} days in a row, and not one got lost. ` : ''}The daily pays 15 treats now, a whole pack.`,
  ],
  modes: [
    'Modes',
    () =>
      `Rush${people.duels && !people.young() ? ', Endless, 1v1 and Hardcore' : ', Endless and Hardcore'} live here.${E.S.rush.best ? ' Your best Rush came along too.' : ''}`,
  ],
  cards: ['Cards', () => 'All of yours are here, repainted. Packs hold five now, and each kind opens in its own way.'],
  outfits: ['Outfits', () => 'I dress up now. Outfits are rare, and each one changes the whole game’s color.'],
  friends: [
    'Friends',
    () =>
      people.young() || !people.api
        ? 'See who found me fastest.'
        : 'Race your friends every week. Nobody gets on your list until you say yes.',
  ],
};
let isOn = false,
  at = -1, // the poster the words are about
  seen = new Set(),
  bar = null, // the words and buttons over the posters
  frame = 0;
export const isTouring = () => isOn;

const stopOf = poster => Object.keys(STOPS).find(name => pager.children[poster].classList.contains('p-' + name));
const allStops = () => [...pager.children].map((_, i) => i).filter(stopOf);
/** Whoever swipes takes the tour along. */
function follow() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    const poster = Math.round(pager.scrollLeft / (pager.clientWidth || 1));
    if (isOn && poster !== at) stopAt(poster);
  });
}

/** Starts it, from the first poster. */
export function tour() {
  if (E.S.intro) {
    E.S.intro = false;
    E.save();
    refreshHome();
  }
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'tour';
    $('#home').append(bar);
  }
  seen = new Set();
  isOn = true;
  at = -1;
  $('#home').classList.add('has', 'touring');
  bar.hidden = false;
  goHome(0);
  pager.addEventListener('scroll', follow, { passive: true });
  stopAt(0);
}

function barHtml(poster, stops, next) {
  const [title, words] = STOPS[stopOf(poster)],
    isLast = next === undefined,
    forward = isLast ? (cards.free > 0 ? 'And a present' : 'Done') : poster ? 'Next' : 'Next poster';
  return `<div class="slab" role="status"><b>${title}</b><i>${words()}</i></div><span class="pips2" role="img" aria-label="${seen.size} of ${stops.length}">${stops.map(i => `<i class="${seen.has(i) ? 'on' : ''}"></i>`).join('')}</span><div class="acts"><button class="go">${forward}</button>${isLast ? '' : '<button>Skip</button>'}</div>`;
}
/** The black field grows when its words need more room. */
function makeRoom() {
  const homeScreen = $('#home'),
    slab = bar.querySelector('.slab');
  homeScreen.style.removeProperty('--more');
  const over = slab.scrollHeight - slab.clientHeight;
  if (over > 1 && !landscape.matches) homeScreen.style.setProperty('--more', over + 'px');
  fitScreen(homeScreen);
  fitTitle(slab.querySelector('b'));
}
function stopAt(poster) {
  if (!isOn || !stopOf(poster)) return;
  at = poster;
  seen.add(poster);
  const stops = allStops(),
    left = stops.filter(i => !seen.has(i)),
    next = left.find(i => i > poster) ?? left[0];
  bar.innerHTML = barHtml(poster, stops, next);
  bar.classList.toggle('first', poster === 0);
  makeRoom();
  const [forward, skip] = bar.querySelectorAll('button');
  forward.onclick = () => {
    feel('light', 240);
    if (next === undefined) return finish();
    goHome(next);
    stopAt(next);
  };
  if (skip) skip.onclick = () => finish(true);
}

function finish(isSkipped) {
  putAway();
  const packs = cards.free;
  if (!isSkipped && packs > 0) return openScreen('gift');
  goHome(0);
  if (packs > 0)
    toast(
      packs > 1
        ? `Your ${numberWord(packs).toLowerCase()} free packs are under Cards.`
        : 'Your free pack is under Cards.',
    );
}
function putAway() {
  isOn = false;
  pager.removeEventListener('scroll', follow);
  $('#home').classList.remove('has', 'touring');
  bar.hidden = true;
  bar.innerHTML = '';
  $('#home').style.removeProperty('--more');
  refreshHome();
  fitScreen($('#home'));
}
