// How a board of each size looks, for choosing one. The real board is only made when both players are in.
import { DUEL_SIZES } from '../../rules/duel-timing.js';
import { E } from '../../state/game.js';
import { pickedLook, stillBoard } from '../../board/still-board.js';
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
  const key = size + pickedLook() + (E.S.plain !== true) + night();
  if (drawn.has(key)) return drawn.get(key);
  const svg = stillBoard(size, EXAMPLES[size], `b${++count}`);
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
