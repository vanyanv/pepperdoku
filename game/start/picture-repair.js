// Pictures that didn't come: hidden, because nothing is better than a broken one, and asked for again when the connection is back.
import { $$ } from '../lib/dom.js';
import { isOpen } from '../ui/current-screen.js';

const isPicture = element => element.tagName === 'IMG';
const isHidden = picture => picture.style.visibility === 'hidden';

/** Hides a picture that fails, and shows it once it did come. */
export function hideBrokenPictures() {
  // `true`: these two events don't bubble up to the document
  document.addEventListener(
    'error',
    event => {
      if (isPicture(event.target)) event.target.style.visibility = 'hidden';
    },
    true,
  );
  document.addEventListener(
    'load',
    event => {
      if (isPicture(event.target) && isHidden(event.target)) event.target.style.visibility = '';
    },
    true,
  );
}

/** Home's hidden pictures once more. */
export function askForPicturesAgain() {
  if (!isOpen('home')) return;
  for (const picture of $$('#home img').filter(isHidden)) {
    const address = picture.src;
    picture.src = '';
    picture.src = address;
  }
}
