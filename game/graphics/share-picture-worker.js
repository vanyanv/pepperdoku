// The picture of share-picture.js, drawn. Where a browser can draw in a worker this happens beside the page, so nothing on the screen waits for it. Everywhere else the page does the same, in pieces.
const beside = typeof document === 'undefined',
  canvas = (w, h) =>
    beside ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
const W = 1080,
  H = 1350,
  BAR = 236,
  K = '#0f0d0e',
  PAPER = '#fff',
  WIDTHS = ['ultra-condensed', 'extra-condensed', 'condensed', 'semi-condensed', 'normal', 'semi-expanded', 'expanded'];
const TYPE = 'image/jpeg',
  TEXT = 34; // TEXT: the highest a letter may reach

/** One line in the widest letters that fit. When even the narrowest don't, they get smaller before they are squashed to a fence. up: how far it may be stretched. top: the highest it may reach. */
function line(c, text, x, y, size, most, { up = 1, edge = 0, top } = {}) {
  let w = 0,
    z = size;
  const wide = () => {
    for (let i = WIDTHS.length; i--;) {
      c.font = `900 ${WIDTHS[i]} ${z}px Anybody, system-ui, sans-serif`;
      w = c.measureText(text).width;
      if (w <= most) break;
    }
  };
  wide();
  if (w * 0.72 > most) {
    z = Math.max(size * 0.4, (size * most) / (w * 0.72));
    y -= (size - z) * 0.36;
    wide();
  }
  if (top != null) {
    const high = c.measureText(text).actualBoundingBoxAscent;
    if (y - high < top) y = top + high;
  }
  const k = Math.min(up, most / w);
  c.save();
  c.translate(up > 1 ? x + (most - w * k) / 2 : x, y);
  c.scale(k, 1);
  if (edge) {
    c.lineWidth = edge;
    c.lineJoin = 'miter';
    c.miterLimit = 3;
    c.strokeStyle = K;
    c.strokeText(text, 0, 0);
  }
  c.fillText(text, 0, 0);
  c.restore();
}
/** How far down a cut-out picture starts, as a part of its height: a tall hat starts sooner. */
function above(i) {
  try {
    const n = 64,
      c = canvas(n, n).getContext('2d', { willReadFrequently: true });
    c.drawImage(i, 0, 0, n, n);
    const d = c.getImageData(0, 0, n, n).data;
    for (let y = 0; y < n; y++) {
      let k = 0;
      for (let x = 0; x < n; x++) if (d[(y * n + x) * 4 + 3] > 99) k++;
      if (k > 3) return y / n;
    }
  } catch {}
  return 0.2;
}
/** Her picture, unpacked. The old way where that doesn't work. */
const unpack = async src => {
  try {
    return await createImageBitmap(await (await fetch(src)).blob());
  } catch (e) {
    if (beside) throw e;
    const i = new Image();
    i.src = src;
    await i.decode();
    return i;
  }
};
/** The words are those of postcard(). ink, gold: colors, written out. her: the picture's address. home: the last line. */
export async function paint({ ink, gold, big, title, by, her: src, card, home }, breathe) {
  const her = await unpack(src);
  await breathe();
  const e = canvas(W, H),
    c = e.getContext('2d'),
    floor = H - BAR;
  c.fillStyle = ink;
  c.fillRect(0, 0, W, H);
  c.fillStyle = PAPER;
  line(c, big, 50, 338, 390, W - 100, { up: 1.3, edge: 34, top: TEXT });
  await breathe();
  if (card) {
    const h = 800,
      w = (h * her.width) / her.height;
    c.save();
    c.translate(W / 2, floor - h / 2 - 8);
    c.rotate(-0.05);
    c.shadowColor = 'rgba(15,13,14,.55)';
    c.shadowBlur = 34;
    c.shadowOffsetX = 14;
    c.shadowOffsetY = 20;
    c.imageSmoothingQuality = 'high';
    c.drawImage(her, -w / 2, -h / 2, w, h);
    c.restore();
  } else {
    const w = 1728,
      h = (w * her.height) / her.width,
      tip = 20 + h * above(her),
      k = Math.min(1, Math.max(0.72, (floor - 330) / (floor - tip)));
    /* a tall hat would stand on the word */ c.save();
    c.translate(W / 2, floor);
    c.scale(k, k);
    c.drawImage(her, -331 - W / 2, 20 - floor, w, h);
    c.restore();
  }
  her.close?.();
  await breathe();
  c.fillStyle = K;
  c.fillRect(0, floor, W, BAR);
  c.fillStyle = PAPER;
  line(c, title, 40, floor + 84, 76, W - 80);
  line(c, by, 40, floor + 148, 46, W - 80);
  c.fillStyle = gold;
  line(c, home, 40, floor + 204, 42, W - 80);
  c.lineWidth = 20;
  c.strokeStyle = K;
  c.strokeRect(0, 0, W, H);
  await breathe();
  const blob = await (beside
    ? e.convertToBlob({ type: TYPE, quality: 0.9 })
    : new Promise(r => e.toBlob(r, TYPE, 0.9)));
  e.width = e.height = 0;
  return blob; // Safari keeps the memory of a canvas for a while
}
/** As a worker: see draw() in share-picture.js. Without the game's own letters there is no picture, and then the page draws it. */
let letters;
const font = url =>
  (letters ??= (async () => {
    const f = new FontFace('Anybody', `url(${url}) format('woff2')`, { weight: '400 900', stretch: '50% 150%' });
    self.fonts.add(f);
    await f.load();
  })());
if (beside)
  onmessage = async ({ data: { id, font: url, ...what } }) => {
    try {
      await font(url);
      postMessage({ id, blob: await paint(what, () => {}) });
    } catch {
      postMessage({ id });
    }
  };
