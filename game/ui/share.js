// Sharing words, a link and a picture: one way for the whole game.
import { within } from '../lib/waiting.js';
import { native } from '../platform/iphone.js';
import { canSend, canSharePictures, PICTURE_NAME, sendFromBrowser } from './device-share.js';
import { shareLink } from './share-links.js';
import { openShareSheet } from './share-sheet.js';
import { toast } from './toast.js';

const PICTURE_SLOW = 450, // ms before it says that the picture is being drawn
  PICTURE_LATEST = 6000; // ms after which the words go without it

async function makePicture(picture) {
  const slow = setTimeout(() => toast('Drawing the picture…', PICTURE_LATEST), PICTURE_SLOW),
    blob = await within(picture(), PICTURE_LATEST).catch(() => null);
  clearTimeout(slow);
  toast('');
  return blob || null;
}

let isSharing = false;
/**
 * The phone's own share sheet where there is one. Everywhere else, and when that one says no, a sheet of ours: copy, save, look at it.
 * to: what the link opens, see shareLink(); words that have a link already keep it. picture(): makes the picture, a Blob or null, and keeps it.
 * Resolves to 'sent', 'closed' or 'menu' (our sheet is up).
 */
export async function share(text, { to = '', picture } = {}) {
  if (isSharing) return 'closed';
  isSharing = true;
  // the link is in the words: next to a picture, phones lose or double one that comes by itself
  const words = /https?:/.test(text) ? text : `${text} ${shareLink(to)}`;
  try {
    if (!native.app && !canSend()) return openShareSheet(words, picture);
    const blob = picture && canSharePictures() ? await makePicture(picture) : null;
    if (native.app) await native.share({ text: words, blob, name: PICTURE_NAME });
    else await sendFromBrowser(words, blob);
    return 'sent';
  } catch (error) {
    // a phone only opens its sheet right after a tap: in ours the next tap is a new one
    return error?.name === 'AbortError' ? 'closed' : openShareSheet(words, picture);
  } finally {
    isSharing = false;
  }
}
