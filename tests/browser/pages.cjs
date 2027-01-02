/* Tabs and pages instead of long scrolling: every page is reached by arrow, swipe and keyboard, nothing is lost between
   two pages, what was open stays until home, and no screen is taller than the phone.
   node tests/browser/pages.cjs */
const { launch } = require('../lib/browser.cjs'),
  { report } = require('../lib/report.cjs'),
  { serve } = require('../lib/serve.cjs'),
  { nap } = require('../lib/wait.cjs'),
  { full } = require('../speed/fps.cjs'),
  { ok, end } = report('pages');
const save = {
  lvl: 640,
  tut: true,
  naps: 640,
  seen: '99.0.0',
  cards: { log: '', from: -1, seed: '00000000000000aa' },
  set: {},
  join: { rare: 1, lvl: true },
  packs: { free: 0, seed: '00000000000000aa', keys: 'g'.repeat(18), log: '' },
};
(async () => {
  const web = await serve(),
    br = await launch({ bundled: true }); // in full Chrome a swipe from the edge may also go back a page
  const open = async (w, h, more = {}) => {
    const x = await br.newContext({
        viewport: { width: w, height: h },
        hasTouch: true,
        serviceWorkers: 'block',
        ...more,
      }),
      p = await x.newPage();
    p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    await p.addInitScript(s => {
      if (!localStorage.pepperdoku1) localStorage.pepperdoku1 = JSON.stringify(s);
    }, save);
    await p.goto(web.url);
    await p.waitForFunction(() => document.querySelector('#home:not([hidden]) #pager'));
    await nap(500);
    p.js = c =>
      p.evaluate(async c => {
        const ui = await import(MODULES.ui),
          { E } = await import(MODULES.engine),
          { LIST, ALBUM_PAGES: ALBUM, pieceById: item, isFamily: kin } = await import(MODULES.data),
          { cards } = await import(MODULES.collection),
          nap = t => new Promise(r => setTimeout(r, t)),
          q = s => document.querySelector(s),
          qa = s => [...document.querySelectorAll(s)],
          leaf = () => {
            const l = q('#album .pg-strip');
            return l ? l.children[/Page (\d+) of/.exec(q('#album').innerText)[1] - 1] : q('#album .pg');
          }; /* the open page of cards */
        return await new (async () => {}).constructor(
          'ui',
          'E',
          'LIST',
          'ALBUM',
          'item',
          'kin',
          'cards',
          'nap',
          'q',
          'qa',
          'leaf',
          c,
        )(ui, E, LIST, ALBUM, item, kin, cards, nap, q, qa, leaf);
      }, c);
    return p;
  };
  const at = (p, id) =>
    p.evaluate(id => +/Page (\d+) of/.exec(document.querySelector('#' + id).innerText)?.[1] || 0, id);
  for (const [w, h] of [
    [280, 653],
    [390, 844],
    [375, 667],
    [320, 568],
    [844, 390],
    [1440, 900],
  ]) {
    const p = await open(w, h);
    // the whole of Missing, page by page: each card once, none twice, none left out, and never a scroll
    const r = await p.js(
      `const seen=[]; let tall=0,pages=0; for(const k of ALBUM){ ui.go('album',k,true); await nap(k?60:400); for(let i=0;i<99;i++){ pages++; seen.push(...[...leaf().querySelectorAll('.pg-grid [data-id], .pg-grid .kard')].map(e=>e.dataset.id||'secret '+k+' '+i+' '+Math.random())); for(const e of qa('#album, #album .page, #album .pg-box')) if(e.scrollHeight>e.clientHeight+2&&/auto|scroll/.test(getComputedStyle(e).overflowY)) tall=e.scrollHeight-e.clientHeight; const b=q('#album .acts .ar:last-child'); if(!b||b.getAttribute('aria-disabled')==='true') break; b.click(); await nap(5); } } return {n:seen.length,once:new Set(seen).size,all:LIST.filter(t=>!t.outfit).length,pages,tall}`,
    );
    ok(
      `${w}x${h}: ${r.pages} pages of missing cards, each card once`,
      r.n === r.all && r.n === r.once && !r.tall,
      JSON.stringify(r),
    );
    const l = await p.js(
      `ui.go('levels',0); await nap(400); const seen=[]; for(let i=0;i<8;i++){ seen.push(...qa('#levels .nums [data-n], #levels .nums button').map(e=>parseInt(e.textContent.replace(/\\D/g,'')))); q('#levels .acts button:last-child').click(); await nap(30); } return seen`,
    );
    ok(
      `${w}x${h}: levels go on without a gap`,
      l.length > 100 && l.every((n, i) => n === i + 1),
      l.slice(0, 60).join(),
    );
    const covered = await p.js(
      `const out=[]; for (const name of ['settings','records','who']) { ui.go(name); await nap(500); const tabs=q('#'+name+' .pf-tabs'); if(!tabs){ out.push(name+' has no tabs'); continue; } const below=q('#'+name+' .pf-cols'); const by=tabs.getBoundingClientRect().bottom-below.getBoundingClientRect().top; if(by>1) out.push(name+' by '+Math.round(by)); } return out`,
    );
    ok(`${w}x${h}: tabs cover nothing of what is under them`, !covered.length, covered.join());
    ok(`${w}x${h}: no errors`, !p.errs.length, p.errs.join(' | '));
    await p.context().close();
  }
  {
    const p = await open(390, 844),
      c = await p.context().newCDPSession(p),
      swipe = async (a, b) => {
        await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: a, y: 420 }] });
        for (let i = 1; i < 9; i++) {
          await c.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x: a + ((b - a) * i) / 8, y: 420 }],
          });
          await nap(12);
        }
        await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await nap(450);
      };
    await p.js(`ui.go('album',0,true)`);
    await nap(500);
    ok(
      'starts on page 1, and back is off',
      (await at(p, 'album')) === 1 && (await p.getAttribute('#album .acts .ar', 'aria-disabled')) === 'true',
    );
    await swipe(330, 70);
    ok('a swipe to the left turns the page', (await at(p, 'album')) === 2, await at(p, 'album'));
    await swipe(70, 330);
    ok('and to the right turns back', (await at(p, 'album')) === 1);
    await swipe(70, 330);
    ok('nothing before the first', (await at(p, 'album')) === 1, `${await at(p, 'album')} ${p.url()}`);
    ok('a swipe opens no card', (await p.js(`return ui.cur.id`)) === 'album');
    await p.focus('#album .acts .ar:last-child');
    await p.keyboard.press('Enter');
    await nap(450);
    await p.keyboard.press('Enter');
    await nap(450);
    ok(
      'Enter turns pages, and the arrow keeps the focus',
      (await at(p, 'album')) === 3 &&
        (await p.evaluate(() => document.activeElement.matches('#album .acts .ar:last-child'))),
      await at(p, 'album'),
    );
    // the third page takes touches once it has come to rest; before that, this would tap the page that leaves
    await p.waitForFunction(() => document.querySelectorAll('#album .pg-leaf')[2].inert === false);
    await p.click('#album .pg-leaf:not([inert]) .pg-grid [data-id]');
    const opened = await p
      .waitForFunction(() => document.querySelector('#one:not([hidden])'), null, { timeout: 5000 })
      .catch(() => null);
    await nap(500);
    ok(
      'a card opens',
      opened && (await p.js(`return ui.cur.id`)) === 'one',
      await p.evaluate(() => [document.activeElement.outerHTML.slice(0, 200), location.href]),
    );
    await p.goBack();
    await nap(500);
    ok(
      'and back is the same page of the same tab',
      (await at(p, 'album')) === 3 && /Missing/.test(await p.textContent('#album .halves [aria-selected=true]')),
    );
    await p.js(`ui.home(0)`);
    await nap(500);
    await p.js(`ui.go('album')`);
    await nap(400);
    ok('home starts afresh', /Mine/.test(await p.textContent('#album .halves [aria-selected=true]')));
    await p.js(`ui.go('settings')`);
    await nap(400);
    await p.focus('#settings [role=tab]');
    await p.keyboard.press('ArrowRight');
    await nap(300);
    ok('arrow keys change the tab', /Board/.test(await p.textContent('#settings [aria-selected=true]')));
    await p.js(`ui.go('news')`);
    await nap(400);
    const a = await p.textContent('#news .slab b');
    await p.click('#news .acts button:last-child');
    await nap(300);
    ok('news turns to an older one', (await p.textContent('#news .slab b')) !== a);
    await p.js(`ui.go('pictures')`);
    await nap(400);
    ok('all pictures at once', (await p.locator('#pictures .pics>*').count()) === 23);
    await p.js(`ui.go('album',0,true)`);
    await nap(500);
    await p.setViewportSize({ width: 844, height: 390 });
    await nap(700);
    ok(
      'turned on its side: still whole',
      await p.evaluate(() => {
        const e = document.querySelector('#album .pg-leaf:not([inert]) .pg-grid>:last-child').getBoundingClientRect();
        return e.bottom < innerHeight && e.right <= innerWidth;
      }),
    );
    ok('no errors', !p.errs.length, p.errs.join(' | '));
    await p.context().close();
  }
  {
    const p = await open(390, 844),
      c = await p.context().newCDPSession(p);
    await full(p);
    await nap(300);
    for (const k of [0, 1]) {
      const r = await p.js(
        `ui.go('album', -2); await nap(400); qa('#album [data-k]')[${k}].click(); await nap(500); const seen = []; for (let i = 0; i < 99; i++) { seen.push(...[...leaf().querySelectorAll('.pg-grid [data-id]')].map(e => e.dataset.id)); const b = q('#album .acts .ar:last-child'); if (!b || b.getAttribute('aria-disabled') === 'true') break; b.click(); await nap(5); } return { n: seen.length, once: new Set(seen).size, mine: cards.newest.map(item).filter(t => t && !t.outfit).length }`,
      );
      ok(
        `${['All', 'Rarest'][k]}: every card that is mine, once`,
        r.mine > 16 && r.n === r.mine && r.once === r.n,
        JSON.stringify(r),
      );
    }
    await p.js(`ui.go('album', -2)`);
    await nap(500);
    const box = await p.js(
      `const e = q('#album .pg-leaf:nth-child(2) .pg-grid > *').getBoundingClientRect(), last = Math.max(...[...leaf().querySelectorAll('.pg-grid > *')].map(e => e.getBoundingClientRect().right)); return [e.left, last, 2, q('#album .pg').getBoundingClientRect().right]`,
    );
    ok('All: the next page looks in at the edge', box[0] > box[1] && box[3] - box[0] > 12 && box[2] > 1, box);
    await nap(2000);
    await p.mouse.click(box[3] - 6, 300);
    await nap(600);
    ok('and a tap on it turns the page', (await at(p, 'album')) === 2, await at(p, 'album'));
    await p.js(`ui.go('album', -2)`);
    await nap(500);
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 330, y: 420 }] });
    for (let i = 1; i < 9; i++) {
      await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 330 - 32 * i, y: 420 }] });
      await nap(12);
    }
    await nap(60);
    const held = await p.js(`return q('#album .pg-strip').scrollLeft`);
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await nap(700);
    ok('All: the cards hang on the finger', held > 150 && held < 300, held);
    ok('All: a swipe turns the page', (await at(p, 'album')) === 2, await at(p, 'album'));
    await p.click('#album .pg-leaf:not([inert]) .pg-grid [data-id]');
    await nap(500);
    await p.goBack();
    await nap(600);
    ok(
      'All: back from a card is the same page',
      (await at(p, 'album')) === 2 && /true/.test(await p.getAttribute('#album [data-k=new]', 'aria-pressed')),
      await at(p, 'album'),
    );
    await p.context().close();
  }
  {
    const p = await open(390, 844);
    const r = await p.js(
      `Object.assign(E.S.packs, { seed: '00000000000000aa', keys: '', free: 12, log: 'J4J4' }); E.saveNow(); ui.go('inside', 8); await nap(500); const n = q('#inside .pg-strip').children.length; for (let i = 1; i < n; i++) { ui.cur.move(1); await nap(500); } const own = LIST.filter(t => t.pack === 8 && !t.outfit), family = LIST.filter(kin), l = [...own, ...family], miss = l.filter(t => !cards.own(t.id)), have = l => l.filter(t => cards.own(t.id)).length; const g = q('#inside .gray'); g?.click(); await nap(300); return { mine: l.length - miss.length, ticks: qa('#inside .kard u').length, gray: qa('#inside .gray').map(e => e.dataset.id).sort().join(), miss: miss.map(t => t.id).sort().join(), stays: ui.cur.id, says: q('#inside').innerText.includes('You have ' + have(own) + ' of ' + own.length + ', and ' + have(family) + ' of the ' + family.length + ' family cards') }`,
    ); // some of a pack is found
    ok(
      'a pack with some found: every missing card is gray, and a tap on it opens nothing',
      r.mine > 3 && r.ticks === r.mine && r.gray && r.gray === r.miss && r.stays === 'inside' && r.says,
      JSON.stringify(r),
    );
    await p.context().close();
  }
  {
    const p = await open(390, 844);
    await p.js(`ui.go('packs',7)`);
    await nap(1500);
    await p.touchscreen.tap(195, 400);
    await nap(700); // inside a pack
    const r = await p.js(
      `const g = q('#inside .pg-strip'), n = g.children.length, seen = [], K = Object.fromEntries(LIST.map(t => [t.id, t.rung])); for (let i = 0; i < n; i++) { seen.push(...[...g.children[i].querySelectorAll('.kard')].map(e => e.dataset.id ? K[e.dataset.id] : 'shut')); if (i < n - 1) { ui.cur.move(1); await nap(500); } } const e = Math.max(...[...g.children[n - 1].querySelectorAll('.kard')].map(e => e.getBoundingClientRect().right)); return { seen, all: LIST.filter(t => (t.pack === 7 || kin(t)) && !t.outfit).length, right: e, text: g.innerHTML.includes('l9_storm') }`,
    );
    ok('a tap on a pack looks inside: every card, once', r.seen.length === r.all, JSON.stringify(r));
    ok(
      'the least rare first, the rarest last',
      r.seen.every((k, i) => !i || k >= r.seen[i - 1]) && r.seen.at(-1) > 1 && r.text,
      r.seen.join(),
    );
    ok('the last page is whole', r.right <= 382, r.right);
    await p.click('#inside .corner');
    await nap(500);
    ok('and back is the pack', (await p.js(`return ui.cur.id`)) === 'packs');
    const names = await p.js(
      `const l = []; for (const k of [7, ALBUM.at(-1)]) { ui.go('album', k, true); await nap(500); l.push(...qa('#album .place').map(e => [item(e.dataset.id).name, e.innerText])); } return l`,
    );
    ok(
      'Missing says every name, also the family’s',
      names.length > 6 && names.every(([name, says]) => says.includes(name)),
      JSON.stringify(names),
    );
    ok('no errors', !p.errs.length, p.errs.join(' | '));
    await p.context().close();
  }
  {
    const p = await open(390, 844, { reducedMotion: 'reduce' });
    await p.js(`ui.go('album',0,true)`);
    await nap(300);
    ok(
      'less motion: a page turns without sliding',
      await p.js(
        `q('#album .acts .ar:last-child').click(); await nap(30); return !document.getAnimations().some(a=>a.playState==='running'&&q('#album').contains(a.effect.target))`,
      ),
    );
    await p.context().close();
  }
  await br.close();
  web.close();
  end();
})();
