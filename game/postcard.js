// The picture that goes along when somebody shares: Pepper in what she wears, or a card, under a big word, and who sends it.
// It is drawn on the device, nothing is uploaded, and it never shows where she was on a board.
import { INK, fitOf, sendsPictures, share, site } from './ui.js';

const W = 1080, H = 1350, BAR = 236, K = '#0f0d0e', PAPER = '#fff', WIDTHS = ['ultra-condensed', 'extra-condensed', 'condensed', 'semi-condensed', 'normal', 'semi-expanded', 'expanded'];
const TYPE = 'image/jpeg', TEXT = 34; // TEXT: the highest a letter may reach
/* the picture is always in the colors of the day, also when it is sent at night */
const DAY = { tomato: '#ff5a36', cobalt: '#4f7dff', marigold: '#ffbe14', pink: '#ff8cbe', leaf: '#2fbf6b', violet: '#a578ff', sky: '#8fc7ff', ash: '#aaa2a4', paper: PAPER, k: K };
const color = k => { const v = INK(k); return v.startsWith('var(') ? DAY[v.slice(6, -1)] || DAY.tomato : v; };
const home = () => site().replace(/^https?:\/\/|\/$/g, '');

/** One line in the widest letters that fit. When even the narrowest don't, they get smaller before they are squashed to a fence. up: how far it may be stretched. top: the highest it may reach. */
function line(c, text, x, y, size, most, { up = 1, edge = 0, top } = {}) {
  let w = 0, z = size; const wide = () => { for (let i = WIDTHS.length; i--;) { c.font = `900 ${WIDTHS[i]} ${z}px Anybody, system-ui, sans-serif`; w = c.measureText(text).width; if (w <= most) break; } };
  wide(); if (w * .72 > most) { z = Math.max(size * .4, size * most / (w * .72)); y -= (size - z) * .36; wide(); }
  if (top != null) { const high = c.measureText(text).actualBoundingBoxAscent; if (y - high < top) y = top + high; }
  const k = Math.min(up, most / w); c.save(); c.translate(up > 1 ? x + (most - w * k) / 2 : x, y); c.scale(k, 1);
  if (edge) { c.lineWidth = edge; c.lineJoin = 'miter'; c.miterLimit = 3; c.strokeStyle = K; c.strokeText(text, 0, 0); } c.fillText(text, 0, 0); c.restore();
}
/** How far down a cut-out picture starts, as a part of its height: a tall hat starts sooner. */
function above(i) {
  try { const e = document.createElement('canvas'), n = 64, c = e.getContext('2d', { willReadFrequently: true }); e.width = e.height = n; c.drawImage(i, 0, 0, n, n); const d = c.getImageData(0, 0, n, n).data; for (let y = 0; y < n; y++) { let k = 0; for (let x = 0; x < n; x++) if (d[(y * n + x) * 4 + 3] > 99) k++; if (k > 3) return y / n; } } catch { } return .2;
}
/** Lets the page draw once: the picture is made in pieces, so nothing that moves has to wait for all of it. */
const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; requestAnimationFrame(() => c.port2.postMessage(0)); setTimeout(r, 60); /* no pictures are drawn while the page is hidden */ });
/** Her picture, unpacked beside the page and not in its way. The old way where that doesn't work. */
const unpack = async src => { try { return await createImageBitmap(await (await fetch(src)).blob()); } catch { const i = new Image(); i.src = src; await i.decode(); return i; } };
/** ink: the color behind her. big: the word on top. title and by: the two lines below. wear: an outfit, when it isn't the one she has on. card: a card's id, for its picture instead of her. */
async function paint({ ink, big, title, by, wear, card }) {
  const her = await unpack(card ? `m/${card}.webp` : fitOf(wear)); await breathe();
  const e = document.createElement('canvas'), c = e.getContext('2d'), floor = H - BAR; e.width = W; e.height = H;
  c.fillStyle = color(ink); c.fillRect(0, 0, W, H); c.fillStyle = PAPER; line(c, big, 50, 338, 390, W - 100, { up: 1.3, edge: 34, top: TEXT }); await breathe();
  if (card) { const h = 730, w = h * her.width / her.height; c.save(); c.translate(W / 2, floor - h / 2 - 8); c.rotate(-.05); c.fillStyle = K; c.fillRect(-w / 2 - 6, -h / 2 - 6, w + 36, h + 36); c.fillStyle = PAPER; c.fillRect(-w / 2 - 20, -h / 2 - 20, w + 40, h + 40); c.lineWidth = 12; c.strokeStyle = K; c.strokeRect(-w / 2 - 20, -h / 2 - 20, w + 40, h + 40); c.imageSmoothingQuality = 'high'; c.drawImage(her, -w / 2, -h / 2, w, h); c.restore(); }
  else { const w = 1728, h = w * her.height / her.width, tip = 20 + h * above(her), k = Math.min(1, Math.max(.72, (floor - 330) / (floor - tip))); /* a tall hat would stand on the word */ c.save(); c.translate(W / 2, floor); c.scale(k, k); c.drawImage(her, -331 - W / 2, 20 - floor, w, h); c.restore(); }
  her.close?.(); await breathe();
  c.fillStyle = K; c.fillRect(0, floor, W, BAR); c.fillStyle = PAPER; line(c, title, 40, floor + 84, 76, W - 80); line(c, by, 40, floor + 148, 46, W - 80); c.fillStyle = color('marigold'); line(c, home(), 40, floor + 204, 42, W - 80);
  c.lineWidth = 20; c.strokeStyle = K; c.strokeRect(0, 0, W, H);
  await breathe(); const blob = await new Promise(r => e.toBlob(r, TYPE, .9)); e.width = e.height = 0; return blob; // Safari keeps the memory of a canvas for a while
}
/** One picture to share. It is only drawn once a finger is on the button (ahead), so a poster nobody shares costs nothing. */
export function postcard(what) {
  let made = null; const draw = () => made ??= paint(what).catch(() => null).then(b => { if (!b) made = null; return b; });
  return {
    /** The picture itself, to look at before it is shared. Null when it couldn't be drawn. */
    picture: draw,
    /** Whether a picture goes into the share sheet of this device. */
    get goes() { return sendsPictures(); },
    ahead: b => { b?.addEventListener('pointerdown', draw, { passive: true }); return b; },
    /** to: what the link opens, see linkTo() in ui.js. */
    send: (text, to) => share(text, { to, picture: draw }),
  };
}
