// The picture that goes along when somebody shares a win or their friend link: Pepper in what she wears, a big word, and who sends it.
// It is drawn on the device, nothing is uploaded, and it never shows where she was on a board.
import { native } from './native.js';
import { INK, fitOf, share } from './ui.js';

const W = 1080, H = 1350, BAR = 236, K = '#0f0d0e', PAPER = '#fff', WIDTHS = ['ultra-condensed', 'extra-condensed', 'condensed', 'semi-condensed', 'normal', 'semi-expanded', 'expanded'];
const NAME = 'pepperdoku.jpg', TYPE = 'image/jpeg', MOST = 900; // how long a tap waits for the picture. Browsers only open the share sheet shortly after a tap, so a slow phone sends the words alone
/** Whether a picture can be sent from here at all. */
const able = () => { try { return !!native.app || !!navigator.canShare?.({ files: [new File([''], NAME, { type: TYPE })] }); } catch { return false; } };
/* the picture is always in the colors of the day, also when it is sent at night */
const DAY = { tomato: '#ff5a36', cobalt: '#4f7dff', marigold: '#ffbe14', pink: '#ff8cbe', leaf: '#2fbf6b', violet: '#a578ff', sky: '#8fc7ff', ash: '#aaa2a4', paper: PAPER, k: K };
const color = k => { const v = INK(k); return v.startsWith('var(') ? DAY[v.slice(6, -1)] || DAY.tomato : v; };
const home = () => (native.app ? native.home : document.querySelector('link[rel="canonical"]')?.href || location.href).replace(/^https?:\/\/|[/?#].*$/g, '');

/** One line in the widest letters that fit, and squashed only when the narrowest don't. up: how far it may be stretched. */
function line(c, text, x, y, size, most, { up = 1, edge = 0 } = {}) {
  let w = 0; for (let i = WIDTHS.length; i--;) { c.font = `900 ${WIDTHS[i]} ${size}px Anybody, system-ui, sans-serif`; w = c.measureText(text).width; if (w <= most) break; }
  const k = Math.min(up, most / w); c.save(); c.translate(up > 1 ? x + (most - w * k) / 2 : x, y); c.scale(k, 1);
  if (edge) { c.lineWidth = edge; c.lineJoin = 'miter'; c.miterLimit = 3; c.strokeStyle = K; c.strokeText(text, 0, 0); } c.fillText(text, 0, 0); c.restore();
}
/** Lets the page draw once: the picture is made in pieces, so nothing that moves has to wait for all of it. */
const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; requestAnimationFrame(() => c.port2.postMessage(0)); setTimeout(r, 60); /* no pictures are drawn while the page is hidden */ });
/** Her picture, unpacked beside the page and not in its way. The old way where that doesn't work. */
const unpack = async src => { try { return await createImageBitmap(await (await fetch(src)).blob()); } catch { const i = new Image(); i.src = src; await i.decode(); return i; } };
/** ink: the color behind her. big: the word on top. title and by: the two lines below. */
async function paint({ ink, big, title, by }) {
  const her = await unpack(fitOf()); await breathe();
  const e = document.createElement('canvas'), c = e.getContext('2d'); e.width = W; e.height = H;
  c.fillStyle = color(ink); c.fillRect(0, 0, W, H); c.fillStyle = PAPER; line(c, big, 50, 338, 390, W - 100, { up: 1.3, edge: 34 }); await breathe();
  c.drawImage(her, -331, 20, 1728, 1728 * her.height / her.width); her.close?.(); await breathe();
  c.fillStyle = K; c.fillRect(0, H - BAR, W, BAR); c.fillStyle = PAPER; line(c, title, 40, H - BAR + 84, 76, W - 80); line(c, by, 40, H - BAR + 148, 46, W - 80); c.fillStyle = color('marigold'); line(c, home(), 40, H - BAR + 204, 42, W - 80);
  c.lineWidth = 20; c.strokeStyle = K; c.strokeRect(0, 0, W, H);
  await breathe(); const blob = await new Promise(r => e.toBlob(r, TYPE, .9)); e.width = e.height = 0; return blob; // Safari keeps the memory of a canvas for a while
}
/** One picture to share. It is only drawn once a finger is on the button (ahead), so a poster nobody shares costs nothing. */
export function postcard(what) {
  let made = null; const draw = () => made ??= paint(what).catch(() => null).then(b => { if (!b) made = null; return b; });
  return {
    /** The picture itself, to look at before it is shared. Null when it couldn't be drawn. */
    picture: draw,
    /** Whether a picture goes along on this device. */
    get goes() { return able(); },
    ahead: b => { if (b && able()) b.addEventListener('pointerdown', draw, { passive: true }); },
    async send(text) { const blob = able() && await Promise.race([draw(), new Promise(r => setTimeout(r, MOST))]); await share(text, blob ? { blob, name: NAME } : {}); },
  };
}
