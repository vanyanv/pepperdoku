// How sharp a picture is drawn, game/graphics/draw-pace.js, on pretend screens and chips: node tests/rules/pace.mjs
// A screen shows a frame every hz-th of a second. A chip needs `cost` ms for a frame at full sharpness, less with fewer dots, and never less than `base` ms (the processor's part).
globalThis.devicePixelRatio = 3;
const { pacer } = await import('../../game/graphics/draw-pace.js');
let bad = 0;
const ok = (n, c, x = '') => {
  if (!c) bad++;
  console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : JSON.stringify(x));
};
/** Draws for so many seconds: { fps and dots in the last second, least: the fewest dots there ever were, turns: how often they changed }. */
function run({ hz = 60, cost = 1, base = 0, secs = 20, hitch = 0, slows = 0, p = pacer('a') }) {
  let now = 1000,
    debt = 0,
    dots = 0,
    turns = 0,
    least = 9,
    last = [];
  const end = now + secs * 1000;
  for (let i = 0; now < end; i++) {
    const rate = slows && now > slows * 1000 ? 60 : hz,
      slot = 1000 / rate,
      d = p.dots('a');
    if (dots && d !== dots) turns++;
    dots = d;
    least = Math.min(least, d);
    let ms = Math.max(base, cost * (d / 2) ** 2);
    if (hitch && i % hitch === hitch - 1) ms += 60; // now and then something else is in the way
    debt += ms / slot;
    const n = Math.max(1, Math.ceil(debt - 0.999));
    debt = Math.max(0, debt - n);
    now += n * slot;
    p.frame(now, 'a');
    last.push(now);
  }
  return { fps: last.filter(t => t > now - 1000).length, dots, least, turns };
}
let r;
r = run({ hz: 60, cost: 8 });
ok('60 Hz, a quick chip: full sharpness', r.dots === 2 && r.turns === 0 && r.fps > 58, r);
r = run({ hz: 60, cost: 24 });
ok('60 Hz, a slow chip: fewer dots, 60 again', r.dots < 2 && r.fps > 55, r);
r = run({ hz: 60, cost: 1, base: 33 });
ok('30 whatever is drawn (Low Power Mode): sharp again', r.dots === 2 && r.fps < 35, r);
r = run({ hz: 120, cost: 5 });
ok('120 Hz, a quick chip: full sharpness', r.dots === 2 && r.turns === 0 && r.fps > 115, r);
r = run({ hz: 120, cost: 12 });
ok('120 Hz, a chip that makes 83: fewer dots, close to 120', r.dots < 2 && r.dots >= 1.3 && r.fps > 104, r);
r = run({ hz: 120, cost: 8, hitch: 90 });
ok('120 Hz, a hitch now and then is not a slow chip', r.dots === 2 && r.turns === 0, r);
r = run({ hz: 120, cost: 1, base: 14 });
ok('120 Hz, but the processor makes 70: sharp again', r.dots === 2 && r.least >= 1.3, r);
r = run({ hz: 120, cost: 5, slows: 4, secs: 40 });
ok(
  'a screen that goes from 120 to 60 by itself: sharp again, and it stays so',
  r.dots === 2 && r.turns <= 3 && r.least >= 1.3,
  r,
);
r = run({ hz: 90, cost: 5 });
ok('90 Hz: full sharpness', r.dots === 2 && r.turns === 0 && r.fps > 86, r);
r = run({ hz: 144, cost: 8.2 });
ok('144 Hz: 120 is enough', r.dots === 2 && r.turns === 0, r);
console.log(bad ? `${bad} failed` : 'pace: all passed');
process.exit(bad ? 1 : 0);
