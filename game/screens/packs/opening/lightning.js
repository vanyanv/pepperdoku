// A bolt of lightning, drawn with the soft dots of flying-shapes.js: a line that breaks again and again, and a few branches.
import { mix } from '../../../lib/math.js';
import { random } from './opening-movement.js';

const BREAKS = 5, // each makes twice as many pieces
  ROUGH = 0.17, // how far a piece breaks to the side, in parts of its length
  BRANCHES = 4,
  FALLS = 0.07, // seconds until it has come down
  LASTS = 0.42,
  WHITE = [1, 1, 0.94];

function breakUp(from, to) {
  let line = [from, to];
  for (let i = 0; i < BREAKS; i++) {
    const finer = [line[0]];
    for (let at = 1; at < line.length; at++) {
      const [x, y] = line[at - 1],
        [toX, toY] = line[at],
        way = random(0.6, 0.4),
        aside = Math.hypot(toX - x, toY - y) * ROUGH;
      finer.push([mix(x, toX, way) + random(aside, -aside), mix(y, toY, way) + random(aside, -aside) / 2], line[at]);
    }
    line = finer;
  }
  return line;
}

/** from, to: [x, y] in CSS pixels. width: of its glow. ink: the color of that. Drawn with drawBolt, which counts its age in seconds. */
export function makeBolt(from, to, width, ink) {
  const stem = breakUp(from, to),
    length = Math.hypot(to[0] - from[0], to[1] - from[1]),
    lines = [{ line: stem, starts: 0, ends: 1, width }];
  for (let i = 0; i < BRANCHES; i++) {
    const at = Math.floor(random(stem.length * 0.75, stem.length * 0.15)),
      [x, y] = stem[at],
      reach = length * random(0.36, 0.16),
      starts = at / stem.length;
    lines.push({
      line: breakUp([x, y], [x + random(reach, -reach), y + reach * random(1, 0.4)]),
      starts,
      ends: Math.min(1, starts + 0.4),
      width: width / 2,
    });
  }
  return { lines, ink, age: 0 };
}

/** effects: see pack-model.js, inside of flat. seconds: since the last frame. False once it is over. */
export function drawBolt(effects, bolt, seconds) {
  const { lines, ink } = bolt,
    age = (bolt.age += seconds);
  if (age > LASTS) return false;
  const down = age / FALLS,
    strength = Math.min(1, ((LASTS - age) / LASTS) * 1.3) * (0.75 + 0.25 * Math.sin(age * 90));
  for (const { line, starts, ends, width } of lines)
    for (let i = 1; i < line.length; i++) {
      const way = i / line.length;
      if (mix(starts, ends, way) > down) break;
      const [x, y] = line[i - 1],
        [toX, toY] = line[i],
        long = Math.hypot(toX - x, toY - y),
        turn = Math.atan2(toY - y, toX - x),
        thick = width * (1 - way * 0.6);
      effects.put('dot', (x + toX) / 2, (y + toY) / 2, long + thick * 2, thick * 2.4, turn, ink, 0.34 * strength, 1);
      effects.put('dot', (x + toX) / 2, (y + toY) / 2, long * 1.9 + 3, thick * 0.5, turn, WHITE, strength, 1);
    }
  return true;
}
