// Pepper, alive: one picture of her, bent a little in every frame. The same for every outfit, no art of its own.
// Under the canvas her plain picture stays where it is. It is hidden only while the canvas shows her, and it is all there is whenever that can't be.
//   pepper-mood.js  what she does   pepper-chip.js, pepper-shader.js  how she is drawn   pepper-sleep.js  what she notices, and when she dozes off
import { EYES } from '../data/pepper-eyes.js';
import { pacer } from '../graphics/draw-pace.js';
import { $, $$ } from '../lib/dom.js';
import { clamp, easeInOut } from '../lib/math.js';
import { wait } from '../lib/waiting.js';
import { app } from '../ui/app-element.js';
import { moves } from '../ui/motion-slot.js';
import { currentScreen } from '../ui/current-screen.js';
import { untilStill } from '../ui/taps.js';
import { chip } from './pepper-chip.js';
import { decide, isLively, lidNow, lookTowards, mood, passTime } from './pepper-mood.js';

const MOST_DOTS = 9e5, // she is drawn with so many at most
  PLACE_LASTS = 350, // ms: where she is on the glass is asked again after that
  PLAIN_FACE = [[208, 243, 23, 22], [286, 242, 23, 22], [0, 0, 1, 1], [32, 28, 25], [0, 0], 1], // for an outfit that EYES doesn't have
  pace = pacer('pep');

let pep = null, // the .pep she is in
  page = null, // and its screen
  picture = '', // the address of what she wears
  face = PLAIN_FACE,
  wanted = null, // the .pep whose picture is still being fetched
  turn = 0, // goes up with every change: what was fetched for an older one is dropped
  frame = 0,
  nap = 0, // the timer that stands in for a frame while she only breathes
  hasNapped = false,
  isBusy = false, // a finger just did something
  frames = 0, // how many were drawn in this place
  paintedAt = 0,
  passed = 0, // her own time has come so far
  beat = 0,
  frameAt = 0,
  watcher = { runs() {}, rests() {} };
let width = 0, // of the .pep
  height = 0,
  part = { left: 0, top: 0, width: 1, height: 1 }; // the part of her picture that the canvas shows

/** The Pepper of the screen in front. */
export function pepperInFront() {
  const screen = currentScreen;
  return screen.id === 'home' ? $('.poster.on .pep') : screen.querySelector('.pep');
}
const mountFront = () => mount(pepperInFront());
chip.listen(stop, () => moves.on && mountFront());

/* ---------- fetching a picture ---------- */
const loaded = image =>
  new Promise((done, failed) => {
    image.addEventListener('load', done, { once: true });
    image.addEventListener('error', failed, { once: true });
  });
/** The picture, unpacked beside the page. Null when that can't be (no line, or an old browser): then the one on the page will do. */
async function unpack(image, source) {
  try {
    const answer = await fetch(source);
    if (!answer.ok) throw new Error(String(answer.status));
    return await createImageBitmap(await answer.blob(), { premultiplyAlpha: 'premultiply' });
  } catch {
    await image.decode();
    return null;
  }
}
/** A picture the chip hasn't seen is unpacked beside the tap, never inside it. Until then the plain one shows, and after a failure for good. */
async function fetchFor(place, image, source) {
  const mine = ++turn,
    isWanted = () => mine === turn && moves.on && place.isConnected && currentScreen.contains(place);
  wanted = place;
  let bitmap = null;
  try {
    if (!image.complete || !image.naturalWidth) await loaded(image);
    if (!isWanted()) return;
    bitmap = await unpack(image, source);
    await pageArrived(isWanted);
    if (!isWanted() || !chip.isReady() || !chip.upload(source, bitmap || image, !!bitmap, picture)) return;
    wanted = null;
    mount(place);
  } catch {
    // the plain picture stays
  } finally {
    bitmap?.close?.();
    if (mine === turn) {
      wanted = null;
      if (!place.isConnected && moves.on) mountFront();
    }
  }
}
/** 8 MB for the chip: not while a page is on its way. */
async function pageArrived(isWanted) {
  while (isWanted()) {
    const left = untilStill();
    if (!left) return;
    await wait(left + 20);
  }
}

/* ---------- where she looks ---------- */
let target = null, // { x, y, inApp }
  place = null,
  placedAt = 0;
