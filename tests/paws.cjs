// Perfect Paws: a print for every Pepper found without a miss, a hint or a find, and music that grows with her.
const { run, ok, LV } = require('./lib.cjs'), J = LV.journey, fs = require('fs'); fs.mkdirSync('/tmp/paws', { recursive: true });
const w = (p, ms = 300) => p.waitForTimeout(ms), wrong = (lv, k) => [...Array(lv.n ** 2).keys()].filter(i => +lv.s[i / lv.n | 0] !== i % lv.n).slice(0, k), home = (lv, y) => y * lv.n + +lv.s[y];
const lit = p => p.evaluate(() => { const e = document.querySelector('#paws'); return `${e.querySelectorAll('.y').length}/${e.children.length}${e.classList.contains('quiet') ? ' quiet' : ''}${e.classList.contains('all') ? ' all' : ''}`; });
const is = async (p, name, want) => { const got = await lit(p); ok(`${name}: ${got}`, got === want); };
const quiet = p => p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/ERR_|ScriptProcessor|Failed to load resource|GPU|WebGL/.test(m.text())) p.errs.push(m.text()); });
const go = async (p, sel = '#bPlay') => { await p.click(sel); await p.waitForSelector('#game.on'); await w(p, 400); };
run('paws', async open => {
  const lv = J[20], n = lv.n, [a, b, c] = wrong(lv, 3), { turned } = await import('../game/turn.js');
  const play = async () => {
    let p = await open({ lvl: 20 }); quiet(p); await go(p); await is(p, 'starts unlit', `0/${n}`);
    await p.dbl(n, home(lv, 0)); await p.dbl(n, home(lv, 1)); await is(p, 'two finds, two paws', `2/${n}`); ok('label', await p.getAttribute('#paws', 'aria-label') === `2 of ${n} found with no misses`); ok('the combo is gone from the live region', !/miss|paw/i.test(await p.textContent('#say')));
    await p.click('#bUndo'); await is(p, 'undo unlights', `1/${n}`); await p.dbl(n, home(lv, 1)); await is(p, 'finding her again relights', `2/${n}`);
    await p.click('#bBack'); await go(p); await is(p, 'leave and return', `2/${n}`); await p.reload(); await w(p, 400); await go(p); await is(p, 'reload', `2/${n}`);
    await p.click('#bRestart'); await w(p); await is(p, 'restart with no slip', `0/${n}`); await p.dbl(n, home(lv, 0)); await is(p, 'and it goes on', `1/${n}`);
    await p.dbl(n, a); await w(p, 700); await is(p, 'a miss keeps the lit ones', `1/${n} quiet`); await p.dbl(n, home(lv, 2)); await is(p, 'later finds stay quiet', `1/${n} quiet`);
    await p.click('#bRestart'); await w(p); await p.dbl(n, home(lv, 2)); await is(p, 'restart does not clear a miss', `0/${n} quiet`); await p.dbl(n, home(lv, 0)); await is(p, 'one found before the miss lights again', `1/${n} quiet`);
    await p.reload(); await w(p, 400); await go(p); await is(p, 'nor does reloading', `1/${n} quiet`);
    await p.dbl(n, b); await w(p, 700); await p.dbl(n, c); await p.waitForSelector('#dLose[open]'); await p.click('#loseAgain'); await w(p, 500); await is(p, 'nor losing', `0/${n} quiet`);
    const t = turned(lv, (await p.sv()).cur.j.turn); await p.solve(t); await p.waitForSelector('#dWin[open]'); await is(p, 'a turned board knows the two found before the miss', `2/${n} quiet`); ok('no Perfect Paws after a slip: ' + await p.textContent('#winH'), await p.textContent('#winH') === 'Nap located'); ok('errors ' + p.errs, !p.errs.length);
    for (const [name, sel] of [['hint', '#bHint'], ['find', '#bBall']]) { p = await open({ lvl: 20 }); quiet(p); await go(p); await p.dbl(n, home(lv, 0)); await p.click(sel); await w(p, 1000); await is(p, `a ${name} is a slip`, `1/${n} quiet`); if (name === 'hint') { await p.click('#bUndo'); await p.click('#bBack'); await go(p); await is(p, 'also after undo and leaving', `0/${n} quiet`); } ok('errors ' + p.errs, !p.errs.length); }
    p = await open({ lvl: 0, hints: 0 }); await go(p); await p.click('#bHint'); await is(p, 'asking with no hints left is no slip', '0/5');
  };
  const old = async () => {
    const st = (...rows) => { const s = [...'0'.repeat(n * n)]; rows.forEach(y => { s[home(lv, y)] = '2'; }); return s.join(''); }, base = { id: 20, hints: 0, finds: 0, treats: 3, s: String(lv.s), ms: 5000 };
    for (const [name, cur, want] of [['clean', { ...base, st: st(0, 1, 2) }, `3/${n}`], ['with a miss and a log', { ...base, st: st(0, 1, 2), treats: 2, losses: 0, log: [[1, 'p', home(lv, 0)], [2, 'p', a], [3, 'p', home(lv, 1)], [4, 'p', home(lv, 2)]] }, `1/${n} quiet`], ['with a hint, no log', { ...base, st: st(0, 1), hints: 1 }, `0/${n} quiet`], ['1.2 with a refill', { ...base, st: st(0), refill: true }, `0/${n} quiet`], ['with a damaged field', { ...base, st: st(0), clean: { x: 1 }, log: [7, null] }, `1/${n}`], ['with nonsense rows', { ...base, st: st(0), clean: 'zz90' }, `1/${n}`]]) { const p = await open({ lvl: 20, cur: { j: cur } }); quiet(p); await go(p); await is(p, 'old save ' + name, want); ok('errors ' + p.errs, !p.errs.length); }
  };
  const offer = async () => {
    let p = await open({ lvl: 3 }); quiet(p); await go(p); await p.solve(J[3]); await is(p, 'all lit', `${J[3].n}/${J[3].n} all`); await w(p, 420); await p.screenshot({ path: '/tmp/paws/ripple.png' }); await p.waitForSelector('#dWin[open]'); ok('Perfect Paws on the sheet', await p.textContent('#winH') === 'Perfect Paws'); ok('music offered', await p.isVisible('#winMusic')); await w(p, 900); await p.screenshot({ path: '/tmp/paws/offer.png' });
    await p.click('#winMusic'); let s = await p.sv(); ok('music is on and saved', s.set.music && s.set.offered && await p.textContent('#winMusic') === 'Music is on'); await p.click('#winNext'); await w(p, 400); await is(p, 'the next level starts unlit', `0/${J[4].n}`); await p.click('#bBack'); await p.click('#bSet'); await p.click('#s-music'); await p.click('#dSet [data-close]'); await go(p); await p.solve(J[4]); await p.waitForSelector('#dWin[open]'); ok('never offered twice', !(await p.isVisible('#winMusic'))); ok('errors ' + p.errs, !p.errs.length);
    for (const [name, st, want] of [['not when music is on', { lvl: 3, set: { music: true } }, false], ['not at level 3 with a new picture', { lvl: 2 }, false], ['not later on', { lvl: 10 }, false], ['still at level 5', { lvl: 4 }, true]]) { p = await open(st); await go(p); await p.solve(J[st.lvl]); await p.waitForSelector('#dWin[open]'); ok('offer: ' + name, await p.isVisible('#winMusic') === want); ok('errors ' + p.errs, !p.errs.length); }
    p = await open({ lvl: 4 }, { reducedMotion: 'reduce' }); await go(p); await p.solve(J[4]); await p.waitForSelector('#dWin[open]'); ok('reduced motion: no hopping paws', await p.evaluate(() => document.querySelector('#paws i').getAnimations().length === 0)); await is(p, 'and all lit', `${J[4].n}/${J[4].n} all`);
    p = await open({ lvl: 49 }); await go(p); await p.solve(J[49]); await p.waitForSelector('#dWin[open]'); ok('milestone keeps its number: ' + await p.textContent('#winH'), /^50 levels, Perfect Paws$/.test(await p.textContent('#winH')));
  };
  const fits = async ([W, H]) => {
    for (const [name, st, k] of [['5', { lvl: 1, stars: { 0: 3 } }, 1], ['10', { lvl: 179 }, 179], ['no clock', { lvl: 179, set: { clock: false } }, 179], ['endless', { lvl: 20, endless: { n: 10 }, cur: { e: { id: 7, lv: J[179], st: '1' + '0'.repeat(99), treats: 3, hints: 0, finds: 0, s: String(J[179].s), ms: 1000 } } }, 179]]) {
      const p = await open(st, { viewport: { width: W, height: H }, deviceScaleFactor: 1 }); quiet(p); if (name === 'endless') { await p.click('#bEndless'); await go(p, '#endOn'); } else await go(p);
      const m = J[k].n; for (let y = 0; y < 3; y++) await p.dbl(m, home(J[k], y)); await w(p, 500);
      const bad = await p.evaluate(() => { const R = q => document.querySelector(q).getBoundingClientRect(), a = R('#paws'), out = a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight || a.height < 10 ? ['off screen'] : [], kids = [...document.querySelectorAll('#paws i')].map(e => e.getBoundingClientRect()); if (kids.some(r => r.left < a.left - 1 || r.right > a.right + 1)) out.push('spills'); return out.concat(['#bBack', '#name', '#clock', '#treats', '#cat2', '#board', '#msg', '#tools'].filter(q => { const b = R(q); return b.width && b.height && a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1; })); });
      ok(`${W}x${H} ${name} fits ${bad}`, !bad.length); await p.screenshot({ path: `/tmp/paws/p${W}-${name.replace(' ', '')}.png` });
      const box = await p.locator('#board').boundingBox(); await p.evaluate(() => { document.querySelector('#paws').hidden = true; }); await w(p, 100); ok(`${W}x${H} ${name} takes nothing from the board`, (await p.locator('#board').boundingBox()).width === box.width);
      ok('errors ' + p.errs, !p.errs.length); await p.context().close();
    }
    const p = await open({ lvl: 3 }, { viewport: { width: W, height: H }, deviceScaleFactor: 1 }); await go(p); await p.solve(J[3]); await p.waitForSelector('#dWin[open]'); await w(p, 900); const r = await p.evaluate(() => { const s = document.querySelector('#dWin .sheet'), g = document.querySelector('#winNext').getBoundingClientRect(), h = document.querySelector('#winH').getBoundingClientRect(); return { over: s.scrollHeight - s.clientHeight, go: g.bottom <= innerHeight && g.top >= 0, head: h.top >= 0 && h.bottom <= innerHeight, one: h.height < 45 }; }); ok(`${W}x${H} win sheet ${JSON.stringify(r)}`, r.go && r.head && r.one && (H < 560 || r.over <= 0)); await p.screenshot({ path: `/tmp/paws/w${W}.png` });
  };
  const music = async () => {
    const p = await open({ lvl: 20, set: { music: true } }, { pre: p => p.addInitScript(() => { // hear what the game sends to the speakers, and note every sound it starts
      Math.random = () => .5; // the tune varies by chance (brushes may rest for four bars), so hold it still to compare parts
      const T = window.T = { ev: [], peak: 0, ctx: null }, start = AudioBufferSourceNode.prototype.start, con = AudioNode.prototype.connect;
      const kind = b => { const d = b.getChannelData(0), s = b.duration; if (s < .01) return ''; if (Math.abs(s - .3) < .001) return 'brush'; if (Math.abs(s - .07) < .001) return 'shake'; if (Math.abs(s - 2.4) < .001) return 'finale'; let z = 0; for (let i = 1; i < b.sampleRate * .2; i++) if (d[i] > 0 !== d[i - 1] > 0) z++; return Math.abs(s - 1.5) < .001 && z < 60 ? 'bass' : s > 1.05 && s < 1.51 ? 'tine' : ''; };
      AudioBufferSourceNode.prototype.start = function (t = 0) { T.ctx = this.context; T.ev.push([kind(this.buffer), t, this.context.currentTime]); return start.apply(this, arguments); };
      AudioNode.prototype.connect = function (to) { if (to === this.context.destination && this instanceof WaveShaperNode) { const s = this.context.createScriptProcessor(4096, 1, 1); con.call(this, s); con.call(s, to); window.keep = s; s.onaudioprocess = e => { const d = e.inputBuffer.getChannelData(0); for (const v of d) { T.peak = Math.max(T.peak, Math.abs(v)); } }; } return con.apply(this, arguments); };
    }) }); quiet(p);
    await p.click('#bSet'); await p.click('#dSet [data-close]'); await w(p, 4000);
    const hear = (x, secs) => p.evaluate(async ([x, secs]) => { const { audio } = await import('./audio.js'); audio.setParts(x); await new Promise(r => setTimeout(r, 1700)); const t0 = T.ctx.currentTime, k = T.ev.length; await new Promise(r => setTimeout(r, secs * 1000)); const c = { bass: 0, tine: 0, brush: 0, shake: 0 }; for (const [n, t] of T.ev.slice(k)) if (n in c) c[n]++; return c; }, [x, secs]);
    const got = {}; for (const x of [0, .2, .4, .6, .8, 1]) { got[x] = await hear(x, 13); console.log('    parts', x, JSON.stringify(got[x])); }
    ok('bass alone at first', got[0].bass > 2 && !got[0].tine && !got[0].brush && !got[0].shake); ok('chords, then melody', got[.2].tine > 2 && got[.4].tine > got[.2].tine && !got[.6].brush); ok('brushes last', got[.8].brush + got[1].brush > 0 && !got[.8].shake); 
    const f = await p.evaluate(async () => { const { audio } = await import('./audio.js'), k = T.ev.length, t = T.ctx.currentTime; audio.finish(); await new Promise(r => setTimeout(r, 6000)); const e = T.ev.slice(k), F = e.find(x => x[0] === 'finale'), B = e.filter(x => x[0] === 'bass' && x[1] >= F[1] - .001); return { wait: F[1] - t, off: B[0][1] - F[1], on: B.length > 2 }; }); ok(`the last phrase starts on a beat, with its bass, and the music goes on ${JSON.stringify(f)}`, f.wait >= 0 && f.wait < 1.3 && f.off < .02 && f.on);
    await p.evaluate(async () => { const { audio } = await import('./audio.js'), set = audio.setParts; window.P = []; audio.setParts = x => { P.push(+x.toFixed(2)); set(x); }; });
    await go(p); await p.dbl(n, home(lv, 0)); await p.dbl(n, a); await w(p, 700); await p.dbl(n, home(lv, 1)); await p.click('#bUndo'); await p.click('#bBack'); const P = await p.evaluate(() => P), q = k => +(k / n).toFixed(2); ok('the game drives it, a miss takes nothing away: ' + P, P.join() === [0, q(1), q(1), q(2), q(1), 1].join());
    const k = await p.evaluate(() => T.peak); ok(`nothing clips: peak ${k.toFixed(2)}`, k > .02 && k < .93); ok('errors ' + p.errs, !p.errs.length);
  };
  const clicks = async () => { // the same engine rendered offline, sample by sample, with the parts changing under it
    const p = await open({}, { pre: p => p.addInitScript(() => {
      window.AudioContext = class extends OfflineAudioContext { constructor() { super(2, 48000 * 34, 48000); window.C = this; } get state() { return 'running'; } resume() { return Promise.resolve(); } suspend(t) { return t === undefined ? Promise.resolve() : super.suspend(t); } go() { return super.resume(); } };
      const every = window.setInterval; window.setInterval = (f, ms) => { if (ms === 120 && /ctx\.state/.test(f)) { window.TICK = f; return 0; } return every(f, ms); };
    }) });
    const [peak, step] = await p.evaluate(async () => {
      const { audio } = await import('./audio.js'); audio.setMusic(true); audio.unlock(); await new Promise(r => setTimeout(r, 6000));
      const plan = { 0: 0, 5: .2, 10: .4, 14: .6, 18: .8, 22: 1, 30: 0 }; for (let t = 0; t < 33; t += .125) C.suspend(t).then(() => { if (t in plan) audio.setParts(plan[t]); if (t === 26) audio.finish(); TICK(); C.go(); });
      const d = (await C.startRendering()).getChannelData(0); let peak = 0, step = 0; for (let i = 1; i < d.length; i++) { peak = Math.max(peak, Math.abs(d[i])); step = Math.max(step, Math.abs(d[i] - d[i - 1])); } return [peak, step];
    }); ok(`no clicks when parts change: peak ${peak.toFixed(2)}, steepest step ${step.toFixed(3)}`, peak > .05 && peak < .93 && step < .12); ok('errors ' + p.errs, !p.errs.length);
  };
  await Promise.all([play(), old(), offer(), music(), clicks()]);
  for (const v of [[320, 568], [360, 640], [390, 844], [568, 320], [667, 375], [844, 390], [820, 1180]]) await fits(v);
});
