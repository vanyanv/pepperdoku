// How things move on cards of "Far From Dinner" that a finger leaves something on: buttons, moon dust, the Milky Way, a record. How they look: far-dinner-shader.js.
// Each gives { move(seconds, now), send(gl, u), act() or demo, settles, sheet: see finger-sheet.js }, see finger-card.js. Lengths are card widths, the middle of the card is 0, 0.
import { clamp, follow } from '../lib/math.js';
import { randomBetween } from '../lib/random.js';
import { MOON_GROUND } from './far-dinner-shader.js';
import { createSheet } from './finger-sheet.js';

const WHOLE = 2 * Math.PI;

/* ---------- hundreds of buttons. Light runs through them from where one was pressed ---------- */
const PANEL = { width: 91, height: 127 },
  PAWS = [
    { x: -0.34, y: 0.02 },
    { x: 0.34, y: 0.02 },
  ], // hers are always on some of them
  WAVE = { speed: 0.62, far: 1.2, most: 7, wide: 9 },
  NEXT_WAVE = 26; // dots of the sheet that a finger goes until it sends another one

export function createPanel(hand) {
  const sheet = createSheet(PANEL.width, PANEL.height, '#000', { hasCopies: true }),
    { pen } = sheet,
    onSheet = (x, y) => [(x + 0.5) * PANEL.width, (0.5 - y / 1.4) * PANEL.height];
  let waves = [],
    rest = 0.3, // seconds until she presses something
    last = null; // where the finger sent a wave
  const press = ({ x, y }) => waves.push({ x, y, size: 0 });
  function lightFinger(x, y) {
    const radius = 12,
      light = pen.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, 'rgba(255,255,255,.9)');
    light.addColorStop(0.6, 'rgba(255,255,255,.63)');
    light.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = light;
    pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  function followFinger() {
    if (!hand.isDown) {
      last = null;
      return;
    }
    const [x, y] = onSheet(hand.x, hand.y);
    lightFinger(x, y);
    if (last && Math.hypot(x - last[0], y - last[1]) < NEXT_WAVE) return;
    press(hand);
    last = [x, y];
  }
  function drawWave(wave) {
    const [x, y] = onSheet(wave.x, wave.y);
    pen.lineWidth = WAVE.wide;
    pen.strokeStyle = `rgba(255,255,255,${0.75 * Math.max(0, 1 - wave.size / WAVE.far)})`;
    pen.beginPath();
    pen.arc(x, y, wave.size * PANEL.width, 0, WHOLE);
    pen.stroke();
  }
  return {
    sheet,
    settles: 1,
    act() {
      PAWS.forEach(press);
      rest = 1.5;
    },
    move(seconds) {
      pen.fillStyle = `rgba(0,0,0,${Math.min(0.5, seconds * 2.1)})`; // what was lit goes out slowly
      pen.fillRect(0, 0, PANEL.width, PANEL.height);
      followFinger();
      rest -= seconds;
      if (rest < 0) {
        press(PAWS[Math.random() < 0.5 ? 0 : 1]);
        rest = randomBetween(0.8, 2);
      }
      for (const wave of waves) {
        wave.size += seconds * WAVE.speed;
        drawWave(wave);
      }
      waves = waves.filter(wave => wave.size < WAVE.far).slice(-WAVE.most);
      sheet.isNew = true;
    },
    send() {},
  };
}

/* ---------- prints in the dust of the moon ---------- */
const DUST = { width: 384, height: 512 },
  EYE = 3.4, // how far away one looks at the card, see card-on-canvas.js
  STEP_LONG = 0.115,
  BESIDE = 0.045, // how far left and right of her way her paws come down
  /** One pad: rings from the heap around it to its bottom, [size, gray, how much of it] */
  PAD = [
    [1.5, 255, 0.1],
    [1.28, 255, 0.22],
    [1.1, 190, 0.35],
    [1, 20, 0.55],
    [0.86, 0, 0.6],
  ],
  TOES = [
    [-0.95, -0.42],
    [-0.36, -0.95],
    [0.36, -0.95],
    [0.95, -0.42],
  ],
  PAW = 25; // dots of the sheet

