// Makes the picture chat apps show under a shared link (/s/<id>, see build.mjs): one for every card and outfit outside the family, and one for each
// kind of thing that can be shared besides. Uses Playwright's Chromium, for the game's own letters, and ImageMagick. Outputs land in src/og and are meant to be committed,
// so machines without it can still build. Only pictures whose source changed are made again.
// Usage: node og.mjs   (ALL=1 makes every one of them, SHEET=file.jpg also puts them all on one sheet)
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url)),
  OUT = join(ROOT, 'src/og'),
  NOTE = join(OUT, 'made-from.json');
export const DAY = {
  tomato: '#ff5a36',
  cobalt: '#4f7dff',
  marigold: '#ffbe14',
  pink: '#ff8cbe',
  leaf: '#2fbf6b',
  violet: '#a578ff',
  sky: '#8fc7ff',
  hardcore: '#a578ff',
};
/** What can be shared besides cards and outfits. pic: a file of the game. big: the word on it, and sub the line below. title and text: what the preview says. */
export const FIXED = {
  daily: {
    ink: 'cobalt',
    pic: 'b-curl.webp',
    big: 'Beat my nap?',
    sub: 'The daily puzzle',
    title: 'Can you beat my time?',
    text: 'One cat puzzle a day, the same for everyone. Find where Pepper is napping, and be faster than me.',
  },
  level: {
    ink: 'tomato',
    pic: 'b-puzzled.webp',
    big: 'Can you find her?',
    sub: 'The same level',
    title: 'Can you solve this level, too?',
    text: 'I found every Pepper on this board. It’s your turn.',
  },
  rush: {
    ink: 'marigold',
    pic: 'b-run.webp',
    big: 'Beat my run?',
    sub: 'Pepper Rush',
    title: 'Can you beat my Pepper Rush?',
    text: 'As many boards as you can before the time is up. One wrong guess ends it.',
  },
  endless: {
    ink: 'pink',
    pic: 'b-yarn.webp',
    big: 'It never ends',
    sub: 'Endless',
    title: 'Endless boards, never the same one',
    text: 'Pick a size and find where Pepper is napping. There is always one more.',
  },
  hardcore: {
    ink: 'hardcore',
    pic: 'b-shy.webp',
    big: 'One life',
    sub: 'Hardcore',
    title: 'One life. How far do you get?',
    text: 'Everybody plays the same boards, and the first mistake ends it.',
  },
  duel: {
    ink: 'leaf',
    pic: 'b-party.webp',
    big: '1v1?',
    sub: 'Same board, same time',
    title: 'Race me, 1v1',
    text: 'The same board at the same moment. Whoever finds every Pepper first wins.',
  },
  week: {
    ink: 'violet',
    pic: 'b-sit2.webp',
    big: 'What a week',
    sub: 'Points with friends',
    title: 'My week in PepperDoku',
    text: 'Points with friends, week by week. Come and take my place.',
  },
  month: {
    ink: 'cobalt',
    pic: 'b-sit.webp',
    big: 'Day after day',
    sub: 'A daily streak',
    title: 'My streak in PepperDoku',
    text: 'A nap a day, and not one missed. Come and find Pepper with me?',
  },
  friend: {
    ink: 'cobalt',
    pic: 'b-mail.webp',
    big: 'Be my friend?',
    sub: 'You have mail',
    title: 'Be my friend on PepperDoku?',
    text: 'Open the link, say yes, and we see each other’s scores.',
  },
  secret: {
    ink: 'violet',
    pic: 'b-shy.webp',
    big: 'Family!',
    sub: 'A family card',
    title: 'I found one of Pepper’s family',
    text: 'The rarest cards there are. They hide in every pack.',
  },
  play: {
    ink: 'tomato',
    pic: 'b-box.webp',
    big: 'Where is Pepper?',
    sub: 'A free cat puzzle',
    title: 'Where is Pepper napping?',
    text: 'A cat logic puzzle with more than 15,000 levels. Free, and no ads.',
  },
};
/** Everything that gets a page and a picture: id -> { ink, pic, card, big, sub, title, text }. rules: what packs.js and data.js export. */
export function things({ LIST, PRIZES, WINNABLE, LOOKS, RUNGS, kin }) {
  const all = new Map();
  for (const c of [...LIST, ...(WINNABLE ? PRIZES : [])])
    if (!kin(c)) {
      if (!/^\w+$/.test(c.id) || FIXED[c.id] || all.has(c.id)) throw new Error(`${c.id} can't be the name of a page`);
      const pack = LOOKS[c.pack],
        kind = RUNGS[c.rung],
        from = pack
          ? `From the ${pack.name} pack.`
          : `To earn, never in a pack: ${c.by[0].toLowerCase()}${c.by.slice(1)}.`;
      all.set(c.id, {
        ink: c.outfit ? c.ink : pack?.ink || 'marigold',
        card: !c.outfit,
        pic: c.outfit ? `fit/${c.id}.webp` : `m/${c.id}.webp`,
        big: c.name,
        kind,
        sub: c.outfit ? kind : `${kind} card`,
        by: pack?.name || c.by,
        title: c.name,
        text: `${kind}${c.outfit ? ' for Pepper' : ' card'}. ${from} Find where she is napping, and collect them all.`,
      });
    }
  for (const [id, f] of Object.entries(FIXED)) all.set(id, f);
  return all;
}

