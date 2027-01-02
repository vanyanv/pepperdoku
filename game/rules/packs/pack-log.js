// The log of an account: one step after another, as text. It is all that is stored of what somebody opened, so every step there ever was has to be read for good.
//
//   j and a character    opens a pack by today's rules, J the same with a free pack. The character is a line of PACK_CONTENTS (data/pack-list.js)
//   k and a place        takes a thing for stars, at today's prices
//   = and a place        something that was given. Only the server writes it
//   a letter             opened a pack until 2.32, a capital with a free pack. See old-pack-list.js
//   + and a place        made a card from treats, until 2.32
//   * and a place        took something for stars, until 2.32
//
// A place is a place in PIECES (data/piece-list.js) in two characters, 0 to 9 and a to z: room for 1,296 things.

/** A game from before today's rules stops at a j or a k, because it knows neither, and shows what came before. */
const STEP = /[+*=k][0-9a-z]{2}|[jJ][0-9a-z]|[A-Za-z]/g;
/** No log is longer: some 45 packs a day for thirty years. */
export const LONGEST_LOG = 500000;

/** The steps of a log, as a list of texts. */
export const packSteps = log => (typeof log === 'string' && log.length <= LONGEST_LOG ? log.match(STEP) || [] : []);
/** Does a step open a pack? */
export const isPackStep = step => step.length === 1 || step[0] === 'j' || step[0] === 'J';
/** How many packs a log opens. */
export const packsInLog = log => packSteps(log).filter(isPackStep).length;

/** The place of a thing as a log writes it. */
export const placeText = (list, piece) => list.indexOf(piece).toString(36).padStart(2, '0');
/** The thing that a step names, or undefined. */
export const pieceOfStep = (list, step) => list[parseInt(step.slice(1), 36)];
/** The step that takes a thing for stars. */
export const starStep = (list, piece) => 'k' + placeText(list, piece);
/** The step for something that was given. */
export const giftStep = (list, piece) => '=' + placeText(list, piece);
