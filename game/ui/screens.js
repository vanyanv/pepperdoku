// The pieces every screen is made of. Same names and behavior as in the approved prototype.
//
// A screen registers itself:  VIEW.name = (...args) => ({ ink, cls, title, note, back, body, acts: [[label, fn, cls]], wire(section) })
// and opens with go('name', ...args). `title`, `note` and `body` are HTML: anything a player typed goes through esc() first.
// `body` is wrapped in <div class="in">. Upright that wrapper isn't there (display: contents); on a phone on its side it is the
// left panel, a container of its own with --slab: 0, and the slab and buttons stand beside it. So size art with cqw and cqh, and it fits both.
//
// screens.js imports nothing. main.js hands over the rest once: link({ E, people, cards, audio, native }).

let D = {}; // engine, people, cards, audio, native
export const link = o => {
  D = { ...D, ...o };
};
export const $ = s => document.querySelector(s),
  app = $('#app'),
  INK = k => (k.startsWith('var(') || k[0] === '#' ? k : `var(--${k})`);
const less = matchMedia('(prefers-reduced-motion:reduce)'),
  quieter = new Set();
/** Less motion: the phone asks for it, or the player switched it on in Settings. The class is for the style sheets. */
export const calm = {
  get matches() {
    return less.matches || D.E?.S.set.calm === true;
  },
  addEventListener: (_, f) => quieter.add(f),
};
let wasCalm;
export const calmer = () => {
  const on = calm.matches;
  if (on === wasCalm) return;
  wasCalm = on;
  document.documentElement.classList.toggle('calm', on);
  quieter.forEach(f => f());
};
less.addEventListener?.('change', calmer);
/** Filled by motion.js. While `on` is false every screen does without it. */
export const moves = { on: false };
/** A phone on its side: the picture on the left, the words and buttons on the right. The same query as in app.css. */
export const land = matchMedia('(max-height:540px) and (min-aspect-ratio:1/1)');
/** For anything that comes from the server, another player or an input: safe inside HTML and attributes. */
export const esc = t => String(t ?? '').replace(/[&<>"'`]/g, c => `&#${c.charCodeAt(0)};`);

/* ---------- where the pictures are ---------- */
/** Pepper's poses: curl, sit, sit2, run, run2, party, yarn, wave, box, mail, puzzled, shy. */
const POSE = {
  box: 'b-box.webp',
  curl: 'b-curl.webp',
  mail: 'b-mail.webp',
  party: 'b-party.webp',
  puzzled: 'b-puzzled.webp',
  run: 'b-run.webp',
  run2: 'b-run2.webp',
  shy: 'b-shy.webp',
  sit: 'b-sit.webp',
  sit2: 'b-sit2.webp',
  wave: 'b-wave.webp',
  yarn: 'b-yarn.webp',
}; // whole names, so the build can put its own in
export const poseOf = n => POSE[n];
/** Pepper in an outfit: the big picture, and her head for lists, the calendar and the board. */
export const fitOf = (id = worn()) => `fit/${id}.webp`,
  headOf = (id = worn()) => `fit/${id}-h.webp`;
export const worn = () => D.cards?.wear || 'none';

/* ---------- printed marks ---------- */
const uri = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const X = (d, c = '#0f0d0e') =>
  uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path fill="${c}" d="${d}"/></svg>`);
const cuts = [
  'M4 9L10 4 20 15 30 4 36 9 26 20 36 31 30 36 20 25 9 36 4 30 15 20z',
  'M5 8L9 4 20 14 31 5 36 11 26 20 35 30 31 36 20 26 10 36 4 31 14 20z',
  'M4 10L9 5 20 15 31 4 35 9 25 20 36 30 31 35 20 25 10 35 5 31 15 20z',
];
cuts.forEach((d, i) => app.style.setProperty(`--x${i + 1}`, X(d)));
app.style.setProperty('--xw', X(cuts[0], '#fff'));
app.style.setProperty(
  '--heart',
  uri(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 28"><path fill="#0f0d0e" d="M16 25L5 13V7l4-4h4l3 3 3-3h4l4 4v6z"/></svg>',
  ),
);
app.style.setProperty(
  '--tick',
  uri(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M2 10l6 6L18 4" fill="none" stroke="#fff" stroke-width="4"/></svg>',
  ),
);
export const CLOSE =
  '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 4l24 24M28 4L4 28" stroke="currentColor" stroke-width="7"/></svg>';
export const HEART =
  '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M14 25L3 13V7l4-4h4l3 3 3-3h4l4 4v6z"/></svg>';
export const FISH =
  '<svg class="fish" viewBox="0 0 30 22" aria-hidden="true"><path fill="#ffbe14" stroke="#0f0d0e" stroke-width="2.5" d="M2 11L10 3h9l5 5 5-5v16l-5-5-5 5h-9z"/><path fill="#0f0d0e" d="M8 8h4v4H8z"/></svg>';
export const PAW =
  '<svg viewBox="0 0 20 20" aria-hidden="true"><path fill="#0f0d0e" d="M5 12l3-3h4l3 3v4l-2 2-3-1-3 1-2-2zM1 7l2-2 2 2v3L3 11 1 9zM5 3l2-2 2 2v3L7 7 5 6zM11 3l2-2 2 2v3l-2 1-2-1zM15 7l2-2 2 2v2l-2 2-2-1z"/></svg>';
app.style.setProperty('--paw', uri(PAW.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))); // the gold paw of a perfect board: <i class="gpaw">
/** The seven naps of the daily, `n` of them found. */
export const seven = n =>
  `<span class="seven" role="img" aria-label="${n} of 7 naps found">${Array.from({ length: 7 }, (_, i) => `<i class="${i < n ? 'on' : ''}">${PAW}</i>`).join('')}</span>`;

/* ---------- type that fills a box: the width axis first, then a small squash ---------- */
// How wide every letter is at 1000 px and width 50, 100 and 150 (it is a straight line in between). Knowing this, text is
// fitted by arithmetic: one read of the box, one write, and no layout in between. Letters the font lacks are measured.
const ADV = {
  0: [373, 672, 971],
  1: [328, 634, 941],
  2: [372, 688, 1005],
  3: [366, 684, 1001],
  4: [402, 678, 955],
  5: [366, 678, 989],
  6: [366, 684, 1003],
  7: [322, 613, 903],
  8: [367, 675, 984],
  9: [366, 687, 1009],
  ' ': [100, 263, 425],
  '!': [221, 307, 394],
  '"': [249, 344, 438],
  '#': [545, 851, 1157],
  $: [379, 701, 1023],
  '%': [470, 824, 1179],
  '&': [484, 879, 1275],
  "'": [146, 212, 278],
  '(': [238, 412, 587],
  ')': [238, 418, 598],
  '*': [245, 333, 420],
  '+': [243, 330, 416],
  ',': [206, 350, 494],
  '-': [235, 495, 754],
  '.': [190, 281, 371],
  '/': [278, 559, 840],
  ':': [191, 286, 382],
  ';': [206, 337, 468],
  '<': [245, 463, 682],
  '=': [236, 330, 424],
  '>': [244, 463, 682],
  '?': [391, 700, 1009],
  '@': [527, 1005, 1483],
  AÀÁÂÃÄÅĀĂǞǺ: [380, 787, 1195],
  B: [372, 734, 1097],
  CÇĆ: [371, 727, 1084],
  D: [371, 728, 1085],
  EÈÉÊËĒ: [251, 607, 962],
  F: [250, 564, 877],
  GǴ: [373, 753, 1134],
  H: [372, 750, 1128],
  IÌÍÎÏĨĪ: [187, 350, 513],
  J: [369, 728, 1087],
  K: [383, 704, 1025],
  LĹ: [254, 553, 853],
  M: [605, 1006, 1408],
  NÑŃǸ: [481, 869, 1258],
  OQÒÓÔÕÖŌȪȬ: [369, 749, 1130],
  P: [373, 703, 1033],
  RŔ: [376, 725, 1074],
  SŚ: [375, 737, 1100],
  T: [311, 690, 1069],
  UÙÚÛÜŨŪǕǗǛ: [373, 755, 1137],
  V: [386, 751, 1116],
  W: [609, 1110, 1610],
  X: [404, 753, 1102],
  'Y¥ÝŸȲ': [399, 771, 1143],
  ZŹ: [255, 626, 998],
  '[': [265, 431, 596],
  '\\': [327, 577, 827],
  ']': [265, 431, 597],
  '^': [260, 433, 607],
  _: [333, 701, 1070],
  '`': [173, 367, 561],
  aàáâãäåāǟǻ: [382, 729, 1076],
  bp: [370, 724, 1079],
  cçć: [376, 683, 990],
  d: [370, 732, 1095],
  eèéêëē: [375, 724, 1074],
  f: [289, 544, 799],
  gǵ: [371, 734, 1098],
  h: [370, 719, 1068],
  i: [190, 332, 474],
  j: [195, 348, 502],
  k: [391, 697, 1002],
  lĺ: [185, 333, 481],
  m: [555, 1052, 1550],
  nñńǹ: [370, 715, 1060],
  oòóôõöøōǿȫȭ: [370, 726, 1082],
  q: [370, 727, 1083],
  rŕ: [370, 716, 1062],
  sś: [378, 719, 1060],
  t: [280, 567, 855],
  uùúûüũūǖǘǜ: [372, 713, 1055],
  v: [392, 696, 1000],
  w: [636, 1049, 1462],
  x: [393, 719, 1046],
  yýÿȳ: [407, 696, 985],
  zź: [252, 596, 940],
  '{': [267, 451, 635],
  '|': [154, 240, 326],
  '}': [266, 445, 624],
  '~': [313, 490, 668],
  '¡': [191, 277, 363],
  '¢': [373, 696, 1019],
  '£': [422, 690, 957],
  '¤': [528, 758, 987],
  '¦': [154, 239, 325],
  '§': [349, 707, 1064],
  '¨': [253, 491, 729],
  '©': [458, 811, 1165],
  ª: [233, 397, 561],
  '«': [533, 789, 1044],
  '¬': [304, 540, 777],
  '®': [442, 772, 1102],
  '¯': [194, 500, 806],
  '°': [151, 166, 181],
  '±': [243, 332, 421],
  '²': [194, 411, 628],
  '³': [193, 419, 646],
  '´': [172, 360, 548],
  µ: [371, 713, 1054],
  '¶': [415, 715, 1016],
  '·': [190, 286, 382],
  '¸': [203, 421, 639],
  '¹': [172, 379, 587],
  º: [257, 384, 511],
  '»': [535, 791, 1047],
  '¼': [527, 1064, 1602],
  '½': [510, 1063, 1616],
  '¾': [546, 1103, 1660],
  '¿': [390, 679, 967],
  ÆǢǼ: [469, 1076, 1683],
  Ð: [397, 752, 1107],
  '×': [271, 350, 429],
  ØǾ: [368, 734, 1099],
  Þ: [374, 698, 1023],
  ß: [423, 752, 1080],
  æǣǽ: [569, 1157, 1746],
  ìíîïĩīı: [188, 324, 461],
  ð: [370, 726, 1083],
  '÷': [256, 337, 417],
  þ: [369, 726, 1083],
  Œ: [436, 1072, 1707],
  œ: [560, 1172, 1784],
  '‘’': [136, 231, 326],
  '“”': [273, 416, 558],
  '–': [269, 556, 843],
  '—': [313, 660, 1007],
  '…': [631, 831, 1031],
  '−': [206, 285, 364],
  '•': [197, 329, 460],
};
const adv = {};
for (const k in ADV) for (const c of k) adv[c] = ADV[k];
let probe;
/** The three widths of a text at 1 px, or null when a letter isn't in the font. */
function widths(t) {
  const o = [0, 0, 0];
  for (const c of t) {
    const a = adv[c];
    if (!a) return measured(t);
    o[0] += a[0];
    o[1] += a[1];
    o[2] += a[2];
  }
  return o.map(v => v / 1000);
}
function measured(t) {
  // a nickname in another script: the system's own letters, which don't stretch
  probe ??= document.createElement('canvas').getContext('2d');
  let sum = [0, 0, 0],
    rest = '';
  for (const c of t)
    if (adv[c]) sum = sum.map((v, i) => v + adv[c][i]);
    else rest += c;
  probe.font = '900 100px system-ui,sans-serif';
  const w = probe.measureText(rest).width * 10.3;
  return sum.map(v => (v + w) / 1000);
}
const LB = w => (0.055 * (w - 50)) / 100; // side bearing grows with the width axis
/** How much of that the last letter has on its right: a 7 or a y goes nearly to its edge, and ran out of the box ("57"). */
const RB = t => (/[7vxXYKV]$/.test(t) ? 0.2 : /[149wykALPQRWO]$/.test(t) ? 0.6 : 1);
const sized = new WeakMap();
function draw(el, W, H) {
  const s = el.firstElementChild;
  if (!W || H < 8) {
    s.style.visibility = 'hidden';
    sized.delete(el);
    return;
  }
  const t = s.textContent,
    was = sized.get(el),
    key = `${t}|${W}|${H}`;
  if (was === key) return;
  sized.set(el, key);
  if (!t) return;
  const tall = /[dfklhbtij]/.test(t) ? 0.797 : 0.688,
    F = H / tall,
    m = widths(t).map((v, i) => v * F - F * LB(50 + i * 50) * (1 + RB(t)));
  const w =
    W <= m[0]
      ? 50
      : W >= m[2]
        ? 150
        : W < m[1]
          ? 50 + (50 * (W - m[0])) / (m[1] - m[0])
          : 100 + (50 * (W - m[1])) / (m[2] - m[1]);
  const real = w < 100 ? m[0] + ((m[1] - m[0]) * (w - 50)) / 50 : m[1] + ((m[2] - m[1]) * (w - 100)) / 50,
    sx = Math.min(1.3, W / real);
  s.style.cssText = `font-size:${F.toFixed(2)}px;font-stretch:${w.toFixed(1)}%;transform:translate(${((W - real * sx) / 2 - F * LB(w) * (/^[\dCGOQS]/.test(t) ? 0.62 : 1) * sx).toFixed(2)}px,${(H - F * 0.7775).toFixed(2)}px) scaleX(${sx.toFixed(4)})`;
}
/** How wide a text is at 1 px and this font-stretch, without looking at the page. */
export const textWide = (t, st) => {
  const [a, b] = widths(t);
  return a + ((b - a) * (st - 50)) / 50;
};
/** Fits the text of a .fit box to that box. box: its width and height, when they are known. */
export function fit(el, text, box) {
  if (text != null && el.firstElementChild.textContent !== String(text)) el.firstElementChild.textContent = text;
  draw(el, box ? box[0] : el.clientWidth, box ? box[1] : el.clientHeight);
}
/** Every .fit, title and card name inside `s`: first all reads, then all writes. slab: a new screen, whose slab may have to grow for its note. That is looked at first,
    so that costs no layout of its own. */
export function refit(s = cur, slab) {
  if (slab) grow(s);
  const f = [...s.querySelectorAll('.fit')].map(e => [e, e.clientWidth, e.clientHeight]),
    h = [...s.querySelectorAll('.slab b')].map(e => room(e));
  names(s);
  f.forEach(a => draw(...a));
  h.forEach(a => narrow(...a, 112, 52));
}
const room = e => {
  const c = getComputedStyle(e);
  return [e, e.clientWidth || e.offsetWidth, parseFloat(c.fontSize), parseFloat(c.letterSpacing) || 0];
};
function narrow(e, W, size, gap, most, least) {
  // the widest it can be and still fit its box
  if (!W) return;
  const w = stretch(e.textContent, W, size, gap, most, least);
  if (e.style.fontStretch !== w) e.style.fontStretch = w;
}
function stretch(t, W, size, gap, most, least) {
  const [a, b, c] = widths(t).map(v => v * size + gap * t.length),
    k = W * 0.97 - 1,
    w = k >= c ? 150 : k > b ? 100 + (50 * (k - b)) / (c - b) : k > a ? 50 + (50 * (k - a)) / (b - a) : 50;
  return Math.max(least, Math.min(most, Math.floor(w))) + '%';
}
let extra = 0; /** Browsers on some computers round every letter up to whole pixels, so small text is wider than it should be there. How much, measured once. */
function whole() {
  if (extra) return;
  const e = document.createElement('span'),
    t = 'Strawberries';
  e.textContent = t;
  e.style.cssText =
    'position:absolute;visibility:hidden;white-space:nowrap;font-size:15px;font-weight:900;font-stretch:50%';
  app.append(e);
  extra = Math.max(1, Math.min(1.25, e.getBoundingClientRect().width / 15 / widths(t)[0]));
  e.remove();
}
const NAMES = '#stars .nm,.rq b,#hidden .line>span,.table li b,.podium .nm'; // one word can be as wide as fourteen W
/** Names in a narrow place: the longest word condenses until it fits, and only then gets smaller, down to 15 px. First all reads, then all writes. */
export function names(s = cur, like) {
  // like: a name in a row of the table that is on the screen already, so that new rows needn't be laid out to be measured
  if (s.querySelector(NAMES)) whole();
  const l = [...s.querySelectorAll(NAMES)];
  if (!l.length) return;
  l.forEach(e => {
    if (e.style.fontSize || e.style.fontStretch) e.style.fontSize = e.style.fontStretch = '';
  });
  const one = like || (l[0].closest('.table') && l[0]),
    same =
      one &&
      [one.clientWidth, getComputedStyle(one)].map((v, i) =>
        i ? [parseFloat(v.fontSize), parseFloat(v.fontStretch)] : v,
      ); // rows of the table are all alike
  l.map(e => {
    const c = same ? null : getComputedStyle(e);
    return same ? [e, same[0], ...same[1]] : [e, e.clientWidth, parseFloat(c.fontSize), parseFloat(c.fontStretch)];
  }).forEach(([e, W, size, most]) => {
    if (!W) return;
    const [a, b] = e.textContent
        .split(/\s+/)
        .map(widths)
        .reduce((m, v) => (v[0] > m[0] ? v : m), [0, 0, 0]),
      k = (W - 1) / size / extra,
      now = a + ((b - a) * (most - 50)) / 50;
    if (now <= k) return;
    e.style.fontStretch = Math.max(50, Math.floor(50 + (50 * (k - a)) / (b - a))) + '%';
    if (a > k) e.style.fontSize = Math.max(15, Math.floor(((size * k) / a) * 10) / 10) + 'px';
  });
}
/** A slab title keeps its size and narrows until it clears the corner button. */
export function head(e, t) {
  if (t) e.textContent = t;
  narrow(...room(e), 112, 52);
}
/** The width that title would get for each of these texts, with one look at its box. */
export const heads = (e, texts) => {
  const [, W, size, gap] = room(e);
  return texts.map(t => (W ? stretch(t, W, size, gap, 112, 52) : ''));
};

/* ---------- bigger text: the phone's own setting, or the switch in Settings ---------- */
/** Every size of text that is read is written calc(17px * var(--tx)). Twice as large is the most. */
export function text() {
  const e = document.createElement('i');
  e.style.cssText = 'position:absolute;visibility:hidden;font:-apple-system-body;height:1em;width:0';
  document.body.append(e);
  const apple = CSS.supports('font', '-apple-system-body') ? parseFloat(getComputedStyle(e).fontSize) / 17 : 0;
  e.remove();
  const own = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16,
    tx = Math.max(1, Math.min(2, Math.max(apple, own, D.E?.S.set.large ? 1.3 : 1)));
  app.style.setProperty('--tx', Math.round(tx * 100) / 100);
  app.classList.toggle('large', tx > 1.15);
  app.classList.toggle('huge', tx > 1.5);
  return tx;
}

/* ---------- what you feel and hear ---------- */
const BUZZ = { selection: 5, light: 10, success: [20, 50, 40], error: [30, 40, 50], warning: 60 },
  SOUND = { selection: 'tap', light: 'button', success: 'star', error: 'wrong' };
/** kind: selection, light, success, error or warning. With a second value it is heard too. */
export function feel(kind, heard) {
  if (D.E?.S.set.buzz !== false) {
    const p = BUZZ[kind] || 8;
    if (D.native?.app) D.native.buzz(p);
    else
      try {
        navigator.vibrate?.(p);
      } catch {}
  }
  if (heard && SOUND[kind]) D.audio?.play(SOUND[kind]);
}

/* ---------- screens: a flat sheet of the next color slams over the last ---------- */
export let cur = $('#home');
// No tap is lost. While a screen slides in, a tap waits until it lies still and then presses what is there. Only two kinds are left out:
// the second tap of a double tap, and a tap in the first moment of a screen that came by itself, which was meant for the one before.
let quiet = 0,
  changed = -1e9,
  surprise = 0,
  tapped = { t: -1e9, x: 0, y: 0 },
  finger = null,
  waiting = 0;
/** Something else is in front from now on, and it takes `ms` to arrive. */
export const hush = (ms = 0) => {
  changed = performance.now();
  quiet = Math.max(quiet, changed + ms);
  if (changed - tapped.t > 900) surprise = changed + SURPRISE;
};
/** How many ms until what is in front lies still. */
export const moving = () => Math.max(0, quiet - performance.now());
/** A tap that itself brings up the next screen, before the click of it: that screen is no surprise. */
export const meant = e => {
  tapped = { t: performance.now(), x: e.clientX, y: e.clientY };
};
/** The screen or the sheet in front is still on its way: what is under a finger now isn't what will be there. */
const sliding = () =>
  [cur, $('#panel')].some(e =>
    e.getAnimations().some(a => a.playState === 'running' && a.effect.getTiming().iterations !== Infinity),
  );
/** Two taps so close in time and place that they are one double tap. */
export const twin = (e, was) =>
  performance.now() - was.t < TWICE && Math.hypot(e.clientX - was.x, e.clientY - was.y) < 30;
const TWICE = 260,
  SURPRISE = 200 /* nobody has aimed at something sooner than that */,
  stop = e => {
    e.stopPropagation();
    e.preventDefault();
  };
app.addEventListener(
  'pointerdown',
  e => {
    if (!e.isTrusted || e.button || !e.isPrimary) return;
    const t = performance.now(),
      on = e.target.closest('#board'),
      twice =
        changed >= tapped.t && t - tapped.t < TWICE && Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < 30;
    finger = twice || (!on && t < surprise) ? 'no' : !on && t < quiet ? 'later' : '';
    if (finger) stop(e);
    if (finger !== 'no') press(e.target.closest('button,a'));
  },
  true,
);
app.addEventListener(
  'click',
  e => {
    if (!e.isTrusted || !e.detail) return;
    const was = finger,
      now = performance.now(),
      { clientX: x, clientY: y } = e;
    finger = '';
    if (was) stop(e);
    if (was === 'no') return;
    tapped = { t: now, x, y };
    if (was) {
      clearTimeout(waiting);
      const s = cur,
        press = () => {
          if (cur !== s) return;
          const late = performance.now() > quiet + 400;
          if (!late && sliding()) {
            waiting = setTimeout(press, 16);
            return;
          }
          const b = document.elementFromPoint(x, y)?.closest('button,a');
          if (b) b.click();
          else if (!late) waiting = setTimeout(press, 16);
        };
      waiting = setTimeout(press, Math.max(0, quiet - now));
    }
  },
  true,
);
// The look of a pressed button, in the very frame the finger lands: :active comes up to a tenth of a second later on a touch screen, or not at all
// after a quick tap. In a list that scrolls it waits a moment, so that a swipe doesn't light up what it starts on.
let down = null,
  downT = 0;
const light = () => {
    clearTimeout(downT);
    downT = 0;
    down?.classList.add('down');
  },
  lift = () => {
    clearTimeout(downT);
    downT = 0;
    down?.classList.remove('down');
    down = null;
  };
function press(b) {
  lift();
  if (!b || b.disabled || b.getAttribute('aria-disabled') === 'true') return;
  down = b;
  if (b.closest('.list,#pager,.cal,ol')) downT = setTimeout(light, 50);
  else light();
}
addEventListener(
  'pointerup',
  () => {
    if (!down) return;
    if (downT) light();
    downT = setTimeout(lift, 90);
  },
  { capture: true, passive: true },
);
addEventListener('pointercancel', lift, { capture: true, passive: true });
/** On a computer the page around the game takes the color of the screen, so a poster fills the window. See .around in app.css. */
export const wide = matchMedia('(min-width:640px) and (min-height:541px)');
export function around(ink) {
  document.body.style.setProperty('background-color', ink && wide.matches ? INK(ink) : '');
}
/** The first moments of a movement look the same as standing still. They are skipped, so the first picture after a tap has already moved. */
const lead = (a, ms = 16) => {
  if (!calm.matches) a.currentTime = ms;
  return a;
};
const seen = [],
  first =
    []; /** fn(id, was) after every change of screen, once it has been drawn. `now`: before that, in the same frame. */
export const onShow = (fn, now) => {
  (now ? first : seen).push(fn);
};
/** After the next picture is on the glass: for everything a tap doesn't have to wait for. */
export const after = fn => {
  let done = false;
  const go = () => {
    if (!done) {
      done = true;
      fn();
    }
  };
  requestAnimationFrame(() => setTimeout(go));
  setTimeout(go, 150);
};
/* For the dark around the game on a computer. As body:has(#sheet:not([hidden])) every piece of page that came or went made the browser look at the style of everything on the screen again, 15 ms a time on a slow phone. No :has() above a screen, or on one */
for (const [id, on] of [
  ['sheet', 'sheeted'],
  ['open', 'opening'],
]) {
  const e = $('#' + id);
  new MutationObserver(() => {
    document.body.classList.toggle(on, !e.hidden);
  }).observe(e, { attributes: true, attributeFilter: ['hidden'] });
}
/** Only the screen under a sheet is inert; one that is away is hidden, which is enough. Changing it styles every element in it anew, so that is never done while a finger waits. */
const under = () => {
  const on = !$('#sheet').hidden;
  cancelAnimationFrame(bit);
  for (const s of app.querySelectorAll('.scr')) {
    const v = on && s === cur;
    if (s.id === 'home') bits(s, v);
    else if (s.inert !== v) s.inert = v;
  }
};
/** Home gets it piece by piece, one in every picture: the whole of it at once was 170 elements to style, 25 ms and more on a slow phone. What a finger can reach is free again at once, the posters to its left and right after that. */
let bit = 0;
const bits = (s, v) => {
  const l = [...s.children].flatMap(e => (e === pager ? [...e.children] : e)).filter(e => e.inert !== v),
    step = () => {
      const e = l.shift();
      if (e) {
        e.inert = v;
        bit = requestAnimationFrame(step);
      } else if (s.inert !== v) s.inert = v;
    };
  if (!v) {
    if (s.inert) s.inert = false;
    l.splice(0).forEach(e => {
      if (e.matches('.poster:not(.on)')) l.push(e);
      else e.inert = false;
    });
  }
  step();
};
/** Puts a screen away. What moves on it stops first: the browser doesn't look at a hidden screen's style any more. */
const away = s => {
  if (s.hidden || (moves.on && s.matches('.kept'))) return;
  /* the album under one of its cards: aside() in screen-changes.js */ if (/^(home|play)$/.test(s.id))
    (s.querySelector('.poster.on') || s).classList.add('away');
  /* on home only the poster in front moves, and only that is styled anew */ /* the others are taken out of the page, which stops them too, and the album has a thousand elements to style anew */ after(
    () => {
      if (s !== cur) s.hidden = true;
    },
  );
};
/** A long page takes the whole window of a computer, see "On a computer" in social.css. */
const broad = s => app.classList.toggle('broad', s.classList.contains('long'));
export function show(id, back, slab) {
  const a = cur,
    b = $('#' + id);
  if (a === b) return;
  broad(b);
  hush(calm.matches ? 0 : 220);
  /* until it lies still: at 140 it can be 40 px short, and a tap on a button at the bottom hit what is above it */ cur =
    b;
  b.hidden = false;
  (b.querySelector('.poster.away') || b).classList.remove('away');
  if (b.inert) b.inert = false;
  b.style.zIndex = 5;
  a.style.zIndex = 1;
  document.querySelectorAll('.scr').forEach(s => {
    if (s !== a && s !== b) away(s);
  });
  if (id !== 'home') refit(b, slab); /* home keeps its layout, and home.js has fitted what is new on it */
  const an = moves.on
    ? moves.enter(b, a, back)
    : lead(
        b.animate(
          calm.matches
            ? [{ opacity: 0 }, { opacity: 1 }]
            : [{ transform: `translateY(${back ? -100 : 100}%)` }, { transform: 'none' }],
          { duration: calm.matches ? 160 : 220, easing: calm.matches ? 'linear' : 'cubic-bezier(.3,.7,.1,1)' },
        ),
      );
  an.onfinish = an.oncancel = () => {
    if (cur !== a) away(a);
  };
  first.forEach(f => f(id, a.id));
  after(() => seen.forEach(f => f(id, a.id)));
}
/** The color of the screen that was there leaves upwards, over whatever mid() puts underneath. */
export function wipe(ink, mid) {
  const w = $('#wipe');
  w.style.background = ink;
  w.style.visibility = 'visible';
  mid();
  lead(
    w.animate(
      calm.matches ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: 'none' }, { transform: 'translateY(-101%)' }],
      { duration: calm.matches ? 160 : 220, easing: calm.matches ? 'linear' : 'cubic-bezier(.6,0,.9,.6)' },
    ),
    40,
  ).onfinish = () => {
    w.style.visibility = 'hidden';
  };
}
let tt = 0; /** A line at the top. ms 0 keeps it until the next one; an empty text takes it away. */
export const toast = (t, ms = 2600) => {
  const e = $('#toast');
  clearTimeout(tt);
  e.textContent = t || '';
  e.style.visibility = t ? 'visible' : 'hidden';
  if (t && ms)
    tt = setTimeout(() => {
      e.style.visibility = 'hidden';
    }, ms);
};

