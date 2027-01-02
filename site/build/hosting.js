// vercel.json: the headers and addresses of the website. Filled in from src/vercel.base.json, because the policy carries the fingerprints of the pages.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { folders } from './game.js';
import { MEDIA_TYPES } from './names.js';
import { fingerprints, INLINE_SCRIPT, STYLE } from './policy.js';
import { OWN } from './settings.js';

const IS_MEDIA = new RegExp(`\\.(?:${MEDIA_TYPES})$`);

/**
 * A folder's name changes with anything in it, but a game that was open before the release still asks for the old name. Vercel looks for a file first and only
 * then at these: an old address of a picture, film or sound gives today's. Never code or levels: those must match their version.
 */
const oldFolders = () =>
  Object.keys(folders)
    .filter(name => name !== 'levels')
    .sort()
    .flatMap(name => {
      const picture = folders[name].find(path => IS_MEDIA.test(path));
      if (!picture) return [];
      const today = /^a\/[\w-]+-[0-9a-f]{10}\//.exec(picture)[0];
      return `,\n    { "source": "/a/${name}-([0-9a-f]{10})/(.*\\\\.(?:${MEDIA_TYPES}))", "destination": "/${today}$2" }`;
    })
    .join('');

/** page: the game's. pages: the others, whose styles the policy has to allow. shared: the ids that have a page under /s/ */
export function hostingConfig({ page, pages, framedPage, shared }) {
  const config = readFileSync(join(OWN, 'vercel.base.json'), 'utf8')
    .replace('{{OLD_PICTURES}}', oldFolders)
    .replace('{{SHARED}}', () => shared.join('|') || 'play')
    .replaceAll('{{FRAME}}', () => framedPage?.folder ?? 'a/none-0/')
    .replace('{{FRAME_SRC}}', () => (framedPage ? "'self'" : "'none'"))
    .replace('{{FRAME_STYLE_HASHES}}', () => fingerprints(STYLE, framedPage?.page ?? ''))
    .replace('{{FRAME_SCRIPT_HASHES}}', () => fingerprints(INLINE_SCRIPT, framedPage?.page ?? ''))
    .replace('{{STYLE_HASHES}}', () => fingerprints(STYLE, page, ...pages))
    .replace('{{SCRIPT_HASHES}}', () => fingerprints(INLINE_SCRIPT, page));
  JSON.parse(config);
  return config;
}
