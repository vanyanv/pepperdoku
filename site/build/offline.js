// What the offline worker (src/sw.js) keeps.
//   core    the whole game without its pictures. Downloaded at the first visit, and complete before a new version takes over.
//   soon    what the next minutes need and no more, about 2.4 MB: the other posters, the poster after a board, the small packs of the grid, and the first
//           three packs in the shop, fetched one by one while the player is between boards.
// Everything else is kept when it is first seen. The grid of outfits is one of those: the wardrobe fetches the outfits somebody has in color and the others
// as shapes, and in here all of them came in color, which hardly anybody saw.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { folders } from './game.js';
import { OFFLINE_FIRST, OFFLINE_SOON, OFFLINE_SOON_PACKS } from './names.js';
import { add, fail, files } from './output.js';
import { minified } from './scripts.js';
import { OWN } from './settings.js';

export const workerSource = () => readFileSync(join(OWN, 'sw.js'), 'utf8');

/** a/fit-0123456789/bow.webp -> fit/bow.webp */
const withoutHash = path => path.replace(/^a\/([\w-]+?)-[0-9a-f]{10}\//, '$1/');

/** Returns { core, soon, sales }. sales: for each pack the days it is sold, or null, and its two pictures in the shop */
export function offlineLists({ page, framedPage, icons, rules }) {
  const inA = [...files.keys()].filter(path => path.startsWith('a/')),
    exactly = names =>
      names.map(
        name =>
          inA.find(path => withoutHash(path) === name) ??
          fail(`${name} is to be kept offline (names.js), but it is not in the game`),
      ),
    levels = new Set(folders.levels),
    // what the first screen shows first
    preloaded = [...page.matchAll(/<link\b[^>]*as="image"[^>]*>/g)].map(m => /href="([^"]+)"/.exec(m[0])?.[1]),
    named = new Set([
      'manifest.webmanifest',
      framedPage && framedPage.folder + 'index.html',
      ...preloaded,
      ...exactly(OFFLINE_FIRST),
      icons['favicon-48.png'],
      icons['icon-192.png'],
    ]),
    core = [...files.keys()].filter(p => named.has(p) || (/\.(js|json|woff2)$/.test(p) && !levels.has(p))),
    later = new Set(exactly(OFFLINE_SOON)),
    soon = inA.filter(p => !core.includes(p) && (later.has(p) || OFFLINE_SOON_PACKS.test(withoutHash(p))));
  const opening = folders.open || [],
    picture = name => opening.find(path => path.endsWith(`/a/${name}.webp`)),
    sales = (rules.PACKS || [])
      .map((pack, i) => [
        pack.season || null,
        [picture(`w${rules.PACK_LOOKS?.[i]?.file}`), picture(`back${i}`)].filter(Boolean),
      ])
      .filter(([, pictures]) => pictures.length);
  return { core, soon, sales };
}

/** Fills in the worker's lists. version: the game's. script: go.js, see share-pages.js */
export async function addOfflineWorker({ core, soon, sales, version, script, icons }) {
  const other = {}; // folder -> name -> what is in it, in ten characters
  for (const [path, data] of files) {
    if (!path.startsWith('a/') || core.includes(path) || Object.values(icons).includes(path)) continue; // the installer reads the big icons itself
    const stamp = createHash('sha256').update(data).digest('base64url').slice(0, 10);
    (other[dirname(path) + '/'] ??= {})[basename(path)] = stamp;
  }
  const constants = {
    VERSION: version,
    CORE: JSON.stringify(core),
    OTHER: JSON.stringify(other),
    SOON: JSON.stringify(soon),
    SALES: JSON.stringify(sales),
    GO: JSON.stringify(script),
  };
  const code = workerSource().replace(/\{\{(\w+)\}\}/g, (_, name) => constants[name] ?? fail('sw.js wants ' + name));
  add('sw.js', await minified(code));
}
