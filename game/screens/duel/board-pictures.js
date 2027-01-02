// How a board of each size looks, for choosing one. The real board is only made when both players are in.
import { DUEL_SIZES } from '../../rules/duel-timing.js';
import { E } from '../../state/game.js';
import { LOOKS } from '../../board/board-inks.js';
import { choosePrints, patchesOf } from '../../board/board-prints.js';
import { printed } from '../../board/board-drawing.js';
import { night } from '../../ui/night-mode.js';

/** One board of each size: a letter for every square, the same letter for the same color. */
const EXAMPLES = {
  6: 'aaabbcaabbdceaddddeafffdeeffffeeeeef',
  7: 'aaabbbbaabbbbbaaabbcbddeeeccdffgeccdfggggcdfffggc',
  8: 'abbcccddaaccccddaaeefdddaaeeffddaaeffddghhefhdgghhhhhdgghhhggggg',
  9: 'aaaabbbccaaaabbbcdeaeadddcdeeeeeedddeffeeddddffffffdggfhhhffgigfhhhhhgigfhhhhhggg',
  10: 'aabbcdddddaabcceedddaacceeeeeeaccfffffeeaccffffeeeaccfffghheicifjjggggiiiffjjgggijjjjjggggiijjjjjjgg',
};

const drawn = new Map(); // size, style and night -> the picture
let count = 0;

/** The picture of a board of that size, in this player's own style. Made once: the shuffle shows five of them in half a second. */
export function exampleBoard(size) {
  const look = LOOKS.some(([id]) => id === E.S.set.look) ? E.S.set.look : 'q',
    hasPrints = E.S.plain !== true,
    key = size + look + hasPrints + night();
  if (drawn.has(key)) return drawn.get(key);
  const patches = patchesOf(EXAMPLES[size]),
    picture = printed(size, patches, look, choosePrints(size, patches, look), hasPrints),
    prefix = `b${++count}t`, // its own names for the prints, because the real board has them too
    art = picture.art.replace(/(id="|url\(#)t/g, `$1${prefix}`),
    svg = `<svg viewBox="${picture.box}" aria-hidden="true">${art}${picture.lines}</svg>`;
  drawn.set(key, svg);
  return svg;
}

let timer = 0;
/** Draws all five, one at a time while the page lies still: in the shuffle and under a finger each of them cost a few pictures. mayGoOn: asked before each one. */
export function drawAllExamples(mayGoOn) {
  clearTimeout(timer);
  const left = [...DUEL_SIZES];
  const next = () => {
    if (!left.length || !mayGoOn()) return;
    exampleBoard(left.shift());
    timer = setTimeout(next, 50);
  };
  timer = setTimeout(next, 650);
}
