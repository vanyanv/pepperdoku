// The marks that style sheets print as backgrounds: crosses, a heart, a tick, a paw. They are set on #app as variables when this file loads.
import { app } from './app-element.js';
import { PAW } from './icons.js';

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" ';
const asUrl = svg => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`,
  setMark = (name, svg) => app.style.setProperty(name, asUrl(svg));

/** Three crosses, each cut a little differently, so a row of them doesn't look stamped */
const CROSSES = [
  'M4 9L10 4 20 15 30 4 36 9 26 20 36 31 30 36 20 25 9 36 4 30 15 20z',
  'M5 8L9 4 20 14 31 5 36 11 26 20 35 30 31 36 20 26 10 36 4 31 14 20z',
  'M4 10L9 5 20 15 31 4 35 9 25 20 36 30 31 35 20 25 10 35 5 31 15 20z',
];
const cross = (path, color) => `${SVG}viewBox="0 0 40 40"><path fill="${color}" d="${path}"/></svg>`;

CROSSES.forEach((path, i) => setMark(`--x${i + 1}`, cross(path, '#0f0d0e')));
setMark('--xw', cross(CROSSES[0], '#fff'));
setMark('--heart', `${SVG}viewBox="0 0 32 28"><path fill="#0f0d0e" d="M16 25L5 13V7l4-4h4l3 3 3-3h4l4 4v6z"/></svg>`);
setMark(
  '--tick',
  `${SVG}viewBox="0 0 20 20"><path d="M2 10l6 6L18 4" fill="none" stroke="#fff" stroke-width="4"/></svg>`,
);
// the gold paw of a perfect board, <i class="gpaw">. The board has another --paw of its own, see the files in board/
setMark('--paw', PAW.replace('<svg ', SVG));
