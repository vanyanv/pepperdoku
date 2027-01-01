// A film card fills the screen: the film grows out of the card, plays once, and settles back into it. Used by the pack opening and by a card's own page.
// Only transform and opacity move, each on a layer of its own, so the page has nothing to do between the first picture and the last.

import { clamp, mix } from '../lib/math.js';

/** Where the eye should be, over the length of the film: a tall phone shows about two thirds of its width. 0..1 from the left. */
const EYES = {
  l9_deep: [0.46, 0.5, 0.56, 0.55, 0.5, 0.5],
  l9_garden: [0.43, 0.5, 0.53, 0.53, 0.48, 0.43],
  l9_moon: [0.56, 0.6, 0.69, 0.7, 0.66, 0.52],
  l9_ninth: [0.5, 0.54, 0.52, 0.5, 0.5],
  l9_racer: [0.58, 0.46, 0.46, 0.58, 0.5, 0.55, 0.5, 0.5],
  l9_ronin: [0.55, 0.54, 0.5, 0.5, 0.5, 0.47, 0.41, 0.4],
  l9_storm: [0.59, 0.52, 0.59, 0.6, 0.6, 0.59, 0.55, 0.5],
  l9_temple: [0.45, 0.46, 0.5, 0.5, 0.5],
  l9_whale: [0.58, 0.5, 0.53, 0.65, 0.52, 0.5, 0.5],
  sin_wheel: [0.55, 0.54, 0.5, 0.5, 0.46, 0.5, 0.55, 0.55],
};
const GROW = 620,
  BACK = 520,
  EASE = 'cubic-bezier(.3,.05,.15,1)',
  RATIO = 1.4;
