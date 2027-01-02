// Springs, and the ways to move something: animate() for one thing, timeline() for everything of one moment.
// The rule for all of motion/: what a tap asked for is on the screen first. Motion plays on top of it, takes no taps, and the next tap ends it.
// Only transforms and opacity are moved, so the browser does it by itself and the page has nothing to do meanwhile.
import { mix } from '../lib/math.js';

/* ---------- springs, written out as CSS curves ---------- */
const POINTS = 32;
/** damping: below 1, and the smaller it is the more it swings. length: how long it takes to rest */
function springCurve(damping, length = 1) {
  const swing = Math.sqrt(1 - damping * damping),
    points = [];
  for (let i = 0; i < POINTS; i++) {
    const t = (i / POINTS) * 5.2 * length,
      left = Math.exp(-damping * t * 1.6),
      wave = Math.cos(swing * t * 1.6) + (damping / swing) * Math.sin(swing * t * 1.6);
    points.push(+(1 - left * wave).toFixed(4));
  }
  return `linear(${[...points, 1].join(',')})`;
}
/** Browsers before 2023 don't know linear(...): they get a curve that is close. */
export const HAS_SPRINGS = CSS.supports('transition-timing-function', 'linear(0,1)');
export const SOFT = HAS_SPRINGS ? springCurve(0.72) : 'cubic-bezier(.2,1.3,.4,1)';
export const BOUNCY = HAS_SPRINGS ? springCurve(0.46, 1.15) : 'cubic-bezier(.2,1.7,.4,1)';
const isSpring = curve => /^linear\(/.test(curve);
/** The numbers of a spring: where it is after equal steps of time. */
const pointsOf = curve => curve.slice('linear('.length, -1).split(',').map(Number);
/** When a spring has gone this much of its way (0 to 1), as a part of its time. */
export function springReaches(part) {
  const points = isSpring(SOFT) ? pointsOf(SOFT) : [0, 0.6, 1],
    i = points.findIndex(point => point >= part);
  return (i - (points[i] - part) / (points[i] - points[i - 1])) / (points.length - 1);
}

/* ---------- springs in Safari ----------
   It can't hand linear(...) to the part of it that moves things by itself: the page has to do it, and an iPhone shows what the page does at 60 pictures
   a second, not at 120. So there a spring is written into the frames, point by point, and the browser runs those alone. In CSS, where frames can't
   be written, it gets the nearest curve. window.pdSafari = true does the same in Chrome: tests/speed/glide.cjs looks whether everything here keeps to it. */
const WRITES_SPRINGS_OUT = HAS_SPRINGS && !!(window.GestureEvent || window.pdSafari),
  NEAREST_CURVE = 'cubic-bezier(.2,1.5,.4,1)', // for two values that aren't written alike
  NUMBER = /-?(?:\d*\.)?\d+(?:e-?\d+)?/g;

document.documentElement.style.setProperty('--soft', WRITES_SPRINGS_OUT ? 'cubic-bezier(.3,1.25,.5,1)' : SOFT);
document.documentElement.style.setProperty('--bouncy', WRITES_SPRINGS_OUT ? 'cubic-bezier(.2,1.7,.4,1)' : BOUNCY);

/** What `none` means next to another transform: the same functions, doing nothing. */
const atRest = transform =>
  transform.replace(
    /([a-zA-Z]+)\(([^)]*)\)/g,
    (_, name, values) => `${name}(${values.replace(NUMBER, /^scale/.test(name) ? 1 : 0)})`,
  );

/** What stands between two numbers, when both values have the same there. A bare 0 takes the unit of the other one. Null when they differ. */
function sameText(here, there, zeroHere, zeroThere) {
  if (here === there) return here;
  if (zeroHere && there.endsWith(here)) return there;
  if (zeroThere && here.endsWith(there)) return here;
  return null;
}
/** The value `part` of the way between two, or null when they aren't written alike. */
function between(from, to, part) {
  let first = String(from),
    second = String(to);
  if (first === 'none') first = atRest(second);
  else if (second === 'none') second = atRest(first);
  const firstNumbers = first.match(NUMBER) || [],
    secondNumbers = second.match(NUMBER) || [];
  if (!firstNumbers.length || firstNumbers.length !== secondNumbers.length) return null;
  const firstTexts = first.split(NUMBER),
    secondTexts = second.split(NUMBER);
  let result = '';
  for (let i = 0; i < firstTexts.length; i++) {
    const text = sameText(
      firstTexts[i],
      secondTexts[i],
      i > 0 && +firstNumbers[i - 1] === 0,
      i > 0 && +secondNumbers[i - 1] === 0,
    );
    if (text == null) return null;
    result += text;
    if (i < firstNumbers.length) result += +mix(+firstNumbers[i], +secondNumbers[i], part).toFixed(4);
  }
  return result;
}

