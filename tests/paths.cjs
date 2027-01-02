// Where the game's modules are. Tests ask for a module by what it is, so a file can move without every test being changed:
// add its new place to the front of its line here. The first place that exists in the game folder (or on the address) is used.
//   const paths = require('./paths.cjs');
//   await import(paths.file('points'))                      a module in Node, from ../game
//   paths.file('points', '/tmp/baseline/game')               the same from another copy of the game
//   page.evaluate(p => import(p.points), paths.urls(dir))    in the page: { engine: '/engine.js', ... }
//   await paths.urlsAt('http://localhost:8123/')            the same when only the address is known
// For E, ui, cards and people prefer window.pd (main.js gives it on localhost): that needs no path at all.
const fs = require('fs'),
  path = require('path');
const GAME = path.join(__dirname, '../game');
/** Newest place first, old ones behind it: /tmp/baseline and other old copies have to go on working. */
const PLACES = {
  engine: ['/state/game.js', '/engine.js'],
  ui: ['/start/test-names.js', '/ui.js'],
  collection: ['/state/collection/collection.js', '/collection.js'],
  account: ['/state/account/account.js', '/account.js'],
  places: ['/data/numbered-places.js'],
  data: ['/rules/piece-catalog.js', '/data/pieces.js', '/data.js'],
  packs: ['/rules/packs.js', '/packs.js'], // only older copies of the game: see lib/pack-rules.cjs
  packReplay: ['/rules/packs/replay.js'],
  packLog: ['/rules/packs/pack-log.js'],
  packOldDealing: ['/rules/packs/old-dealing.js'],
  packPrices: ['/rules/packs/prices.js'],
  packToday: ['/rules/packs/todays-packs.js'],
  packRarity: ['/rules/packs/rarity.js'],
  packBook: ['/rules/packs/book.js'],
  logic: ['/rules/board-logic.js', '/logic.js'],
  solver: ['/rules/board-solver.js', '/rules/board-logic.js', '/logic.js'],
  generator: ['/rules/board-generator.js', '/rules/board-logic.js', '/logic.js'],
  points: ['/rules/points.js', '/points.js'],
  modes: ['/parts/mode-list.js', '/modes.js'],
  table: ['/screens/leaderboard/leaderboard.js', '/table.js'],
  board: ['/screens/play/play-screen.js', '/play.js'],
  menu: ['/screens/menu-screens.js', '/menus.js'],
  home: ['/screens/home/home.js', '/home.js'],
  oldChests: ['/rules/old-chests.js', '/cards.js'],
  boardAnswers: ['/board/board-answers.js', '/answers.js'],
  openPlayer: ['/parts/open-player.js', '/profile.js'],
  join: ['/parts/join.js', '/signin.js'],
  config: ['/config.js'],
  levels: ['/data/levels.json', '/levels.json'],
};
/** The address of one module below the game folder, '/engine.js'. Says so when none of its places exists. */
const url = (name, game = GAME) => {
  const l = PLACES[name];
  if (!l) throw Error(`tests/paths.cjs has no module called ${name}`);
  const found = l.find(p => fs.existsSync(path.join(game, p)));
  if (!found) throw Error(`${name} is not at ${l.join(' or ')} in ${game}: add its new place to tests/paths.cjs`);
  return found;
};
/** The same as a whole path on this computer. */
const file = (name, game = GAME) => path.join(game, url(name, game));
/** Every module of a game folder as a whole path. */
const files = (game = GAME) =>
  Object.fromEntries(Object.entries(urls(game)).map(([name, p]) => [name, path.join(game, p)]));
/** Every module that is there: { engine: '/engine.js', ... }. */
const urls = (game = GAME) =>
  Object.fromEntries(
    Object.keys(PLACES)
      .filter(n => PLACES[n].some(p => fs.existsSync(path.join(game, p))))
      .map(n => [n, url(n, game)]),
  );
/** Every module that a running game at this address has. */
const urlsAt = async address => {
  const out = {};
  for (const [name, l] of Object.entries(PLACES))
    for (const p of l) {
      const r = await fetch(new URL('.' + p, address)).catch(() => null);
      if (!r?.ok) continue;
      out[name] = p;
      break;
    }
  return out;
};
module.exports = { GAME, PLACES, url, file, files, urls, urlsAt };
