// node tools/rear.cjs [pack ...] : the back of every pack, as game/screens/packs/opening/a/r<pack>.webp. The same foil as its front, and the back of its cards (game/screens/packs/opening/a/back<pack>.webp) under a window.
// Do it again after a change to a pack's front (game/screens/packs/opening/a/w<file>.webp), its cards' back or its name. Needs Playwright and Python with Pillow.
const fs = require('fs'),
  path = require('path'),
  http = require('http'),
  { execFileSync } = require('child_process'),
  { pathToFileURL } = require('url');
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require('/opt/node22/lib/node_modules/playwright'));
}
const root = path.join(__dirname, '..'),
  front = file => `/game/screens/packs/opening/a/w${file}.webp`,
  want = process.argv.slice(2).map(Number);
const srv = http
  .createServer((q, r) =>
    fs.readFile(path.join(root, path.normalize(q.url)), (e, b) => {
      r.writeHead(e ? 404 : 200, { 'content-type': /woff2$/.test(q.url) ? 'font/woff2' : 'image/webp' });
      r.end(b);
    }),
  )
  .listen(0, async () => {
    const { PACK_LIST } = await import(pathToFileURL(root + '/game/data/pack-list.js'));
    const u = `http://127.0.0.1:${srv.address().port}`,
      b = await chromium.launch(),
      p = await b.newPage();
    await p.route(u + '/x', r =>
      r.fulfill({
        contentType: 'text/html',
        body: `<style>@font-face{font-family:Anybody;src:url(/game/anybody.woff2);font-weight:100 900;font-stretch:50% 150%}</style><p style="font:800 38px Anybody">x`,
      }),
    );
    await p.goto(u + '/x');
    for (const [i, { name, file }] of PACK_LIST.entries()) {
      if (want.length && !want.includes(i)) continue;
      if (!fs.existsSync(root + front(file))) continue; // the family is in every pack and has none of its own
      const s = await p.evaluate(
        async ([i, name, front]) => {
          const pic = async p => {
              const r = await fetch(p);
              if (!r.ok) throw Error(p);
              return createImageBitmap(await r.blob());
            },
            img = await pic(front),
            back = await pic(`/game/screens/packs/opening/a/back${i}.webp`);
          await document.fonts.load('800 38px Anybody');
          await document.fonts.load('600 25px Anybody');
          const w = img.width,
            h = img.height,
            c = document.createElement('canvas'),
            s = document.createElement('canvas');
          c.width = w;
          c.height = h;
          s.width = 14;
          s.height = 22;
          s.getContext('2d').drawImage(img, 0, 0, 14, 22);
          const x = c.getContext('2d');
          x.save();
          x.translate(w, 0);
          x.scale(-1, 1);
          x.drawImage(img, 0, 0);
          x.globalCompositeOperation = 'source-atop';
          x.globalAlpha = 0.97;
          x.imageSmoothingQuality = 'high';
          x.drawImage(s, 0, h * 0.1, w, h * 0.8);
          x.globalAlpha = 1;
          x.fillStyle = 'rgba(10,8,18,.30)';
          x.fillRect(0, h * 0.1, w, h * 0.8);
          x.restore();
          const q = w * 0.64,
            z = q * 1.4,
            X = (w - q) / 2,
            Y = h * 0.47 - z / 2;
          x.save();
          x.beginPath();
          x.roundRect(X, Y, q, z, 26);
          x.clip();
          x.drawImage(
            back,
            back.width * 0.045,
            back.height * 0.034,
            back.width * 0.91,
            back.height * 0.932,
            X,
            Y,
            q,
            z,
          );
          x.restore();
          x.lineWidth = 7;
          x.strokeStyle = 'rgba(255,255,255,.75)';
          x.beginPath();
          x.roundRect(X, Y, q, z, 26);
          x.stroke();
          x.fillStyle = '#fff';
          x.textAlign = 'center';
          x.font = '800 38px Anybody, sans-serif';
          x.fillText('Five cards inside', w / 2, h * 0.855);
          x.font = '600 25px Anybody, sans-serif';
          x.fillStyle = 'rgba(255,255,255,.75)';
          x.fillText(`PepperDoku, ${name}`, w / 2, h * 0.885);
          return c.toDataURL('image/png').split(',')[1];
        },
        [i, name, front(file)],
      );
      execFileSync(
        'python3',
        [
          '-c',
          `import sys,io;from PIL import Image;Image.open(io.BytesIO(sys.stdin.buffer.read())).save(sys.argv[1],quality=84,method=6)`,
          `${root}/game/screens/packs/opening/a/r${i}.webp`,
        ],
        { input: Buffer.from(s, 'base64') },
      );
      console.log(i, name);
    }
    await b.close();
    srv.close();
  });
