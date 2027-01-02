// Who comes where: what all leaderboards have in common. Rows are { pid, name, held, me ... }, and get their rank here.

/** Does everybody see this row? held: the score waits for somebody to look at it. */
export const isPublic = row => row.name && !row.held;
/** Sorts the rows and writes each one's place down. isEven: do these two share a place? Without it nobody does. */
export function placeRows(rows, compare, isEven = () => false) {
  rows.sort(compare);
  rows.forEach((row, i) => {
    const before = rows[i - 1];
    row.rank = before && isEven(before, row) ? before.rank : i + 1;
  });
  return rows;
}
/** The first ones of a list for everybody, and with them the player who looks, if there is a row for them. */
export const withMe = (first, pid, me) => [
  ...first.filter(row => row.pid !== pid).map(row => ({ ...row, me: false, held: false })),
  ...(me ? [me] : []),
];
/** What is shown of a list for everybody: the first ones, and the player who looks wherever they are. of: how many everybody sees. A player whom only they see counts for themselves. */
export const cutList = ({ of, rows, me, top }) => ({
  of: of + (me && !isPublic(me) ? 1 : 0),
  rows: rows.filter((row, i) => i < top || row === me),
});
/** A list among friends: who has done something has a place, the others come last without one. */
export const friendsList = (placed, others, all) => ({
  of: placed.length,
  rows: [...placed, ...others.map(row => ({ ...row, rank: null }))].filter((row, i) => i < all || row.me),
});
/** The ids of a ring, which comes as JSON, together with the player who looks. */
export const ringWith = (ring, pid) => [...new Set([...(typeof ring === 'string' ? JSON.parse(ring) : ring), pid])];
/** In a list of steps [points, ...] from most to fewest: how many steps have more than these points. */
export function stepsAbove(steps, points) {
  let low = 0,
    high = steps.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (steps[middle][0] > points) low = middle + 1;
    else high = middle;
  }
  return low;
}