/* ---------- the modules that are not needed on the home screen ---------- */
/** A module, and what it needs: asked for together and not one after the other. */
const both = (...l) => Promise.all(l).then(m => m[0]);
const MODS = {
  play: () => import('../board/board-view.js'),
  shop: () => both(import('../screens/packs/pack-shop.js'), import('../screens/album/album.js')),
  album: () => import('../screens/album/album.js'),
  wardrobe: () => both(import('../screens/wardrobe/wardrobe.js'), import('../screens/album/album.js')),
  signin: () => import('../screens/account/sign-in-steps.js'),
  social: () =>
    both(
      import('../screens/friends/friend-requests.js'),
      import('../screens/leaderboard/leaderboard.js'),
      import('../screens/profile/profile.js'),
      import('../screens/album/album.js'),
      import('../screens/account/sign-in-steps.js'),
    ),
  profile: () =>
    both(
      import('../screens/profile/profile.js'),
      import('../screens/album/album.js'),
      import('../screens/account/sign-in-steps.js'),
    ),
  tour: () => import('../screens/welcome/welcome.js'),
  shared: () => both(import('../screens/shared-link/shared-link.js'), import('../screens/album/album.js')),
  duel: () => both(import('../screens/duel/duel.js'), import('../board/board-view.js')),
  hardcore: () => both(import('../screens/hardcore/hardcore.js'), import('../board/board-view.js')),
  news: () => import('../screens/news/news.js'),
  menus: () => import('../screens/menu/menu.js'),
  motion: () => import('../motion/motion.js'),
};
const HOMES = {
  play: 'play end',
  shop: 'packs open treats stars haul odds',
  album: 'album one theirs inside wishes',
  wardrobe: 'wardrobe',
  signin: 'age young email code nick hi account gone guard',
  social: 'table how over asks find review',
  profile: 'who paws records stats sees poster',
  tour: 'hello gift update duel',
  shared: 'shared',
  duel: 'rivals versus round',
  hardcore: 'hardcore fallen',
  news: 'letter news',
  menus: 'levels month endless pictures settings privacy hidden',
};
const where = {};
for (const m in HOMES) for (const v of HOMES[m].split(' ')) where[v] = m;
/** Is there a screen called that? */
export const knows = id => id in where && !/^(play|end|open|odds)$/.test(id);
const loaded = {};
/** The module, loaded once. Rejects when it can't be reached, and the next call tries again. */
// Right after a release a file can be missing for a moment. guard.js, on the website, asks for it until it is there, and then it is loaded once more.
const FILES = {
  play: 'board-view',
  shop: 'pack-shop',
  signin: 'sign-in-steps',
  social: 'friend-requests',
  table: 'leaderboard',
  tour: 'welcome',
  shared: 'shared-link',
  menus: 'menu',
}; // what a module's file is called, where that is another name: guard.js knows them by their files
const WITH = {
    shop: ['album'],
    shared: ['album'],
    wardrobe: ['album'],
    social: ['table', 'profile', 'album', 'signin'],
    profile: ['album', 'signin'],
  },
  mend = (name, stuck) =>
    window.pdMend && navigator.onLine
      ? pdMend(
          [name, ...(WITH[name] || [])].map(n => FILES[n] || n),
          stuck,
        )
      : Promise.resolve(false);
