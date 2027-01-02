// How things move on cards of "Far From Dinner" where nothing has any weight: food, milk, planets, a fish made of light. How they look: far-dinner-shader.js.
// Each gives { move(seconds, now), send(gl, u), act() or demo, settles }, see finger-card.js. Lengths are card widths, the middle of the card is 0, 0.
import { clamp, follow } from '../lib/math.js';
import { randomBetween } from '../lib/random.js';

/* ---------- dinner drifts out of the card, and to where the card leans ---------- */
const FOOD_SIZES = [0.34, 0.36, 0.28, 0.36, 0.27, 0.32, 0.3, 0.34, 0.3], // in the order of the pictures in its sheet
  HER_HEIGHT = 0.13, // where she floats
  WALL = { x: 0.41, y: 0.6 }, // things turn around here
  ABOVE_NAME = -0.36,
  FASTEST = 1.4;
const deep = () => randomBetween(-0.35, -0.1),
  near = () => randomBetween(0.02, 0.32);

function makeFood(size, cell) {
  const angle = (cell / 9) * 2 * Math.PI + randomBetween(-0.2, 0.2),
    z = cell % 3 ? randomBetween(0.02, 0.3) : deep();
  return {
    cell,
    size,
    x: Math.cos(angle) * 0.36,
    y: Math.max(-0.12, Math.sin(angle) * 0.5 + 0.05),
    z,
    toZ: z,
    turn: randomBetween(-0.5, 0.5),
    speedX: randomBetween(-0.1, 0.1),
    speedY: randomBetween(-0.1, 0.1),
    speedTurn: randomBetween(-0.5, 0.5),
  };
}
/** A finger pushes everything away from itself. */
function pushAway(thing, hand) {
  const x = thing.x - hand.x,
    y = thing.y - hand.y,
    distance = Math.hypot(x, y) + 0.05,
    push = 0.34 / (distance * distance + 0.12);
  thing.speedX += (x / distance) * push;
  thing.speedY += (y / distance) * push;
  thing.speedTurn += randomBetween(-2, 2) * push;
}
/** Her paws and her head are in the way. */
function bounceOffHer(thing, her, seconds) {
  const x = thing.x - her.x,
    y = thing.y - her.y + 0.02,
    distance = Math.hypot(x, y * 0.8),
    room = 0.24 + thing.size * 0.22;
  if (distance >= room || Math.abs(thing.z - 0.13) >= 0.16) return;
  const push = ((room - distance) / distance) * 45 * seconds;
  thing.speedX += x * push;
  thing.speedY += y * push;
  thing.speedTurn += x * seconds * 3;
}
function stayInside(thing, seconds) {
  const lowest = ABOVE_NAME + thing.size * 0.5;
  if (thing.y < lowest) thing.speedY += (lowest - thing.y) * 34 * seconds;
  if (Math.abs(thing.x) > WALL.x) thing.speedX -= (thing.x - Math.sign(thing.x) * WALL.x) * 16 * seconds;
  if (Math.abs(thing.y) > WALL.y) thing.speedY -= (thing.y - Math.sign(thing.y) * WALL.y) * 16 * seconds;
}
function driftOn(thing, seconds) {
  const tooFast = Math.max(1, Math.hypot(thing.speedX, thing.speedY) / FASTEST),
    brake = Math.exp(-seconds * 0.35) / tooFast;
  thing.speedX *= brake;
  thing.speedY *= brake;
  thing.speedTurn *= Math.exp(-seconds * 0.25);
  thing.x += thing.speedX * seconds;
  thing.y += thing.speedY * seconds;
  thing.turn += thing.speedTurn * seconds;
}
/** Out of the picture or back into it, but only through the hole in the frame. */
function comeAndGo(thing, seconds) {
  if (Math.random() < seconds * 0.08) thing.toZ = Math.random() < 0.4 ? deep() : near();
  const room = thing.size * 0.42,
    isInHole = Math.abs(thing.x) < 0.43 - room && thing.y < 0.5 - room && thing.y > room - 0.4,
    z = follow(thing.z, thing.toZ, 0.9, seconds);
  if (isInHole || z < 0 === thing.z < 0) thing.z = z;
}
function bounceOffEachOther(a, b, seconds) {
  const x = b.x - a.x,
    y = b.y - a.y,
    distance = Math.hypot(x, y) || 1,
    room = (a.size + b.size) * 0.36;
  if (distance >= room || Math.abs(a.z - b.z) >= 0.14) return;
  const push = ((room - distance) / distance) * 24 * seconds;
  a.speedX -= x * push;
  a.speedY -= y * push;
  b.speedX += x * push;
  b.speedY += y * push;
  a.speedTurn += y * push * 2;
  b.speedTurn -= x * push * 2;
}