/** Where she is on the glass is measured here, at the start of a frame and a few times a second, not on every move of a finger. */
function gaze(now) {
  if (!place || now - placedAt > PLACE_LASTS) {
    placedAt = now;
    const her = pep.getBoundingClientRect(),
      outer = app.getBoundingClientRect();
    place = {
      x: her.left + her.width * 0.496,
      y: her.top + her.height * 0.39,
      reachX: her.width * 0.42,
      reachY: her.height * 0.4,
      appX: outer.left,
      appY: outer.top,
    };
  }
  const x = target.x + (target.inApp ? place.appX : 0),
    y = target.y + (target.inApp ? place.appY : 0);
  lookTowards((x - place.x) / place.reachX, (y - place.y) / place.reachY);
}
/** Where she looks: at a point of the app, or of the window. */
function look(x, y, duration = 1400, inApp = true) {
  if (!pep) return;
  target = { x, y, inApp };
  mood.heldUntil = performance.now() + duration;
}

/* ---------- frame by frame ---------- */
const isCovered = () => document.hidden || page?.inert || !$('#sheet').hidden;
function wake() {
  if (isCovered()) watcher.rests();
  else if (pep && !frame && !nap) {
    passed = paintedAt = 0;
    frame = requestAnimationFrame(draw);
    watcher.runs();
  }
}
const cover = new MutationObserver(wake),
  size = new ResizeObserver(() => {
    if (!pep || (pep.offsetWidth === width && pep.offsetHeight === height)) return;
    fit();
    paint(performance.now());
  });
document.addEventListener('visibilitychange', wake);

function draw(now) {
  frame = 0;
  if (!pep) return;
  if (!moves.on || page.hidden) {
    stop();
    return;
  }
  if (!pep.isConnected) {
    stop();
    mountFront();
    return;
  }
  if (isCovered()) return;
  beat += hasNapped ? 0 : now - frameAt;
  if (!hasNapped) pace.frame(beat, 'pep'); // the pacer counts the frames that came right after another
  frameAt = now;
  hasNapped = false;
  const makesWay = isBusy && now - paintedAt < 34; // this frame is for what the finger did, she is drawn in the next one
  isBusy = false;
  if (makesWay) {
    frame = requestAnimationFrame(draw);
    return;
  }
  // Her plain picture goes once the live one has been on the glass, which at first is the same.
  if (frames > 1 && !pep.classList.contains('rigged')) pep.classList.add('rigged');
  if (now >= mood.heldUntil) target = null;
  decide(now);
  if (target) gaze(now);
  passed = passTime(passed, now, pep.classList.contains('alive'));
  const lively = isLively(now);
  if (lively) frame = requestAnimationFrame(draw);
  else nap = setTimeout(wakeFromNap, 20); // not even asked for the frames she isn't drawn in
  // More than 60 pictures a second is for nobody.
  if (now - paintedAt >= (lively ? 9 : 30)) {
    paintedAt = now;
    paint(now);
  }
}
function wakeFromNap() {
  nap = 0;
  hasNapped = true;
  frame = requestAnimationFrame(draw);
}

/** Dots for each CSS pixel. Never so few that the picture is made more than twice as small at once, which would flicker. */
const density = () =>
  Math.min(
    Math.max(pace.dots('pep'), 620 / width),
    Math.sqrt(MOST_DOTS / (part.width * width * (part.height * height))),
  );
function paint(now) {
  const dots = density(),
    [leftEye, rightEye, , fur, ears, head] = face,
    presence = easeInOut(mood.presence),
    ear = i => clamp(mood.ears[i], -0.17, 0.17) * ears[i] * presence;
  const isDrawn = chip.draw(
    picture,
    Math.max(1, Math.round(part.width * width * dots)),
    Math.max(1, Math.round(part.height * height * dots)),
    {
      part: [part.left, part.top, part.width, part.height],
      leftEye,
      rightEye,
      fur: fur.map(value => value / 255),
      gaze: mood.eyes.map(value => value * presence),
      ear: [ear(0), ear(1)],
      tail: [Math.cos(mood.tail) * 3 * presence, Math.sin(mood.tail) * 6 * presence],
      breath: [(0.5 + 0.5 * Math.sin(mood.breath)) * presence],
      tilt: [mood.tilt * presence],
      lid: [lidNow(now)],
      // The light on a fine outfit in the wardrobe (outfit-stage.js) lies where the picture has it, so there her head turns half as far.
      head: [head * (1 - 0.5 * mood.lit)],
    },
  );
  if (isDrawn) frames++;
  else stop();
}

