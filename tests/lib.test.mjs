// The small general helpers in game/lib: what goes in, what comes out, and the odd cases that once differed from copy to copy.
// node tests/lib.test.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { asCount, asObject } from '../game/lib/checked-values.js';
import { glColorOf, hexOf, mixColors, rgbOf } from '../game/lib/colors.js';
import * as dates from '../game/lib/dates.js';
import { $, $$ } from '../game/lib/dom.js';
import { lessMotion } from '../game/lib/less-motion.js';
import { average, clamp, easeInOut, mix, relativeSpread } from '../game/lib/math.js';
import { counted, formatNumber, numberWord, plural } from '../game/lib/numbers.js';
import { loadPicture, makeCanvas, makeDrawing } from '../game/lib/pictures.js';
import { randomBetween, randomHex, randomItem, seededRandom } from '../game/lib/random.js';
import { readJson, readText, writeJson, writeText } from '../game/lib/storage.js';
import { capitalize, escapeHtml, joinWords } from '../game/lib/text.js';
import { afterFrame, nextFrame, wait, whenIdle, within } from '../game/lib/waiting.js';
import { releaseChip, startShader } from '../game/lib/webgl.js';
import { createWorkerJobs } from '../game/lib/worker-jobs.js';

let failed = 0;
function check(what, fine) {
  if (!fine) failed++;
  console.log(`${fine ? 'ok  ' : 'FAIL'} ${what}`);
}
/** The same value, also for lists and objects. */
function same(what, got, wanted) {
  const fine = Object.is(got, wanted) || JSON.stringify(got) === JSON.stringify(wanted);
  check(fine ? what : `${what}: ${JSON.stringify(got)} instead of ${JSON.stringify(wanted)}`, fine);
}

/* ---------- math ---------- */
same(
  'clamp keeps what is inside and stops at both ends',
  [5, -1, 11].map(v => clamp(v, 0, 10)),
  [5, 0, 10],
);
same('clamp: the lower end wins when the two cross', clamp(5, 8, 2), 8);
same(
  'mix goes from the first to the second',
  [0, 0.25, 1].map(p => mix(10, 20, p)),
  [10, 12.5, 20],
);
same('easeInOut is slow at both ends', [0, 0.25, 0.5, 1].map(easeInOut), [0, 0.15625, 0.5, 1]);
same('average', average([1, 2, 6]), 3);
same('average of nothing is no number', average([]), NaN);
same('relativeSpread is 0 when all are the same', relativeSpread([4, 4, 4]), 0);
same('relativeSpread is measured against the average', relativeSpread([2, 4, 4, 4, 5, 5, 7, 9]), 0.4);