/** Where a finger on the card meets the ground: [to the side, how far along] */
function groundUnder(x, y) {
  const { low, front, up, back } = MOON_GROUND,
    far = (up * (front - EYE) - back * low) / (up * -EYE - back * y);
  return [x * far, (y * far - low) * up + (EYE - EYE * far - front) * back];
}

export function createDust(hand) {
  const sheet = createSheet(DUST.width, DUST.height, 'rgb(128,128,128)'),
    { pen } = sheet;
  let last = null, // where the last paw came down
    side = 1,
    walked = 0; // 0 to 1, the walk she takes by herself
  function printPad(x, y, width, height) {
    for (const [size, gray, strength] of PAD) {
      pen.fillStyle = `rgba(${gray},${gray},${gray},${strength})`;
      pen.beginPath();
      pen.ellipse(x, y, width * size, height * size, 0, 0, WHOLE);
      pen.fill();
    }
  }
  function printPaw(x, along, angle) {
    pen.save();
    pen.translate((x + 0.5) * DUST.width, (1 - along / MOON_GROUND.long) * DUST.height);
    pen.rotate(angle);
    pen.scale(1, 1.05);
    pen.filter = 'blur(1px)';
    printPad(0, PAW * 0.35, PAW * 0.78, PAW * 0.6);
    for (const [toeX, toeY] of TOES) printPad(toeX * PAW, toeY * PAW, PAW * 0.29, PAW * 0.36);
    pen.restore();
    sheet.isNew = true;
  }
  function walkTo(x, along) {
    if (along < 0.03 || along > 1.05) return;
    if (!last) {
      last = [x, along];
      printPaw(x, along, 0);
      return;
    }
    const across = x - last[0],
      up = along - last[1];
    if (Math.hypot(across, up) < STEP_LONG) return;
    const angle = Math.atan2(across, up);
    side = -side;
    printPaw(x + Math.cos(angle) * BESIDE * side, along - Math.sin(angle) * BESIDE * side, angle);
    last = [x, along];
  }
  /** She was here before: a bow of prints that ends where she sits. */
  for (let i = 0; i < 8; i++) {
    const angle = i * 0.27 - 0.5;
    walkTo(0.05 - Math.cos(angle) * 0.36, 0.66 - Math.sin(angle) * 0.27);
  }
  last = null;
  return {
    sheet,
    settles: 0.1,
    act() {
      walked = 0.01;
      last = null;
    },
    move(seconds) {
      if (walked) {
        walked += seconds * 0.42;
        walkTo(Math.cos(walked * 7.5) * 0.3, 0.42 + Math.sin(walked * 7.5) * 0.17);
        if (walked > 1) walked = 0;
      } else if (hand.isDown) walkTo(...groundUnder(hand.x, hand.y));
      else last = null;
    },
    send() {},
  };
}

/* ---------- the Milky Way can be stirred ---------- */
const MILKY = { width: 50, height: 70 },
  SPOON = 13, // dots of the sheet around the finger
  FURTHEST = 0.45;

