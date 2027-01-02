// Is a new card or pack written down completely? Checks the lists in game/data against each other and against the pictures: node tests/rules/piece-data.mjs
// The recipe for new cards and packs names every place; this finds the one that was forgotten.
import { existsSync, readFileSync } from 'node:fs';
import { packInWords, packTitle, packsInWords } from '../../game/rules/piece-catalog.js';
import { MOVED_PIECES, PACK_CONTENTS, PACK_LIST, SHELF_ORDER } from '../../game/data/pack-list.js';
import { PIECES, PRIZES } from '../../game/data/piece-list.js';
import { NINE_LIVES_PRINTS } from '../../game/data/prints-nine-lives.js';
import { SIN_PACK_PRINTS } from '../../game/data/prints-sin-pack.js';
import {
  cardSmall,
  outfitCardSmall,
  outfitPicture,
  outfitTile,
  packBack,
  packFront,
  packFrontSmall,
  packOnShelf,
} from '../../game/art.js';

const GAME = new URL('../../game/', import.meta.url);
/** They came out without a sentence, and wait for one. Nothing may be added here. */
const WITHOUT_A_SENTENCE = ['sin_fallen', 'sin_house', 'sin_apple'];
/** A log names a thing in two characters. */
const MOST_THINGS = 36 * 36;

let bad = 0;
/** problems: what is wrong, as a list. */
const ok = (name, problems) => {
  if (problems.length) bad++;
  console.log(problems.length ? 'FAIL' : 'ok  ', name, problems.slice(0, 8).join(', '));
};
const ids = PIECES.map(([id]) => id),
  allIds = [...ids, ...PRIZES.map(([id]) => id)],
  packIds = PACK_LIST.map(({ id }) => id),
  sold = [...new Set(PACK_CONTENTS.map(({ pack }) => pack))],
  lines = JSON.parse(readFileSync(new URL('lines.json', GAME), 'utf8')),
  isThere = path => existsSync(new URL(path, GAME)),
  isOutfit = ([, , , kind]) => kind >= 10;

ok(
  'every id is there once',
  allIds.filter((id, i) => allIds.indexOf(id) !== i),
);
ok('a log can name them all', ids.length > MOST_THINGS ? [`${ids.length} things, ${MOST_THINGS} at most`] : []);
ok(
  'every thing came out in a pack that exists',
  PIECES.filter(([, , pack]) => !PACK_LIST[pack]).map(([id]) => id),
);
ok('every thing is in a line of PACK_CONTENTS', ids.slice(Math.max(...PACK_CONTENTS.map(({ things }) => things))));
ok(
  'no line of PACK_CONTENTS counts more than there is',
  PACK_CONTENTS.filter(({ pack, things }) => things > ids.length || !packIds.includes(pack)).map(l => l.pack),
);
ok(
  'the shelf has every pack that is sold, once',
  [...new Set([...sold, ...SHELF_ORDER])].filter(
    id => !sold.includes(id) || SHELF_ORDER.filter(other => other === id).length !== 1,
  ),
);
ok(
  'packs on the shelf say when and what',
  PACK_LIST.filter(pack => SHELF_ORDER.includes(pack.id) && !(pack.when && pack.does)).map(({ id }) => id),
);
ok(
  'what moved exists, and so does where to',
  Object.entries(MOVED_PIECES)
    .filter(([id, pack]) => !ids.includes(id) || !packIds.includes(pack))
    .map(([id]) => id),
);
ok(
  'everything in packs has a sentence',
  ids.filter(id => !lines[id]?.trim() && !WITHOUT_A_SENTENCE.includes(id)),
);
ok(
  'every row about printing is about something there is',
  [...NINE_LIVES_PRINTS, ...SIN_PACK_PRINTS].map(({ id }) => id).filter(id => !ids.includes(id)),
);
const picturesOf = piece =>
  isOutfit(piece)
    ? [
        outfitPicture(piece[0]),
        outfitPicture(piece[0], 's'),
        outfitPicture(piece[0], 'h'),
        outfitTile(piece[0]),
        outfitCardSmall(piece[0]),
      ]
    : [cardSmall(piece[0])];
ok(
  'every thing in packs has its pictures',
  PIECES.flatMap(picturesOf).filter(path => !isThere(path)),
);
ok(
  'every pack that is sold has its pictures',
  PACK_LIST.flatMap(({ id, file }, number) =>
    sold.includes(id) ? [packBack(number), packOnShelf(file), packFront(file), packFrontSmall(file)] : [],
  ).filter(path => !isThere(path)),
);
const inWords = id => {
  const pack = PACK_LIST.find(pack => pack.id === id);
  return [packTitle(pack), packInWords(pack), packsInWords(pack)].join(', ');
};
ok('a pack in a sentence', [
  ...(inWords('classic') === 'Classic pack, the Classic pack, Classic packs' ? [] : [inWords('classic')]),
  ...(inWords('sin') === 'The Sin Pack, The Sin Pack, The Sin Pack' ? [] : [inWords('sin')]),
]);
console.log('piece data:', bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
