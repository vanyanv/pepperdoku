// The name of a card in the black bar: one that is too long even in its narrowest letters gets smaller.
import { onResize } from '../../ui/window-size.js';
import { currentScreen } from '../../ui/current-screen.js';
import { fitTitle as head } from '../../ui/text-fit.js';

/** The screens with such a title. */
const SCREENS = /^(one|treats|shared)$/;
const TRIES = 4; // the width doesn't shrink evenly with the size of the letters, so it is measured again

function shrink(title) {
  for (let i = 0; title && i < TRIES; i++) {
    const room = title.clientWidth,
      width = title.scrollWidth;
    if (!room || width <= room + 1) return;
    const size = (parseFloat(getComputedStyle(title).fontSize) * room) / width;
    title.style.fontSize = `${Math.floor(size * 9.8) / 10}px`;
  }
}

/** Makes the title of a screen fit. */
export const fitTitle = screen => shrink(screen.querySelector('.slab b'));

onResize(() => {
  const screen = currentScreen,
    title = screen.querySelector('.slab b');
  if (!SCREENS.test(screen.id)) return;
  title.style.fontSize = '';
  head(title);
  fitTitle(screen);
});
