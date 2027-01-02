// The home screen: six posters side by side, each with one real number, and the buttons along the bottom.
// What the posters say is in posters.js, what they look like in poster-elements.js and poster-pictures.js. This file moves them and keeps them up to date.
import { hasJustPetted, letPet, stopPetting } from '../../parts/pet-pepper.js';
import { homeTreats } from '../../parts/treat-row.js';
import { people } from '../../state/account/account.js';
import { page as hasCome } from '../../state/first-steps.js';
import { E } from '../../state/game.js';
import { askStandings, lastWeek } from '../../state/last-week.js';
import { inkColor, pager } from '../../ui/app-element.js';
import { calm, landscape } from '../../ui/display-mode.js';
import { feel } from '../../ui/touch-feel.js';
import { onResize } from '../../ui/window-size.js';
import { onShow, colorAround, wipeAway, showScreen } from '../../ui/show-screen.js';
import { currentScreen } from '../../ui/current-screen.js';
import { fitScreen } from '../../ui/text-fit.js';
import { afterPaint } from '../../ui/after-paint.js';
import { registerHome } from '../../ui/home-slot.js';
import { pepperChangedClothes } from '../../parts/pepper-pictures.js';
import { menuButton, showUnread } from './menu-button.js';
import { showMend } from './mend-row.js';
import { updateBands } from './mode-bands.js';
import { forgetFailures, playFrom, wordsOnButton } from './play-button.js';
import { elementsOf, front, homeScreen, placeOf, posterElements, setText, tabBar, tabs } from './poster-elements.js';
import { dressPosters, showFriendRows, showOwnPieces } from './poster-pictures.js';
import { POSTERS, packsWaiting } from './posters.js';
import { fetchOnTouchFor, fetchSoonFor } from './preload.js';
import { updateDots } from './tab-dots.js';

// TEMPORARY: what moved away, for screens/packs/pack-shop.js and screens/leaderboard/leaderboard.js

const MODES = placeOf('modes'),
  /** Everything on a poster that the keyboard may only reach while it is in front. */
  ON_POSTER = '.twin button,.bd,.treats button,button.treats';
const setReachable = (elements, isReachable) =>
  elements.forEach(e => {
    e.tabIndex = isReachable ? 0 : -1;
  });
const controlsOf = i => [
  ...(i === MODES ? [] : [posterElements[i].hit]),
  ...posterElements[i].poster.querySelectorAll(ON_POSTER),
];