export function createFloat(hand) {
  const food = FOOD_SIZES.map(makeFood),
    her = { x: 0, y: HER_HEIGHT, turn: 0, speedX: 0, speedY: 0, speedTurn: 0 };
  function moveHer(seconds, now, pullX, pullY) {
    her.speedX += (-her.x * 5 + pullX * 0.35 - her.speedX * 1.6) * seconds;
    her.speedY += ((HER_HEIGHT + Math.sin(now * 0.8) * 0.02 - her.y) * 5 + pullY * 0.35 - her.speedY * 1.6) * seconds;
    her.speedTurn += ((Math.sin(now * 0.5) * 0.06 - pullX * 0.14 - her.turn) * 5 - her.speedTurn * 1.5) * seconds;
    her.x += her.speedX * seconds;
    her.y += her.speedY * seconds;
    her.turn += her.speedTurn * seconds;
  }
  return {
    settles: 0.6,
    /** A push, and then the card is rocked. */
    demo: {
      lasts: 2.4,
      at: time => ({
        y: -0.15,
        isDown: time < 0.1,
        leanX: Math.sin(time * 2.6) * 0.9,
        leanY: Math.cos(time * 2) * -0.7,
      }),
    },
    move(seconds, now) {
      const pullX = hand.leanX * 1.15 + Math.sin(now * 0.4) * 0.05,
        pullY = -hand.leanY * 1.15 + Math.cos(now * 0.31) * 0.05;
      moveHer(seconds, now, pullX, pullY);
      for (const thing of food) {
        thing.speedX += pullX * seconds;
        thing.speedY += pullY * seconds;
        if (hand.isNew) pushAway(thing, hand);
        bounceOffHer(thing, her, seconds);
        stayInside(thing, seconds);
        driftOn(thing, seconds);
        comeAndGo(thing, seconds);
      }
      food.forEach((a, place) => {
        for (const b of food.slice(place + 1)) bounceOffEachOther(a, b, seconds);
      });
      food.sort((a, b) => a.z - b.z); // what is near is drawn last
    },
    send(gl, u) {
      gl.uniform4fv(
        u['uP[0]'],
        food.flatMap(({ x, y, z, turn }) => [x, y, z, turn]),
      );
      gl.uniform4fv(
        u['uQ[0]'],
        food.flatMap(({ cell, size }) => [cell, size, 0, 0]),
      );
      gl.uniform4f(u.uS, her.x, her.y, her.turn, 0);
    },
  };
}

/* ---------- milk that stays in one piece, more or less ---------- */
const DROPS = [0.115, 0.05, 0.038, 0.03, 0.024, 0.034, 0.02, 0.028, 0.017], // how large. The first is most of it
  ONE_TO_NEXT = 2.4; // radians

export function createMilk(hand) {
  const drops = DROPS.map((size, place) => ({
    size,
    x: place ? Math.cos(place * ONE_TO_NEXT) * 0.3 : 0,
    y: place ? Math.max(-0.34, Math.sin(place * ONE_TO_NEXT) * 0.34) : -0.2,
    speedX: 0,
    speedY: 0,
  }));
  /** Where a drop wants to be: around the finger, or around her paws. */
  function goalOf(place, now) {
    const angle = place * ONE_TO_NEXT + now * (0.1 + place * 0.012);
    if (hand.isDown) {
      const around = place ? 0.1 : 0;
      return [hand.x + Math.cos(angle * 3) * around, hand.y + Math.sin(angle * 3) * around, place ? 7 : 13];
    }
    if (!place) return [Math.sin(now * 0.5) * 0.03, -0.235 + Math.sin(now * 0.7) * 0.015, 1.5];
    return [
      Math.cos(angle) * (0.2 + place * 0.03),
      Math.max(-0.36, -0.02 + Math.sin(angle) * (0.24 + place * 0.03)),
      1.5,
    ];
  }
  return {
    settles: 0.6,
    act() {
      for (const drop of drops) {
        const angle = randomBetween(0, 2 * Math.PI);
        drop.speedX += Math.cos(angle) * 0.9;
        drop.speedY += Math.sin(angle) * 0.9;
      }
    },
    move(seconds, now) {
      const brake = hand.isDown ? 3.2 : 1.1;
      drops.forEach((drop, place) => {
        const [x, y, pull] = goalOf(place, now);
        drop.speedX += ((x - drop.x) * pull + hand.leanX * 0.45 - drop.speedX * brake) * seconds;
        drop.speedY += ((y - drop.y) * pull - hand.leanY * 0.45 - drop.speedY * brake) * seconds;
        if (hand.isNew) {
          const fromX = drop.x - hand.x,
            fromY = drop.y - hand.y,
            distance = Math.hypot(fromX, fromY) + 0.04,
            push = 0.05 / (distance * distance + 0.04);
          drop.speedX += (fromX / distance) * push;
          drop.speedY += (fromY / distance) * push;
        }
        drop.x += drop.speedX * seconds;
        drop.y += drop.speedY * seconds;
      });
    },
    send(gl, u) {
      gl.uniform4fv(
        u['uP[0]'],
        drops.flatMap(({ x, y, size }) => [x, y, size, 0]),
      );
    },
  };
}

