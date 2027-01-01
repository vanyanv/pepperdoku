// The website's own files from site/src: the fonts' licences, icons, the pictures in emails, the manifest.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { makeIcons, stale as iconsAreStale } from '../icons.mjs';
import { publicPath, renamedNames } from './game.js';
import { add, addHashed, fail, withoutPlace } from './output.js';
import { IS_APP, OWN } from './settings.js';

const MADE_FROM = join(OWN, 'icons/made-from.json');

/** Checks that every font has its licence. Returns where the game's letters are. */
export function addFonts() {
  const fonts = renamedNames().filter(name => name.endsWith('.woff2'));
  for (const font of fonts) {
    const licence = basename(font).replace('.woff2', '-OFL.txt'),
      from = join(OWN, 'fonts', licence);
    if (!existsSync(from)) fail(`${font} has no licence. Put it in site/src/fonts/${licence}`);
    add(`licences/${licence}`, readFileSync(from));
  }
  return publicPath(fonts.find(font => basename(font) === 'anybody.woff2')) ?? fail('The game has no anybody.woff2');
}

/** Returns file name -> path in dist. The app has its icons in Xcode. */
export function addIcons() {
  const icons = {};
  if (IS_APP) return icons;
  if (iconsAreStale()) {
    try {
      makeIcons();
    } catch (e) {
      if (!existsSync(MADE_FROM)) throw e;
      console.warn('! Icons are out of date and could not be remade:', e.message);
    }
  }
  for (const name of readdirSync(join(OWN, 'icons')))
    if (/\.(png|jpg)$/.test(name)) icons[name] = addHashed(name, readFileSync(join(OWN, 'icons', name)));
  return icons;
}
/** Which pictures are still a plain orange square */
export const placeholders = () =>
  Object.entries(JSON.parse(readFileSync(MADE_FROM, 'utf8')))
    .filter(([picture, stamp]) => picture !== 'maskable' && stamp === 'placeholder')
    .map(([picture]) => picture);

/** The emails' pictures, at addresses that never change: a mail stays in a mailbox for years. */
export function addMailPictures() {
  for (const name of readdirSync(join(OWN, 'mail')))
    if (/\.(gif|jpg|png)$/.test(name)) add(`mail/${name}`, withoutPlace(name, readFileSync(join(OWN, 'mail', name))));
}

export function addManifest(icons) {
  const text = readFileSync(join(OWN, 'manifest.webmanifest'), 'utf8').replace(
    /\{\{(.+?)\}\}/g,
    (_, name) => icons[name] ?? fail('No icon ' + name),
  );
  add('manifest.webmanifest', JSON.stringify(JSON.parse(text)));
}