/* ---------- today's facts ---------- */
let needsLayout = true; // something changed while nothing could be measured
/** True when a word on one of the posters changed. */
function writeWords() {
  let changed = false;
  POSTERS.forEach((poster, i) => {
    const { big, word, note, press, hit } = posterElements[i],
      words = [String(poster.big()), poster.word(), poster.note()];
    if (press) setText(press, wordsOnButton(poster));
    const isNew = [big, word, note].map((element, k) => setText(element, words[k])).includes(true);
    if (!isNew) return;
    changed = true;
    if (i !== MODES)
      hit.setAttribute('aria-label', `${poster.id === 'level' ? 'Play ' : words[0] + ' '}${words[1]}. ${words[2]}`);
  });
  return changed;
}
/** The row of treats stands above the title once a pack is near. True when it came or went. */
const treatSlot = elementsOf('level').poster.querySelector('.slot');
function showTreats() {
  const was = treatSlot.now,
    cameOrWent = homeTreats(treatSlot);
  if (treatSlot.now === was) return false;
  const { poster } = elementsOf('level');
  poster.classList.toggle('fed', !!treatSlot.now);
  return cameOrWent;
}
/** Of two buttons the green one is the next thing to do. Some are only there for some players. */
function updatePairs() {
  POSTERS.forEach(({ duo, press }, i) =>
    duo?.forEach(([, , , isThere], k) => {
      if (!isThere) return;
      posterElements[i].duo[k].hidden = !isThere();
      if (press) posterElements[i].poster.classList.toggle('pair', isThere()); // the large button makes room
    }),
  );
  const [myCards, openPack] = elementsOf('cards').duo,
    canOpen = packsWaiting() > 0;
  myCards.classList.toggle('go', !canOpen);
  openPack.classList.toggle('go', canOpen);
  const [leaderboard, race] = elementsOf('friends').duo,
    // a race that waits, or somebody who is awake: the words above say "Tap 1v1"
    shouldRace = !lastWeek() && people.on() && !!(people.run || people.awake) && !race.hidden;
  leaderboard.classList.toggle('go', !shouldRace);
  race.classList.toggle('go', shouldRace);
}
/** Only what changed is written, and nothing is measured while another screen is in front. */
function posters(isForced) {
  const changes = [showArrived(), isForced === true, writeWords(), showTreats(), showMend()];
  updateDots();
  showOwnPieces();
  updateBands();
  changes.push(showFriendRows());
  updatePairs();
  setReachable(posterElements[front.at].poster.querySelectorAll(ON_POSTER), currentScreen.id === 'home');
  if (changes.includes(true)) needsLayout = true;
  if (needsLayout && !homeScreen.hidden) layOut();
}
/** The slab is as high as the longest note needs, so it never jumps while swiping. */
function layOut() {
  needsLayout = false;
  homeScreen.style.removeProperty('--more');
  if (!landscape.matches) {
    const over = Math.max(...posterElements.map(({ slab }) => slab.scrollHeight - slab.clientHeight));
    if (over > 1) homeScreen.style.setProperty('--more', over + 4 + 'px');
  }
  fitScreen(homeScreen);
}

/* ---------- which poster is in front ---------- */
/** Its place among those that are there. */
const laneOf = i => posterElements.slice(0, i).filter(({ poster }) => !poster.hidden).length;
const slideTo = (i, isSmooth) =>
  pager.scrollTo({ left: laneOf(i) * pager.clientWidth, behavior: isSmooth && !calm.matches ? 'smooth' : 'instant' });

/** Pages a new player hasn't come to yet aren't there: see first-steps.js. True when one came or went. */
function showArrived() {
  let changed = false;
  POSTERS.forEach(({ id }, i) => {
    const { poster } = posterElements[i],
      isAway = !hasCome(id);
    if (poster.hidden === isAway) return;
    poster.hidden = tabs[i].hidden = isAway;
    changed = true;
  });
  if (!changed) return false;
  homeScreen.classList.toggle('alone', tabs.filter(tab => !tab.hidden).length < 2);
  if (posterElements[front.at].poster.hidden) bringToFront(0);
  if (!homeScreen.hidden) slideTo(front.at);
  return true;
}
function bringToFront(i) {
  if (front.at === i && posterElements[i].poster.classList.contains('on')) return;
  const { id, ink } = POSTERS[i];
  front.at = i;
  tabs.forEach((tab, k) => {
    tab.setAttribute('aria-current', k === i ? 'page' : 'false');
    posterElements[k].poster.classList.toggle('on', k === i);
    setReachable(controlsOf(k), k === i);
  });
  if (currentScreen.id === 'home') colorAround(ink);
  E.emit('poster', i);
  if (i === MODES) E.stockRush();
  if (forgetFailures(id)) updateSoon();
  fetchSoonFor(id);
}
{
  // not while a board is up: it costs a little in every frame
  const observer = new IntersectionObserver(
      entries =>
        entries.forEach(entry => {
          if (entry.isIntersecting) bringToFront([...pager.children].indexOf(entry.target));
        }),
      { root: pager, threshold: 0.55 },
    ),
    watch = isOn =>
      posterElements.forEach(({ poster }) => (isOn ? observer.observe(poster) : observer.unobserve(poster)));
  watch(true);
  onShow((id, was) => {
    if (id === 'home' || was === 'home') watch(id === 'home');
  });
}