export const lazy = name =>
  (loaded[name] ??= MODS[name]()
    .catch(async e => {
      if (!(await mend(name))) throw e;
      return MODS[name]().catch(e => {
        e.there = true;
        throw e;
      });
    })
    .catch(e => {
      delete loaded[name];
      throw e;
    }));
// Some browsers never ask again for a script that failed, or that got stuck. Then the page itself has to load again, once, and only from the home screen with nothing open. A board that was about to start is in the save.
const afresh = () => cur.id === 'home' && $('#sheet').hidden && D.E.saveNow() === true && !!window.pdReload?.();
/** Play on home says by itself that it waits: see board() in home.js. */
export const carried = () => !!$('#home .twin .busy');
/** The same, for something a player pressed: says so when it takes long or fails, and then resolves to null. */
export async function need(name) {
  const t = setTimeout(() => {
    if (!carried()) toast('One moment…', 0);
  }, 350);
  let m = null,
    no = false;
  const slow = setTimeout(async () => {
    if ((await mend(name, true)) && !m && !no) afresh();
  }, 10000);
  try {
    m = await lazy(name);
  } catch (e) {
    no = true;
    console.error(e);
    if (e?.there && afresh()) return null;
  }
  clearTimeout(t);
  clearTimeout(slow);
  if (no) toast('That did not load. Check your connection and try again.', 4000);
  else if ($('#toast').textContent === 'One moment…') toast('');
  return m;
}

