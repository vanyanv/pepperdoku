// One canvas over everything, for what is drawn while it flies and can't be an element. Today that is the Z of a sleeping Pepper. Hidden while nothing flies.
import { moves } from '../ui/motion-slot.js';
import { app } from './places.js';

const canvas = Object.assign(document.createElement('canvas'), { id: 'fx', hidden: true }),
  context = canvas.getContext('2d');
app.append(canvas);

let flying = [],
  frame = 0,
  skips = false,
  width = 0,
  height = 0,
  dots = 1; // for each CSS pixel

/** hasChip: is there a graphics chip? Without one every picture of the canvas is copied by the page, so it has fewer dots, and only every second picture is drawn. living-pepper.js finds out. */
export const sky = {
  hasChip: false,
  /** draw(context, part, now): called for every picture, part goes from 0 to 1. */
  add(duration, draw) {
    if (!moves.on) return;
    if (!frame) open();
    flying.push({ start: performance.now(), duration, draw });
  },
  clear() {
    flying = [];
  },
};

function open() {
  width = app.clientWidth;
  height = app.clientHeight;
  dots = sky.hasChip ? Math.min(1.5, devicePixelRatio || 1) : 1;
  canvas.width = width * dots;
  canvas.height = height * dots;
  canvas.hidden = false;
  frame = requestAnimationFrame(drawAll);
}
function drawAll(now) {
  if (!sky.hasChip) {
    skips = !skips;
    if (skips) {
      frame = requestAnimationFrame(drawAll);
      return;
    }
  }
  context.setTransform(dots, 0, 0, dots, 0, 0);
  context.clearRect(0, 0, width, height);
  flying = flying.filter(({ start, duration, draw }) => {
    const part = (now - start) / duration;
    if (part >= 1) return false;
    if (part >= 0) {
      context.save();
      draw(context, part, now);
      context.restore();
    }
    return true;
  });
  if (flying.length) frame = requestAnimationFrame(drawAll);
  else {
    frame = 0;
    canvas.hidden = true;
  }
}
