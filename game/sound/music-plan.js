// What the music is made of: a slow quilt of four-bar patches that never quite repeats. Only white keys, so every `place` note fits every chord.
// This file decides which notes a bar has. music.js plays them.

/** name: [bass, the four notes over it], as keys of a piano */
const CHORDS = {
  C9: [36, [64, 67, 71, 74]],
  F9: [41, [64, 67, 69, 72]],
  Am9: [45, [64, 67, 71, 72]],
  Dm9: [38, [65, 69, 72, 76]],
  Em7: [40, [62, 67, 71, 74]],
  G11: [43, [65, 69, 72, 74]],
  CE: [40, [60, 67, 72, 74]],
  F6: [41, [62, 65, 69, 72]],
  C69: [36, [64, 67, 69, 74]],
  AmG: [43, [64, 69, 72, 76]],
};
/** Four bars each, and for each bar the chords it may have: one is picked every time. */
const PATCHES = [
  [['C9', 'C69'], ['Em7', 'CE'], ['F9'], ['Dm9', 'F6']],
  [['Am9'], ['AmG', 'Em7'], ['F6', 'F9'], ['G11']],
  [['F9'], ['CE', 'C9'], ['Dm9'], ['Em7', 'Am9']],
  [['Dm9', 'F6'], ['G11'], ['Am9', 'CE'], ['C69', 'F9']],
];
/** Which patches may come after each. One that is there twice comes twice as often. */
const NEXT_PATCH = [
  [1, 2, 1],
  [2, 3, 0],
  [3, 1, 3],
  [0, 0, 2],
];
/** The keys of the melody. */
const MELODY_KEYS = [67, 69, 72, 74, 76, 79, 81, 84];
/** When the notes of a melody come, in eighths of a bar. */
const RHYTHMS = [
  [0, 3, 4],
  [1, 2, 5],
  [0, 2, 3, 6],
  [2, 3, 5, 6],
  [0, 1, 3, 6, 7],
  [3, 4, 7],
];
const EIGHTHS = 8;

const clamp = (value, low, high) => Math.max(low, Math.min(high, value)),
  { random } = Math,
  pick = list => list[(random() * list.length) | 0],
  whole = below => (random() * below) | 0;

/**
 * @typedef {object} Note
 * @property {'bass' | 'left' | 'right' | 'any' | 'brush' | 'lastBrush' | 'shake'} part   who plays it. left, right, any: the thumb piano, and on which side
 * @property {number} eighth   when, 0 to 7
 * @property {number} [key]    which key of a piano
 * @property {number} [volume] the other parts choose it when they play
 * @property {number} needs    how much of the music has to play for this note to be heard, 0 to 1
 */

/** A band that decides bar by bar. Gives { nextBar(), lastBar() }. */
export function createMusicPlan() {
  let bar = 0,
    patch = 0,
    chords = [],
    melody = [], // [eighth, place in MELODY_KEYS]
    busy = 0.5, // how many of the chord's notes are played
    isResting = false; // now and then the brushes sit a patch out

  /** Three to five notes, wandering by step. */
  function inventMelody() {
    melody = [];
    let place = 1 + whole(4);
    for (const eighth of pick(RHYTHMS)) {
      melody.push([eighth, place]);
      place = clamp(place + pick([-2, -1, -1, 1, 1, 2]), 0, 6);
    }
  }
  function startPatch() {
    if (bar) patch = pick(NEXT_PATCH[patch]);
    chords = PATCHES[patch].map(pick);
    busy = clamp(busy + (random() - 0.5) * 0.3, 0.25, 0.85);
    isResting = bar > 4 && random() < 0.2;
    if (!melody.length || random() < 0.6) inventMelody();
  }
  const bassOf = root => {
    const notes = [{ part: 'bass', eighth: 0, key: root, volume: 0.5, needs: 0 }];
    if (random() < 0.7)
      notes.push({
        part: 'bass',
        eighth: pick([3, 4, 5]),
        key: random() < 0.65 ? root : root + (random() < 0.5 ? 7 : 12),
        volume: 0.32,
        needs: 0,
      });
    return notes;
  };
  /** The notes of the chord roll by, in each bar in an order of its own. */
  const chordOf = keys => {
    const notes = [],
      isReversed = random() < 0.35;
    for (let eighth = 0; eighth < EIGHTHS; eighth++) {
      const isOff = eighth % 2 === 1;
      if (eighth && random() > busy * (isOff ? 0.75 : 0.95)) continue;
      const place = isReversed ? 3 - (eighth % 4) : (eighth + (eighth > 3 ? 1 : 0)) % 4;
      notes.push({
        part: isOff ? 'right' : 'left',
        eighth,
        key: keys[place],
        needs: eighth === 0 ? 0.1 : eighth === 4 ? 0.2 : 0.3,
      });
    }
    return notes;
  };
  /** Say it, answer it, say it again a little differently, breathe. */
  const melodyOf = ofPatch => {
    let part = melody;
    if (ofPatch === 3) part = random() < 0.4 ? melody.slice(0, 1) : [];
    else if (ofPatch === 1) part = melody.slice(-2 - whole(2));
    if (bar < 2 || (isResting && random() < 0.5)) return [];
    return part.map(([eighth, place], i) => {
      const other = ofPatch === 2 && random() < 0.4 ? pick([-1, 1]) : 0;
      return {
        part: 'any',
        eighth,
        key: MELODY_KEYS[clamp(place + other, 0, 7)],
        needs: Math.min(0.6, 0.4 + i * 0.1),
      };
    });
  };
  const brushes = () => {
    if (isResting || bar < 2) return [];
    const notes = [
      { part: 'brush', eighth: 2, needs: 0.7 },
      { part: 'brush', eighth: 6, needs: 0.8 },
    ];
    for (let eighth = 0; eighth < EIGHTHS; eighth++)
      if (random() < 0.45) notes.push({ part: 'shake', eighth, needs: eighth % 2 ? 1 : 0.9 });
    return notes;
  };

  return {
    /** The notes of the next bar. @returns {Note[]} */
    nextBar() {
      const ofPatch = bar % 4;
      if (ofPatch === 0) startPatch();
      const [root, keys] = CHORDS[chords[ofPatch]],
        notes = [...bassOf(root), ...chordOf(keys), ...melodyOf(ofPatch), ...brushes()];
      bar++;
      return notes;
    },
    /** The bar under the last phrase of the song: dominant, home, breathe. After it a new patch begins. @returns {Note[]} */
    lastBar() {
      bar = Math.ceil(bar / 4) * 4;
      return [
        { part: 'bass', eighth: 0, key: 43, volume: 0.5, needs: 0 },
        { part: 'bass', eighth: 2, key: 36, volume: 0.6, needs: 0 },
        { part: 'lastBrush', eighth: 2, needs: 0 },
      ];
    },
  };
}
