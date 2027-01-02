// A film card fills the screen: the film grows out of the card, plays once, and settles back into it. Used by the pack opening and by a card's own page.
// Only transform and opacity move, each on a layer of its own, so the page has nothing to do between the first picture and the last.
// The opening runs in a page of its own, so nothing of ui/ or state/ may be imported here.
import { FILM_FOCUS } from '../data/film-focus.js';
import { clamp, mix } from '../lib/math.js';

// ms
const GROWS = 620,
  SHRINKS = 520,
  SKIP_APPEARS = 900,
  FIRST_TAPS = 350, // a tap before that was still meant for the card
  TOO_LONG = 4000; // after the end of the film: then it has got stuck
const EASE = 'cubic-bezier(.3,.05,.15,1)',
  RATIO = 1.4, // height to width of a film
  IN_THE_MIDDLE = 'translate3d(0,0,0)',
  UNMOVED = { transform: 'none' };

const STYLE = {
  dialog:
    'position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;background:none;outline:none;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent',
  dark: 'position:absolute;inset:0;overflow:hidden;background:#050408;will-change:opacity',
  frame: 'position:absolute;left:50%;top:50%;overflow:hidden;will-change:transform,opacity;contain:strict',
  /** what is moved so that the eye follows the film */
  pan: 'position:absolute;inset:0;will-change:transform',
  video: 'display:block;width:100%;height:100%;object-fit:cover;pointer-events:none',
  sides: 'position:absolute;left:-10%;top:50%;width:120%;transform:translateY(-50%);filter:blur(36px) brightness(.42)',
};
const skipStyle = (inset, big) =>
  `position:absolute;left:50%;bottom:calc(16px + ${inset}px);transform:translateX(-50%);min-height:44px;padding:8px 20px;border:0;border-radius:24px;background:rgba(0,0,0,.42);color:#fff;font:800 ${Math.min(16 * big, 25)}px/1.1 Anybody,"Arial Black",system-ui,sans-serif;font-stretch:86%;cursor:pointer;opacity:0`;

const styled = (tag, css, ...children) => {
  const element = document.createElement(tag);
  element.style.cssText = css;
  element.append(...children);
  return element;
};
/** What fills the screen: the film in its frame, darkness behind it, and a button to skip it. */
function createStage(video, inset, big) {
  video.style.cssText = STYLE.video;
  const pan = styled('div', STYLE.pan, video),
    frame = styled('div', STYLE.frame, pan),
    dark = styled('div', STYLE.dark),
    skip = styled('button', skipStyle(inset, big), 'Tap to skip'),
    dialog = styled('dialog', STYLE.dialog, dark, frame, skip);
  dialog.setAttribute('aria-label', 'The film of this card');
  dialog.tabIndex = -1;
  dialog.autofocus = true;
  return { dialog, dark, frame, pan, skip };
}
/** On a wide screen the picture of the card, out of focus, is beside the film. */
function addSides(dark, picture) {
  const image = styled('img', STYLE.sides);
  image.alt = '';
  image.src = picture;
  dark.append(image);
}

/** How large the film is on this screen: all of it on a wide one, and on a tall one so large that it fills the height. */
function measure() {
  const isWide = innerWidth > innerHeight * 0.86,
    height = isWide ? innerHeight : Math.max(innerHeight, innerWidth * RATIO);
  return { isWide, width: height / RATIO, height };
}
function resizeFrame({ style }, { width, height }) {
  style.width = `${width}px`;
  style.height = `${height}px`;
  style.margin = `${-height / 2}px 0 0 ${-width / 2}px`;
  style.borderRadius = `${(width * 0.045).toFixed(0)}px`;
}
/** The frame, as small as the card and where that lies. */
function asCard(card, size) {
  const x = card.x - innerWidth / 2,
    y = card.y - innerHeight / 2;
  return { transform: `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${(card.w / size.width).toFixed(4)})` };
}

/** The eye's way from now to the end, in step with the film. At first it lies in the middle, as in the card. */
function focusFrames(focus, size, now, length) {
  const most = Math.max(0, (size.width - innerWidth) / 2),
    steps = focus.length - 1,
    left = length - now,
    lookAt = place => {
      const x = clamp(size.width * (0.5 - place), -most, most);
      return { transform: `translate3d(${x.toFixed(1)}px,0,0)` };
    },
    focusAt = time => {
      const step = clamp((time / length) * steps, 0, steps - 0.001),
        before = Math.floor(step);
      return mix(focus[before], focus[before + 1], step - before);
    },
    first = Math.min(0.5, GROWS / Math.max(1, left)),
    frames = [
      { transform: IN_THE_MIDDLE, offset: 0, easing: EASE },
      { ...lookAt(focusAt(now + GROWS)), offset: first },
    ];
  for (let i = 1; i <= steps; i++) {
    const offset = ((i / steps) * length - now) / left;
    if (offset > first + 0.02) frames.push({ ...lookAt(focus[i]), offset: Math.min(1, offset) });
  }
  return frames;
}
const animate = (element, frames, timing) => element.animate(frames, { fill: 'both', ...timing });

