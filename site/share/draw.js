// Draws one preview, 1200 x 630. It runs inside a browser's page and is handed over as text, so it can use nothing from outside itself.
// After a change that shows, raise DRAWING in pictures.js.

/** ink: the color behind. src: Pepper's picture. card: is that a card? big, sub, by: see FIXED in texts.js. Returns a png as base64 text. */
export async function draw({ ink, src, card, big, sub, by }) {
  const W = 1200,
    H = 630,
    K = '#0f0d0e',
    PAPER = '#fff',
    EDGE = 14,
    SPINE = 104,
    WIDTHS = ['ultra-condensed', 'extra-condensed', 'condensed', 'semi-condensed', 'normal'];
  const e = document.createElement('canvas'),
    c = e.getContext('2d'),
    i = new Image();
  e.width = W;
  e.height = H;
  i.src = src;
  await i.decode();
  const font = (z, w) => {
      c.font = `900 ${w} ${z}px Anybody`;
      c.wordSpacing = `${z * 0.07}px`;
    },
    wide = (t, z, w) => {
      font(z, w);
      return c.measureText(t).width;
    };
  c.fillStyle = ink;
  c.fillRect(0, 0, W, H);
  c.imageSmoothingQuality = 'high';
  c.lineJoin = 'miter';
  c.miterLimit = 3;
  // the picture: Pepper stays inside the middle 630, which is all a square preview shows
  let room;
  if (card) {
    const h = 500,
      w = 375,
      x = 750,
      y = 314;
    room = 480;
    c.save();
    c.translate(x, y);
    c.rotate(0.05);
    c.fillStyle = K;
    c.fillRect(-w / 2 - 8, -h / 2 - 8, w + 38, h + 38);
    c.fillStyle = PAPER;
    c.fillRect(-w / 2 - 16, -h / 2 - 16, w + 32, h + 32);
    c.lineWidth = 9;
    c.strokeStyle = K;
    c.strokeRect(-w / 2 - 16, -h / 2 - 16, w + 32, h + 32);
    c.drawImage(i, -w / 2, -h / 2, w, h);
    c.restore();
  } else {
    // only what isn't empty, as large as it fits
    const n = 256,
      t = document.createElement('canvas'),
      d = t.getContext('2d', { willReadFrequently: true });
    t.width = t.height = n;
    d.drawImage(i, 0, 0, n, n);
    const a = d.getImageData(0, 0, n, n).data;
    let l = n,
      r = 0,
      u = n,
      b = 0;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        if (a[(y * n + x) * 4 + 3] > 60) {
          l = Math.min(l, x);
          r = Math.max(r, x + 1);
          u = Math.min(u, y);
          b = Math.max(b, y + 1);
        }
    const X = i.naturalWidth / n,
      Y = i.naturalHeight / n,
      bw = (r - l) * X,
      bh = (b - u) * Y,
      k = Math.min(560 / bh, 540 / bw),
      w = bw * k,
      h = bh * k,
      x = Math.min(790 - w / 2, 1200 - SPINE - 24 - w),
      y = h < 500 ? (H - h) / 2 : H - EDGE - h;
    room = Math.max(430, Math.min(500, x - 44 - 14));
    c.drawImage(i, l * X, u * Y, bw, bh, x, y, w, h);
  }
  // the word: up to three lines, broken where it gets largest, each in the widest letters that fit
  const words = big.split(' '),
    cuts = [];
  const cut = (at, l) => {
    if (at === words.length) return cuts.push(l);
    if (l.length < 3) for (let j = at + 1; j <= words.length; j++) cut(j, [...l, words.slice(at, j).join(' ')]);
  };
  cut(0, []);
  const HIGH = 400,
    STEP = 0.86;
  let best = null;
  for (const l of cuts) {
    let z = Math.min(250, HIGH / (l.length * STEP));
    for (const t of l) z = Math.min(z, (z * room) / wide(t, z, WIDTHS[0]));
    const even = Math.max(...l.map(t => t.length));
    if (!best || z > best.z + 1 || (z > best.z - 1 && even < best.even)) best = { l, z, even };
  }
  const { l, z } = best,
    step = z * STEP,
    top = 44,
    x = 44,
    tall = l.length * step + 126,
    from = Math.max(top, (H - tall) / 2);
  l.forEach((t, j) => {
    const y = from + z * 0.74 + j * step;
    let w = WIDTHS.length - 1;
    while (w && wide(t, z, WIDTHS[w]) > room) w--;
    font(z, WIDTHS[w]);
    c.lineWidth = Math.max(14, z * 0.11);
    c.strokeStyle = K;
    c.strokeText(t, x, y);
  });
  l.forEach((t, j) => {
    const y = from + z * 0.74 + j * step;
    let w = WIDTHS.length - 1;
    while (w && wide(t, z, WIDTHS[w]) > room) w--;
    font(z, WIDTHS[w]);
    c.fillStyle = PAPER;
    c.fillText(t, x, y);
  });
  // what it is, on a black strip, and where it is from
  let y = from + l.length * step + 26;
  const strip = (t, size, back, front) => {
    let s = size,
      w = WIDTHS.length - 1;
    while (w > 1 && wide(t, s, WIDTHS[w]) > room - 32) w--;
    while (wide(t, s, WIDTHS[w]) > room - 32) s -= 1;
    const v = c.measureText(t).width;
    c.fillStyle = back;
    c.fillRect(x - 6, y, v + 32, size + 18);
    c.fillStyle = front;
    c.fillText(t, x + 10, y + size * 0.5 + 9 + s * 0.35);
    y += size + 18;
  };
  strip(sub, 40, K, PAPER);
  if (by) strip(by, 32, PAPER, K);
  c.fillStyle = K;
  c.fillRect(W - SPINE, 0, SPINE, H);
  c.save();
  c.translate(W - SPINE / 2 - 5, H / 2);
  c.rotate(-Math.PI / 2);
  font(66, 'normal');
  c.textAlign = 'center';
  c.fillStyle = '#ffbe14';
  c.fillText('PepperDoku', 0, 23);
  c.restore();
  c.lineWidth = EDGE * 2;
  c.strokeStyle = K;
  c.strokeRect(0, 0, W, H);
  return e.toDataURL('image/png').split(',')[1];
}
