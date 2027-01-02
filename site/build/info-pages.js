// The privacy and support pages. They are not part of the game's version, so a new sentence there updates nobody's game.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { add, fail, withoutComments } from './output.js';
import { OWN, SUPPORT_EMAIL } from './settings.js';

/** Returns the pages, for their fingerprints. letters: where the font is */
export function addInfoPages({ letters, icons }) {
  const pages = [],
    icon = `<link rel="icon" type="image/png" sizes="48x48" href="${icons['favicon-48.png']}">`,
    face = `@font-face{font-family:Anybody;font-weight:400 900;font-stretch:50% 150%;font-display:swap;src:url(${letters}) format("woff2")}`;
  for (const name of ['privacy.html', 'support.html']) {
    const from = join(OWN, 'pages', name);
    if (!existsSync(from)) continue;
    if (!/^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(SUPPORT_EMAIL)) {
      console.warn(`! ${name} is left out: SUPPORT_EMAIL is not set`);
      continue;
    }
    const page = withoutComments(readFileSync(from, 'utf8'))
      .replaceAll('{{SUPPORT_EMAIL}}', () => SUPPORT_EMAIL)
      .replace('<style>', () => `${icon}\n<style>${face}`);
    if (/\{\{|\sstyle="|<script/.test(page))
      fail(`${name} has a gap that is not filled in, a style attribute or a script`);
    add(name, page);
    pages.push(page);
  }
  return pages;
}