/* ---------- every other screen: one shape, a poster with a black slab ---------- */
export const VIEW = {};
const backs =
  {}; /** Where the back gesture leads from a screen that go() doesn't make: backs of play, end and the like. */
export const setBack = (id, fn) => {
  backs[id] = fn;
};
/** What the corner button, Escape and the phone's back gesture do: closes a sheet first, then leaves the screen. False when there is nothing to go back to. */
export function goBack() {
  if (!$('#sheet').hidden) {
    shut();
    return true;
  }
  if (cur.id === 'home') return false;
  const f = backs[cur.id];
  if (f === null) return true;
  (f || (() => home()))();
  return true;
}
const LONG = 15,
  long = (t, c) => (/^go\b/.test(c) && t.replace(/<[^>]*>/g, '').length > LONG ? `${c} longgo` : c); // "Race Tuna Tornado", "Play level 12,341": more letters than a button beside two others holds
export const buttons = acts =>
  `<div class="acts">${acts.map(([t, , c = '']) => `<button class="${long(t, c)}" ${/\boff\b/.test(c) ? 'aria-disabled="true"' : ''} ${c === 'sel' ? 'aria-pressed="true"' : ''}>${t}</button>`).join('')}</div>`;
const onActs = (s, acts) =>
  s.querySelectorAll(':scope>.acts button').forEach((b, i) => {
    b.onclick = () => {
      feel('light', 1);
      acts[i][1](b);
    };
  });
