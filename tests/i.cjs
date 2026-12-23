// Dailies dealt by the server. First: SINCE=2026-01-05 PORT=8125 node api.mjs
const { run, ok } = require('./lib.cjs');
const key = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, API = 'http://localhost:8125';
run('server dailies', async open => {
  const { solve } = await import('../game/logic.js'), k = key(), w = (p, ms) => p.waitForTimeout(ms);
  const api = { pre: async p => {
    let on = true; p.net = v => on = v; p.sent = [];
    await p.route('**/', async r => { const a = await r.fetch(); r.fulfill({ response: a, body: (await a.text()).replace('<head>', '<head><meta name="pd-dealt" content="2026-01-05"><meta name="pd-api" content="api/board">') }); });
    await p.route('**/api/board*', async r => { if (!on) return r.abort(); const q = r.request(), u = new URL(q.url()); if (q.method() === 'POST') p.sent.push(JSON.parse(q.postData())); const a = await fetch(API + u.pathname + u.search, { method: q.method(), headers: { 'x-pepper-key': q.headers()['x-pepper-key'] || '' }, body: q.postData() || undefined }); r.fulfill({ status: a.status, contentType: 'application/json', body: await a.text() }); });
  } };
  const today = async p => { await p.click('#bDaily'); await p.click('#dayGo'); await w(p, 500); }, board = async p => { const d = (await p.sv()).dealt[k]; return { ...d, s: solve(d.n, d.r) }; }, spot = (lv, y) => y * lv.n + +lv.s[y], miss = async (p, lv, y) => p.dbl(lv.n, y * lv.n + (+lv.s[y] + 2) % lv.n);
  await Promise.all([(async () => {
    const p = await open({ lvl: 5 }, api); await today(p); const lv = await board(p); ok('dealt, with nothing but the board', lv.s.length === lv.n);
    await miss(p, lv, 0); await w(p, 900); ok('a wrong guess is told at once', p.sent.some(b => b.do === 'move' && b.moves[0][1] === 'p'));
    const me = (await p.sv()).me; await p.click('#bBack');
    const q = await open({ lvl: 5, me }, api); await today(q); ok('starting afresh keeps the lost treat', await q.locator('#treats .gone').count() === 1); ok('same board', (await board(q)).r === lv.r);
    for (let y = 0; y < lv.n; y++) { await q.dbl(lv.n, spot(lv, y)); await w(q, 900 + y * 4 % 7 * 260); } await q.waitForSelector('#dWin[open]'); await w(q, 500); await q.click('#winNext'); await w(q, 900);
    const t = (await (await fetch(`${API}/api/board?day=${k}`, { headers: { 'x-pepper-key': me.key } })).json()).me; ok('ranked with the wrong guess in it, and not held back ' + JSON.stringify(t), t?.total > 26000 && !t.held && /Number \d/.test(await q.textContent('#rankH'))); ok('sent as it was played', q.sent.filter(b => b.do === 'move').length >= lv.n - 1); ok('no errors ' + p.errs + q.errs, !p.errs.length && !q.errs.length);
  })(), (async () => {
    const p = await open({ lvl: 5 }, api); p.net(false); await today(p); ok('no connection, no new daily: ' + await p.textContent('#toast'), /connection/.test(await p.textContent('#toast')));
    p.net(true); await p.click('#dayGo'); await w(p, 500); const lv = await board(p); await p.dbl(lv.n, spot(lv, 0)); await w(p, 400); p.net(false); await p.click('#bBack'); await today(p); ok('once dealt it carries on offline', await p.isVisible('#board') && (await p.sv()).cur.d.st.includes('2'));
    for (let y = 1; y < lv.n - 1; y++) { await p.dbl(lv.n, spot(lv, y)); await w(p, 850 + y * 40); } p.net(true); await p.dbl(lv.n, spot(lv, lv.n - 1)); await p.waitForSelector('#dWin[open]'); await w(p, 900); ok('and hands everything in afterwards', !(await p.sv()).post.id && !(await p.sv()).daily[k].off);
    await p.click('#winHome'); await p.click('#bDaily'); const d = new Date(Date.now() - 4 * 864e5), old = key(d); if (old.slice(0, 7) !== k.slice(0, 7)) await p.click('#calPrev'); await p.click(`#days button[data-k="${old}"]`); await w(p, 600); ok('a missed day is dealt too', !!(await p.sv()).dealt[old] && await p.isVisible('#board')); ok('no errors ' + p.errs, !p.errs.length);
  })()]);
});
