// A card of the album opens into its own page, and goes back into its place. What was tapped is what lands.
import { cardSmall } from '../art.js';
import { $, $$ } from '../lib/dom.js';
import { currentScreen } from '../ui/current-screen.js';
import { lightBehind } from './card-motion.js';
import { EASE } from './easings.js';
import { layOver, layUnder, raiseColorIn, whenPutAway } from './page-slides.js';
import { untilSettled } from './passing-changes.js';
import { boxOf } from './places.js';
import { animate, BOUNCY, growIn, SOFT, springReaches } from './springs.js';

let tapped = null; // the card in the album that the open one came out of
/** The next card on its own page comes from somewhere else. */
export const forgetCard = () => {
  tapped = null;
};

/* ---------- out of the album ---------- */
const TURN = 520; // ms
/** When the spring of a turning card has gone a quarter and three quarters of its way: there it stands on edge, and its sides change. As plain moments, because the browser runs an opacity by itself only without a spring in it. */
const EDGES = [springReaches(0.25), springReaches(0.75)];

/** Gives the page's own animation, and what has to happen once it is on its way. */
export function openCard(screen, card) {
  tapped = card;
  return [raiseColorIn(screen, 180), () => turnOver(screen, card)];
}
/** The tapped card leaves its place, turns over once in the air and lies down large. One that nobody has yet lies face down, and stays so. */
function turnOver(screen, from) {
  const fromBox = boxOf(from),
    fromWidth = from.offsetWidth,
    fromHeight = from.offsetHeight,
    matrix = new DOMMatrix(getComputedStyle(from).transform),
    tilt = Math.atan2(matrix.b, matrix.a) * 57.3;
  animate(from, [{ opacity: 0 }, { opacity: 0 }], 240, 'linear');
  const card = screen.querySelector('.deal .kard');
  if (!card) return;
  card.classList.add('came');
  const box = boxOf(card),
    isMissing = card.matches('.no'),
    scaleX = fromWidth / card.offsetWidth,
    scaleY = fromHeight / card.offsetHeight,
    same = Math.min(scaleX, scaleY), // a card keeps its shape in a place of another one
    scale = isMissing ? `${scaleX},${scaleY}` : `${same},${same}`,
    x = fromBox.cx - box.cx,
    y = fromBox.cy - box.cy;
  animate(
    card,
    [
      {
        transform: `translate(${x}px,${y}px) rotate(${tilt}deg) scale(${scale}) rotateY(${isMissing ? 0 : -360}deg)`,
      },
      { transform: 'translate(0px,0px) rotate(0deg) scale(1,1) rotateY(0deg)' },
    ],
    TURN,
    SOFT,
  );
  if (isMissing) return;
  showBackInTheAir(card);
  lightBehind(screen, card.of, 200);
}
function showBackInTheAir(card) {
  const back = document.createElement('i');
  back.className = 'over';
  back.innerHTML = `<img src="${cardSmall('back')}" alt="">`;
  card.append(back);
  const between = (lying, turned) => [
    { opacity: lying },
    { opacity: lying, offset: EDGES[0] },
    { opacity: turned, offset: EDGES[0] },
    { opacity: turned, offset: EDGES[1] },
    { opacity: lying, offset: EDGES[1] },
    { opacity: lying },
  ];
  const showing = animate(back, between(0, 1), TURN, 'linear');
  showing.onfinish = showing.oncancel = () => back.remove();
  animate(card.querySelector('.face'), between(1, 0), TURN, 'linear');
}

/* ---------- back into it ---------- */
/** The page falls away, everything lies where it was, and the card drops into its place. */
export function backToAlbum(album, before) {
  const card = before.querySelector('.deal .kard'),
    place = tapped?.isConnected && album.contains(tapped) ? tapped : null;
  tapped = null;
  if (card && place && idOf(card, place) === place.dataset.id) return shrinkInto(place, card, album, before);
  layOver(before, album);
  const falling = before.animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], {
    duration: 210,
    easing: EASE.leave,
    fill: 'forwards',
  });
  falling.addEventListener('finish', () => {
    layUnder(before);
    falling.cancel();
  });
  growIn(place, '1.22', 420, BOUNCY, 60);
  return falling;
}
/** A card that nobody has yet doesn't say which it is: then it is the one of the empty place it came from. */
const idOf = (card, place) => card.of || (card.matches('.no') && place.matches('.no') && place.dataset.id);

