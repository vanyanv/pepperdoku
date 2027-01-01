// The picture that goes along when somebody shares: Pepper in what she wears, or a card, under a big word, and who sends it.
// It is drawn on the device, nothing is uploaded, and it never shows where she was on a board.
import { paint } from '../graphics/share-picture-worker.js';
import { INK, fitOf, sendsPictures, share, site } from '../ui/screens.js';
import { cardMedium } from '../art.js';

/* the picture is always in the colors of the day, also when it is sent at night */
const DAY = {
  tomato: '#ff5a36',
  cobalt: '#4f7dff',
  marigold: '#ffbe14',
  pink: '#ff8cbe',
  leaf: '#2fbf6b',
  violet: '#a578ff',
  sky: '#8fc7ff',
  ash: '#aaa2a4',
  paper: '#fff',
  k: '#0f0d0e',
};
const color = k => {
  const v = INK(k);
  return v.startsWith('var(') ? DAY[v.slice(6, -1)] || DAY.tomato : v;
};
const home = () => site().replace(/^https?:\/\/|\/$/g, '');

/** Lets the page draw once: the picture is made in pieces, so nothing that moves has to wait for all of it. */
const breathe = () =>
  new Promise(r => {
    const c = new MessageChannel();
    c.port1.onmessage = r;
    requestAnimationFrame(() => c.port2.postMessage(0));
    setTimeout(r, 60); /* no pictures are drawn while the page is hidden */
  });

let hand = null,
  asked = 0;
const waiting = new Map(),
  to = u => new URL(u, document.baseURI).href;
/** From the worker, or null where that can't be. */
const send = job =>
  new Promise(done => {
    const lost = () => {
      hand = false;
      for (const f of waiting.values()) f(null);
      waiting.clear();
    };
    if (hand === false || !self.Worker || !self.OffscreenCanvas?.prototype.convertToBlob) return done(null);
    try {
      if (!hand) {
        hand = new Worker(new URL('../graphics/share-picture-worker.js', import.meta.url), { type: 'module' });
        hand.onmessage = ({ data: d }) => {
          waiting.get(d.id)?.(d.blob || null);
          waiting.delete(d.id);
        };
        hand.onerror = lost;
      }
      waiting.set(++asked, done);
      hand.postMessage({ id: asked, ...job });
    } catch {
      lost();
      done(null);
    }
  });
/** ink: the color behind her. big: the word on top. title and by: the two lines below. wear: an outfit, when it isn't the one she has on. card: a card's id, for its picture instead of her. */
async function draw({ ink, big, title, by, wear, card }) {
  const what = {
    ink: color(ink),
    gold: color('marigold'),
    big: String(big),
    title: String(title),
    by: String(by),
    her: to(card ? cardMedium(card) : fitOf(wear)),
    card: !!card,
    home: home(),
  };
  return (await send({ ...what, font: to('anybody.woff2') })) || paint(what, breathe);
}
/** One picture to share. It is only drawn once a finger is on the button (ahead), so a poster nobody shares costs nothing. */
export function postcard(what) {
  let made = null;
  const make = () =>
    (made ??= draw(what)
      .catch(() => null)
      .then(b => {
        if (!b) made = null;
        return b;
      }));
  return {
    /** The picture itself, to look at before it is shared. Null when it couldn't be drawn. */
    picture: make,
    /** Whether a picture goes into the share sheet of this device. */
    get goes() {
      return sendsPictures();
    },
    ahead: b => {
      b?.addEventListener('pointerdown', make, { passive: true });
      return b;
    },
    /** to: what the link opens, see linkTo() in screens.js. */
    send: (text, to) => share(text, { to, picture: make }),
  };
}
