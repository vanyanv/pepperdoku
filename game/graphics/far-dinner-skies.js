// How things move on cards of "Far From Dinner" that show the sky itself: a planet, a black hole, the stars, the sun. How they look: far-dinner-shader.js.
// Each gives { move(seconds, now), send(gl, u), act() or demo, settles }, see finger-card.js. Lengths are card widths, the middle of the card is 0, 0.
import { clamp, follow } from '../lib/math.js';

/* ---------- the finger is the sun of this planet ---------- */
export function createPlanet(hand) {
  const sun = { x: 0.6, y: 0.5, z: 0.3 };
  let spin = 0.15;
  /** Without a finger the sun goes its own way, in front of the planet and behind it. */
  function goalOf(now) {
    if (hand.isDown) return { x: hand.x, y: hand.y, z: 0.34 };
    const angle = now * 0.42 + 0.9;
    return {
      x: Math.cos(angle) * 0.72,
      y: 0.1 + Math.sin(angle * 0.9) * 0.34,
      z: 0.12 + 0.34 * Math.sin(angle * 0.5 + 0.5),
    };
  }
  return {
    settles: 0.7,
    /** It rises on the left and sets on the right. */
    demo: {
      lasts: 5,
      at(time) {
        const angle = (time / 5) * Math.PI;
        return { x: Math.cos(angle) * -0.5, y: 0.08 + Math.sin(angle) * 0.5, isDown: true };
      },
    },
    move(seconds, now) {
      spin += seconds * 0.012;
      const goal = goalOf(now),
        speed = hand.isDown ? 11 : 1.6;
      for (const way of ['x', 'y', 'z']) sun[way] = follow(sun[way], goal[way], speed, seconds);
    },
    send(gl, u) {
      gl.uniform4f(u.uS, sun.x, sun.y, sun.z, 0);
      gl.uniform4f(u.uS2, spin, 0, 0, 0);
    },
  };
}

/* ---------- a black hole under the finger, besides the one behind her ---------- */
const HOLE_SIZE = 0.095,
  GONE = 0.004; // so small that it may begin somewhere else

export function createHole(hand) {
  const hole = { x: 0, y: -0.1, size: 0 };
  return {
    settles: 1,
    demo: {
      lasts: 4.6,
      at: time => ({ x: Math.sin(time * 1.5) * 0.3, y: -0.08 - Math.sin(time * 1.1 + 1) * 0.3, isDown: true }),
    },
    move(seconds) {
      if (hand.isDown) {
        const speed = hole.size < GONE ? Infinity : 9;
        hole.x = follow(hole.x, hand.x, speed, seconds);
        hole.y = follow(hole.y, hand.y, speed, seconds);
      }
      hole.size = follow(hole.size, hand.isDown ? HOLE_SIZE : 0, hand.isDown ? 3.4 : 6, seconds);
    },
    send: (gl, u) => gl.uniform4f(u.uS, hole.x, hole.y, hole.size, 0),
  };
}

/* ---------- faster than light ---------- */
export function createWarp(hand) {
  const from = { x: 0, y: 0.06 }; // where the stars come from
  let way = 0,
    boost = 0, // 0 to 1
    boostsFor = 0; // seconds, without a finger
  return {
    settles: 1,
    act() {
      boostsFor = 3.2;
    },
    move(seconds) {
      boostsFor = Math.max(0, boostsFor - seconds);
      const isFast = hand.isDown || boostsFor > 0;
      boost = follow(boost, isFast ? 1 : 0, isFast ? 1.7 : 1.3, seconds);
      way += seconds * (0.22 + 1.7 * boost);
      from.x = follow(from.x, hand.isDown ? hand.x * 0.35 : hand.leanX * -0.08, 4, seconds);
      from.y = follow(from.y, hand.isDown ? hand.y * 0.3 : 0.06 + hand.leanY * 0.08, 4, seconds);
    },
    send: (gl, u) => gl.uniform4f(u.uS, way, boost, from.x, from.y),
  };
}

/* ---------- from space down to the one window that still has a light on ---------- */
const WINDOW = 3; // four pictures, 0 to 3

export function createLight(hand) {
  let depth = 0,
    speed = 0,
    fallsFor = 0; // seconds, without a finger
  /** After a while at the window one is carried up again. */
  function goalOf(isFalling) {
    if (isFalling) return 0.62;
    return depth > 0 && depth < WINDOW - 0.1 ? -0.16 : 0;
  }
  return {
    settles: 0.1,
    act() {
      const isDownThere = depth > 2;
      if (isDownThere) depth = 0;
      fallsFor = isDownThere ? 0 : 7;
    },
    move(seconds) {
      fallsFor = Math.max(0, fallsFor - seconds);
      const isFalling = hand.isDown || fallsFor > 0;
      speed = follow(speed, goalOf(isFalling), isFalling ? 2 : 1.2, seconds);
      depth = clamp(depth + speed * seconds, 0, WINDOW);
      if (depth === WINDOW) speed = 0;
      if (depth === 0) speed = Math.max(0, speed);
    },
    send: (gl, u) => gl.uniform4f(u.uS, depth, Math.min(1, Math.abs(speed) * 1.1), 0, 0),
  };
}