/** The way in, backwards: the card shrinks into its place, and the page behind it sinks. Every piece moves by itself, and they all start and end together. */
function shrinkInto(place, card, album, before) {
  // All reads first. The card floats, so it leaves from where it is.
  const style = getComputedStyle(card),
    home = boxOf(card.parentNode),
    placeBox = boxOf(place),
    [x = '0px', y = '0px'] = style.translate === 'none' ? [] : style.translate.split(' '),
    angle = style.rotate === 'none' ? '0deg' : style.rotate.split(' ').at(-1),
    scaleX = place.offsetWidth / card.offsetWidth,
    scaleY = place.offsetHeight / card.offsetHeight,
    same = card.of && Math.min(scaleX, scaleY),
    height = before.clientHeight,
    from = `translate(${x},${y}) rotateY(${angle}) scale(1,1)`,
    to = `translate(${placeBox.cx - home.cx}px,${placeBox.cy - home.cy}px) rotateY(0deg) scale(${same || scaleX},${same || scaleY})`;
  const timing = { duration: 260, delay: -16, easing: EASE.arrive, fill: 'both' },
    evenly = { ...timing, easing: 'linear' },
    down = [{ transform: 'none' }, { transform: `translateY(${height}px)` }],
    color = Object.assign(document.createElement('i'), { className: 'inkin' });
  layOver(before, album);
  before.inert = true;
  before.style.background = 'transparent';
  before.prepend(color);
  card.style.animation = 'none';
  card.querySelector('video')?.pause();
  const sinking = color.animate(down, timing),
    all = [
      sinking,
      ...$$(':scope>:is(.slab,.acts,.corner),.rword', before).map(element => element.animate(down, timing)),
      card.animate([{ transform: from }, { transform: to }], timing),
      card.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], evenly),
      place.animate(
        [{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1, offset: 0.6 }, { opacity: 1 }],
        evenly,
      ),
    ];
  whenPutAway(
    sinking,
    untilSettled(() => {
      all.forEach(animation => animation.cancel());
      color.remove();
      before.style.background = '';
      card.style.animation = '';
      layUnder(before);
    }),
  );
  return sinking;
}

/* ---------- the album under an open card ----------
   It stays drawn there (.kept, which ui/show-screen.js then leaves alone), so that coming back has nothing to build: it was 60 ms on a slow phone. */
const album = $('#album'),
  keptAlbum = () => $('#album.kept');
let putAway = 0;
export function keepAlbum() {
  album.classList.add('kept');
  album.ariaHidden = 'true';
}
/** Once somebody goes elsewhere it is moved aside at once, and put away when that page has arrived. */
export function moveAlbumAside(next) {
  const kept = keptAlbum();
  if (!kept) return;
  clearTimeout(putAway);
  if (next === kept) kept.ariaHidden = null;
  kept.style.transform = /^(one|album)$/.test(next.id) ? '' : 'translateX(-102%)';
  if (next.id === 'one') return;
  putAway = setTimeout(() => {
    kept.classList.remove('kept');
    if (currentScreen !== kept) kept.hidden = true;
    kept.style.transform = '';
    kept.ariaHidden = null;
  }, 700);
}
// `inert` would style every card in it anew. So the keyboard is sent on from there: to the title of the page in front, or going backwards to its last button.
album.addEventListener('focusin', event => {
  const front = currentScreen;
  if (front.id !== 'one' || !keptAlbum()) return;
  const next = front.contains(event.relatedTarget) ? $$('button', front).at(-1) : front.querySelector('.slab b');
  next?.focus();
});