/** Other buttons on a screen that stays. The ones that are there are only taken away when they say something else. */
export function swap(s, acts) {
  const e = s.querySelector(':scope>.acts'),
    is = [...e.children].map(b => b.textContent).join('|');
  if (is !== acts.map(a => a[0]).join('|')) {
    e.outerHTML = buttons(acts);
    s.style.setProperty('--an', acts.length);
  }
  onActs(s, acts);
}
let trip = 0;
/** Opens VIEW[id](...args) and returns its section. When its module is still on the way it returns a promise of that. */
export function go(id, ...args) {
  const my = ++trip;
  if (!VIEW[id])
    return need(where[id]).then(m =>
      m && my === trip ? (VIEW[id] ? go(id, ...args) : console.error('No screen ' + id)) : null,
    );
  closeSheet();
  const v = VIEW[id](...args),
    s =
      $('#' + id) ||
      app.insertBefore(Object.assign(document.createElement('section'), { id, hidden: true }), $('#wipe'));
  if (!v) return null;
  backs[id] = v.back;
  const rest = `${v.title ? `<div class="slab${v.back === null ? ' lone' : ''}"><b role="heading" aria-level="1" tabindex="-1">${v.title}</b><i>${v.note || ''}</i></div>` : ''}${v.acts ? buttons(v.acts) : ''}${v.back === null ? '' : `<button class="corner" aria-label="Back">${CLOSE}</button>`}`;
  if (v.keep && cur === s) {
    s.querySelectorAll(':scope>:is(.slab,.acts,.corner)').forEach(e => e.remove());
    s.insertAdjacentHTML('beforeend', rest);
  } /* the same page, one step on: its pictures stay */ else
    s.innerHTML = `<div class="in">${v.body || ''}</div>${rest}`;
  {
    const c = `scr${v.acts ? ' has' : ''} ${v.cls || ''}`;
    if (s.className !== c) s.className = c;
    for (const [k, x] of [
      ['--ink', INK(v.ink)],
      ['--an', String(v.acts?.length || 0)],
    ])
      if (s.style.getPropertyValue(k) !== x) s.style.setProperty(k, x);
  } // after what was there is gone, and only what differs: everything in it hears of these two, and taking away the button that has the focus made the browser style all of it once more
  if (v.acts) onActs(s, v.acts);
  const b = s.querySelector(':scope>.corner'),
    sb = s.querySelector('.slab b');
  if (b) b.onclick = v.back || (() => home());
  around(
    /^(paper|k)$/.test(v.ink)
      ? s.querySelector('.in [style*="--c:"]')?.style.getPropertyValue('--c').trim() || 'k'
      : v.ink,
  );
  if (cur === s) {
    broad(s);
    refit(s, true);
  } else show(id, false, true);
  v.wire?.(s);
  if (sb && !s.querySelector('form')) focusOn(sb);
  return s;
}
/** Puts the focus on the title of a new screen once that has been drawn, so the tap doesn't wait for it. */
function focusOn(e) {
  const s = cur;
  after(() => {
    if (cur === s && e.isConnected && $('#sheet').hidden && !s.contains(document.activeElement))
      e.focus({ preventScroll: true });
  });
}
/** With large text the slab grows until its note fits. True when it had to. */
function grow(s) {
  const e = s.querySelector(':scope>.slab'),
    key =
      e &&
      !land.matches &&
      [
        s.id,
        s.className,
        e.className,
        e.innerHTML,
        innerWidth,
        innerHeight,
        app.className,
        app.style.getPropertyValue('--tx'),
      ].join(),
    known = grown.get(key),
    was = s.style.getPropertyValue('--more'),
    put = v => {
      if (v !== was)
        if (v) s.style.setProperty('--more', v);
        else s.style.removeProperty('--more');
    };
  if (!key) {
    put('');
    return false;
  }
  if (known != null) {
    put(known);
    return !!known;
  }
  s.style.removeProperty('--more');
  const over = e.scrollHeight - e.clientHeight,
    v = over > 1 ? over + 'px' : '';
  if (v) s.style.setProperty('--more', v);
  if (grown.size > 60) grown.clear();
  grown.set(key, v);
  return !!v;
}
const grown = new Map(); // by the words and the window: the same page again is laid out once and not twice
export const roomy = (s, only) => {
  if (grow(s) && !only) refit(s);
}; // only: nothing else on the screen depends on how high the slab is
export const each = (s, q, f) =>
  s.querySelectorAll(q).forEach((e, i) => {
    e.onclick = () => f(e, i);
  });