/* ---------- taps ---------- */
let opening = -1; // two quick taps open one board
posterElements.forEach(({ poster, hit, duo }, i) => {
  fetchOnTouchFor(poster, POSTERS[i].id);
  duo.forEach((button, k) => {
    button.onclick = () => {
      feel('light', 1);
      POSTERS[i].duo[k][1]();
    };
  });
  if (i === MODES) return;
  hit.onclick = async () => {
    if (opening === i || hasJustPetted()) return;
    opening = i;
    feel('light', 1);
    try {
      await POSTERS[i].go(start => playFrom(i, start));
    } finally {
      if (opening === i) opening = -1;
    }
  };
});
tabs.forEach((tab, i) => {
  fetchOnTouchFor(tab, POSTERS[i].id);
  tab.onclick = () => {
    feel('selection', 1);
    if (Math.abs(i - front.at) > 1 && !calm.matches) {
      wipeAway(inkColor(POSTERS[front.at].ink), () => slideTo(i));
      bringToFront(i);
    } else slideTo(i, true);
  };
});
tabBar.addEventListener('keydown', e => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!step) return;
  let i = tabs.indexOf(document.activeElement) + step;
  while (tabs[i]?.hidden) i += step;
  if (!tabs[i]) return;
  e.preventDefault();
  tabs[i].focus();
  tabs[i].click();
});
letPet(pager, () => posterElements[front.at].poster);

/* ---------- in and out ---------- */
function home(i) {
  if (i != null && !hasCome(POSTERS[i].id)) i = 0;
  if (E.G) E.quit();
  dressPosters();
  homeScreen.hidden = false;
  posters();
  showScreen('home', true);
  colorAround(POSTERS[i ?? front.at].ink);
  if (i != null) {
    bringToFront(i);
    slideTo(i);
  } else
    afterPaint(() => {
      // it is where it was: asking for that now would lay the page out inside the tap
      if (currentScreen.id === 'home' && Math.abs(pager.scrollLeft - laneOf(front.at) * pager.clientWidth) > 1)
        slideTo(front.at);
    });
  standing();
}
registerHome({ home, posters, dress: dressPosters });
// the posters are never invisible, only out of sight: see posters.css
onShow((id, was) => {
  if (was === 'home') stopPetting();
  if (id !== 'home' && was !== 'home') return;
  const isHome = id === 'home',
    focused = document.activeElement;
  if (!isHome && (menuButton === focused || tabBar.contains(focused))) focused.blur();
  setReachable([...tabs, menuButton, ...controlsOf(front.at)], isHome);
  for (const element of [pager, tabBar, menuButton])
    if (isHome) element.removeAttribute('aria-hidden');
    else element.setAttribute('aria-hidden', 'true');
});
onResize(() => {
  if (currentScreen.id !== 'home') {
    needsLayout = true;
    return;
  }
  colorAround(POSTERS[front.at].ink);
  layOut();
  slideTo(front.at);
});

/* ---------- when something changed ---------- */
const UPDATE_MS = 60; // several events often come together
let updateTimer = 0;
function updateSoon() {
  clearTimeout(updateTimer);
  updateTimer = setTimeout(() => {
    if (currentScreen.id !== 'home') {
      needsLayout = true;
      return;
    }
    dressPosters();
    posters();
  }, UPDATE_MS);
}
for (const event of ['saved', 'people', 'adopt', 'cards', 'set']) E.on(event, updateSoon);

/** Asks how the week among friends is going, and writes it on its poster. again: also when that was asked a moment ago. */
export async function standing(again) {
  if (await askStandings(again)) posters();
}
/** The first paint. */
export function first() {
  pepperChangedClothes();
  bringToFront(0);
  colorAround(POSTERS[0].ink);
  posters(true);
}
/** Once the page is up: what isn't needed for the first picture. */
export function settle() {
  showUnread();
  standing();
  E.ready().then(() => posters());
}