/* ---------- drawn in the page ---------- */
async function draw({ ink, src, card, big, sub, by }) {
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

const GAME = join(ROOT, '../game'),
  sum = (...l) => {
    const h = createHash('sha256');
    for (const x of l) h.update(x).update('\0');
    return h.digest('hex').slice(0, 12);
  };
const JPG = ['-strip', '-sampling-factor', '4:2:0', '-interlace', 'Plane', '-quality', '44']; // about 60 KB each, and still clean around the letters
const look = game => sum(draw.toString(), JPG.join(' '), readFileSync(join(game, 'anybody.woff2')));
const from = (t, game, how) =>
  sum(how, readFileSync(join(game, t.pic)), JSON.stringify([DAY[t.ink], t.big, t.sub, t.by]));
const noted = () => (existsSync(NOTE) ? JSON.parse(readFileSync(NOTE, 'utf8')) : {});
/** The ids whose picture doesn't belong to today's game any more, or is missing. */
export function stale(all, game = GAME) {
  const made = noted(),
    how = look(game);
  return [...all]
    .filter(([id, t]) => made[id] !== from(t, game, how) || !existsSync(join(OUT, id + '.jpg')))
    .map(([id]) => id);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const all = things({ ...(await import('../game/packs.js')), ...(await import('../game/data.js')) }),
    made = process.env.ALL ? {} : noted(),
    how = look(GAME),
    todo = process.env.ALL ? [...all.keys()] : stale(all);
  mkdirSync(OUT, { recursive: true });
  for (const n of readdirSync(OUT))
    if (n.endsWith('.jpg') && !all.has(n.slice(0, -4))) {
      rmSync(join(OUT, n));
      console.log('  gone: ' + n);
    }
  for (const id of Object.keys(made)) if (!all.has(id)) delete made[id];
  if (todo.length) {
    const { chromium } = createRequire(import.meta.url)(
        process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright',
      ),
      b = await chromium.launch({
        executablePath: process.env.CHROME || '/usr/bin/google-chrome',
        args: ['--no-sandbox'],
      }),
      p = await b.newPage(),
      data = (n, type) => `data:${type};base64,${readFileSync(join(GAME, n)).toString('base64')}`;
    await p.setContent(
      `<style>@font-face{font-family:Anybody;font-weight:400 900;font-stretch:50% 150%;src:url(${data('anybody.woff2', 'font/woff2')})}</style>`,
    );
    if (!(await p.evaluate(async () => (await document.fonts.load('900 40px Anybody')).length)))
      throw new Error('The letters did not load');
    for (const id of todo) {
      const t = all.get(id);
      execFileSync('convert', ['png:-', ...JPG, join(OUT, id + '.jpg')], {
        input: Buffer.from(await p.evaluate(draw, { ...t, ink: DAY[t.ink], src: data(t.pic, 'image/webp') }), 'base64'),
      });
      made[id] = from(t, GAME, how);
    }
    await b.close();
  }
  writeFileSync(
    NOTE,
    JSON.stringify(Object.fromEntries(Object.entries(made).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1) + '\n',
  );
  const sizes = [...all.keys()].map(id => readFileSync(join(OUT, id + '.jpg')).length);
  console.log(
    `${todo.length} made, ${all.size} in all: ${(sizes.reduce((a, b) => a + b, 0) / 1048576).toFixed(1)} MB, the biggest ${(Math.max(...sizes) / 1024).toFixed(0)} KB`,
  );
  if (process.env.SHEET)
    execFileSync('montage', [
      ...[...all.keys()].map(id => join(OUT, id + '.jpg')),
      '-resize',
      '300x',
      '-geometry',
      '+4+4',
      '-tile',
      '10x',
      '-quality',
      '82',
      process.env.SHEET,
    ]);
}