export const some = (n, one, many = one + 's') => `${(Number(n) || 0).toLocaleString('en-US')} ${n === 1 ? one : many}`;

/* ---------- tabs and pages instead of a long list ---------- */
// One row of tabs on top says what this is about, a second row (.seg) only orders it, and what is under them fits the screen. A longer list gets pages.
const ARROW = d =>
    `<svg viewBox="0 0 20 32" aria-hidden="true"><path d="${d < 0 ? 'M16 4L5 16l11 12' : 'M4 4l11 12L4 28'}" fill="none" stroke="currentColor" stroke-width="6"/></svg>`,
  edges = {},
  edge = k => {
    if (edges[k] == null) {
      const e = document.createElement('i');
      e.style.cssText = `position:absolute;height:var(--${k})`;
      app.append(e);
      edges[k] = e.offsetHeight;
      e.remove();
    }
    return edges[k];
  };
/** The room a screen has under what is on top of it, in px, without asking the page. top: how high that is. acts: whether it has buttons. */
export function area(top = 0, acts = true) {
  const w = app.clientWidth,
    h = app.clientHeight,
    tx = +app.style.getPropertyValue('--tx') || 1;
  if (land.matches) return [w - Math.max(282, Math.min(innerWidth * 0.4, 370)) - edge('sl'), h - edge('st') - top];
  return [w, h - edge('st') - edge('sb') - 40 * tx - (acts ? (tx > 1.15 ? 134 : 128) : 66) - top];
}
export const large = v => v * (+app.style.getPropertyValue('--tx') || 1);
/** l: [name, ink, count]. The open one has the color of what is under it. */
export const tabRow = (l, on, name) =>
  `<div class="halves" role="tablist" aria-label="${name}">${l.map(([t, c, n], i) => `<button role="tab" aria-selected="${i === on}" tabindex="${i === on ? 0 : -1}" style="--c:${INK(c)}"><span>${t}</span>${n == null ? '' : `<b>${n.toLocaleString('en-US')}</b>`}</button>`).join('')}</div>`;
