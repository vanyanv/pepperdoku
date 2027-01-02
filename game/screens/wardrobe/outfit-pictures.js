// Her pictures, ready to be drawn, so an outfit is there the moment somebody asks for it. The sharp ones take 8 MB each once decoded: only a few stay.
// The small ones (7 KB) stay, up to 90: one of them shows in the same frame as the tap, until the sharp one can be drawn.
import { outfitPicture } from '../../art.js';

const MOST_SHARP = 6,
  MOST_SMALL = 90;
/** id -> { image, isReady, wait, giveUp }, the one that was asked for last at the end. wait gives true once it can be drawn, false when it never will. */
const sharp = new Map(),
  small = new Map();

function startLoading(id, address, { isUrgent, decoding }, all) {
  const image = new Image(),
    picture = { image, isReady: false };
  image.decoding = decoding;
  image.fetchPriority = isUrgent ? 'high' : 'low';
  image.alt = '';
  // decode() of a picture that is taken back never ends in Chrome, and then it leaks: so load first
  picture.wait = new Promise((done, failed) => {
    image.onload = done;
    image.onerror = picture.giveUp = failed;
  })
    .then(() => image.decode())
    .then(
      () => (picture.isReady = true),
      () => {
        if (all.get(id) === picture) all.delete(id);
        return false;
      },
    );
  image.src = address;
  return picture;
}
/** Puts it at the end, and lets go of the ones nobody asked for the longest. */
function keep(all, id, picture, most) {
  all.delete(id);
  all.set(id, picture);
  while (all.size > most) all.delete(all.keys().next().value);
  return picture;
}

export function sharpPicture(id, isUrgent) {
  const picture = sharp.get(id) || startLoading(id, outfitPicture(id), { isUrgent, decoding: 'async' }, sharp);
  return keep(sharp, id, picture, MOST_SHARP);
}
export function smallPicture(id, isUrgent) {
  const picture = small.get(id) || startLoading(id, outfitPicture(id, 's'), { isUrgent, decoding: 'sync' }, small);
  return keep(small, id, picture, MOST_SMALL);
}
/** The finger is down: half of the wait is over before it lifts. */
export function hurryPictures(id) {
  smallPicture(id, true);
  sharpPicture(id, true);
}
/** What was on its way and nobody waits for any more makes room on a slow line. */
export function makeRoomFor(id) {
  if (sharp.get(id)?.isReady) return;
  for (const [other, picture] of sharp)
    if (other !== id && !picture.image.complete) {
      picture.image.removeAttribute('src');
      picture.giveUp();
    }
}