/* ---------- random ---------- */
/** How boards and packs each rolled before they shared one generator. */
function oldRoll(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
check(
  'seededRandom rolls what boards and packs always rolled',
  [0, 1, -7, 2166136261, 4294967295].every(start => {
    const now = seededRandom(start),
      then = oldRoll(start);
    return Array.from({ length: 200 }).every(() => now() === then());
  }),
);
{
  const roll = seededRandom(1);
  same(
    'seededRandom from 1: these three numbers, for ever',
    [roll(), roll(), roll()],
    [0.6270739405881613, 0.002735721180215478, 0.5274470399599522],
  );
}
check(
  'randomBetween stays between',
  Array.from({ length: 500 }, () => randomBetween(-2, 3)).every(v => v >= -2 && v < 3),
);
same('randomItem finds everything', new Set(Array.from({ length: 300 }, () => randomItem('abc'))).size, 3);
same('randomItem of nothing is undefined', randomItem([]), undefined);
check('randomHex: two characters a byte', /^[0-9a-f]{16}$/.test(randomHex(8)) && randomHex(8) !== randomHex(8));

/* ---------- dates ---------- */
same(
  'a minute, an hour, a day',
  [dates.MINUTE_MS, dates.HOUR_MS, dates.DAY_MS],
  [60 * 1000, 60 * 60 * 1000, 24 * 60 * 60 * 1000],
);
same(
  'localDay goes by the clock of the device, also just before midnight',
  dates.localDay(new Date(2026, 0, 5, 23, 59)),
  '2026-01-05',
);
same('utcDay goes by UTC', dates.utcDay(Date.UTC(2026, 11, 31, 23, 59)), '2026-12-31');
same('dayNumber counts from 1970', [dates.dayNumber('1970-01-01'), dates.dayNumber('1970-02-01')], [0, 31]);
same('a day number gives its day back', dates.utcDay(dates.dayNumber('2028-02-29') * dates.DAY_MS), '2028-02-29');
check('isDay: a leap day exists', dates.isDay('2028-02-29'));
check(
  'isDay: no February 30, no 13th month, no other way to write it, nothing else',
  !['2027-02-29', '2026-02-30', '2026-13-01', '2026-1-5', ' 2026-01-05', '2026-01-05T00:00', '', null, undefined].some(
    dates.isDay,
  ),
);
same('dayInWords', dates.dayInWords('2026-12-24'), 'December 24');
same(
  'dayInWords with other parts',
  dates.dayInWords('2026-12-24', { weekday: 'long', month: 'short', day: 'numeric' }),
  'Thursday, Dec 24',
);
same('dayInWords for no day', dates.dayInWords('never'), 'Invalid Date');
same(
  'daysInMonth',
  [dates.daysInMonth(2026, 2), dates.daysInMonth(2028, 2), dates.daysInMonth(2026, 12)],
  [28, 29, 31],
);
same(
  'blanksBeforeMonth: a month that starts on Monday, Thursday and Sunday',
  [dates.blanksBeforeMonth(2026, 6), dates.blanksBeforeMonth(2026, 1), dates.blanksBeforeMonth(2026, 2)],
  [0, 3, 6],
);
same('formatClock', [0, 59999, 102000, 3599000, 3843000].map(dates.formatClock), [
  '0:00',
  '0:59',
  '1:42',
  '59:59',
  '1:04:03',
]);

/* ---------- numbers and words ---------- */
same('formatNumber', [1204, 0, 1234567].map(formatNumber), ['1,204', '0', '1,234,567']);
same('formatNumber: 0 for what is no number', [undefined, null, NaN, 'x'].map(formatNumber), ['0', '0', '0', '0']);
same('plural', [plural(1, 'card'), plural(2, 'card'), plural(0, 'life', 'lives')], ['card', 'cards', 'lives']);
same('counted', [counted(1, 'life', 'lives'), counted(1204, 'card')], ['1 life', '1,204 cards']);
same('numberWord', [0, 1, 10, 11].map(numberWord), ['No', 'One', 'Ten', '11']);
check(
  'escapeHtml leaves nothing that could become a tag or end an attribute',
  !/[<>"'`]/.test(escapeHtml(`<a href="x" o='y'>\``)),
);
same('escapeHtml', escapeHtml('a & <b>'), 'a &#38; &#60;b&#62;');
same('escapeHtml: nothing stays nothing, 0 stays 0', [null, undefined, 0].map(escapeHtml), ['', '', '0']);
same('joinWords', [[], ['a'], ['a', 'b'], ['a', 'b', 'c']].map(joinWords), ['', 'a', 'a and b', 'a, b and c']);
same('capitalize', ['two cards', 'x', ''].map(capitalize), ['Two cards', 'X', '']);

/* ---------- checked values ---------- */
same(
  'asObject: only an object with names in it',
  [asObject({ a: 1 }), asObject([1]), asObject(null), asObject('a')],
  [{ a: 1 }, {}, {}, {}],
);
same('asCount rounds down and stops at the most', [asCount(3.9), asCount(12, 10)], [3, 10]);
same(
  'asCount: 0 for anything else',
  [-1, NaN, Infinity, '5', null, undefined].map(v => asCount(v)),
  [0, 0, 0, 0, 0, 0],
);

/* ---------- colors ---------- */
same('rgbOf and back', [rgbOf('#ff8000'), hexOf([255, 128, 0])], [[255, 128, 0], '#ff8000']);
same('hexOf rounds and writes two places each', hexOf([0.4, 9.6, 255]), '#000aff');
same('glColorOf goes from 0 to 1', glColorOf('#ff0033'), [1, 0, 0.2]);
same(
  'mixColors: part is how much of the second',
  [0, 0.5, 1].map(p => mixColors('#000000', '#ffffff', p)),
  ['#000000', '#808080', '#ffffff'],
);

/* ---------- storage ---------- */
const kept = new Map();
globalThis.localStorage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, String(v)) };
same('storage keeps a text', [writeText('a', 'one'), readText('a')], [true, 'one']);
same('storage keeps a list', [writeJson('b', [1, 2]), readJson('b')], [true, [1, 2]]);
kept.set('broken', '{');
same(
  'storage: null for what isn’t there and what can’t be read',
  [readText('none'), readJson('none'), readJson('broken')],
  [null, null, null],
);
const refuse = () => {
  throw Error('refused');
};
globalThis.localStorage = { getItem: refuse, setItem: refuse };
same(
  'storage: a browser that refuses breaks nothing',
  [readText('a'), readJson('a'), writeText('a', 'b'), writeJson('a', {})],
  [null, null, false, false],
);

