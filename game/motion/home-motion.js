// Home: coming back to it, the number of a level that has just been solved, the pictures on the tabs, and the depth of the posters.
import { $, $$ } from '../lib/dom.js';
import { clamp } from '../lib/math.js';
import { moves } from '../ui/motion-slot.js';
import { currentScreen } from '../ui/current-screen.js';
import { rig } from './living-pepper.js';
import { fallAway } from './page-slides.js';
import { whenOver } from './passing-changes.js';
import { flickEars, squeezeEyes } from './pepper-mood.js';
import { animate, BOUNCY, growIn, slideIn, SOFT } from './springs.js';

/* ---------- back home ---------- */
const levelNumber = () => $('.p-level .fit span');
let lastNumber = '';
/** Keeps the number on the level poster, to see later whether it changed. */
export const rememberLevel = () => {
  lastNumber = levelNumber().textContent;
};
/** The page falls away, and home comes a step closer. Gives its animation, and what has to happen once it is on its way. */
export function fallToHome(home, before, from) {
  const falling = fallAway(before, home, from),
    number = levelNumber(),
    old = lastNumber;
  growIn($('#pager'), '.93', 360, SOFT);
  rememberLevel();
  return [
    falling,
    () => {
      // home.js says which poster only after this
      const poster = $('.poster.on'),
        color = poster?.style.getPropertyValue('--ink');
      if (!poster) return;
      // What shows around a poster that is a step away. Not --ink, which everything on home would inherit.
      if (home.style.backgroundColor !== color) home.style.backgroundColor = color;
      if (old && number.textContent !== old && poster === number.closest('.poster')) changeNumber(home, number, old);
    },
  ];
}
/** The old number falls off the poster, and the new one drops into its place. */
function changeNumber(home, number, old) {
  const word = number.parentNode,
    copy = word.cloneNode(true);
  copy.firstElementChild.textContent = old;
  word.after(copy);
  const falling = animate(
    copy,
    [
      { transform: 'none' },
      { transform: 'translateY(-22%) rotate(-3deg)', offset: 0.25 },
      { transform: 'translateY(170%) rotate(16deg)' },
    ],
    560,
    'cubic-bezier(.4,0,.8,.6)',
    260,
    { fill: 'both' },
  );
  whenOver(falling, () => copy.remove());
  const coming = animate(
    word,
    [
      { translate: '0 -140%', scale: '.9 1.2' },
      { translate: '0 0', scale: '1 1' },
    ],
    620,
    BOUNCY,
    480,
  );
  whenOver(coming, () => coming.cancel());
  setTimeout(() => {
    if (currentScreen !== home) return;
    flickEars(0.2);
    squeezeEyes(260);
  }, 640);
}

/* ---------- the tabs ---------- */
/** The picture on a tab does what it stands for. In the order of the tabs. */
const TAB_MOVES = [
  icon => growIn(icon, '.5', 420, BOUNCY),
  icon => slideIn(icon, '0 -9px', 460, BOUNCY),
  icon =>
    animate(
      icon,
      ['0deg', '-22deg', '18deg', '-10deg', '0deg'].map(rotate => ({ rotate })),
      420,
      'ease-in-out',
    ),
  icon => animate(icon, [{ rotate: '-38deg' }, { rotate: '0deg' }], 520, BOUNCY),
  icon =>
    animate(
      icon,
      ['1.45 .7', '.7 1.3', '1.15 .9', '1'].map(scale => ({ scale })),
      420,
      'ease-in-out',
    ),
  icon =>
    animate(
      icon,
      [
        { translate: '0 8px', scale: '1.2 .7' },
        { translate: '0 -5px', scale: '.9 1.15' },
        { translate: '0 0', scale: '1' },
      ],
      420,
      'ease-out',
    ),
];
let currentTab = 0;
new MutationObserver(() => {
  const tabs = $$('#index button'),
    next = tabs.findIndex(tab => tab.getAttribute('aria-current') === 'page');
  if (next < 0 || next === currentTab) return;
  currentTab = next;
  if (!moves.on) return;
  TAB_MOVES[next](tabs[next].querySelector('svg'));
  if (currentScreen.id !== 'home') return;
  rig.stop();
  rig.mountFront();
}).observe($('#index'), { subtree: true, attributes: true, attributeFilter: ['aria-current'] });

/* ---------- the depth of the posters ---------- */
/** What moves on each poster while home scrolls, its large word first. */
const layers = () => $$('#pager .poster').map(poster => [poster.querySelector('.fit'), ...$$('.slab>*', poster)]);
/** Nothing of it is left. */
export const clearDepth = () =>
  $$('#pager .fit,#pager .slab>*').forEach(element => {
    element.style.translate = '';
  });
/** Browsers without scroll-driven animations (motion.css) get the same depth from here. */
function followScrolling() {
  const pager = $('#pager'),
    posters = layers();
  let frame = 0;
  const shift = () => {
    frame = 0;
    if (!moves.on) return;
    const at = pager.scrollLeft / pager.clientWidth || 0;
    posters.forEach((elements, i) => {
      const away = clamp(i - at, -1, 1);
      elements.forEach((element, layer) => {
        element.style.translate = away ? `${(away * (layer ? 24 : 46)).toFixed(2)}% 0` : '';
      });
    });
  };
  pager.addEventListener(
    'scroll',
    () => {
      frame ||= requestAnimationFrame(shift);
    },
    { passive: true },
  );
}
if (!CSS.supports('animation-timeline', 'view()')) followScrolling();
