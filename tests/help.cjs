// What help costs: on the buttons before it is used, at the end of a level, and in the daily. Needs api.mjs, like g.cjs.
const { run, ok, LV } = require('./lib.cjs'), D = process.env.SHOTS || '/tmp/u/', J = LV.journey;
const api = { pre: async p => { await p.route('**/', async r => { const a = await r.fetch(); r.fulfill({ response: a, body: (await a.text()).replace('<head>', '<head><meta name="pd-api" content="api/board">') }); }); await p.route('**/api/*', r => r.abort()); } };
const w = (p, ms = 500) => p.waitForTimeout(ms), t = (p, s) => p.textContent(s), cost = async p => [await t(p, '#cHint'), await t(p, '#cBall')].join(' '), aria = (p, s) => p.getAttribute(s, 'aria-label');
run('help', async open => {
  let p = await open({ lvl: 5, hints: 5, finds: 5, join: { lvl: true, rare: 3, day: '' } }, api); await p.click('#bPlay'); await w(p); ok('the price is there before: ' + await cost(p), await cost(p) === '−15 pts −22 pts'); ok('and read out', await aria(p, '#bHint') === 'Hint, 3 left, costs 15 points'); await p.screenshot({ path: D + 'help-level.png' });
  await p.click('#bHint'); await w(p, 300); ok('half of what is left, and the same hint is free: ' + await cost(p), await cost(p) === ' −11 pts'); ok('asking costs one hint', (await p.sv()).hints === 4);
  await p.click('#bRestart'); await w(p); ok('starting over does not bring points back', await cost(p) === ' −11 pts'); const k = J[5]; await p.dbl(k.n, +k.s[0]); await w(p); ok('a new position has its price again: ' + await cost(p), await cost(p) === '−7 pts −11 pts');
  for (let y = 1; y < k.n; y++) await p.dbl(k.n, y * k.n + +k.s[y]); await p.waitForSelector('#dWin[open]'); ok('the end says what was earned: ' + await t(p, '#winF'), /\+15of 30 points/.test(await t(p, '#winF'))); await w(p); await p.screenshot({ path: D + 'help-win.png' });
  const s = await p.sv(); ok('the solve remembers its prices', s.wins[5].rule === 2); await p.click('#winHome'); await p.click('#bLead'); await w(p); ok('waiting points agree: ' + await t(p, '#rankH'), /^15 points/.test(await t(p, '#rankH')));
  p = await open({ lvl: 9, wins: { 3: { ms: 9000, log: [[5, 'h'], [9, 'p', 0]], miss: 0 } } }, api); await p.click('#bLead'); await w(p); ok('a solve from before keeps its points: ' + await t(p, '#rankH'), /^23 points/.test(await t(p, '#rankH')));
  p = await open({ lvl: 5, finds: 5 }, api); await p.click('#bPlay'); await w(p); const l = J[5], bad = [...Array(l.n).keys()].find(x => x !== +l.s[0]); await p.dbl(l.n, bad); await w(p, 800); ok('a wrong guess changes the price: ' + await cost(p), await cost(p) === '−12 pts −17 pts');
  p = await open({ lvl: 5, hints: 0 }, api); await p.click('#bPlay'); await w(p); ok('no price on help that is gone', await t(p, '#cHint') === '');
  p = await open({ lvl: 9, stars: { 2: 3 } }, api); await p.click('#bLevels'); await w(p); await p.click('#lv button >> nth=2'); await w(p); ok('a replay pays nothing, so help is free', await cost(p) === ' ');
  p = await open({ lvl: 5 }); await p.click('#bPlay'); await w(p); ok('no prices without the leaderboard', await cost(p) === ' ');
  for (const [day, want] of [['2026-12-25', '+20 s +20 s'], ['2026-12-27', '+2 min +4 min']]) { p = await open({ lvl: 5 }, { pre: async p => { await p.clock.install({ time: new Date(day + 'T12:00') }); await api.pre(p); } }); await p.click('#bDaily'); await p.click('#dayGo'); await w(p); ok(`daily of ${day}: ${await cost(p)}`, await cost(p) === want); }
  await p.screenshot({ path: D + 'help-daily.png' });
  for (const [x, y] of [[320, 568], [844, 390]]) { p = await open({ lvl: 5 }, { ...api, viewport: { width: x, height: y } }); await p.click('#bPlay'); await w(p); const [a, b] = await p.evaluate(() => ['cHint', 'cBall'].map(i => document.getElementById(i).getBoundingClientRect().toJSON())); ok(`prices fit at ${x}`, a.right <= b.left && b.right <= x && b.bottom <= y); await p.screenshot({ path: `${D}help-${x}.png` }); }
  ok('no script errors', !p.errs.length);
});