export function createMilky(hand) {
  const count = MILKY.width * MILKY.height,
    shiftX = new Float32Array(count), // how far everything was moved
    shiftY = new Float32Array(count),
    cream = new Float32Array(count),
    sheet = createSheet(MILKY.width, MILKY.height, 'rgb(128,128,0)', { hasCopies: true }),
    picture = sheet.pen.createImageData(MILKY.width, MILKY.height);
  let stirred = 0, // 0 to 1, what it does by itself
    last = null;
  const moved = (value, by) => clamp(value + by, -FURTHEST, FURTHEST);
  function stir(x, y, movedX, movedY) {
    const middleX = (x + 0.5) * MILKY.width,
      middleY = (0.5 - y / 1.4) * MILKY.height,
      speed = Math.hypot(movedX, movedY);
    for (let row = Math.max(0, (middleY - SPOON) | 0); row < Math.min(MILKY.height, middleY + SPOON); row++)
      for (let column = Math.max(0, (middleX - SPOON) | 0); column < Math.min(MILKY.width, middleX + SPOON); column++) {
        const fromX = column - middleX,
          fromY = row - middleY,
          strength = Math.exp(-(fromX * fromX + fromY * fromY) / 34),
          i = row * MILKY.width + column,
          whirl = speed * strength * 0.05;
        shiftX[i] = moved(shiftX[i], movedX * strength * 1.5 - fromY * whirl);
        shiftY[i] = moved(shiftY[i], movedY * strength * 1.5 - fromX * whirl);
        cream[i] = Math.min(1, cream[i] + strength * strength * speed * 2.6);
      }
  }
  function stirByItself(seconds) {
    stirred += seconds * 0.4;
    const angle = stirred * 13,
      radius = 0.06 + stirred * 0.3,
      x = Math.cos(angle) * radius * 1.1,
      y = 0.16 + Math.sin(angle) * radius;
    if (last) stir(x, y, x - last[0], y - last[1]);
    last = [x, y];
    if (stirred > 1) stirred = 0;
  }
  return {
    sheet,
    settles: 0.1,
    act() {
      stirred = 0.001;
      last = null;
    },
    move(seconds) {
      if (hand.isDown && (hand.movedX || hand.movedY)) stir(hand.x, hand.y, hand.movedX, hand.movedY);
      if (stirred) stirByItself(seconds);
      const back = Math.exp(-seconds * 0.22),
        clearer = Math.exp(-seconds * 0.3),
        { data } = picture;
      for (let i = 0; i < count; i++) {
        shiftX[i] *= back;
        shiftY[i] *= back;
        cream[i] *= clearer;
        data[i * 4] = 128 + shiftX[i] * 255;
        data[i * 4 + 1] = 128 + shiftY[i] * 255;
        data[i * 4 + 2] = cream[i] * 255;
        data[i * 4 + 3] = 255;
      }
      sheet.pen.putImageData(picture, 0, 0);
      sheet.isNew = true;
    },
    send() {},
  };
}

/* ---------- a golden record ---------- */
const RECORD = { y: 0.135, size: 0.47, hub: 0.04 },
  USUAL_SPEED = 0.35, // radians a second
  TOP_SPEED = 16;

export function createDisc(hand) {
  let angle = 0,
    speed = USUAL_SPEED,
    loudness = 0;
  /** As fast as the finger goes around its middle. */
  function speedOfFinger(seconds) {
    const x = hand.x,
      y = hand.y - RECORD.y,
      far = Math.hypot(x, y);
    if (!hand.isDown || far > RECORD.size || far < RECORD.hub) return null;
    return (x * hand.movedY - y * hand.movedX) / (far * far) / Math.max(seconds, 0.008);
  }
  return {
    settles: 0.3,
    act() {
      speed = 9;
      loudness = 1;
    },
    move(seconds) {
      const byFinger = speedOfFinger(seconds);
      if (byFinger === null) speed = follow(speed, speed < -0.3 ? -USUAL_SPEED : USUAL_SPEED, 0.5, seconds);
      else speed = follow(speed, byFinger, 16, seconds);
      speed = clamp(speed, -TOP_SPEED, TOP_SPEED);
      angle = (angle + speed * seconds) % WHOLE;
      loudness = follow(loudness, clamp((Math.abs(speed) - 0.6) / 4, 0, 1), 3, seconds);
    },
    send: (gl, u) => gl.uniform4f(u.uS, angle, speed, loudness, 0),
  };
}

/* ---------- a stone with fire inside. The light does it all ---------- */
export const createOpal = () => ({ settles: 0, move() {}, send() {} });
