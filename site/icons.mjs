// Makes every icon size and the share picture from src/icon-1024.png and src/og.png, using
// ImageMagick. Outputs land in src/icons and are meant to be committed, so machines without
// ImageMagick can still build. build.mjs runs this by itself when a source picture changed.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const TOMATO = '#ff5a36';
const at = p => fileURLToPath(new URL('./src/' + p, import.meta.url));
const stamp = p =>
  existsSync(at(p))
    ? createHash('sha256')
        .update(readFileSync(at(p)))
        .digest('hex')
        .slice(0, 16)
    : 'placeholder';
export const current = () =>
  JSON.stringify({ icon: stamp('icon-1024.png'), maskable: stamp('icon-maskable-1024.png'), og: stamp('og.png') });
export const stale = () =>
  !existsSync(at('icons/made-from.json')) || readFileSync(at('icons/made-from.json'), 'utf8') !== current();

export function makeIcons() {
  mkdirSync(at('icons'), { recursive: true });
  const convert = (...a) => execFileSync('convert', a, { stdio: 'inherit' });
  const made = current(),
    has = JSON.parse(made);
  const real = k => has[k] !== 'placeholder';
  const out = n => at(`icons/${n}`);
  const icon = real('icon') ? [at('icon-1024.png')] : ['-size', '1024x1024', `xc:${TOMATO}`];
  const png = ['-strip', '-define', 'png:compression-level=9'];
  for (const s of [192, 512]) convert(...icon, '-resize', `${s}x${s}`, ...png, out(`icon-${s}.png`));
  convert(...icon, '-resize', '48x48', ...png, out('favicon-48.png'));
  // iOS paints transparency black, so this one is flattened on tomato.
  convert(...icon, '-resize', '180x180', '-background', TOMATO, '-flatten', ...png, out('apple-touch-180.png'));
  // Android may crop to the middle 80%, so the art shrinks into that zone unless a
  // purpose-made src/icon-maskable-1024.png exists.
  for (const s of [192, 512]) {
    if (real('maskable'))
      convert(
        at('icon-maskable-1024.png'),
        '-resize',
        `${s}x${s}`,
        '-background',
        TOMATO,
        '-flatten',
        ...png,
        out(`maskable-${s}.png`),
      );
    else {
      const k = Math.round(s * 0.8);
      convert(
        ...icon,
        '-resize',
        `${k}x${k}`,
        '-background',
        TOMATO,
        '-gravity',
        'center',
        '-extent',
        `${s}x${s}`,
        '-flatten',
        ...png,
        out(`maskable-${s}.png`),
      );
    }
  }
  // JPEG, because some chat apps skip share pictures over about 300 KB.
  convert(
    ...(real('og') ? [at('og.png')] : ['-size', '1200x630', `xc:${TOMATO}`]),
    '-resize',
    '1200x630^',
    '-gravity',
    'center',
    '-extent',
    '1200x630',
    '-strip',
    '-interlace',
    'Plane',
    '-quality',
    '84',
    out('og.jpg'),
  );
  writeFileSync(at('icons/made-from.json'), made);
  return has;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log('Icons made from', makeIcons());
