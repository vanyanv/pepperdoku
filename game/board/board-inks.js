// The inks of a board: six styles, by day and by night. No game rules, no DOM.
// Quilt, the normal one, is the patchwork of version 1: round patches, plum seams and white crosses. Candy is sewn the same way.

/** Clear: deep inks. */
const CLEAR = {
  marigold: '#ffc21a',
  cobalt: '#2f56e0',
  pink: '#ff8cc4',
  leaf: '#1c9a55',
  tomato: '#e8431f',
  sky: '#8fd0ff',
  lilac: '#a873f5',
  mint: '#cdf7a6',
  peach: '#ffc9a3',
  teal: '#0b6f78',
  clay: '#8a5230',
  olive: '#33bb77',
};
/** Dark, Soft and Bright. Not the inks of the screens in ui/: these are for patches side by side. */
const HEX = {
  clay: '#c08a5c',
  sky: '#a8d3ff',
  lilac: '#b78bff',
  mint: '#b9efb0',
  peach: '#ffc49b',
  teal: '#12b3a8',
  marigold: '#ffbe14',
  pink: '#ff8cbe',
  leaf: '#2fbf6b',
  tomato: '#ff5a36',
  cobalt: '#4f7dff',
  olive: '#775500',
};
/** The fabrics of version 1, moved a little, so that they are as far apart for color-blind eyes as Clear's inks. */
const QUILT = {
  marigold: '#f2ab2c',
  cobalt: '#6282d7',
  pink: '#fac4c2',
  leaf: '#54b6a9',
  tomato: '#ff737e',
  sky: '#83d4fe',
  lilac: '#a2a6ff',
  mint: '#bff24b',
  peach: '#fef0b8',
  teal: '#c84f94',
  clay: '#b78b48',
  olive: '#6939ef',
};
/** Sewn like Quilt, in louder colors. */
const CANDY = {
  marigold: '#ffbc00',
  cobalt: '#496eee',
  pink: '#de7ec9',
  leaf: '#17cc8a',
  tomato: '#fa3534',
  sky: '#5de9ff',
  lilac: '#a27dff',
  mint: '#cbff40',
  peach: '#fee0af',
  teal: '#cf2b90',
  clay: '#ff881c',
  olive: '#ac20b6',
};
/** The same at night: darker cloth, and each set still as far apart for every kind of eyes as it is by day. q, e, d: see LOOKS, x: the other three. */
const NIGHT = {
  q: {
    marigold: '#b77700',
    cobalt: '#3f5188',
    pink: '#9d8988',
    leaf: '#017670',
    tomato: '#ae3a44',
    sky: '#5aa5cd',
    lilac: '#756fbf',
    mint: '#9ab926',
    peach: '#bfa679',
    teal: '#7b074d',
    clay: '#5e3f02',
    olive: '#3a2588',
  },
  e: {
    marigold: '#b88100',
    cobalt: '#223295',
    pink: '#855684',
    leaf: '#578d74',
    tomato: '#9c1d16',
    sky: '#1eabcb',
    lilac: '#624bb6',
    mint: '#88bd40',
    peach: '#b6a58d',
    teal: '#792e52',
    clay: '#ab5a02',
    olive: '#5a1d66',
  },
  d: {
    marigold: '#dba509',
    cobalt: '#2a3c9f',
    pink: '#9b5380',
    leaf: '#006e47',
    tomato: '#a43409',
    sky: '#67a5d0',
    lilac: '#865fc8',
    mint: '#98af7a',
    peach: '#9b8d84',
    teal: '#153e43',
    clay: '#632f0c',
    olive: '#309345',
  },
  x: {
    clay: '#af7d46',
    sky: '#709bc4',
    lilac: '#8261cc',
    mint: '#a0b398',
    peach: '#988d86',
    teal: '#184440',
    marigold: '#d79801',
    pink: '#985480',
    leaf: '#006f49',
    tomato: '#a33709',
    cobalt: '#2c3ea2',
    olive: '#4c3400',
  },
};
/** The seams of a sewn board, and the dark edge of its crosses. */
export const PLUM = '#2a1524';
/** The ink of every line. */
export const BLACK = '#0f0d0e';
/** The lines between patches on the Dark board, where black ones would vanish. */
export const LINES_ON_DARK = '#8f898b';

let night = false;
/** Is night mode on? */
export const isNight = () => night;
/** Night mode: from now on every board is in the darker fabrics. See night-mode.js. */
export const dim = on => {
  night = on;
};
/** The styles: letter in the saved game, name, and what the picker says. */
export const LOOKS = [
  ['q', 'Quilt', 'The normal board. Every color has its own pattern.'],
  ['e', 'Candy', 'The normal board in brighter colors.'],
  [
    'd',
    'Clear',
    'Strong colors, a pattern on every color, thick lines and big crosses. The easiest to see, also if you’re color-blind.',
  ],
  ['c', 'Dark', 'A crossed square goes dark, so you see what is left.'],
  ['b', 'Soft', 'A crossed square turns pale.'],
  ['a', 'Bright', 'Every square keeps its color.'],
];
/** The twelve inks of a style: name -> #hex. */
export const inks = look => (night ? NIGHT[look] || NIGHT.x : { q: QUILT, e: CANDY, d: CLEAR }[look] || HEX);
/** Patches with round corners and a seam between them, and crosses that lie on the fabric. */
export const sewn = look => look === 'q' || look === 'e';