/* ---------- the page, pictures and the graphics chip, with stand-ins ---------- */
const classes = new Set();
globalThis.document = {
  querySelector: s => `first ${s}`,
  querySelectorAll: s => new Set([`all ${s}`]),
  documentElement: { classList: { contains: c => classes.has(c) } },
  createElement: () => ({ getContext: (kind, options) => ({ kind, options }) }),
};
same('$ finds the first, $$ gives a real list', [$('b'), $$('b')], ['first b', ['all b']]);
same('$$ looks inside what it is given', $$('b', { querySelectorAll: () => ['inside'] }), ['inside']);
const asksForLess = false;
globalThis.matchMedia = () => ({
  get matches() {
    return asksForLess;
  },
});
globalThis.window = globalThis;
globalThis.self = globalThis;
same('lessMotion: no', lessMotion(), false);
classes.add('calm');
same('lessMotion: set in the game', lessMotion(), true);
classes.clear();
{
  const { width, height } = makeCanvas(3, 4);
  same('makeCanvas', [width, height], [3, 4]);
  const [, often] = makeDrawing(3, 4, true),
    [, seldom] = makeDrawing(3, 4);
  same('makeDrawing', [often.options.willReadFrequently, seldom.options.willReadFrequently], [true, false]);
}
globalThis.fetch = async url => ({ ok: url !== 'gone', status: 404, blob: async () => 'blob' });
globalThis.createImageBitmap = async (blob, options) => options;
same('loadPicture multiplies in what is see-through', await loadPicture('a'), { premultiplyAlpha: 'premultiply' });
same('loadPicture asStored leaves the colors alone', await loadPicture('a', { asStored: true }), {
  premultiplyAlpha: 'premultiply',
  colorSpaceConversion: 'none',
});
same('loadPicture fails when it isn’t there', await loadPicture('gone').catch(e => e.message), 'gone 404');
{
  const done = [],
    gl = {
      createShader: type => `shader ${type}`,
      shaderSource: (shader, text) => done.push(text),
      compileShader: shader => done.push(shader),
      getExtension: () => ({ loseContext: () => done.push('released') }),
    };
  same(
    'startShader gives the shader and starts building it',
    [startShader(gl, 7, 'text'), done],
    ['shader 7', ['text', 'shader 7']],
  );
  releaseChip(gl);
  releaseChip(null);
  same('releaseChip gives the chip back, and doesn’t mind when there is none', done.at(-1), 'released');
}

