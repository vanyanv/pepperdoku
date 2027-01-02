// Where the game's pictures, films and songs are. Every address is made here, so a folder can move without a search through the whole game.
// This file imports nothing. Addresses count from index.html; the page in which packs are opened puts its way back to the game in front.
//
// Each address starts with its whole folder in one piece: the website's build gives the folders other names and has to find them (site/build/names.js).
// The ids are in saved games and in shared links. Never rename them.

/** Folders, for what puts several pictures of one card together (the printers in graphics/) */
export const LARGE_FOLDER = 'art/cards/large/',
  DEPTH_FOLDER = 'art/cards/depth/',
  NINE_LIVES_FOLDER = 'art/cards/nine-lives/',
  SIN_PACK_FOLDER = 'art/cards/sin-pack/';

/* ---------- cards, 300 x 420 in small/ and 480 x 672 in medium/ ---------- */
/** A printed card for the album and every other small place. 'back': the back of a card */
export const cardSmall = id => `art/cards/small/${id}.webp`;
/** A printed card as large as a palm: what a pack held, and what is shared */
export const cardMedium = id => `art/cards/medium/${id}.webp`;
/** The card of an outfit, in the same two sizes */
export const outfitCardSmall = id => `art/cards/small/c_${id}.webp`;
export const outfitCardMedium = id => `art/cards/medium/o_${id}.webp`;
/** A card that is still face down. pack: its place in PACKS */
export const packBack = pack => `art/cards/small/back${pack}.webp`;
/** A pack on a shelf of the album. file: LOOKS[pack].file */
export const packOnShelf = file => `art/cards/small/w${file}.webp`;

/* ---------- what a living card is made of ---------- */
/** The painting of a card, without her where she is cut out */
export const cardScene = id => `art/cards/large/${id}-b.webp`;
/** Pepper alone, cut out of the painting */
export const cardPepper = id => `art/cards/large/${id}-f.webp`;
export const cardFilm = id => `art/cards/large/${id}.mp4`;
export const cardSong = id => `art/cards/large/${id}.mp3`;
/** How near everything in the painting is */
export const cardDepth = id => `art/cards/depth/${id}.webp`;
/** The sheets of a card that was printed ahead. part: art, bg, geo, tex, ink, mask, num */
export const nineLivesSheet = (id, part) => `art/cards/nine-lives/${id}-${part}.webp`;
export const sinPackSheet = (id, part) => `art/cards/sin-pack/${id}-${part}.webp`;
/** The layers of a card that is a little stage (layered-card.js). part: sky, mid, her, frame; the back of a pack's cards is layeredSheet('cg', 'back') */
export const layeredSheet = (id, part) => `art/cards/layered/${id}-${part}.webp`;
/** The start of their ids, one for each pack: Cat Gods, Far From Dinner */
export const isLayered = id => /^(cg|ff)_/.test(id);
/** nineLivesSheet, sinPackSheet or layeredSheet for what was printed ahead, null for what the game prints itself. The start of an id says it. */
export function sheetsOf(id) {
  if (isLayered(id)) return layeredSheet;
  if (/^[lw]9_/.test(id)) return nineLivesSheet;
  return id.startsWith('sin_') ? sinPackSheet : null;
}

/* ---------- outfits ---------- */
/** Pepper in an outfit. size: nothing for the large one, 's' small, 'h' her head, 'w' the head with the place behind it */
export const outfitPicture = (id, size) => (size ? `art/outfits/${id}-${size}.webp` : `art/outfits/${id}.webp`);
/** The same in a tile of the wardrobe's grid */
export const outfitTile = id => `art/cards/small/o_${id}.webp`;
/** The place an outfit's card shows, and Pepper in front of it */
export const outfitScene = id => `art/cards/large/o_${id}-b.webp`;
export const outfitPepper = id => `art/cards/large/o_${id}-f.webp`;
/** The same for an outfit that stands in a place of its own, with its depth: see outfit-stage.js */
export const stageScene = id => `art/cards/large/s_${id}-r.webp`;
export const stagePepper = id => `art/cards/large/s_${id}-h.webp`;
export const stageDepth = id => `art/cards/depth/s_${id}.webp`;

/* ---------- Pepper, the album, the packs ---------- */
/** name: curl, sit, sit2, run, run2, party, yarn, wave, box, mail, puzzled, shy */
export const posePicture = name => `art/poses/${name}.webp`;
/** The painted album, by number from 1 */
export const albumPicture = n => `art/album/${n}.jpg`;
export const albumThumb = n => `art/album/s-${n}.webp`;
/** The front of a pack, and a small one for the shop's grid. file: LOOKS[pack].file */
export const packFront = file => `screens/packs/opening/a/w${file}.webp`;
export const packFrontSmall = file => `screens/packs/opening/a/s${file}.webp`;
