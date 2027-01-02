// For values nobody can be sure of: from a saved game, another player or the net. They come out in the shape that was asked for.

/** The value when it is an object with names in it, otherwise an empty one. A list is none. */
export const asObject = value => (value && typeof value === 'object' && !Array.isArray(value) ? value : {});

/** A whole number from 0 up to `most`, rounded down. 0 for anything that is no number. */
export const asCount = (value, most = Infinity) =>
  Number.isFinite(value) && value > 0 ? Math.min(Math.floor(value), most) : 0;
