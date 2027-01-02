// The poster after a board, a Rush or a new outfit: one big word or number, Pepper, and what to do next.
import { $ } from '../lib/dom.js';
import { inkColor } from '../ui/app-element.js';
import { buttonRow } from '../ui/buttons.js';
import { currentScreen } from '../ui/current-screen.js';
import { moves } from '../ui/motion-slot.js';
import { focusTitle, setBack, startTrip } from '../ui/open-screen.js';
import { colorAround, showScreen } from '../ui/show-screen.js';
import { fitScreen } from '../ui/text-fit.js';

/** What a screen reader says for the whole poster: everything on it as sentences. */
const spoken = parts => parts.join('. ').replace(/([.!?])\. /g, '$1 ');

/**
 * Shows it, and returns its section. big: the word or number. art: Pepper, see pepperCheering(). numb: how high the number stands, a CSS length.
 * word, note: for the slab. main, go: the big button, and a tap anywhere. tabs: more buttons. extra: HTML at the bottom of the poster.
 * lift: how many px `extra` takes, so Pepper stands above it. back: what back does, see setBack()
 */
export function endPoster({
  ink,
  big,
  art,
  numb,
  word,
  note,
  go,
  main = 'Play',
  tabs = [],
  extra = '',
  back,
  lift = 0,
}) {
  startTrip();
  const screen = $('#end'),
    buttons = [[main, go, 'go'], ...tabs];
  screen.style.setProperty('--ink', inkColor(ink));
  colorAround(ink);
  screen.style.setProperty('--an', buttons.length);
  screen.style.setProperty('--lift', lift + 'px');
  screen.className = `scr has ${moves.on ? '' : 'slam'}`;
  setBack('end', back);
  const poster = `<button class="poster" style="--numb:${numb}"><span class="fit"><span>${big}</span></span>${art}</button>`,
    slab = `<div class="slab lone"><b role="heading" aria-level="1" tabindex="-1">${word}</b><i>${note}</i></div>`;
  screen.innerHTML = `<div class="in">${poster}${extra}</div>${slab}${buttonRow(buttons)}`;
  wirePoster(screen, buttons, big);
  if (currentScreen === screen) fitScreen(screen, true);
  else showScreen('end', false, true);
  if (moves.on) moves.ended(screen);
  focusTitle(screen.querySelector('.slab b'));
  return screen;
}

function wirePoster(screen, buttons, big) {
  const poster = screen.querySelector('.poster'),
    [[main, go]] = buttons,
    slabWords = [...screen.querySelector('.slab').children].map(element => element.textContent);
  poster.setAttribute('aria-label', spoken([big, ...slabWords, main]));
  // the finger that won by holding still has to lift: that is not a tap here
  let hasTouched = false;
  screen.onpointerdown = () => {
    hasTouched = true;
  };
  const onTap = run => event => {
    if (hasTouched || !event.detail) run(event.currentTarget);
  };
  poster.onclick = onTap(go);
  [...screen.lastElementChild.children].forEach((button, i) => {
    button.onclick = onTap(buttons[i][1]);
  });
}