/** Frames with springs in them, as frames without, where the browser needs that. Each property goes its own way, from a frame that names it to the next one that does. */
export function withoutSprings(frames) {
  if (!WRITES_SPRINGS_OUT || !frames.some(frame => isSpring(frame.easing))) return frames;
  const offsets = frames.map((frame, i) => frame.offset ?? i / (frames.length - 1)),
    written = [];
  for (const property of new Set(frames.flatMap(Object.keys))) {
    if (/^(offset|easing|composite)$/.test(property)) continue;
    const stops = frames.map((frame, i) => ({ frame, offset: offsets[i] })).filter(({ frame }) => property in frame);
    stops.forEach((stop, i) => written.push(...writeOut(property, stop, stops[i + 1])));
  }
  return written.sort((a, b) => a.offset - b.offset);
}
/** The frames of one property from one stop up to the next. */
function writeOut(property, { frame, offset }, next) {
  const value = frame[property],
    hasSpring = next && isSpring(frame.easing),
    steps = hasSpring && pointsOf(frame.easing).map(part => between(value, next.frame[property], part));
  if (!steps || steps.includes(null))
    return [{ offset, [property]: value, easing: hasSpring ? NEAREST_CURVE : frame.easing || 'linear' }];
  return steps.slice(0, -1).map((step, i) => ({
    offset: offset + ((next.offset - offset) * i) / (steps.length - 1),
    [property]: step,
    easing: 'linear',
  }));
}

/* ---------- moving ---------- */
/** Chrome moves an <svg> by itself only when it is told with `transform`. With translate, rotate or scale the page has to do it, in every frame. */
function asTransform(frame) {
  const { translate, rotate, scale, ...others } = frame;
  if (!translate && !rotate && !scale) return frame;
  const list = values => values.trim().split(/\s+/).join(',');
  return {
    ...others,
    transform: `translate(${list(translate || '0 0')}) rotate(${rotate || '0deg'}) scale(${list(scale || '1')})`,
  };
}
const isDrawing = element => element.ownerSVGElement === null;
const framesFor = (element, frames) => (isDrawing(element) ? frames.map(asTransform) : frames);

/**
 * While an animation waits for its delay, and again when it ends, the browser asks the page for a frame. So the wait is written into the animation as its
 * first stretch, and those of one moment end together, in steps of a tenth of a second.
 */
function withDelayInside([first, last], duration, easing, delay, end) {
  const all = Math.max(end, Math.ceil((duration + delay) / 100) * 100),
    arrived = (delay + duration) / all,
    frames = [
      { ...first, easing: 'linear' },
      { ...first, offset: delay / all, easing },
      { ...last, offset: arrived },
    ];
  if (arrived < 1) frames.push(last);
  return { frames, all };
}

/**
 * Moves something. Two frames without offsets end up to 100 ms later than they say, see above: what hangs on the exact end uses element.animate().
 * @param {Element | null | undefined} element   nothing happens without one
 * @param {Keyframe[]} frames
 * @param {number} duration    ms
 * @param {string} [easing]    SOFT, BOUNCY, one of EASE or any CSS curve
 * @param {number} [delay]     ms
 * @param {KeyframeAnimationOptions & { end?: number }} [options]   end: when everything around it ends, too, in ms from now
 * @returns {Animation | undefined}
 */
export function animate(element, frames, duration, easing = SOFT, delay = 0, { end = 0, ...options } = {}) {
  if (!element) return undefined;
  let keyframes = framesFor(element, frames);
  const isPlainPair =
    keyframes.length === 2 && !options.fill && keyframes.every(frame => frame.offset == null && !frame.easing);
  if (isPlainPair) {
    const inside = withDelayInside(keyframes, duration, easing, delay, end);
    return element.animate(withoutSprings(inside.frames), {
      duration: inside.all,
      easing: 'linear',
      delay: 0,
      fill: 'backwards',
      ...options,
    });
  }
  let overall = easing;
  if (WRITES_SPRINGS_OUT && keyframes.length === 2 && isSpring(easing)) {
    keyframes = [{ ...keyframes[0], easing }, keyframes[1]];
    overall = 'linear';
  }
  return element.animate(withoutSprings(keyframes), {
    duration,
    easing: overall,
    delay,
    fill: 'backwards',
    ...options,
  });
}

/**
 * Everything of one moment goes by one clock: every frame says at which millisecond it is (`at`), and all of them last `duration`.
 * So the page has one start and one end, and nothing to do in between. It stands at its first frame until somebody calls play().
 * @returns {Animation}
 */
export function timeline(element, duration, frames) {
  const stops = [...frames];
  if (frames[0].at) stops.unshift({ ...frames[0], at: 0, easing: 'linear' });
  if (frames.at(-1).at < duration) stops.push({ ...frames.at(-1), at: duration });
  const keyframes = stops.map(({ at, ...frame }) => ({ ...frame, offset: Math.min(1, at / duration) })),
    animation = element.animate(withoutSprings(framesFor(element, keyframes)), { duration, fill: 'backwards' });
  animation.pause();
  return animation;
}

/** What moves again before it is done starts over. Two movements of one kind on one thing and the browser can't do either by itself: the page has to, in every frame. */
const latest = new WeakMap();
export function restart(element, ...how) {
  if (!element) return undefined;
  latest.get(element)?.cancel();
  const animation = animate(element, ...how);
  latest.set(element, animation);
  return animation;
}
export const isLatest = (element, animation) => latest.get(element) === animation;

/** Something comes to its place from somewhere else. from: a value for translate. how: duration, easing, delay and options, as for animate(). */
export const slideIn = (element, from, ...how) => animate(element, [{ translate: from }, { translate: '0 0' }], ...how);

/** Something comes to its size from another one. from: a value for scale. how: as for animate(). */
export const growIn = (element, from, ...how) => animate(element, [{ scale: from }, { scale: '1' }], ...how);
