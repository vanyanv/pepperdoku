// The picture that goes along when somebody shares: Pepper in what she wears, or a card, under a big word, and who sends it.
// It is drawn on the device, nothing is uploaded, and it never shows where she was on a board.
import { createWorkerJobs } from '../lib/worker-jobs.js';
import { paint } from '../graphics/share-picture-worker.js';
import { inkColor } from '../ui/app-element.js';
import { outfitAddress } from './pepper-pictures.js';
import { share } from '../ui/share.js';
import { siteAddress } from '../ui/share-links.js';
import { BLACK, DAY_INKS } from '../data/inks.js';
import { cardMedium } from '../art.js';

/** The picture is always in the colors of the day, also when it is sent at night. */
const INKS = { ...DAY_INKS, ash: '#aaa2a4', paper: '#fff', k: BLACK };
/** An ink by its name, or a color written out, as a color written out. */
function colorOf(ink) {
  const css = inkColor(ink);
  return css.startsWith('var(') ? INKS[css.slice('var(--'.length, -1)] || INKS.tomato : css;
}
/** The address of the game, as it is read: pepperdoku.vercel.app */
const readableSite = () => siteAddress().replace(/^https?:\/\/|\/$/g, '');

const HIDDEN = 60; // ms: no pictures are drawn while the page is hidden
/** Lets the page draw once: the picture is made in pieces, so nothing that moves has to wait for all of it. */
const breathe = () =>
  new Promise(done => {
    const channel = new MessageChannel();
    channel.port1.onmessage = done;
    requestAnimationFrame(() => channel.port2.postMessage(0));
    setTimeout(done, HIDDEN);
  });

/** The worker lies in another folder than the page. */
const fromPage = address => new URL(address, document.baseURI).href;
/** ask gives null when the worker can't draw it. */
const { ask } = createWorkerJobs({
  start: () => new Worker(new URL('../graphics/share-picture-worker.js', import.meta.url), { type: 'module' }),
  answerOf: answer => answer.blob,
  canStart: () => self.Worker && self.OffscreenCanvas?.prototype.convertToBlob,
});
/**
 * ink: the color behind her. big: the word on top. title and by: the two lines below. wear: an outfit, when it isn't the one she has on.
 * card: a card's id, for its picture instead of her
 */
async function draw({ ink, big, title, by, wear, card }) {
  const picture = {
    ink: colorOf(ink),
    gold: colorOf('marigold'),
    big: String(big),
    title: String(title),
    by: String(by),
    her: fromPage(card ? cardMedium(card) : outfitAddress(wear)),
    card: !!card,
    home: readableSite(),
  };
  return (await ask({ ...picture, font: fromPage('anybody.woff2') })) || paint(picture, breathe);
}

/**
 * One picture to share, for what draw() says. It is only drawn once a finger is on the button (ahead), so a poster nobody shares costs nothing.
 *   picture()        draws it, once: a Blob, or null when it couldn't be drawn. To look at before it is shared
 *   ahead(button)    draws it as soon as the button is touched. Gives the button back
 *   send(text, to)   shares it with these words. to: what the link opens, see shareLink() in ui/share-links.js
 */
export function postcard(what) {
  let drawing = null;
  async function drawOnce() {
    const blob = await draw(what).catch(() => null);
    if (!blob) drawing = null; // the next tap tries again
    return blob;
  }
  const picture = () => (drawing ??= drawOnce());
  return {
    picture,
    ahead(button) {
      button?.addEventListener('pointerdown', picture, { passive: true });
      return button;
    },
    send: (text, to) => share(text, { to, picture }),
  };
}
