// The 11 by 11 board at level 200, and what happens to a board left half done when its level got a new one (1.9.0).
const { run, ok, LV } = require('./lib.cjs'), lv = LV.journey[199], n = lv.n, col = y => parseInt(lv.s[y], 36);
const won = p => p.waitForSelector('#dWin[open]', { timeout: 6000 }).then(() => true, () => false);
run('big boards', async open => {
  ok('level 200 is 11 by 11', n === 11);
  for (const [w, h] of [[320, 568], [390, 844], [1280, 800]]) {
    const p = await open({ lvl: 199, set: { sound: false } }, { viewport: { width: w, height: h } }); await p.click('#bPlay'); await p.waitForTimeout(700);
    const r = await p.locator('#board').boundingBox(); ok(`fits ${w} by ${h}`, r.x >= 0 && r.x + r.width <= w && r.y + r.height <= h);
    for (let y = 0; y < n - 1; y++) await p.dbl(n, y * n + col(y));
    ok('ten found', ((await p.sv()).cur.j.st.match(/2/g) || []).length === 10);
    await p.reload(); await p.waitForTimeout(600); await p.click('#bPlay'); await p.waitForTimeout(600); await p.dbl(n, (n - 1) * n + col(n - 1));
    ok('won after coming back', await won(p)); ok('on to level 201', (await p.sv()).lvl === 200); ok('no errors ' + p.errs, !p.errs.length);
  }
  const p = await open({ lvl: 199, set: { sound: false } }); await p.click('#bPlay'); await p.waitForTimeout(600);
  for (const y of [...Array(n).keys()].filter(y => col(y) !== 10).slice(0, 3)) { await p.dbl(n, y * n + 10); await p.waitForTimeout(900); }
  await p.waitForTimeout(1200); ok('three wrong guesses in the last column lose', await p.locator('dialog[open]').count() === 1); ok('no errors ' + p.errs, !p.errs.length);
  const before = require('../site/server/before.json'), i = 62, now = LV.journey[i], was = before.answers.split(' ')[i - before.from]; ok('level 63 kept its size and changed its board', was.length === now.n && was !== now.s);
  const q = await open({ lvl: i, set: { sound: false }, cur: { j: { id: i, st: '1' + '0'.repeat(now.n ** 2 - 1), treats: 2, hints: 1, finds: 0, asked: '', s: was, ms: 5000 } } }); await q.click('#bPlay'); await q.waitForTimeout(500);
  ok('its half-done board starts fresh', await q.locator('#clock').textContent().then(t => /0:0[0-2]/.test(t))); await q.solve(now); ok('and can be won', await won(q)); ok('progress goes on', (await q.sv()).lvl === i + 1);
});
