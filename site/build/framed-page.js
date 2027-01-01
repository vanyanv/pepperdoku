// The page in a frame, where packs are opened. It keeps its folder in dist, so the addresses of its own files go on working.
import { posix } from 'node:path';
import { addFolder, framed, pointFramed, rename } from './game.js';
import { fail, withoutComments } from './output.js';
import { INLINE_SCRIPT, STYLE, warnOfHandlers, withPolicy } from './policy.js';
import { bundle, minified, minifiedStyle } from './scripts.js';
import { IS_APP } from './settings.js';

const LINKED_STYLE = /<link\b[^>]*rel="stylesheet"[^>]*href="([^":]+)"[^>]*>/g,
  LINKED_SCRIPT = /<script\b[^>]*\bsrc="([^":]+\.js)"/g;

/** Replaces every match with what make(...groups, whole match) answers. */
async function replaceEach(text, pattern, make) {
  for (const [whole, ...groups] of [...text.matchAll(pattern)]) {
    const made = await make(...groups, whole);
    text = text.replace(whole, () => made);
  }
  return text;
}

/** Returns { folder, page }: its folder in dist, and its HTML. undefined: the game has none. */
export async function buildFramedPage() {
  if (framed.length > 1) fail('vercel.base.json has room for one page in a frame');
  if (!framed.length) return undefined;
  const [{ name, inside, data }] = framed,
    called = name + 'index.html',
    read = file => data[inside.indexOf(file)]?.toString(),
    write = (file, text) => {
      data[inside.indexOf(file)] = Buffer.from(text);
    },
    started = new Set(),
    here = text => pointFramed(name, text);

  let page = withoutComments(read('index.html'));
  page = await replaceEach(
    page,
    LINKED_STYLE,
    sheet =>
      `<style>${read(posix.normalize(sheet)) ?? fail(`${called} links ${sheet}, which is not in its folder`)}</style>`,
  );
  page = await replaceEach(page, STYLE, async css => `<style>${await minifiedStyle(here(css))}</style>`);
  page = await replaceEach(page, INLINE_SCRIPT, async (code, whole) => {
    const tag = whole.slice(0, whole.indexOf('>')),
      isModule = /type="module"/.test(tag);
    if (/type="(?!module|text\/javascript)/.test(tag)) return whole; // data, not a script
    const small = await minified(here(code), isModule ? 'esm' : undefined);
    return `<script${isModule ? ' type="module"' : ''}>${small.trim().replace(/<\/script/gi, '<\\/script')}</script>`;
  });
  for (const [, address] of page.matchAll(LINKED_SCRIPT)) {
    const file = posix.normalize(address);
    if (file.startsWith('../')) fail(`${called} starts ${address} from outside its folder`);
    write(file, here((await bundle(name + file)).code));
    started.add(file);
  }
  warnOfHandlers(page, called);
  if (IS_APP) page = withPolicy(page, called);
  write('index.html', page);

  // its styles are in the page now, and its other scripts in the one that it starts
  const kept = inside.filter(file => !/\.(css|js)$/.test(file) || started.has(file)),
    folder = addFolder(
      name,
      kept,
      kept.map(file => data[inside.indexOf(file)]),
    );
  rename(name, folder);
  return { folder, page };
}
