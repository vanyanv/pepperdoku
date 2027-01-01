// One small sign for each pack. All of them wear her ears. Drawn in a circle of 100 around 0, 0: the sign, then what is cut out of it.
import { PEPPER_HEAD } from './print-shapes.js';

/** A snowflake. */
const flake = [0, 60, 120]
  .map(a => {
    const c = Math.cos((a * Math.PI) / 180),
      s = Math.sin((a * Math.PI) / 180),
      q = (x, y) => `${(x * c - y * s).toFixed(1)} ${(x * s + y * c + 4).toFixed(1)}`;
    return (
      `M${q(0, -44)}L${q(0, 44)}` + [-1, 1].map(k => `M${q(-14, k * 40)}L${q(0, k * 25)}L${q(14, k * 40)}`).join('')
    );
  })
  .join('');

/** By the number of the pack. d: the sign, cut: lines and how wide they are, ring: a line around it */
const SIGNS = [
  { d: PEPPER_HEAD, cut: [[flake, 9]] }, // Snowed In: a snowflake in her head
  {
    d: 'M-12 -62H12V-48A62 62 0 1 1 -12 -48ZM-56 -18L-54 -74L-18 -48ZM56 -18L54 -74L18 -48Z',
    cut: [['M-60 6L-36 24L-12 6L12 24L36 6L60 24', 11]],
    ring: 'M-9 -66a9 11 0 1 1 18 0',
  }, // Christmas: a bauble
  {
    d: 'M0 -80L40 36H-40ZM-78 66C-78 40 -62 30 -40 36H40C62 30 78 40 78 66ZM-76 60L-74 4L-36 34ZM76 60L74 4L36 34ZM-15 -76a15 15 0 1 0 30 0a15 15 0 1 0 -30 0Z',
    cut: [['M-19 -20L24 0M-32 14L34 30', 10]],
  }, // The Day After: a party hat
  {
    d: 'M-60 8a60 60 0 1 0 120 0a60 60 0 1 0 -120 0ZM-56 -12L-54 -76L-14 -48ZM56 -12L54 -76L14 -48Z',
    cut: [['M-50 -14Q0 -34 48 34M-58 14Q-14 -8 26 60M-28 -40Q34 -30 58 8', 9]],
    ring: 'M30 60Q60 84 88 62',
  }, // Classic: a ball of yarn
  {
    d: 'M-46 -26C-48 -42 -46 -54 -45 -60L-42 -90L-15 -72Q0 -75 15 -72L42 -90L45 -60C46 -54 48 -42 46 -26C44 -6 30 8 12 12V34H40V54H12V64H32V82H-12V12C-30 8 -44 -6 -46 -26Z',
    cut: [['M0 -44V-20', 17]],
  }, // Deluxe: a key
  {
    d: 'M-60 -20C-60 22 -26 34 -20 46H20C26 34 60 22 60 -20A60 56 0 0 0 -60 -20ZM-58 -26L-54 -86L-16 -64ZM58 -26L54 -86L16 -64ZM-19 58H19L15 86H-15Z',
    cut: [['M-22 -72Q-38 -14 -10 44M22 -72Q38 -14 10 44', 9]],
  }, // World Tour: a balloon
  { d: 'M0 -88L21 -28H84L34 10L52 70L0 34L-52 70L-34 10L-84 -28H-21Z', cut: [['M-17 -8V6M17 -8V6', 11]] }, // Make Believe: a star that looks back
  { d: 'M-84 -46L-44 -14L0 -76L44 -14L84 -46L66 60H-66Z', cut: [['M-54 36H54', 10]] }, // Family: a crown
  {
    d: 'M-46 -44L-44 -84L-16 -60H16L44 -84L46 -44V-18C46 12 26 28 10 34V52H34V72H-34V52H-10V34C-26 28 -46 12 -46 -18Z',
    cut: [],
    ring: 'M-46 -38H-76C-76 -6 -60 8 -40 8M46 -38H76C76 -6 60 8 40 8',
  }, // Won by playing: a cup
];

const OWN_PRINT = 7; // from here on packs print their cards differently, and have no sign
/** The sign of a pack. pack -1 (won by playing) has the last one. s: half its size; bg: what shines through the cuts; foil, h: see print-pen.js */
export function drawSign(p, pack, x, y, s, ink, bg, foil = 0, h = 0.5, bfoil = 0) {
  const g = SIGNS.at(Math.min(pack, OWN_PRINT));
  p.move(x, y, 0, s / 100, () => {
    if (g.ring) p.line(g.ring, ink, 12, foil, h);
    p.shape(g.d, ink, foil, h);
    for (const [d, w] of g.cut) p.line(d, bg, w, bfoil, h * 0.4);
  });
}

/** The sign on a seal with a jagged edge, r: its radius */
export function drawSeal(p, c, x, y, r, face, ink, foil = 0) {
  let d = '';
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * 6.2832,
      R = i % 2 ? r * 0.9 : r;
    d += (i ? 'L' : 'M') + (x + Math.sin(a) * R).toFixed(1) + ' ' + (y + Math.cos(a) * R).toFixed(1);
  }
  p.shape(d + 'Z', face, foil, 0.15, 9, 0.5);
  drawSign(p, c.pack, x, y + 3, r * 0.68, ink, face, 0, 0.5, foil);
}
