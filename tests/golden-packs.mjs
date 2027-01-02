// What a pack holds must never change: what players own is worked out again from a seed and a log every time the game starts.
// This opens 330,000 packs and other steps from fixed seeds, by the old rules and today's, and compares everything that came out with a stored fingerprint.
// node tests/golden-packs.mjs [packs module] [data module]     other files than the game's own, to try out a new arrangement of the code
//
// If it fails after code was only moved or tidied, the code is wrong, never the fingerprint. A fingerprint may only change when the rule it stands for
// was changed on purpose: the chances, the prices or the pack list, never `replay`. The run prints the new ones.
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { packRules } from './lib/pack-rules.cjs';
import paths from './paths.cjs';

const STORED = { replay: '449c53f46f0719e3', odds: 'f9e49d7e1212ee79', prices: '149d90dbda3487b8' };
/** The things that were in packs when the fingerprints were taken. New ones go to the end of the list and don't belong in here. */
const THINGS = 321;

const game = (given, own) => import(given ? pathToFileURL(resolve(given)) : new URL(own, import.meta.url));
const P = process.argv[2] ? await game(process.argv[2]) : await packRules(paths.files()),
  ALL = (await game(process.argv[3], '../game/rules/piece-catalog.js')).LIST,
  LIST = ALL.slice(0, THINGS);

let bad = 0;
const ok = (name, pass, more = '') => {
  if (!pass) bad++;
  console.log(pass ? 'ok  ' : 'FAIL', name, pass ? '' : JSON.stringify(more));
};

/** Takes text bit by bit and gives a short fingerprint of all of it. */
const fingerprint = () => {
  const hash = createHash('sha256');
  return { add: text => hash.update(text), read: () => hash.digest('hex').slice(0, 16) };
};
/** As text, with the id in place of a whole card or outfit. */
const asText = value => JSON.stringify(value, (key, v) => (v && v.id && v.kind !== undefined ? v.id : v));

/* ---------- dice of its own, so the test doesn't lean on the game's ---------- */
let state = 12345;
const roll = sides => {
  state = (Math.imul(state, 1103515245) + 12345) >>> 0;
  return Math.floor((state / 4294967296) * sides);
};
const randomSeed = () => Array.from({ length: 16 }, () => roll(16).toString(16)).join('');
/** A place in the list as a log writes it, sometimes one that doesn't exist. */
const randomThing = () => roll(330).toString(36).padStart(2, '0');

/** Every letter there ever was for opening a pack, and a few that never were. */
const OLD_LETTERS = 'abcdefghizxsrABCDFGHIZXSRVvyqj'.split('');
/** The next step of a made-up player. era: 0 before today's packs, 1 today's, 2 first one and then the other. */
function randomStep(era, i) {
  const what = roll(100),
    today = (roll(9) ? 'j' : 'J') + roll(6);
  if (what < 6) return 'k' + randomThing();
  if (what < 9) return '=' + randomThing();
  if (what < 12) return '*' + randomThing();
  if (what < 14) return '+' + randomThing();
  if (era === 1 || (era === 2 && i >= 110)) return today;
  return OLD_LETTERS[roll(OLD_LETTERS.length)];
}
/**
 * The made-up players also try the line of PACK_CONTENTS after the last one there was when the fingerprints were taken, and are refused.
 * New packs have such a line now. So they try one that no list will ever reach, and it still counts under its old name.
 */
const asTried = step => step.replace(/^([jJ])5$/, '$1z');

/* ---------- 1,500 players with 220 steps each ---------- */
const replay = fingerprint();
let steps = 0,
  done = 0;
for (let player = 0; player < 1500; player++) {
  const keys = Array.from({ length: 30 }, randomSeed).join(' '),
    most = player % 5 ? Infinity : 900, // treats they ever earned
    rules =
      player % 2
        ? { list: LIST, seed: randomSeed(), from: -1, keys: '', most, free: 10 }
        : { list: LIST, seed: '', from: 0, keys, most, free: 10 },
    book = P.empty(player % 7 ? [] : ['santa', 'hall', 'snow']);
  let log = '';
  for (let i = 0; i < 220; i++) {
    const step = randomStep(player % 3, i),
      got = P.step(book, rules, asTried(step), roll(40) === 0);
    steps++;
    if (got) {
      done++;
      log += step;
    }
    replay.add(step + asText(got) + asText(book));
  }
  const parts = P.packSteps(log).map(s => P.packAt(s) + '' + P.stillDone(s) + P.isPack(s));
  replay.add(log + P.packsIn(log) + parts.join());
  replay.add(asText(P.collection({ ...rules, log, most: Infinity, free: Infinity })));
}
ok('the made-up players opened enough', steps === 330000 && done === 186177, [steps, done]);

/* ---------- things that came later ---------- */
// An old pack is worked out from the whole list, so a card that was added to it since must not be in there.
let changed = 0;
for (let player = 0; player < 300; player++) {
  const seed = randomSeed(),
    log = Array.from({ length: 120 }, (_, i) => OLD_LETTERS[(player + i * 7) % OLD_LETTERS.length]).join(''),
    owned = list => asText(P.collection({ list, seed, from: -1, keys: '', most: Infinity, free: Infinity, log }));
  if (owned(ALL) !== owned(LIST)) changed++;
}
ok('new things never come into packs that were opened before', ALL.length > THINGS && changed === 0, changed);

/* ---------- the chances that are shown ---------- */
const odds = fingerprint();
for (let pack = 0; pack < 9; pack++) odds.add(JSON.stringify([P.odds(LIST, pack), P.odds(LIST, pack, true)]));
for (const pack of [0, 3, 6, 7, 8]) odds.add(JSON.stringify(P.oddsNow(LIST, pack)));

/* ---------- packs, kinds, prices and how a log writes them ---------- */
const prices = fingerprint();
prices.add(
  JSON.stringify([
    P.PACKS,
    P.RUNGS,
    P.KIND,
    LIST.map(t => [t.id, P.starsFor(t), P.starStep(LIST, t), P.giftStep(LIST, t)]),
    P.PACKS.map(p => [P.openStep(p.id), P.openStep(p.id, true)]),
  ]),
);

const now = { replay: replay.read(), odds: odds.read(), prices: prices.read() };
ok('every pack ever opened still holds the same', now.replay === STORED.replay, now.replay);
ok('the same chances', now.odds === STORED.odds, now.odds);
ok('the same packs, prices and letters', now.prices === STORED.prices, now.prices);
console.log('golden packs:', bad ? bad + ' FAILED' : 'all passed');
process.exit(bad ? 1 : 0);
