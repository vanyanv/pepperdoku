// Saved games to begin a test with. The field names are those of the real save (game/state).

/** What every save needs so that no letter from Pepper and no question about the age comes first. */
const PAST_HELLO = { seen: '99.0.0', age: { ok: true, under: 0 } };

/** Three stars on the first n levels. */
const threeStars = n => Object.fromEntries(Array.from({ length: n }, (_, level) => [level, 3]));

/** Somebody who has seen every letter and is far past the first lesson, as the text localStorage keeps. */
const save = (more = {}) =>
  JSON.stringify({
    ...PAST_HELLO,
    join: { lvl: true, rare: 9, day: '' },
    lvl: 9000,
    stars: { 0: 3 },
    ...more,
  });

/** Somebody who plays on the built game, as an object. */
const playing = (more = {}) => ({ ...PAST_HELLO, lvl: 12, naps: 40, join: { lvl: true, rare: 3, day: '' }, ...more });

module.exports = { PAST_HELLO, threeStars, save, playing };