let current = null;
/**
 * @param {HTMLVideoElement} video   it plays already, and goes on afterwards
 * @param {object} options
 * @param {string} options.id        of the card
 * @param {() => { x: number, y: number, w: number }} options.at   where the card is, x and y its middle
 * @param {string} [options.pic]     its picture, for the sides of a wide screen
 * @param {number} [options.inset]   px at the bottom that belong to the phone
 * @param {number} [options.big]     how much larger than usual the words are
 * @param {(skipped: boolean) => void} [options.done]   it lies in the card again, or is about to
 * @returns {{ shut: (skipped?: boolean) => void, gone: () => boolean }}
 */
export function cinema(video, { id, at, pic, inset = 0, big = 1, done }) {
  current?.shut();
  const stage = createStage(video, inset, big),
    { dialog, dark, frame, pan, skip } = stage,
    seconds = video.duration || 10,
    focus = FILM_FOCUS[id] || [0.5, 0.5],
    began = performance.now();
  let size = measure(),
    isOver = false,
    panning = null;
  resizeFrame(frame, size);
  if (pic && size.isWide) addSides(dark, pic);
  document.body.append(dialog);
  dialog.showModal();
  video.loop = true;
  video.play().catch(() => {});

  const from = asCard(at(), size);
  animate(dark, [{ opacity: 0 }, { opacity: 1 }], { duration: GROWS * 0.8, easing: 'ease-out' });
  animate(frame, [{ opacity: 0 }, { opacity: 1 }], { duration: 140 });
  const growing = animate(frame, [from, UNMOVED], { duration: GROWS, easing: EASE });
  animate(skip, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: SKIP_APPEARS });
  const followFilm = () => {
    const now = video.currentTime * 1000,
      length = seconds * 1000;
    panning?.cancel();
    panning = animate(pan, focusFrames(focus, size, now, length), { duration: Math.max(GROWS * 2, length - now) });
  };
  followFilm();

  /* ---------- its end: the film is through, somebody skips it, or it has got stuck ---------- */
  let playedTo = video.currentTime;
  const onTime = () => {
      const now = video.currentTime;
      if (seconds - now < SHRINKS / 1000 + 0.12 || now < playedTo - 1) shut();
      playedTo = now;
    },
    onResize = () => {
      size = measure();
      resizeFrame(frame, size);
      followFilm();
    },
    watch = setInterval(() => {
      if (performance.now() - began > seconds * 1000 + TOO_LONG && !document.hidden) shut();
    }, 1000);
  video.addEventListener('timeupdate', onTime);
  addEventListener('resize', onResize);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    shut(true);
  });
  dialog.addEventListener('keydown', event => event.stopPropagation());
  dialog.onclick = event => {
    event.stopPropagation();
    if (performance.now() - began > FIRST_TAPS) shut(true);
  };
  function shut(skipped = false) {
    if (isOver) return;
    isOver = true;
    current = null;
    removeEventListener('resize', onResize);
    clearInterval(watch);
    video.removeEventListener('timeupdate', onTime);
    done?.(skipped);
    shrink(stage, asCard(at(), size), () => {
      panning?.cancel();
      growing.cancel();
    }).then(() => takeAway(dialog, video));
  }
  current = { shut, gone: () => isOver };
  return current;
}
/** The film settles back into its card. stopMoving() ends what moves it now: where it is then has been asked before. */
async function shrink({ dialog, dark, frame, pan, skip }, card, stopMoving) {
  const timing = { duration: SHRINKS, easing: EASE },
    now = new DOMMatrix(getComputedStyle(frame).transform).toString(),
    panned = getComputedStyle(pan).transform;
  stopMoving();
  skip.style.display = 'none';
  animate(pan, [{ transform: panned }, { transform: IN_THE_MIDDLE }], timing);
  animate(dark, [{ opacity: getComputedStyle(dark).opacity }, { opacity: 0 }], { ...timing, easing: 'ease-in' });
  animate(frame, [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], timing);
  const last = animate(frame, [{ transform: now }, card], timing);
  dialog.style.pointerEvents = 'none';
  const tooLate = new Promise(resolve => {
    setTimeout(resolve, SHRINKS + 400); // a hidden page doesn't end an animation
  });
  await Promise.race([last.finished.catch(() => {}), tooLate]);
}
function takeAway(dialog, video) {
  if (!dialog.isConnected) return; // somebody else has taken it, and the film may be somewhere else by now
  const wasPlaying = !video.paused;
  dialog.close();
  video.style.cssText = '';
  video.remove();
  dialog.remove();
  if (wasPlaying) video.play().catch(() => {}); // taken out of the page, it stops
}
