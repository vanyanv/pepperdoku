// A made-up list for the tests, with as many things of each kind in each pack as the real one: [regular, rare, super rare, full art, legendary, gold, Baby, -, ultra, mega, then outfits from regular to mega].
const HOW_MANY = [
  [12, 8, 6, 9, 4, 3, 4, 0, 0, 0, 1, 1, 0, 1, 1, 0],
  [4, 3, 0, 0, 1],
  [3, 2, 2, 2, 1, 1, 2, 0, 0, 0, 2, 0, 1],
  [13, 8, 0, 0, 3],
  [0, 0, 4, 7, 0, 4, 0, 0, 11, 2, 3, 5, 5, 4, 3, 1],
  [6, 6, 0, 5, 1],
  [0, 0, 0, 17, 9, 0, 0, 0, 9],
  [34, 15, 0, 0, 8, 0, 0, 0, 1, 0, 0, 0, 3, 2, 2, 1],
  [30, 5, 5, 4, 4, 1, 1, 0, 1, 0, 0, 0, 1, 2, 1],
];
/** What was added when the five packs of today came: at the end of the list, and never in an old pack. [pack, kind, how many, plays a film] */
const LATER = [
  [0, 8, 1, true],
  [3, 2, 3],
  [3, 8, 1, true],
  [6, 0, 6],
  [6, 2, 1],
  [6, 8, 1, true],
  [7, 2, 4],
  [7, 3, 4],
  [7, 4, 3],
  [7, 8, 2],
  [8, 1, 1],
  [8, 4, 1],
  [8, 8, 1],
];
// The same for today's packs: Deluxe shares out by turns, and so many cards of each pack play a film.
const HOME = [0, 0, 0, 3, 3, 6, 6, 7, 8],
  FILMS = { '7-4': 8, '7-8': 1, '8-4': 2, '8-8': 1 };
const today = (first, kind, i) => {
  const rung =
    kind > 9
      ? 8
      : kind === 6 || kind === 9
        ? 7
        : i < (FILMS[`${first}-${kind}`] || 0)
          ? 6
          : kind === 5 || kind === 8
            ? 5
            : kind;
  return { rung, pack: rung === 7 ? 9 : first === 4 && i % 3 === 2 ? 6 : HOME[first] };
};
const oldOnes = () =>
  HOW_MANY.flatMap((c, first) =>
    c.flatMap((n, kind) =>
      Array.from({ length: n }, (_, i) => ({ id: `p${first}k${kind}n${i}`, first, kind, ...today(first, kind, i) })),
    ),
  );
const later = () =>
  LATER.flatMap(([pack, kind, n, film]) =>
    Array.from({ length: n }, (_, i) => ({
      id: `later${pack}k${kind}n${i}`,
      first: pack,
      kind,
      pack,
      rung: film ? 6 : kind === 8 ? 5 : kind,
    })),
  );
export const madeUp = () => [...oldOnes(), ...later()];
