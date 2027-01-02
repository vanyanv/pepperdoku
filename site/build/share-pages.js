// Shared links: /s/<id> has the preview for one card, outfit or kind of game, since chat apps run no script, and then opens the game right there.
// Not part of the game's version, and never kept offline: sw.js answers for them. The pictures come from og.mjs. Without SITE_URL their addresses have no host.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { stalePictures } from '../share/pictures.js';
import { PREVIEW_INKS, things } from '../share/texts.js';
import { add, fail, hash, withoutPlace } from './output.js';
import { minified, minifiedStyle } from './scripts.js';
import { GAME, OWN, SITE } from './settings.js';

const escapeHtml = text => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const meta = (key, content, kind = 'property') => `<meta ${kind}="${key}" content="${content}">`;

/** go.js, which opens the game at the thing that was shared. The offline worker needs it, too. */
export const shareScript = async () =>
  (await minified(readFileSync(join(OWN, 'go.js'), 'utf8'), 'iife', 'es2020')).trim();

function sharePage({ id, thing, picture, script, style, icons }) {
  const base = SITE || '/',
    title = escapeHtml(thing.title),
    about = escapeHtml(thing.text),
    alt = escapeHtml(
      thing.kind
        ? `${thing.big}, ${thing.card ? 'a card with' : 'an outfit for'} Pepper the black cat`
        : `Pepper the black cat. ${thing.big}`,
    ),
    inGame = ['play', 'friend'].includes(id) ? '' : `#see=${id}`;
  return [
    '<!doctype html>',
    '<html lang="en"><head><meta charset="utf-8">',
    `<script async src="${script}" data-id="${id}"></script>`,
    '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
    `<title>${title} · PepperDoku</title>`,
    meta('description', about, 'name'),
    meta('theme-color', PREVIEW_INKS[thing.ink], 'name'),
    meta('og:type', 'website'),
    meta('og:site_name', 'PepperDoku'),
    meta('og:title', title),
    meta('og:description', about),
    meta('og:url', `${base}s/${id}`),
    meta('og:image', base + picture),
    meta('og:image:type', 'image/jpeg'),
    meta('og:image:width', 1200),
    meta('og:image:height', 630),
    meta('og:image:alt', alt),
    meta('twitter:card', 'summary_large_image', 'name'),
    meta('twitter:title', title, 'name'),
    meta('twitter:description', about, 'name'),
    meta('twitter:image', base + picture, 'name'),
    meta('twitter:image:alt', alt, 'name'),
    `<link rel="icon" type="image/png" sizes="48x48" href="/${icons['favicon-48.png']}">`,
    `<link rel="apple-touch-icon" href="/${icons['apple-touch-180.png']}">`,
    `<style>${style}</style></head>`,
    `<body style="--ink:${PREVIEW_INKS[thing.ink]}"><main><img src="/${picture}" width="1200" height="630" alt="${alt}"><h1>${title}</h1><p>${about}</p><a href="/${inGame}">${thing.kind ? 'See it in the game' : 'Play'}</a></main></body></html>`,
    '',
  ].join('\n');
}

/** rules: what the game's shared modules export. script: from shareScript(). Returns { shared, pages }: the ids, and one page for its fingerprints */
export async function addSharePages({ rules, script, icons }) {
  if (!rules.LIST) return { shared: [], pages: [] };
  const all = things(rules),
    style = await minifiedStyle(readFileSync(join(OWN, 'go.css'), 'utf8')),
    late = stalePictures(all, GAME);
  if (late.length)
    console.warn(`! ${late.length} share pictures are out of date (${late.slice(0, 5).join(', ')}). Run node og.mjs`);
  add('s/go.js', script);
  for (const [id, thing] of all) {
    const from = join(OWN, 'og', id + '.jpg');
    if (!existsSync(from)) fail(`/s/${id} has no picture. Run node og.mjs`);
    if (rules.isFamily(rules.pieceById(id) || {})) fail(`${id} is family, and a page would give it away`);
    const data = withoutPlace(from, readFileSync(from)),
      picture = `s/${id}.jpg?v=${hash(data)}`;
    add(`s/${id}.jpg`, data);
    add(`s/${id}.html`, sharePage({ id, thing, picture, script: `/s/go.js?v=${hash(script)}`, style, icons }));
  }
  return { shared: [...all.keys()], pages: [`<style>${style}</style>`] };
}
