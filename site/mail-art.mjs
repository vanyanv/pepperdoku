// Draws the moving banner of the sign-in email from Pepper's painted loop: src/mail/pepper.gif. Needs Playwright's Chromium and ffmpeg.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const at = p => new URL(p, import.meta.url), b64 = p => readFileSync(at(p)).toString('base64');
const W = 750, H = 350, STEP = 2; // shown at 560 wide or less, so it stays sharp on phones
const tmp = mkdtempSync(join(tmpdir(), 'mail-')), browser = await chromium.launch(), page = await browser.newPage();
await page.route('https://pepper.test/', r => r.fulfill({ contentType: 'text/html', body: '' })); await page.goto('https://pepper.test/'); // the picture decoder only works on a secure page
await page.setContent(`<style>@font-face{font-family:B;src:url(data:font/woff2;base64,${b64('src/fonts/bagel-fat-one.woff2')})}</style><canvas width=${W} height=${H}></canvas>`);
const frames = await page.evaluate(async ({ loop, W, H, STEP }) => {
  await document.fonts.load('90px B');
  const dec = new ImageDecoder({ data: Uint8Array.from(atob(loop), c => c.charCodeAt(0)), type: 'image/webp' }); await dec.tracks.ready;
  const x = document.querySelector('canvas').getContext('2d'), n = dec.tracks.selectedTrack.frameCount, out = [];
  const colours = ['#f7b32f', '#f57c6e', '#bfda4b', '#7fcbed', '#f7aecb', '#ab9df0', '#f9d44c'];
  for (let i = 0; i < n; i += STEP) {
    x.fillStyle = '#35a3b5'; x.fillRect(0, 0, W, H);
    colours.forEach((c, k) => { const w = W / colours.length; x.fillStyle = c; x.fillRect(Math.round(k * w), H - 34, Math.ceil(w), 34); });
    x.strokeStyle = 'rgba(36,18,31,.45)'; x.lineWidth = 2.5; x.setLineDash([9, 7]); x.beginPath(); x.moveTo(4, H - 28); x.lineTo(W, H - 28); x.stroke(); x.setLineDash([]);
    x.font = '96px B'; x.lineJoin = 'round'; x.textBaseline = 'alphabetic';
    for (const [t, y] of [['Pepper', 150], ['Doku', 242]]) { x.lineWidth = 16; x.strokeStyle = '#24121f'; x.strokeText(t, 44, y); x.fillStyle = '#fff6e0'; x.fillText(t, 44, y); }
    x.drawImage((await dec.decode({ frameIndex: i })).image, W - 319, H - 334); out.push(x.canvas.toDataURL('image/png').split(',')[1]);
  }
  return out;
}, { loop: b64('../game/art/mail-loop.webp'), W, H, STEP });
await browser.close();
frames.forEach((f, i) => writeFileSync(join(tmp, `${String(i).padStart(3, '0')}.png`), Buffer.from(f, 'base64')));
mkdirSync(at('src/mail'), { recursive: true });
// Plays three times and then rests, so an open email does not keep moving.
execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(12 / STEP), '-i', join(tmp, '%03d.png'), '-vf', 'split[a][b];[a]palettegen=max_colors=72:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', '-loop', '2', at('src/mail/pepper.gif').pathname]);
rmSync(tmp, { recursive: true }); console.log(frames.length, 'frames,', Math.round(readFileSync(at('src/mail/pepper.gif')).length / 1024), 'KB');
