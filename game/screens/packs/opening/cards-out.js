// The five cards come out of the pack: the prints that are ready, and the pictures of the others until their print is there.
import { wait } from '../../../lib/waiting.js';
import { startsFaceDown } from './great-card.js';
import { fitCard, takePrint } from './opening-cards.js';
import { leave } from './opening-end.js';
import { glowOf } from './opening-packs.js';
import { elements, page } from './opening-page.js';
import { opening } from './opening-state.js';
import { inTime } from './quiet-work.js';

/** One printed card becomes one that lies on the table, under those before it. */
function layOnTable(item, place, count) {
  const card = opening.hand[place],
    element = document.createElement('div'),
    isFaceDown = place === count - 1 && startsFaceDown(card);
  element.className = 'card';
  element.append(item.canvas);
  element.style.zIndex = 20 - place;
  element.style.setProperty('--g', glowOf(card));
  elements.deck.append(element);
  fitCard(item);
  Object.assign(item, {
    card,
    element,
    x: 0,
    y: 0,
    r: 0,
    s: 1,
    light: 1,
    gone: 0,
    vx: 0,
    vy: 0,
    vr: 0,
    isFaceDown,
    sleeps: true,
  });
  item.foil.sleep?.(); // she wakes up once her card is on top
  item.foil.set(0, 0, isFaceDown ? 1 : 0);
  item.foil.render(performance.now());
  item.foil.draw();
  return item;
}

const PRINT_WITHIN = 260, // ms after the tear: nobody sees the difference, because the light is still bright
  GIVE_UP = 9000; // ms. Then the five cards are shown without all of this

/** The print of a card if it is made in time, otherwise its picture, and the print when it comes. */
async function cardInTime(picture, place) {
  const print = opening.prints[place],
    early = await Promise.race([print.catch(() => null), wait(PRINT_WITHIN)]);
  if (early) return early;
  const item = await Promise.any([picture, print]);
  if (!item.isPicture) return item;
  const { run } = page;
  print.then(
    made => run === page.run && !item.gone && takePrint(item, made),
    error => {
      console.warn('opening: ' + (error?.message || error));
      if (run === page.run && item.isFaceDown) leave(); // it can't be turned over without
    },
  );
  return item;
}

/** Lays them all on the table, in the order they were dealt. False when this opening is over, or can't go on: then it has ended already. */
export async function layCards() {
  const { run } = page;
  let items;
  try {
    items = await inTime(Promise.all(opening.pictures.map(cardInTime)), GIVE_UP);
  } catch (error) {
    console.warn('opening: ' + (error?.message || error));
    if (run === page.run) leave();
    return false;
  }
  if (run !== page.run) return false;
  opening.deck = items.map((item, place) => layOnTable(item, place, items.length));
  opening.at = 0;
  return true;
}
