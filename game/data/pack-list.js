// The packs, and what is in them today. Written by hand; only rows belong in here.
// Cards and packs are added with rows, see the recipe "new cards, a new pack" in the guide for developers. Afterwards tests/rules/piece-data.mjs finds what was forgotten.

/**
 * Every pack there ever was. Its place is its number for good: pieces, saved games and pictures (back<number>.webp) use it, so new packs go at the end.
 *   id      what the log of an account and the server call it
 *   name    what players read. when, does: what stands beside it, and on the button that opens it
 *   file    its pictures: w<file>.webp and s<file>.webp, see art.js
 *   ink     its color
 *   joined  no longer opened: the pack its cards are in now (MOVED_PIECES has those that went somewhere else)
 *   heard   its films have sound
 *   livingPlaces  its outfits stand in places that move, see outfit-stage.js
 */
export const PACK_LIST = [
  {
    id: 'snowed',
    name: 'Snowed In',
    file: 'snow',
    ink: 'cobalt',
    when: 'Snow, Christmas and the day after',
    does: 'Crack the ice',
    heard: true,
  },
  { id: 'christmas', name: 'Christmas', file: 'xmas', ink: 'tomato', joined: 'snowed' },
  { id: 'after', name: 'The Day After', file: 'after', ink: 'pink', joined: 'snowed' },
  {
    id: 'classic',
    name: 'Classic',
    file: 'classic',
    ink: 'leaf',
    when: 'All the trouble at home',
    does: 'Claw it open',
    heard: true,
  },
  { id: 'deluxe', name: 'Deluxe', file: 'deluxe', ink: 'marigold', joined: 'classic' },
  { id: 'tour', name: 'World Tour', file: 'tour', ink: 'sky', joined: 'dream' },
  {
    id: 'dream',
    name: 'Make Believe',
    file: 'dream',
    ink: 'violet',
    when: 'Dreams and far places',
    does: 'Draw the star',
    heard: true,
  },
  {
    id: 'nine',
    name: 'Nine Lives',
    file: 'nine',
    ink: 'violet',
    when: 'Nine lives, nine movies',
    does: 'Wake the eyes',
    heard: true,
    livingPlaces: true,
  },
  {
    id: 'sin',
    name: 'The Sin Pack',
    file: 'sin',
    ink: 'leaf',
    when: 'Seven sins, three movies',
    does: 'Make it rain',
    heard: true,
    livingPlaces: true,
  },
  // Lizzy, Jack and the Baby Peppers: no pack of its own, they are in every pack
  { id: 'family', name: 'Family', file: 'family', ink: 'pink' },
  {
    id: 'gods',
    name: 'Cat Gods',
    file: 'gods',
    ink: 'violet',
    when: 'Old gods, one cat, three movies',
    does: 'Strike it open',
    heard: true,
    livingPlaces: true,
  },
  {
    id: 'far',
    name: 'Far From Dinner',
    file: 'far',
    ink: 'cobalt',
    when: 'Cards that answer to your finger',
    does: 'Launch it',
    heard: true,
    livingPlaces: true,
  },
];

/**
 * What is in the packs that can be opened. A pack holds those of its things that are among the first so many of PIECES (piece-list.js).
 * A log says which LINE of this list a pack was opened by, so a line never changes and never goes once it is out.
 * For new cards in a pack, or a new pack, add a line at the end. The last line of a pack is the one it is opened by.
 */
export const PACK_CONTENTS = [
  { pack: 'snowed', things: 350 },
  { pack: 'classic', things: 350 },
  { pack: 'dream', things: 350 },
  { pack: 'nine', things: 350 },
  { pack: 'sin', things: 350 },
  { pack: 'gods', things: 405 },
  { pack: 'far', things: 460 },
];

/** The packs that can be opened, the way they stand on the shelf and in the album. */
export const SHELF_ORDER = ['far', 'gods', 'snowed', 'nine', 'sin', 'classic', 'dream'];

/** Things that are not where the rest of their old pack went. Never change a line: packs that are open would change. */
export const MOVED_PIECES = {
  seasons: 'snowed',
  disco: 'dream',
  wizard: 'dream',
  rocket: 'dream',
  neonrain: 'dream',
  portal: 'dream',
  arcade: 'dream',
  astronaut: 'dream',
  kimono: 'dream',
  samurai: 'dream',
  pharaoh: 'dream',
  mermaid: 'dream',
  pirate: 'dream',
  cowgirl: 'dream',
};