/** Only the part of her picture that isn't empty and that the screen shows is drawn, and a little around it for when she hops. False when there is none. */
function fit() {
  width = pep.offsetWidth;
  height = pep.offsetHeight;
  if (!width || !height) return false;
  const [fromX, fromY, toX, toY] = face[2],
    clip = pep.closest('.count,.poster,.scr'),
    isOnBoard = clip.matches('.count');
  let x = 0,
    y = 0;
  for (let e = pep; e && e !== clip && clip.contains(e); e = e.offsetParent) {
    x += e.offsetLeft;
    y += e.offsetTop;
  }
  // Over a word that moves with the scrolling Chrome cut her ears off, unless the canvas starts well above it.
  const highest = clip.closest('#pager') ? 0.03 : 1,
    beside = isOnBoard ? 9 : 0.1,
    left = Math.max(0, fromX - 0.02, -x / width - beside),
    top = Math.max(0, Math.min(fromY - 0.02, highest), -y / height - 0.13),
    right = Math.min(1, toX + 0.02, (clip.clientWidth - x) / width + beside),
    bottom = Math.min(1, toY + 0.02, (clip.clientHeight - y) / height + 0.13);
  if (right <= left || bottom <= top) return false;
  part = { left, top, width: right - left, height: bottom - top };
  const { style } = chip.canvas;
  style.cssText = `left:${left * 100}%;top:${top * 100}%;width:${part.width * 100}%;height:${part.height * 100}%`;
  if (isOnBoard) {
    // as the plain one on the board is cut in board/squares.css
    const cutX = `${((0.79 - left) / part.width) * 100}%`,
      cutY = `${((0.46 - top) / part.height) * 100}%`;
    style.clipPath = `polygon(0 0,100% 0,100% ${cutY},${cutX} ${cutY},${cutX} 100%,0 100%)`;
  }
  return true;
}

/* ---------- into a place, and out of it ---------- */
function stop() {
  turn++;
  wanted = null;
  cancelAnimationFrame(frame);
  clearTimeout(nap);
  frame = nap = 0;
  cover.disconnect();
  size.disconnect();
  watcher.rests();
  pep?.classList.remove('rigged');
  chip.canvas?.remove();
  pep = page = null;
}
/** Moves her into this .pep. */
function mount(next) {
  if (!moves.on || !next || next === pep || next === wanted) return;
  const images = $$('img', next),
    image = images.find(e => !/-s\.webp/.test(e.src)), // never from the small picture that is there first
    source = image?.getAttribute('src');
  if (!source || chip.isBroken(source) || !chip.isReady()) {
    stop();
    return;
  }
  const isSame = pep?.classList.contains('rigged') && source === picture, // then she goes on as she is
    presence = isSame ? mood.presence : 0;
  stop();
  if (!chip.has(source)) {
    fetchFor(next, image, source);
    return;
  }
  pep = next;
  page = next.closest('.scr');
  picture = source;
  face = EYES[source.replace(/^.*\/|\..*$/g, '')] || PLAIN_FACE;
  chip.use(source);
  if (!fit()) {
    stop();
    return;
  }
  mood.presence = presence;
  mood.lit = 0;
  if (!presence) mood.lid = 0;
  mood.isSleepy = false;
  place = null;
  frames = passed = paintedAt = 0;
  images.at(-1).after(chip.canvas);
  paint(performance.now());
  if (!pep) return;
  cover.observe(page, { attributes: true, attributeFilter: ['inert', 'hidden'] });
  cover.observe($('#sheet'), { attributes: true, attributeFilter: ['hidden'] }); // the page gets inert only when the sheet lies still
  size.observe(next);
  wake();
}

/** The living Pepper. There is one, and she is in one place at a time. */
export const rig = {
  mount,
  /** She is alive on the screen in front. */
  mountFront,
  stop,
  look,
  /** The .pep she is in, or null. */
  get host() {
    return pep;
  },
  get isRunning() {
    return !!(frame || nap);
  },
  /** A finger just did something: the next frame is for that. */
  makeWay() {
    isBusy = true;
  },
  /** runs: she starts to move. rests: she stops, or is covered. For pepper-sleep.js. */
  watch(next) {
    watcher = next;
  },
};
