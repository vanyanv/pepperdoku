// The page of the opening itself: its elements, whether it is open, whether it should stand still, and how it talks to pack-shop.js.
const byId = id => document.getElementById(id);

/** Everything in index.html that the opening moves or fills. Looked up once, because most of it changes in every frame. */
export const elements = {
  root: document.documentElement,
  touch: byId('st'), // all of it: fingers are heard here
  world: byId('world'), // where her pack is from, see woken-world.js
  dim: byId('dim'),
  lamp: byId('lamp'),
  room: byId('far'), // the picture behind a rare card
  rays: byId('rays'),
  night: byId('night'),
  soot: byId('soot'),
  face: byId('face'),
  nine: byId('nine'),
  deck: byId('deck'),
  effects: byId('fx'),
  flash: byId('flash'),
  words: byId('t'),
  sound: byId('snd'),
  close: byId('x'),
  buttons: byId('bar'),
};

/**
 * isOpen: an opening is on the screen. hasLeft: its end was told already. run: counts up with every opening and every end: who waited compares it, and
 * stops when it is another one. isCalm: less motion. canBuzz: the player lets the phone shake. effects: what pack-model.js gives, null until it is there.
 */
export const page = { isOpen: false, hasLeft: true, run: 0, isCalm: false, canBuzz: true, effects: null };

{
  const phone = matchMedia('(prefers-reduced-motion:reduce)'),
    look = () => {
      let isCalmOutside = false;
      try {
        isCalmOutside = parent.document.documentElement.classList.contains('calm'); // the player's own choice in Settings
      } catch {}
      page.isCalm = phone.matches || isCalmOutside;
      elements.root.classList.toggle('calm', page.isCalm);
    };
  look();
  phone.addEventListener('change', look);
  addEventListener('message', look); // before opening.js hears the same message, so an opening starts with the right one
}

/** Says something to pack-shop.js: 'ready', 'plain', 'playing' or 'opened'. */
export const tellShop = news => {
  parent.postMessage({ pack: news }, location.origin);
}; // In braces: Safari takes a last call in place of its caller, and then the message seems to come from the page it goes to.

export function buzz(pattern) {
  if (page.canBuzz)
    try {
      navigator.vibrate?.(pattern);
    } catch {}
}