/* ---------- planets that go around her, all in one plane that leans towards us ---------- */
/** kind: which row of the map. far: how far out */
const PLANETS = [
    { kind: 2, far: 0.27, size: 0.042 },
    { kind: 5, far: 0.325, size: 0.056 },
    { kind: 1, far: 0.38, size: 0.048 },
    { kind: 3, far: 0.435, size: 0.066 },
    { kind: 0, far: 0.495, size: 0.072 },
    { kind: 4, far: 0.545, size: 0.036 },
  ],
  MIDDLE = [0, -0.02, 0.1],
  // two directions in their plane. ON in the shader is at a right angle to both
  ACROSS = [0.9904, -0.1377, 0],
  AWAY = [0.0454, 0.3268, -0.944];

export function createOrbit(hand) {
  const planets = PLANETS.map((planet, place) => ({
    ...planet,
    angle: place * 2.3,
    pace: 0.9 * (PLANETS[0].far / planet.far) ** 1.2, // the ones further out take longer
  }));
  let speed = 1, // below 0 they go the other way
    spin = 0;
  const placeOf = ({ angle, far }) =>
    MIDDLE.map((middle, i) => middle + (ACROSS[i] * Math.cos(angle) + AWAY[i] * Math.sin(angle)) * far);
  return {
    settles: 0.5,
    act() {
      speed = 9;
    },
    move(seconds) {
      if (hand.isDown) speed = follow(speed, (hand.movedX / Math.max(seconds, 0.008)) * 4, 10, seconds);
      else speed = follow(speed, speed < -0.2 ? -1 : 1, 0.55, seconds);
      spin += seconds * 0.06;
      for (const planet of planets) planet.angle += planet.pace * speed * seconds;
    },
    send(gl, u) {
      const placed = planets.map(planet => ({ ...planet, at: placeOf(planet) })).sort((a, b) => a.at[2] - b.at[2]); // what is near is drawn last
      gl.uniform4fv(
        u['uP[0]'],
        placed.flatMap(({ at, size }) => [...at, size]),
      );
      gl.uniform4fv(
        u['uQ[0]'],
        placed.flatMap(({ kind, far }) => [kind, spin * (1 + kind * 0.3), far, 0]),
      );
    },
  };
}

/* ---------- a fish made of light. It doesn't let itself be caught ---------- */
const FISH_SIZE = 0.66,
  SEES_FINGER = 0.3; // from how far away

export function createHolo(hand) {
  const fish = { x: 0, y: 0.3, speedX: 0, speedY: 0, looks: 1, turnsTo: 1, scare: 0 };
  let goal = [0, 0.3],
    rest = 2; // seconds until it thinks of another place
  function flee(seconds) {
    const x = fish.x - hand.x,
      y = fish.y - hand.y,
      distance = Math.hypot(x, y) + 0.02;
    if (distance > SEES_FINGER) return;
    const fear = (1.3 - distance * 2) * seconds;
    fish.speedX += (x / distance) * 5 * fear;
    fish.speedY += (y / distance) * 4 * fear;
    fish.scare = 1;
    goal = [Math.sign(-hand.x || 1) * 0.24, hand.y > 0.25 ? 0.08 : 0.42];
    rest = 1.5;
  }
  return {
    settles: 1,
    act() {
      goal = [randomBetween(-0.22, 0.22), randomBetween(0.1, 0.42)];
      fish.scare = 1;
      rest = 2;
    },
    move(seconds) {
      rest -= seconds;
      if (rest < 0) {
        goal = [randomBetween(-0.16, 0.16), randomBetween(0.2, 0.4)];
        rest = randomBetween(2, 4);
      }
      if (hand.isDown) flee(seconds);
      fish.speedX += ((goal[0] - fish.x) * 2.4 - fish.speedX * 1.9) * seconds;
      fish.speedY += ((goal[1] - fish.y) * 2.4 - fish.speedY * 1.9) * seconds;
      fish.x = clamp(fish.x + fish.speedX * seconds, -0.4, 0.4);
      fish.y = clamp(fish.y + fish.speedY * seconds, -0.1, 0.56);
      if (Math.abs(fish.speedX) > 0.05) fish.turnsTo = fish.speedX < 0 ? 1 : -1;
      fish.looks = follow(fish.looks, fish.turnsTo, 7, seconds);
      fish.scare = follow(fish.scare, 0, 1.2, seconds);
    },
    send(gl, u) {
      gl.uniform4f(u.uS, fish.x, fish.y, fish.looks, fish.scare);
      gl.uniform4f(u.uS2, 0, FISH_SIZE, 0, 0);
    },
  };
}
