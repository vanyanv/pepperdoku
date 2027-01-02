// Little shapes thrown out of a point: stars around a rare card, a burst when she puts something on.
import { randomBetween } from '../lib/random.js';
import { moves } from '../ui/motion-slot.js';
import { app } from './places.js';
import { sky } from './sky-canvas.js';

export const STAR = 'M10 0l3 7h7l-5 5 2 8-7-5-7 5 2-8-5-5h7z';

const STOPS = [0, 0.15, 0.3, 0.45, 0.65, 0.82, 1], // the frames of a bit's way
  TURN = 6.283,
  drawings = new Map();
/** A shape as a picture for a background, made once for each color. */
function drawingOf(path, color) {
  const key = path + color;
  if (!drawings.has(key)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 24 24"><path d="${path}" fill="${color}" stroke="#0f0d0e" stroke-width="3" paint-order="stroke"/></svg>`;
    drawings.set(key, `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  }
  return drawings.get(key);
}
const styleOf = (size, color, path) =>
  `width:${size}px;height:${size}px;margin:${-size / 2}px;` +
  (path ? `background:${drawingOf(path, color)};outline:0` : `background:${color}`);

/** The way of one bit, as frames. It is fast at first, grows at the start and shrinks at the end. */
function wayOf({ x, y, far, angle, size, spin, until }) {
  const frames = STOPS.map(part => {
    const gone = 1 - (1 - part) ** 3,
      grown = part < 0.15 ? part / 0.15 : part > 0.65 ? (1 - part) / 0.35 : 1,
      left = (x + Math.cos(angle) * far * gone).toFixed(1),
      top = (y + Math.sin(angle) * far * gone).toFixed(1);
    return {
      transform: `translate(${left}px,${top}px) rotate(${(spin * part).toFixed(2)}rad) scale(${Math.max(0.01, size * grown).toFixed(3)})`,
      offset: Math.min(1, part * until),
    };
  });
  if (frames.at(-1).offset < 1) frames.push({ ...frames.at(-1), offset: 1 });
  return frames;
}

/**
 * Throws bits inside an element. Each is a thing of its own that the browser moves by itself, so a hundred of them cost the page one start and one end.
 * add() can happen long before, while nothing else is going on; play() then only sets them off.
 * @param {() => Element} hostOf   the element, asked for at the first use
 */
export function createThrower(hostOf) {
  const layer = Object.assign(document.createElement('div'), { className: 'scraps', inert: true, hidden: true }),
    bits = []; // used again every time
  let running = [],
    waiting = [];
  const stop = () => {
    const last = running;
    running = [];
    waiting = [];
    layer.hidden = true;
    last.forEach(animation => animation.cancel());
  };
  const nextBit = () => {
    const bit = bits[waiting.length] || layer.appendChild(document.createElement('i'));
    bits[waiting.length] = bit;
    return bit;
  };
  return {
    stop,
    /**
     * x, y: where from. duration: how long all of it lasts, the same for everything that is played together.
     * count, colors, size (px), far (px), ms: how many, how large, how far they fly, for how long. path: a shape, otherwise squares.
     * turn: 0 to 1 of a step, for a ring that is made in pieces.
     */
    add(x, y, duration, { count = 10, colors = ['#fff'], size = 9, far = 70, path, ms = 520, turn = 0 } = {}) {
      if (running.length) stop();
      if (!layer.isConnected) hostOf().append(layer);
      layer.hidden = false;
      for (let i = 0; i < count; i++) {
        const way = wayOf({
          x,
          y,
          angle: ((i + turn + randomBetween(-0.3, 0.3)) / count) * TURN,
          far: far * randomBetween(0.6, 1.1),
          size: randomBetween(0.7, 1.25),
          spin: randomBetween(-5, 5),
          until: Math.min(ms * randomBetween(0.8, 1.15), duration) / duration,
        });
        const bit = nextBit();
        bit.style.cssText = styleOf(size, colors[i % colors.length], path);
        waiting.push(new Animation(new KeyframeEffect(bit, way, { duration }), document.timeline));
      }
    },
    play() {
      if (!waiting.length) return;
      running = waiting;
      waiting = [];
      for (const animation of running) animation.play();
      running[0].onfinish = stop;
    },
  };
}

let loose = null;
/** A burst at once, over whatever is there. options: as for add() of createThrower. */
export function burst(x, y, options) {
  if (!moves.on) return;
  loose ||= createThrower(() => app);
  loose.stop();
  loose.add(x, y, (options.ms || 520) * 1.15, options);
  loose.play();
}

/** Nothing flies any more, neither here nor on the canvas. */
export function clearSky() {
  sky.clear();
  loose?.stop();
}
