// Makes the picture chat apps show under a shared link (/s/<id>, see build/share-pages.js). share/texts.js says what there is, share/draw.js draws it.
// Uses Playwright's Chromium, for the game's own letters, and ImageMagick. Only pictures whose source changed are made again.
// Usage: node og.mjs   (ALL=1 makes every one of them, SHEET=file.jpg also puts them all on one sheet)
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RUNGS } from '../game/rules/packs/rarity.js';
import * as catalog from '../game/rules/piece-catalog.js';
import { draw } from './share/draw.js';
import { JPG, LETTERS, PICTURES, readNote, stalePictures, stamper, writeNote } from './share/pictures.js';
import { PREVIEW_INKS, things } from './share/texts.js';

const GAME = fileURLToPath(new URL('../game', import.meta.url)),
  file = id => join(PICTURES, id + '.jpg'),
  inline = (name, type) => `data:${type};base64,${readFileSync(join(GAME, name)).toString('base64')}`;

/** Draws the pictures of these ids. done(id) is called after each. */
async function make(ids, all, done) {
  const { chromium } = createRequire(import.meta.url)(
      process.env.PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright',
    ),
    browser = await chromium.launch({
      executablePath: process.env.CHROME || '/usr/bin/google-chrome',
      args: ['--no-sandbox'],
    }),
    page = await browser.newPage();
  await page.setContent(
    `<style>@font-face{font-family:Anybody;font-weight:400 900;font-stretch:50% 150%;src:url(${inline(LETTERS, 'font/woff2')})}</style>`,
  );
  if (!(await page.evaluate(async () => (await document.fonts.load('900 40px Anybody')).length)))
    throw new Error('The letters did not load');
  for (const id of ids) {
    const thing = all.get(id),
      png = await page.evaluate(draw, { ...thing, ink: PREVIEW_INKS[thing.ink], src: inline(thing.pic, 'image/webp') });
    execFileSync('convert', ['png:-', ...JPG, file(id)], { input: Buffer.from(png, 'base64') });
    done(id);
  }
  await browser.close();
}

const all = things({ ...catalog, RUNGS }),
  stamp = stamper(GAME),
  made = process.env.ALL ? {} : readNote(),
  todo = process.env.ALL ? [...all.keys()] : stalePictures(all, GAME);
mkdirSync(PICTURES, { recursive: true });
for (const name of readdirSync(PICTURES))
  if (name.endsWith('.jpg') && !all.has(name.slice(0, -4))) {
    rmSync(join(PICTURES, name));
    console.log('  gone: ' + name);
  }
for (const id of Object.keys(made)) if (!all.has(id)) delete made[id];
if (todo.length)
  await make(todo, all, id => {
    made[id] = stamp(all.get(id));
  });
writeNote(made);

const sizes = [...all.keys()].map(id => readFileSync(file(id)).length),
  total = sizes.reduce((a, b) => a + b, 0);
console.log(
  `${todo.length} made, ${all.size} in all: ${(total / 1048576).toFixed(1)} MB, the biggest ${(Math.max(...sizes) / 1024).toFixed(0)} KB`,
);
if (process.env.SHEET)
  execFileSync('montage', [
    ...[...all.keys()].map(file),
    ...['-resize', '300x', '-geometry', '+4+4', '-tile', '10x', '-quality', '82'],
    process.env.SHEET,
  ]);