/* ---------- a sun that takes a breath, and bursts ---------- */
const ENOUGH = 0.35; // with less it only breathes out again

export function createNova(hand) {
  const wave = { far: 2, power: 0, flash: 0 };
  let charge = 0, // 0 to 1
    chargesFor = 0; // seconds, without a finger
  function burst() {
    wave.far = 0.12;
    wave.power = charge;
    wave.flash = charge * 0.8;
    charge = 0;
  }
  return {
    settles: 0.3,
    act() {
      chargesFor = 1.5;
    },
    move(seconds) {
      chargesFor = Math.max(0, chargesFor - seconds);
      if (hand.isDown || chargesFor > 0) charge = Math.min(1, charge + seconds * 0.75);
      else if (charge > ENOUGH) burst();
      else charge = Math.max(0, charge - seconds * 2);
      wave.far += seconds * 0.85;
      wave.power = follow(wave.power, 0, 1.25, seconds);
      wave.flash = follow(wave.flash, 0, 5, seconds);
    },
    send: (gl, u) => gl.uniform4f(u.uS, charge, wave.far, wave.power, wave.flash),
  };
}

/* ---------- join the stars, and they are a fish ---------- */
/** Where its stars are in its picture, 0 to 1. Those above each other in the list are joined by a line, and some others in the shader. */
const FISH_STARS = [
    [0.04, 0.545],
    [0.2, 0.355],
    [0.57, 0.12],
    [0.535, 0.5],
    [0.95, 0.19],
    [0.95, 0.68],
    [0.78, 0.84],
    [0.55, 0.74],
    [0.31, 0.74],
  ],
  FISH = { width: 0.86, shape: 1.7778, y: 0.42 },
  BEHIND = 1.07, // the sky is further away than the finger
  FOUND = 0.075, // how near the finger has to come to a star
  ALL_AT_ONCE = 5, // stars a second, when it does it by itself
  WAITS = 1.2, // seconds until the fish swims off
  SWIMS = 14; // then the stars are back

export function createDots(hand) {
  const stars = FISH_STARS.map(([x, y]) => ({
      x: (x - 0.5) * FISH.width,
      y: FISH.y + ((0.5 - y) * FISH.width) / FISH.shape,
      light: 0,
      isLit: false,
    })),
    fish = { part: 0, x: 0, y: FISH.y, looks: 1, leans: 0 };
  let time = 0, // seconds since the fish is there, 0 before
    byItself = 0; // how many stars, and a little more
  function darken() {
    for (const star of stars) star.isLit = false;
    time = 0;
  }
  function lightStars(seconds) {
    if (hand.isDown && time === 0)
      for (const star of stars)
        if (Math.hypot(star.x - hand.x * BEHIND, star.y - hand.y * BEHIND) < FOUND) star.isLit = true;
    if (byItself) {
      byItself += seconds * ALL_AT_ONCE;
      for (const star of stars.slice(0, Math.floor(byItself))) star.isLit = true;
      if (byItself > stars.length + 2) byItself = 0;
    }
    for (const star of stars) star.light = follow(star.light, star.isLit ? 1 : 0, 6, seconds);
  }
  /** In an eight, slowly. */
  function swim(seconds) {
    const swims = time > WAITS,
      angle = Math.max(0, time - WAITS) * 0.5,
      side = Math.cos(angle) >= 0 ? 1 : -1;
    fish.part = follow(fish.part, time > 0.1 ? 1 : 0, 2.2, seconds);
    fish.leans = follow(fish.leans, swims ? Math.cos(angle * 2) * 0.3 * side : 0, 3, seconds);
    fish.looks = follow(fish.looks, side, 5, seconds);
    fish.x = follow(fish.x, time > 0 ? Math.sin(angle) * -0.13 : 0, 5, seconds);
    fish.y = follow(fish.y, time > 0 ? 0.36 + Math.sin(angle * 2) * 0.1 : FISH.y, 5, seconds);
  }
  function act() {
    if (fish.part > 0.5) darken();
    byItself = 0.01;
  }
  return {
    settles: 5.5,
    settle: act, // its picture shows the fish
    act,
    move(seconds) {
      lightStars(seconds);
      if (stars.every(star => star.isLit && star.light > 0.9)) time += seconds;
      if (time > SWIMS) darken();
      swim(seconds);
    },
    send(gl, u) {
      gl.uniform4fv(
        u['uP[0]'],
        stars.flatMap(({ x, y, light }) => [x, y, light, 0]),
      );
      gl.uniform4f(u.uS, fish.part, stars.filter(star => star.isLit).length / stars.length, fish.x, fish.y);
      gl.uniform4f(u.uS2, fish.looks, -fish.leans, clamp(time - 1, 0, 1), 0);
    },
  };
}
