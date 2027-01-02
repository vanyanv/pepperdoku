// The pictures in the wardrobe's grid (7 KB each). All of them are fetched and drawn once as soon as nothing else is going on, and then kept:
// the grid is whole in the first frame. In a long grid only the ones near the screen stay, for a thousand would take 170 MB.
import { cardSmall } from '../../art.js';
import { cards } from '../../state/collection/collection.js';
import { LONG_WARDROBE, outfitsInOrder } from './outfit-order.js';

/** Name of the file -> <img>. An element is only ever in one grid at a time. */
const pictures = new Map();

/** In color once it is hers, otherwise only her outline */
function gridPicture(id) {
  const name = `${cards.own(id) ? 'o' : 'n'}_${id}`;
  let image = pictures.get(name);
  if (!image) {
    image = new Image(180, 240);
    image.alt = '';
    image.decoding = 'sync';
    image.onerror = () => {
      if (pictures.get(name) === image) pictures.delete(name);
    };
    image.src = cardSmall(name);
    pictures.set(name, image);
  }
  return image;
}
function hang(tile) {
  if (!tile.querySelector('img')) tile.prepend(gridPicture(tile.dataset.o));
}
function takeDown(tile) {
  const image = tile.querySelector('img');
  if (!image) return;
  image.remove();
  for (const [name, other] of pictures) if (other === image) pictures.delete(name);
}

/** Gives every tile its picture. In a long grid the rest comes when it is less than a screen away, and goes again. */
export function hangPictures(grid) {
  const tiles = [...grid.querySelectorAll('[data-o]')];
  tiles.slice(0, LONG_WARDROBE).forEach(hang);
  if (tiles.length <= LONG_WARDROBE) return;
  const sight = new IntersectionObserver(
    entries => {
      if (!grid.isConnected) return sight.disconnect();
      for (const { target, isIntersecting } of entries) (isIntersecting ? hang : takeDown)(target);
      return undefined;
    },
    { root: grid, rootMargin: '100% 0px' },
  );
  tiles.slice(LONG_WARDROBE).forEach(tile => sight.observe(tile));
  grid.stopLoading = () => sight.disconnect();
  /** Back from an outfit far down: her row is whole in the first frame */
  grid.hangAround = tile => {
    const at = tiles.indexOf(tile);
    tiles.slice(Math.max(0, at - LONG_WARDROBE / 2), at + LONG_WARDROBE / 2).forEach(hang);
  };
}

export async function loadGridPictures() {
  if (navigator.connection?.saveData) return;
  for (const outfit of outfitsInOrder().slice(0, LONG_WARDROBE))
    await gridPicture(outfit.id)
      .decode()
      .catch(() => {});
}
