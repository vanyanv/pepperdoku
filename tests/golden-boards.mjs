// The same seed must always make the same board: endless boards, the levels after the last stored one and boards somebody left half-way are made again from their seed.
// This makes boards of every size, solves them with the hints, and compares all of it with stored fingerprints.
// node tests/golden-boards.mjs [logic module] [turn module]     other files than the game's own, to try out a new arrangement of the code
//
// If it fails after code was only moved or tidied, the code is wrong, never the fingerprint. Only `words` may change when a hint is worded anew;
// another `moves` or `boards` means players get other boards or levels another rating. The run prints the new ones.
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const STORED = {
  dice: 'ff61f95c8fe5',
  techniques: '1f10eede7e3a',
  boards5: '7d09d05dc13c',
  rated5: 'e716df4baf5f',
  moves5: 'c73af76570c3',
  words5: '53bed331ed9e',
  turned5: 'c747adfc6683',
  boards6: '1aaff4b2cbd1',
  rated6: 'd18462383450',
  moves6: '5c304da870a6',
  words6: '37bf02646cc3',
  turned6: '62d57a26dafd',
  boards7: '319a7f83b209',
  rated7: '922841cd217c',
  moves7: '7bbd163210ee',
  words7: '7b6a4fda6ef9',
  turned7: 'f387d6bf6c9f',
  boards8: '83c2eb871233',
  rated8: '334a146825c2',
  moves8: '14bd070838aa',
  words8: 'aedbef4a2d84',
  turned8: '95680f263f36',
  boards9: '3769a2142a17',
  rated9: '7a9a03cce546',
  moves9: 'e41429d31372',
  words9: '5a107b851e29',
  turned9: '2db3dc2569c7',
  boards10: '06e93158237d',
  rated10: '54787d932288',
  moves10: '0eb774aaffcb',
  words10: '8d91ed07b4e9',
  turned10: 'd8ba054cc793',
  boards11: '6fd4ceeef82f',
  rated11: '8f9c0e1a6c56',
  moves11: '9ef0b9a6f1c2',
  words11: 'c6ea10d41940',
  turned11: '89043e43a9e5',
  boards12: '8b3da7cdc716',
  rated12: '19d28866d875',
  moves12: '4cb79b44c9b9',
  words12: '77003cae4913',
  turned12: 'a0628165446b',
};
const game = (given, own) => import(given ? pathToFileURL(resolve(given)) : new URL(own, import.meta.url));
/** The puzzle's rules lie in five files. An older arrangement has them all in the one module that is given. */
const puzzle = async () => {
  const [{ diceFor: rng }, { answerColumn: colOf }, solver, rating, hints, generator] = await Promise.all(
    ['dice', 'logic', 'solver', 'rating', 'hints', 'generator'].map(part => import(`../game/rules/board-${part}.js`)),
  );
  return { rng, colOf, ...solver, ...rating, ...hints, ...generator };
};
const L = process.argv[2] ? await game(process.argv[2]) : await puzzle(),
  { cellOf, turned } = await game(process.argv[3], '../game/rules/turned-board.js');

let bad = 0;
const fingerprint = value => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 12);
const same = (name, key, value) => {
  const now = fingerprint(value),
    pass = now === STORED[key];
  if (!pass) bad++;
  console.log(pass ? 'ok  ' : 'FAIL', name, pass ? '' : `${key}: '${now}'`);
};

/* ---------- the dice ---------- */
const SEEDS = [0, 1, 7, 4294967295, '', 'journey15200', 'quilt-3', 'rush0.5', '9/4/journey15201', 'ä'];
same(
  'the dice',
  'dice',
  SEEDS.map(seed => {
    const next = L.rng(seed);
    return Array.from({ length: 200 }, next);
  }),
);
same('what a hint is called and how much it weighs', 'techniques', L.TECHNIQUES);

/* ---------- the hints, step by step ---------- */
/** Follows the hints to the end: every move, and apart from that what was said. */
function walk(board, state) {
  const moves = [],
    words = [];
  for (let step; (step = L.nextStep({ ...board, state }));) {
    const { text, ...move } = step;
    moves.push(move);
    words.push(text);
    L.applyStep(state, step);
    if (moves.length > 1000) throw new Error('hints without an end');
  }
  return { moves: [moves, [...state]], words };
}
/** A board somebody is in the middle of, with slips: some squares crossed, some of them wrongly, and a wrong Pepper now and then. */
function halfWay({ n, s }, seed) {
  const next = L.rng('half-way ' + seed);
  return Uint8Array.from({ length: n * n }, (_, i) => {
    const home = L.colOf(s, Math.floor(i / n)) === i % n,
      dice = next();
    if (home) return dice < 0.3 ? 2 : dice < 0.35 ? 1 : 0;
    return dice < 0.4 ? 1 : dice < 0.41 ? 2 : 0;
  });
}

/* ---------- boards of every size ---------- */
for (let n = 5; n <= 12; n++) {
  const asked = [undefined, 1, 2, 3, 4].flatMap(tier => [1, 'quilt-' + n].map(seed => ({ n, seed, tier })));
  if (n === 9 || n === 10) asked.push({ n, seed: 'journey' + (15200 + n), tier: 4 }); // as the levels after the last stored one
  const boards = asked.map(o => L.generate(o)),
    walks = boards.flatMap((b, i) => [walk(b, new Uint8Array(n * n)), walk(b, halfWay(b, n + ' ' + i))]);
  same(`${n} by ${n}: the boards`, 'boards' + n, boards);
  same(
    `${n} by ${n}: solved and rated`,
    'rated' + n,
    boards.map(({ r }) => [L.countSolutions(n, r), L.solve(n, r), L.grade(n, r), L.grade(n, r, 2)]),
  );
  same(
    `${n} by ${n}: the moves of the hints`,
    'moves' + n,
    walks.map(w => w.moves),
  );
  same(
    `${n} by ${n}: the words of the hints`,
    'words' + n,
    walks.map(w => w.words),
  );
  same(
    `${n} by ${n}: turned`,
    'turned' + n,
    Array.from({ length: 8 * n }, (_, turn) => [
      turned(boards[0], turn),
      Array.from({ length: n * n }, (_, i) => cellOf(turn, n, i)),
    ]),
  );
}
console.log('golden boards:', bad ? bad + ' FAILED' : 'all passed');
process.exit(bad ? 1 : 0);
