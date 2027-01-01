// The lines at the end of a build: how large everything is, and what is missing from it.
import { placeholders } from './assets.js';
import { folders } from './game.js';
import { files } from './output.js';
import { IS_APP, SITE } from './settings.js';

const size = paths => {
  const kb = paths.reduce((sum, path) => sum + files.get(path).length, 0) / 1024;
  return kb < 10240 ? kb.toFixed(0) + ' KB' : (kb / 1024).toFixed(1) + ' MB';
};

/** version: the game's. id: this build's. scripts: from buildScripts(). offline: from offlineLists() */
export function report({ version, id, scripts, offline, shared }) {
  const all = [...files.keys()],
    soon = [...offline.soon, ...offline.sales.slice(0, 3).flatMap(([, pictures]) => pictures)];
  console.log(`PepperDoku ${IS_APP ? version + ' for the app' : id}: ${files.size} files, ${size(all)}`);
  console.log(
    `  page ${size(['index.html'])}, scripts at the start ${size([...scripts.first])} of ${size(scripts.chunks)}, offline set ${size(offline.core)}, soon after ${size(soon)}`,
  );
  if (shared.length)
    console.log(
      `  shared links: ${shared.length} pages, with pictures ${size(all.filter(path => path.startsWith('s/')))}`,
    );
  const each = Object.entries(folders).map(([name, paths]) => `${name} ${size(paths)}`);
  console.log(`  folders ${each.join(', ')}`);
  if (IS_APP) return;
  if (!SITE)
    console.log(
      '  SITE_URL is not set: the game’s own preview has no picture, and those of shared links no full address.',
    );
  if (placeholders().length)
    console.log(
      `  Plain orange placeholder in use for: ${placeholders().join(', ')} (add src/icon-1024.png, src/og.png and build again)`,
    );
}