/** A tap, or the arrow keys. */
export function onTabs(s, show) {
  const l = [...s.querySelectorAll('.halves [role=tab]')];
  l.forEach((b, i) => {
    b.onclick = () => {
      if (b.getAttribute('aria-selected') !== 'true') show(i);
    };
    b.onkeydown = e => {
      const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: l.length - 1 }[e.key];
      if (l[k]) {
        e.preventDefault();
        l[k].focus({ preventScroll: true });
        if (k !== i) show(k);
      }
    };
  });
}
/** A finger that goes sideways: f(1) for the next one, f(-1) for the one before. */
export function sideways(e, f) {
  let x = 0,
    y = 0;
  e.addEventListener(
    'touchstart',
    v => {
      x = v.touches.length === 1 ? v.touches[0].clientX : NaN;
      y = v.touches[0].clientY;
    },
    { passive: true },
  );
  e.addEventListener(
    'touchend',
    v => {
      const t = v.changedTouches[0],
        a = t.clientX - x,
        b = t.clientY - y;
      if (Math.abs(a) > 50 && Math.abs(a) > 1.6 * Math.abs(b)) f(a < 0 ? 1 : -1);
    },
    { passive: true },
  );
}
/** What is new comes from the side it lies on. dir 0: from nowhere. */
export const glide = (e, dir) => {
  if (e && dir && !calm.matches)
    e.animate(
      [
        { transform: `translateX(${28 * dir}px)`, opacity: 0.4 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 160, easing: 'cubic-bezier(.3,.7,.1,1)' },
    );
};
/** Another tab, order or page of the same screen. again() opens it, and the finger or the keyboard stays on the button it was on. */
export function turnTo(again, dir = 0) {
  feel('selection', 1);
  const s = cur,
    a = document.activeElement,
    i = [...s.querySelectorAll('.acts button')].indexOf(a),
    at = !s.contains(a)
      ? null
      : i >= 0
        ? i
        : a.matches('[role=tab]')
          ? '[role=tab][aria-selected=true]'
          : a.matches('.seg button')
            ? '.seg [aria-pressed=true]'
            : null;
  again();
  if (cur !== s) return;
  glide(s.querySelector('.pg'), dir);
  if (at != null)
    (typeof at === 'number' ? s.querySelectorAll('.acts button')[at] : s.querySelector(at))?.focus({
      preventScroll: true,
    });
}
/** The buttons of a page that is one of several: an arrow at each side, and what else there is between them. to(page) opens another one. */
export const arrows = (at, of, to, ...mid) =>
  of < 2
    ? mid
    : [
        [
          `${ARROW(-1)}<span class="vh">${at ? `Back to page ${at} of ${of}` : 'This is the first page'}</span>`,
          () => at && turnTo(() => to(at - 1), -1),
          at ? 'ar' : 'ar off',
        ],
        ...mid,
        [
          `${ARROW(1)}<span class="vh">${at < of - 1 ? `On to page ${at + 2} of ${of}` : 'This is the last page'}</span>`,
          () => at < of - 1 && turnTo(() => to(at + 1), 1),
          at < of - 1 ? 'ar' : 'ar off',
        ],
      ];
/** The same by swiping over the page. */
export const leaf = (s, at, of, to) => {
  if (of > 1)
    sideways(s.querySelector('.pg'), d => {
      if (at + d >= 0 && at + d < of) turnTo(() => to(at + d), d);
    });
};
export const pageOf = (at, of) => (of > 1 ? ` Page ${at + 1} of ${of}.` : '');
/** Tabs whose panels are all in the page from the start, so a tap only shows one. l: [name, ink, what is in it]. key: whose tabs, so that coming back from a page behind a tab ends at that tab. */
const kept = new Map();
export const openTab = (key, i) => kept.set(key, i);
onShow(id => {
  if (id === 'home' || id === 'table') kept.clear();
});
export const tabs = (key, l) => {
  l = l.filter(t => t[2]);
  const at = Math.min(kept.get(key) || 0, l.length - 1),
    id = key.split(' ')[0];
  return `<div class="page tabbed" data-key="${key}"><div class="halves pf-tabs" role="tablist">${l.map(([t, c], i) => `<button role="tab" id="${id}-t${i}" aria-controls="${id}-p${i}" aria-selected="${i === at}" tabindex="${i === at ? 0 : -1}" style="--c:${INK(c)}">${t}</button>`).join('')}</div><div class="pf-cols">${l.map(([, c, b], i) => `<div class="pf-tab${i === at ? ' on' : ''}" role="tabpanel" id="${id}-p${i}" aria-labelledby="${id}-t${i}" style="--c:${INK(c)}">${b}</div>`).join('')}</div></div>`;
};
/** A tap, the arrow keys, or a finger that goes sideways. */
export function tabbed(s, shown) {
  const page = s.querySelector('.tabbed');
  if (!page) return;
  const bs = [...page.querySelectorAll('[role=tab]')],
    ps = [...page.querySelectorAll('.pf-tab')],
    now = () => Math.min(kept.get(page.dataset.key) || 0, bs.length - 1);
  const show = (i, from = now()) => {
    if (i === from || !bs[i]) return;
    kept.set(page.dataset.key, i);
    feel('selection', 1);
    bs.forEach((b, k) => {
      b.setAttribute('aria-selected', k === i);
      b.tabIndex = k === i ? 0 : -1;
    });
    ps.forEach((e, k) => e.classList.toggle('on', k === i));
    page.scrollTop = 0;
    ps[i].querySelectorAll('.fit').forEach(e => fit(e));
    /* a hidden name has no size to be fitted to */ glide(ps[i], i > from ? 1 : -1);
    shown?.(i);
  };
  onTabs(page, i => show(i));
  sideways(page, d => show(now() + d));
}

/* ---------- Pepper ---------- */
/** Pepper in an outfit. Her eyes are in the same place in every picture. */
export const pep = (id = worn(), now = '') =>
  `<span class="pep ${now}" data-pep><img src="${fitOf(id)}" alt="">${id === 'none' ? '<img class="shut" src="fit/none2.webp" alt="">' : ''}</span>`;
export const still = (img, a, w, l, b) =>
  `<span class="cat" style="--w:${w};--a:${a};--l:${l};--b:${b}"><img src="${img}" alt=""></span>`;
export const cat = (n, w, y, x = 50) =>
  `<img class="who" src="${poseOf(n)}" alt="" style="--w:${w};--y:${y};--x:${x}%">`;
/** The picture at the top of a page: her in what she wears, or in a pose of her own while she wears nothing. */
export const topper = (...pose) =>
  worn() === 'none' ? cat(...pose) : `<span class="pep hat" data-pep><img src="${fitOf()}" alt=""></span>`;
/** What the number on such a poster needs at the top: a sixth of the picture. On a short phone she is smaller for it, on a tall one there is room for both. */
const UNDER = '(100cqh - var(--slab) - var(--lift,0px))*.84 - var(--st) - 8px';
export const cheer = (up = 52) =>
  worn() === 'none'
    ? still(
        poseOf('party'),
        '1000/1093',
        `min(132cqw,66cqh - var(--lift,0px),${UNDER})`,
        'calc(50cqw - var(--w)*.447)',
        'calc(var(--slab) + var(--lift,0px) - var(--w)*.09)',
      )
    : `<span class="cat" style="--w:100%;--a:auto;--l:0;--b:0;height:100%"><span class="pep" style="--w:min(205cqw,104cqh - var(--lift,0px)*1.6,(${UNDER} - ${up}px)/.6);--b:calc(var(--slab) + var(--lift,0px) + ${up}px - var(--w)*.5)"><img src="${fitOf()}" alt=""></span></span>`;
export const HIGH = `calc(var(--slab) + var(--lift,0px) + min(118cqw,60cqh - var(--lift,0px),${UNDER}))`;

/** The poster after a board, a rush or a new outfit: one big word or number, Pepper, and what to do next. lift: how much of it `extra` takes at the bottom, so Pepper stands above that. */
export function end({ ink, big, art, numb, word, note, go, main = 'Play', tabs = [], extra = '', back, lift = 0 }) {
  closeSheet();
  trip++;
  const s = $('#end'),
    acts = [[main, go, 'go'], ...tabs];
  s.style.setProperty('--ink', INK(ink));
  around(ink);
  s.style.setProperty('--an', acts.length);
  s.style.setProperty('--lift', lift + 'px');
  s.className = `scr has ${moves.on ? '' : 'slam'}`;
  backs.end = back;
  s.innerHTML = `<div class="in"><button class="poster" style="--numb:${numb}"><span class="fit"><span>${big}</span></span>${art}</button>${extra}</div><div class="slab lone"><b role="heading" aria-level="1" tabindex="-1">${word}</b><i>${note}</i></div>${buttons(acts)}`;
  const p = s.querySelector('.poster');
  p.setAttribute(
    'aria-label',
    [big, ...[...s.querySelector('.slab').children].map(e => e.textContent), main]
      .join('. ')
      .replace(/([.!?])\. /g, '$1 '),
  );
  let own = false;
  s.onpointerdown = () => {
    own = true;
  }; // the finger that won by holding still has to lift: that is not a tap here
  const mine = f => e => {
    if (own || !e.detail) f(e.currentTarget);
  };
  p.onclick = mine(go);
  [...s.lastElementChild.children].forEach((e, i) => {
    e.onclick = mine(acts[i][1]);
  });
  if (cur === s) refit(s, true);
  else show('end', false, true);
  if (moves.on) moves.ended(s);
  focusOn(s.querySelector('.slab b'));
  return s;
}
/** The game's own address, with a slash at the end. */
export const site = () =>
  D.native?.app
    ? D.native.home.replace(/\/*$/, '/')
    : new URL('.', document.querySelector('link[rel="canonical"]')?.href || location.href.split(/[?#]/)[0]).href;
/** The address of something in the game: 'snow' (a card or an outfit), 'daily#2026-12-28.102', 'level#342.68', 'rush#12'. Each has a page of its own with a preview, made by build.mjs, that opens the game right there (see shared-link.js). */
export const linkTo = (to = '') => site() + (to && 's/' + to);
const SHARED = 'pepperdoku.jpg';
let sharing = false;
const canSend = (data = { text: 'PepperDoku' }) => {
  try {
    return !!navigator.share && (!navigator.canShare || navigator.canShare(data));
  } catch {
    return false;
  }
};
/** Whether a picture can go into this device's own share sheet. */
export const sendsPictures = () => {
  try {
    return (
      !!D.native?.app ||
      (!!navigator.canShare?.({ files: [new File([''], SHARED, { type: 'image/jpeg' })] }) && !!navigator.share)
    );
  } catch {
    return false;
  }
};
/** Shares words, a link and a picture. to: what the link opens, see linkTo(); words that have a link already keep it. picture(): makes the picture, a Blob or null, and keeps it.
 *  The phone's own share sheet where there is one. Everywhere else, and when that one says no, a sheet of ours: copy, save, look at it. Resolves to 'sent', 'closed' or 'menu'. */
export async function share(text, { to = '', picture } = {}) {
  if (sharing) return 'closed';
  sharing = true;
  if (!/https?:/.test(text)) text += ` ${linkTo(to)}`; // the link is in the words: next to a picture, phones lose or double one that comes by itself
  try {
    if (!D.native?.app && !canSend()) return shareMenu(text, picture);
    let blob = null;
    if (picture && sendsPictures()) {
      const slow = setTimeout(() => toast('Drawing the picture…', 6000), 450);
      blob = await Promise.race([picture(), new Promise(r => setTimeout(r, 6000))]).catch(() => null);
      clearTimeout(slow);
      toast('');
    }
    if (D.native?.app) {
      await D.native.share({ text, blob, name: SHARED });
      return 'sent';
    }
    const files = blob ? [new File([blob], SHARED, { type: blob.type })] : null;
    await navigator.share(files && canSend({ files, text }) ? { files, text } : { text });
    return 'sent';
  } catch (e) {
    return e?.name === 'AbortError' ? 'closed' : shareMenu(text, picture);
  } finally {
    sharing = false;
  } // a phone only opens its sheet right after a tap: in ours the next tap is a new one
}
const png = async blob => {
  const i = await createImageBitmap(blob),
    e = document.createElement('canvas');
  e.width = i.width;
  e.height = i.height;
  e.getContext('2d').drawImage(i, 0, 0);
  i.close();
  return new Promise((yes, no) => e.toBlob(b => (b ? yes(b) : no(new Error('no picture'))), 'image/png'));
}; // the only kind a clipboard takes
/** Everything that can be shared, to take along by hand. The words can be selected, in case copying isn't allowed. */
function shareMenu(text, picture) {
  const copies = !!picture && !!navigator.clipboard?.write && typeof ClipboardItem === 'function',
    again = canSend();
  let url = '',
    got = null;
  const p = sheet(
      `<h2 class="ask2">Share it</h2>${picture ? '<div class="sh-pic"><img alt="The picture to share" hidden></div>' : ''}<p class="sh-words" tabindex="0"></p>${again ? row('send', 'Send', 'words and picture', 'go sm') : ''}${row('words', 'Copy words and link', '', again ? 'sm' : 'go sm')}${copies ? row('copy', 'Copy picture', '', 'sm') : ''}${picture ? row('save', 'Save picture', '', 'sm') : ''}`,
      {
        send: async () => {
          const files = got && [new File([got], SHARED, { type: got.type })];
          try {
            await navigator.share(files && canSend({ files, text }) ? { files, text } : { text });
            closeSheet();
          } catch (e) {
            if (e?.name !== 'AbortError' && e?.name !== 'InvalidStateError')
              toast('That didn’t work. Copy it instead.', 4000);
          }
        },
        words: async () => {
          try {
            await navigator.clipboard.writeText(text);
            toast('Copied. Paste it anywhere.');
          } catch {
            const r = document.createRange(),
              g = getSelection();
            r.selectNodeContents(words);
            g.removeAllRanges();
            g.addRange(r);
            let ok = false;
            try {
              ok = document.execCommand('copy');
            } catch {}
            toast(ok ? 'Copied. Paste it anywhere.' : 'The words are selected. Copy them from here.', 4000);
          }
        },
        copy: async () => {
          try {
            await navigator.clipboard.write([
              new ClipboardItem({ 'image/png': Promise.resolve(got || picture()).then(png) }),
            ]);
            toast('Picture copied. Paste it anywhere.');
          } catch {
            toast('This browser can’t copy pictures. Save it instead.', 4000);
          }
        }, // the promise goes in unfinished, or Safari has forgotten the tap
        save: () => {
          if (!url) return toast('The picture isn’t there yet.');
          Object.assign(document.createElement('a'), { href: url, download: SHARED }).click();
          toast('Saved with your downloads.');
        },
      },
    ),
    words = p.querySelector('.sh-words'),
    img = p.querySelector('.sh-pic img');
  words.textContent = text;
  if (img) {
    const wait = k =>
      p
        .querySelectorAll('[data-a="copy"],[data-a="save"]')
        .forEach(b => (k ? b.setAttribute('aria-disabled', 'true') : b.removeAttribute('aria-disabled')));
    wait(true);
    Promise.resolve(picture())
      .catch(() => null)
      .then(b => {
        if (!img.isConnected) return;
        if (!b) {
          img.parentNode.remove();
          p.querySelectorAll('[data-a="copy"],[data-a="save"]').forEach(e => e.remove());
          return;
        }
        got = b;
        url = URL.createObjectURL(b);
        setTimeout(() => URL.revokeObjectURL(url), 6e5);
        img.onload = () => {
          img.hidden = false;
        };
        img.src = url;
        wait(false);
      });
  }
  return 'menu';
}

/* ---------- home: home.js fills these in ---------- */
export const pager = $('#pager');
const plugs = {};
export const plug = o => Object.assign(plugs, o);
/** The posters; with a number, that one: 0 level, 1 daily, 2 modes, 3 cards, 4 outfits, 5 friends. */
export const home = i => {
  closeSheet();
  trip++;
  plugs.home?.(i);
};
/** Posters with today's facts. */
export const posters = () => plugs.posters?.();
/** After Pepper changes clothes: her head on the board and the calendar, the ink of the first poster. */
export const dress = () => {
  app.style.setProperty('--hd', `url("${new URL(headOf(), document.baseURI).href}")`);
  plugs.dress?.();
};

/* ---------- sheets ---------- */
let from = null,
  held = false;
const opened = []; /** fn() when a sheet comes up over a screen. */
export const onSheet = fn => {
  opened.push(fn);
};
/** Rows from the bottom edge. wire maps each data-a to what it does; it gets the button. */
export function sheet(html, wire = {}, { ink, shut: leave } = {}) {
  const s = $('#sheet'),
    p = $('#panel'),
    was = s.hidden;
  if (was) {
    from = document.activeElement;
    if (cur.id === 'play') {
      held = true;
      D.E?.pause();
    }
  }
  s.style.setProperty(
    '--ink',
    ink ? INK(ink) : cur.id === 'play' ? cur.style.getPropertyValue('--ink') : 'rgba(15,13,14,.55)',
  );
  p.innerHTML = html;
  $('#sheet .out').innerHTML = '';
  s.left = leave;
  hush(was && !calm.matches ? 160 : 0);
  const hd = p.querySelector('h2') || p.querySelector('.row');
  hd.id = 'sheetT';
  if (hd.tagName === 'H2') hd.tabIndex = -1;
  s.hidden = false;
  if (!was) p.scrollTop = 0;
  p.querySelectorAll('[data-a]').forEach(b => {
    b.onclick = () => {
      feel('light', 1);
      wire[b.dataset.a]?.(b);
    };
  });
  p.querySelectorAll('.fit').forEach(e => fit(e));
  after(() => {
    if (!was) under();
    if (hd.isConnected && !s.hidden && !p.contains(document.activeElement)) hd.focus({ preventScroll: true });
  });
  if (was)
    lead(
      p.animate(
        calm.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'translateY(100%)' }, { transform: 'none' }],
        { duration: 160, easing: 'cubic-bezier(.3,.7,.1,1)' },
      ),
    );
  if (was) setTimeout(under, calm.matches ? 0 : 360); // once it lies still: see under()
  if (was && moves.on) moves.sheet(p);
  if (was) after(() => opened.forEach(f => f()));
  return p;
}
export function closeSheet() {
  const s = $('#sheet');
  if (s.hidden) return;
  hush();
  s.hidden = true;
  s.left = null;
  if (held) {
    held = false;
    D.E?.resume();
  }
  const f = from,
    c = cur;
  from = null;
  after(() => {
    under();
    if (f?.isConnected && s.hidden && cur === c && !c.contains(document.activeElement))
      f.focus({ preventScroll: true });
  });
}
const shut = () => {
  const f = $('#sheet').left;
  closeSheet();
  f?.();
}; // by Escape, back or a tap outside: a sheet that asks something can hear it
$('#sheet .out').onclick = shut;
addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (goBack()) e.preventDefault();
    return;
  }
  if (e.key !== 'Tab' || $('#sheet').hidden) return;
  const all = [...$('#panel').querySelectorAll('button,a,input,select,[tabindex="0"]')].filter(b => !b.disabled),
    a = document.activeElement;
  if (!all.length) return; // the focus stays in the sheet
  if (e.shiftKey ? a === all[0] || !all.includes(a) : a === all.at(-1)) {
    e.preventDefault();
    (e.shiftKey ? all.at(-1) : all[0]).focus();
  }
});
export const row = (a, t, note = '', cls = '') =>
  `<button class="row ${cls}" data-a="${a}"><span>${t}</span>${note ? `<small>${note}</small>` : ''}</button>`;
/** A switch in a sheet; `on` when it isn't a setting of the save. */
export const sw = (a, t, on = D.E?.S.set[a]) =>
  `<button class="row sm" role="switch" aria-checked="${!!on}" data-a="${a}"><span>${t}</span><span class="sw"></span></button>`;

/* ---------- the window: turned, resized, the keyboard, text of another size ---------- */
let rt = 0;
const again = []; /** fn() after the window changed size, before the next frame. */
export const onResize = fn => {
  again.push(fn);
};
addEventListener('resize', () => {
  cancelAnimationFrame(rt);
  rt = requestAnimationFrame(() => {
    text();
    refit(cur);
    roomy(cur);
    $('#panel')
      .querySelectorAll('.fit')
      .forEach(e => fit(e));
    again.forEach(f => f());
  });
});
onResize(() => {
  for (const k in edges) delete edges[k];
});
