// node tools/print.cjs [id ...] : takes the pictures of the printed cards, with the game's own card engine (game/graphics/owned-card.js).
//   game/art/cards/small/<id>.webp    300 x 420  the album and every other small card; an outfit's card is art/cards/small/c_<id>.webp, for art/cards/small/o_<id>.webp is the outfit alone
//   game/art/cards/medium/<id>.webp    480 x 672  what a pack held, a card that is on its way, and the picture to share; an outfit's is art/cards/medium/o_<id>.webp
// No ids: all of them, and `back`, the back of every card. Do it again after a change to a painting, data/prints-*.js, card-print.js, owned-card.js, foil-card.js or lines.json, and then `node site/og.mjs`.
// PART=1/3 takes a third of them. Needs Playwright and Python with Pillow.
const fs = require('fs'),
  path = require('path'),
  http = require('http'),
  os = require('os'),
  { promisify } = require('util'),
  run = promisify(require('child_process').execFile),
  { pathToFileURL } = require('url');
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require('/opt/node22/lib/node_modules/playwright'));
}
const game = path.join(__dirname, '../game'),
  want = process.argv.slice(2),
  type = { '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json' },
  tmp = fs.mkdtempSync(os.tmpdir() + '/print-');
const PY = `import sys,os
from PIL import Image
a=Image.open(sys.argv[1]).convert('RGBA')
for f,w,h,most in ((sys.argv[2],300,420,24500),(sys.argv[3],480,672,52000)):
    im=a.resize((w,h),Image.LANCZOS);r,g,b,k=im.split();im.putalpha(k.point(lambda v:max(0,min(255,round((v-160)*255/95)))))
    for q in range(80,30,-6):
        im.save(f,quality=q,alpha_quality=70,method=6)
        if os.path.getsize(f)<most: break`;
const srv = http.createServer((q, r) => {
  const f = path.join(game, path.normalize(decodeURIComponent(q.url.split('?')[0])));
  fs.readFile(f, (e, b) => {
    r.writeHead(e ? 404 : 200, { 'content-type': type[path.extname(f)] || 'application/octet-stream' });
    r.end(b);
  });
});
srv.listen(0, async () => {
  const u = `http://127.0.0.1:${srv.address().port}`,
    { PRINTED_IDS } = await import(pathToFileURL(game + '/rules/printed-cards.js')),
    { pieceById } = await import(pathToFileURL(game + '/rules/piece-catalog.js')),
    [k, n] = (process.env.PART || '1/1').split('/').map(Number),
    all = (want.length ? want : [...PRINTED_IDS, 'back']).filter((_, i) => i % n === k - 1);
  let bad = 0;
  const b = await chromium.launch({
      args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    }),
    p = await b.newPage();
  await p.route(u + '/x', r => r.fulfill({ contentType: 'text/html', body: '<canvas id="c"></canvas>' }));
  await p.goto(u + '/x');
  for (const id of all) {
    const s = await p.evaluate(
      async ([id, back]) => {
        const { mountOwned } = await import('/graphics/owned-card.js'),
          lines = (window.L ||= await fetch('/lines.json').then(r => r.json())),
          c = document.querySelector('#c'),
          m = mountOwned(c, id, {
            pics: '/art/cards/large/',
            depth: '/art/cards/depth/',
            lines,
            font: '/anybody.woff2',
            still: true,
            room: 1,
          });
        if (!(await m.ready)) return null;
        m.size(780, 1092, 1);
        m.set(0, 0, back);
        m.light(-0.3, 0.5);
        m.draw();
        const s = c.toDataURL('image/png');
        m.dispose();
        return s;
      },
      id === 'back' ? ['soup', 1] : [id, 0],
    );
    if (!s) {
      bad++;
      console.error('no picture of', id);
      continue;
    }
    const f = `${tmp}/${id}.png`,
      o = pieceById(id)?.outfit;
    fs.writeFileSync(f, Buffer.from(s.split(',')[1], 'base64'));
    await run('python3', [
      '-c',
      PY,
      f,
      `${game}/art/cards/small/${o ? 'c_' : ''}${id}.webp`,
      `${game}/art/cards/medium/${o ? 'o_' : ''}${id}.webp`,
    ]);
    fs.unlinkSync(f);
  }
  await b.close();
  srv.close();
  fs.rmdirSync(tmp);
  console.log(all.length - bad, 'done');
  process.exit(bad ? 1 : 0);
});