/* ---------- waiting ---------- */
same('within gives what came in time', await within(Promise.resolve('here'), 1000), 'here');
same('within gives up quietly', await within(new Promise(() => {}), 5), undefined);
{
  const from = performance.now();
  await wait(20);
  check('wait waits', performance.now() - from > 15);
}
{
  const order = [];
  globalThis.requestAnimationFrame = draw =>
    setTimeout(() => {
      draw();
      order.push('drawn');
    }, 1);
  await nextFrame().then(() => order.push('next'));
  await afterFrame().then(() => order.push('after'));
  same('nextFrame and afterFrame go on with the frame', order, ['drawn', 'next', 'drawn', 'after']);
  globalThis.requestAnimationFrame = () => 0;
  await Promise.all([nextFrame(), afterFrame()]);
  check('a hidden page, which draws nothing, doesn’t hold them up', true);
}
{
  const asked = [];
  check('whenIdle without an idle browser waits a moment', await new Promise(done => whenIdle(() => done(true), 1, 2)));
  globalThis.requestIdleCallback = (work, options) => asked.push(options) && 1;
  check(
    'whenIdle gives a handle that isn’t 0',
    whenIdle(() => {}, 400, 30),
  );
  same('whenIdle says how long it may take at most', asked, [{ timeout: 400 }]);
}

/* ---------- jobs for a worker ---------- */
/** A worker that answers, unless the job tells it to keep quiet. */
function pretend(made) {
  const worker = {
    ended: false,
    terminate: () => (worker.ended = true),
    postMessage(job) {
      if (job.bad) throw Error('can’t be sent');
      if (!job.quiet) setTimeout(() => worker.onmessage({ data: { id: job.id, answer: job.say } }), job.after || 0);
    },
  };
  made.push(worker);
  return worker;
}
{
  const made = [],
    { ask, stop } = createWorkerJobs({ start: () => pretend(made), answerOf: a => a.answer });
  same('nothing starts before the first job', made.length, 0);
  same(
    'everybody gets their own answer, whatever comes first',
    await Promise.all([ask({ say: 'slow', after: 15 }), ask({ say: 'fast' })]),
    ['slow', 'fast'],
  );
  same('one worker for all', made.length, 1);
  same('no answer is null', await ask({}), null);
  same('a job that can’t be sent is null', await ask({ bad: true }), null);
  same('and the next one works', await ask({ say: 'again' }), 'again');
  const open = ask({ quiet: true });
  stop();
  same('stop ends the worker and who waits gets null', [await open, made[0].ended], [null, true]);
  same('after stop the next job starts a new one', [await ask({ say: 'new' }), made.length], ['new', 2]);
  const broken = ask({ quiet: true });
  made[1].onerror();
  same('it broke: null, and no other worker', [await broken, await ask({ say: 'x' }), made.length], [null, null, 2]);
}
{
  const made = [],
    { ask } = createWorkerJobs({ start: () => pretend(made), answerOf: a => a.answer, tryAgain: true }),
    open = ask({ quiet: true });
  made[0].onerror();
  same('tryAgain: it broke, and the next job starts a new one', [await open, await ask({ say: 'y' })], [null, 'y']);
  const never = createWorkerJobs({ start: refuse, answerOf: a => a, canStart: () => false });
  same('a browser that can’t: null', await never.ask({}), null);
  const refused = createWorkerJobs({ start: refuse, answerOf: a => a });
  same('a browser that refuses: null', await refused.ask({}), null);
}

/* ---------- the rule ---------- */
{
  const folder = new URL('../game/lib/', import.meta.url),
    outside = readdirSync(folder).filter(file =>
      [...readFileSync(new URL(file, folder), 'utf8').matchAll(/^import .* from '([^']+)'/gm)].some(
        ([, from]) => !from.startsWith('./'),
      ),
    );
  same('lib imports nothing from outside lib', outside, []);
}

console.log(failed ? `\n${failed} failed` : '\nall fine');
process.exit(failed ? 1 : 0);