let now = null;
export const showing = () => !!now;
/** video: it plays already, and goes on afterwards. at(): where the card is, { x, y, w } with x and y its middle. pic: for the sides of a wide screen. done(skipped): it lies in the card again, or is about to. */
export function cinema(video, { id, at, pic, inset = 0, big = 1, done }) {
  now?.shut();
  const box = document.createElement('dialog'),
    dark = document.createElement('div'),
    frame = document.createElement('div'),
    skip = document.createElement('button'),
    T = video.duration || 10,
    eyes = EYES[id] || [0.5, 0.5];
  box.setAttribute('aria-label', 'The film of this card');
  box.style.cssText =
    'position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;background:none;outline:none;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent';
  dark.style.cssText = 'position:absolute;inset:0;overflow:hidden;background:#050408;will-change:opacity';
  frame.style.cssText =
    'position:absolute;left:50%;top:50%;overflow:hidden;will-change:transform,opacity;contain:strict';
  const seen = document.createElement('div');
  seen.style.cssText = 'position:absolute;inset:0;will-change:transform';
  video.style.cssText = 'display:block;width:100%;height:100%;object-fit:cover;pointer-events:none';
  skip.textContent = 'Tap to skip';
  skip.style.cssText = `position:absolute;left:50%;bottom:calc(16px + ${inset}px);transform:translateX(-50%);min-height:44px;padding:8px 20px;border:0;border-radius:24px;background:rgba(0,0,0,.42);color:#fff;font:800 ${Math.min(16 * big, 25)}px/1.1 Anybody,"Arial Black",system-ui,sans-serif;font-stretch:86%;cursor:pointer;opacity:0`;
  box.tabIndex = -1;
  box.autofocus = true;
  let W, H, w, h, wide;
  const spot = c => {
      const m = Math.max(0, (w - W) / 2);
      return `translate3d(${clamp(w * (0.5 - c), -m, m).toFixed(1)}px,0,0)`;
    },
    home = 'translate3d(0,0,0)';
  const place = () => {
    W = innerWidth;
    H = innerHeight;
    wide = W > H * 0.86;
    h = wide ? H : Math.max(H, W * RATIO);
    w = h / RATIO;
    frame.style.width = w + 'px';
    frame.style.height = h + 'px';
    frame.style.margin = `${-h / 2}px 0 0 ${-w / 2}px`;
  };
  place();
  const small = () => {
      const c = at();
      return `translate3d(${(c.x - W / 2).toFixed(1)}px,${(c.y - H / 2).toFixed(1)}px,0) scale(${(c.w / w).toFixed(4)})`;
    },
    round = () => `${(w * 0.045).toFixed(0)}px`;
  if (pic && wide) {
    const i = new Image();
    i.alt = '';
    i.src = pic;
    i.style.cssText =
      'position:absolute;left:-10%;top:50%;width:120%;transform:translateY(-50%);filter:blur(36px) brightness(.42)';
    dark.append(i);
  }
  frame.style.borderRadius = round();
  seen.append(video);
  frame.append(seen);
  box.append(dark, frame, skip);
  document.body.append(box);
  box.showModal();
  video.loop = true;
  video.play().catch(() => {});
  const go = (e, k, o) => e.animate(k, { fill: 'both', ...o });
  let over = false,
    began = performance.now(),
    pan = null;
  const from = small();
  go(dark, [{ opacity: 0 }, { opacity: 1 }], { duration: GROW * 0.8, easing: 'ease-out' });
  go(frame, [{ opacity: 0 }, { opacity: 1 }], { duration: 140 });
  const grow = go(frame, [{ transform: from }, { transform: 'none' }], { duration: GROW, easing: EASE });
  go(skip, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 900 });
  /* the eye's way, in step with the film. At first it lies in the middle, as in the card */
  const way = () => {
    const t = video.currentTime * 1000,
      L = T * 1000,
      n = eyes.length - 1,
      find = x => {
        const p = clamp((x / L) * n, 0, n - 0.001),
          i = Math.floor(p);
        return mix(eyes[i], eyes[i + 1], p - i);
      },
      first = Math.min(0.5, GROW / Math.max(1, L - t)),
      k = [
        { transform: home, offset: 0, easing: EASE },
        { transform: spot(find(t + GROW)), offset: first },
      ];
    for (let i = 1; i <= n; i++) {
      const o = ((i / n) * L - t) / (L - t);
      if (o > first + 0.02) k.push({ transform: spot(eyes[i]), offset: Math.min(1, o) });
    }
    pan = go(seen, k, { duration: Math.max(GROW * 2, L - t) });
  };
  way();
  function shut(skipped = false) {
    if (over) return;
    over = true;
    now = null;
    removeEventListener('resize', fit);
    clearInterval(clock);
    video.removeEventListener('timeupdate', tick);
    done?.(skipped);
    const o = { duration: BACK, easing: EASE },
      m = new DOMMatrix(getComputedStyle(frame).transform),
      p = getComputedStyle(seen).transform;
    pan?.cancel();
    grow.cancel();
    skip.style.display = 'none';
    go(seen, [{ transform: p }, { transform: home }], o);
    go(dark, [{ opacity: getComputedStyle(dark).opacity }, { opacity: 0 }], { ...o, easing: 'ease-in' });
    go(frame, [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], o);
    const last = go(frame, [{ transform: m.toString() }, { transform: small() }], o);
    box.style.pointerEvents = 'none';
    const gone = () => {
      if (!box.isConnected) return;
      const on = !video.paused;
      box.close();
      video.style.cssText = '';
      video.remove();
      box.remove();
      if (on) video.play().catch(() => {}); /* taken out of the page, it stops */
    };
    last.finished.then(gone, gone);
    setTimeout(gone, BACK + 400);
  }
  let was = video.currentTime;
  const tick = () => {
      const t = video.currentTime;
      if (T - t < BACK / 1000 + 0.12 || t < was - 1) shut();
      was = t;
    },
    fit = () => {
      place();
      frame.style.borderRadius = round();
      pan?.cancel();
      way();
    },
    clock = setInterval(() => {
      if (performance.now() - began > T * 1000 + 4000 && !document.hidden) shut();
    }, 1000);
  video.addEventListener('timeupdate', tick);
  addEventListener('resize', fit);
  box.addEventListener('cancel', e => {
    e.preventDefault();
    shut(true);
  });
  box.addEventListener('keydown', e => e.stopPropagation());
  box.onclick = e => {
    e.stopPropagation();
    if (performance.now() - began > 350) shut(true);
  };
  return (now = { shut, gone: () => over });
}
