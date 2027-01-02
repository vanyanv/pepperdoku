// With large text the black slab grows until its note fits.
import { app } from './app-element.js';
import { landscape } from './display-mode.js';

// What was measured, by the words and the window: the same page again is laid out once and not twice
const measured = new Map(),
  MOST_KEPT = 60;

/** Everything that decides how high the slab of this screen has to be. Empty when there is nothing to grow. */
function slabKey(screen, slab) {
  if (!slab || landscape.matches) return '';
  return [
    screen.id,
    screen.className,
    slab.className,
    slab.innerHTML,
    innerWidth,
    innerHeight,
    app.className,
    app.style.getPropertyValue('--tx'),
  ].join();
}

/** Makes the slab as high as its note needs. True when it had to grow. */
export function growSlab(screen) {
  const slab = screen.querySelector(':scope>.slab'),
    key = slabKey(screen, slab),
    was = screen.style.getPropertyValue('--more');
  const put = more => {
    if (more === was) return;
    if (more) screen.style.setProperty('--more', more);
    else screen.style.removeProperty('--more');
  };
  if (!key) {
    put('');
    return false;
  }
  const known = measured.get(key);
  if (known != null) {
    put(known);
    return !!known;
  }
  screen.style.removeProperty('--more');
  const over = slab.scrollHeight - slab.clientHeight,
    more = over > 1 ? over + 'px' : '';
  if (more) screen.style.setProperty('--more', more);
  if (measured.size > MOST_KEPT) measured.clear();
  measured.set(key, more);
  return !!more;
}
