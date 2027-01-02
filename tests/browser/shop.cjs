// Packs, treats, stars, the odds, opening, what was in it, the album, one card, the wardrobe.
// node tests/browser/shop.cjs              Chrome: every screen at every size, then what the screens do, then how fast they are on a slow phone
// ENGINE=webkit xvfb-run -a -s "-screen 0 1500x1100x24" node tests/browser/shop.cjs    the engine Safari uses, for layout and a whole opening
// PART=look, flow or speed runs one part. ONLY=album,one, SIZE=320x568x2 (x2: text twice as large). SHOTS=folder keeps pictures.
// ONLY=best PART=flow opens every pack with every kind of best card, which takes seven minutes, so it only runs when asked for.
// GAME=folder tests another copy of the game. OVER=folder is looked in first, for files that are newer there.
const http = require('http'),
  fs = require('fs'),
  path = require('path'),
  paths = require('../paths.cjs'),
  { launch } = require('../lib/browser.cjs'),
  { packRules } = require('../lib/pack-rules.cjs'),
  { picture } = require('../lib/pictures.cjs'),
  { report } = require('../lib/report.cjs'),
  { TYPES } = require('../lib/serve.cjs'),
  { nap } = require('../lib/wait.cjs'),
  { startWebKit } = require('../lib/webkit.cjs');
const GAME = path.resolve(process.env.GAME || paths.GAME),
  OVER = process.env.OVER,
  WEB = process.env.ENGINE === 'webkit',
  { ONLY, PART, SIZE } = process.env,
  { ok, end } = report(WEB ? 'shop in WebKit' : 'shop', { quiet: true });
const CSP = `default-src 'none'; script-src 'self'${WEB ? " 'unsafe-eval'" : ''}; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src blob:; font-src 'self'; connect-src 'self'; frame-src 'self'; frame-ancestors 'self'`; // as strict as the real one; the WebKit driver needs eval
/** Where the pictures are (game/art.js), for the parts that take some of them away. */
const PLACES = {
  opening: /^screens\/packs\/opening\/index/,
  packArt: /^screens\/packs\/opening\/a\//,
  large: /^art\/(cards\/large|outfits)\//,
  printed: /^art\/cards\/(large|medium)\//,
  slowCards: /\/art\/cards\/(large|medium)\//,
  slow: /\/screens\/packs\/opening\/a\/|\/art\/cards\/large\//,
};
/** A pattern that hits no file takes nothing away, and its test would pass without having tested anything. */
const everyFile = fs.readdirSync(GAME, { recursive: true }).map(file => file.split(path.sep).join('/'));
for (const [name, place] of Object.entries(PLACES))
  if (!everyFile.some(file => place.test(file) || place.test('/' + file)))
    throw Error(`PLACES.${name} in tests/browser/shop.cjs hits no file any more`);
let lose = null; // a pattern of files the server doesn't have for now
const server = http.createServer((q, r) => {
  const f = q.url === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0].slice(1));
  if (f === 'frame') {
    r.writeHead(200, { 'content-type': 'text/html' });
    return r.end('<body style="margin:0">');
  }
  if (!lose?.test(f))
    for (const d of [OVER, GAME].filter(Boolean)) {
      const p = path.join(d, f);
      if (p.startsWith(d) && fs.existsSync(p) && fs.statSync(p).isFile()) {
        r.writeHead(200, {
          'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream',
          'content-security-policy': CSP,
          'cache-control': 'max-age=600',
        });
        return r.end(fs.readFileSync(p));
      }
    }
  r.writeHead(404);
  r.end();
});

const SAVE = {
  seen: '99.0.0',
  age: { ok: true, under: 0 },
  join: { lvl: true, rare: 0, day: '' },
  lvl: 140,
  stars: Object.fromEntries(Array.from({ length: 140 }, (_, i) => [i, 3])),
  set: { sound: false },
};
/** rich: treats for everything, on a fixed day. all: owns every card and outfit. pack(p, test): a seed whose first pack of that kind passes the test. */
const PRE = `const nap=ms=>new Promise(r=>setTimeout(r,ms)), q=s=>document.querySelector(s), qa=s=>[...document.querySelectorAll(s)], ui=await import(MODULES.ui),{E}=await import(MODULES.engine),{cards}=await import(MODULES.collection),{LIST,PRIZES,SHELF,pieceById: item,isFamily: kin}=await import(MODULES.data),K=await (${packRules})(MODULES); await Promise.all(['/screens/packs/pack-shop.js','/screens/album/album.js','/screens/wardrobe/wardrobe.js'].map(f=>import(f)));
  const rich=(seed='00000000000000aa',log='')=>{Object.assign(E.S.jar,{on:true,was:99999,days:{}});Object.assign(E.S.packs,{seed,keys:'',free:0,log});};
  const some=(seed='00000000000000aa')=>{let log='';for(let i=0;i<14;i++)log+='aedgfcaeg'[i%9];rich(seed,log)};
  const all=()=>{const C={list:LIST,seed:'00000000000000aa',from:-1,keys:'',most:1e9,free:0},b=K.collection({...C,log:''});let log='';const do_=s=>{const r=K.step(b,C,s);if(r)log+=s;return r};for(let i=0;i<900;i++)do_('abcdefg'[i%7]);for(let i=0;i<4000&&LIST.some(t=>!b.own[t.id]);i++){for(const t of LIST)if(!b.own[t.id])do_(K.makingStep(LIST,t))||do_(K.starStep(LIST,t));do_('e')}rich(C.seed,log);E.S.jar.was=9999999;return LIST.filter(t=>!b.own[t.id]).map(t=>t.id)};
  const pack=(p,test)=>{for(let i=0;i<40000;i++){const seed=(i+1).toString(16).padStart(16,'0'),C={list:LIST,seed,from:-1,keys:'',most:999,free:0},r=K.step(K.collection({...C,log:''}),C,K.openStep(K.PACKS[p].id));if(r&&test(r.got.map(g=>g.item))){rich(seed);return r.got.map(g=>g.item.id)}}throw Error('no such pack '+p)};`;
const S = (setup, view) => `${setup};${view}`,
  SCREENS = {
    grid: S('some()', `ui.go('packs')`),
    gridfree: S('rich();E.S.jar.was=7;E.S.packs.free=10', `ui.go('packs')`),
    packs: S('some()', `ui.go('packs',0)`),
    packs4: S('some()', `ui.go('packs',3)`),
    packsnew: S('', `ui.go('packs',8)`),
    inside: S('some()', `ui.go('inside',7)`),
    odds: S('some()', `ui.go('packs',0);await nap(200);qa('#packs .acts button')[2].click()`),
    odds4: S('some()', `ui.go('packs',7);await nap(200);qa('#packs .acts button')[2].click()`),
    treats: S('some()', `ui.go('treats')`),
    stars: S('some()', `ui.go('stars')`),
    starsnew: S('', `ui.go('stars')`),
    starsall: S('all()', `ui.go('stars')`),
    wishes: S('some()', `ui.go('wishes',0)`),
    wishsuits: S('some()', `ui.go('wishes',8)`),
    family: S('some()', `ui.go('album',9)`),
    familygaps: S('some()', `ui.go('album',9,true)`),
    onekin: S('rich()', `ui.go('one','lizzy')`),
    album: S('some()', `ui.go('album')`),
    albumend: S('some()', `ui.go('album',6)`),
    albumpacks: S('some()', `ui.go('album',-3)`),
    albumrare: S('all()', `ui.go('album');q('#album [data-k=rare]').click()`),
    albumgaps: S('some()', `ui.go('album',-1,true)`),
    albumgap: S('some()', `ui.go('album',6,true)`),
    albumnew: S('', `ui.go('album')`),
    onecut: S('all()', `ui.go('one',LIST.find(t=>t.kind===3).id)`),
    onedeep: S('all()', `ui.go('one',LIST.find(t=>t.art==='d').id)`),
    onemovie: S('all()', `ui.go('one',LIST.find(t=>t.rung===6&&t.pack===0).id)`),
    onespecial: S('all()', `ui.go('one',LIST.findLast(t=>t.rung===5&&t.pack===7).id)`),
    onemega: S('all()', `ui.go('one',LIST.find(t=>t.kind===9).id)`),
    onebaby: S('all()', `ui.go('one',LIST.find(t=>t.kind===6).id)`),
    onelong: S('all()', `ui.go('one',LIST.filter(t=>!t.outfit).sort((a,b)=>b.name.length-a.name.length)[0].id)`),
    onehid: S('', `ui.go('one',LIST.find(t=>t.kind===6).id)`),
    onemake: S('rich()', `ui.go('one',LIST.find(t=>t.kind===4).id)`),
    ...Object.fromEntries(
      [10, 11, 12, 13, 14, 15].map(k => ['suit' + k, S('all()', `ui.go('one',LIST.find(t=>t.kind===${k}).id)`)]),
    ),
    suitnew: S('', `ui.go('one',LIST.find(t=>t.kind===15).id)`),
    suitlong: S('all()', `ui.go('one',LIST.filter(t=>t.outfit).sort((a,b)=>b.name.length-a.name.length)[0].id)`),
    haulsuit: S('pack(3,g=>g.some(t=>t.kind===15))', `HAUL(3)`),
    haul: S('pack(0,g=>g.some(t=>t.outfit)&&g.some(t=>t.kind===4))', `HAUL(0)`),
    haulbig: S('pack(3,g=>g.some(t=>t.kind===8))', `HAUL(3)`),
    haulgold: S('pack(0,g=>g.every(t=>t.rung>2))', `HAUL(0)`),
    hauldup: S('some()', `HAUL(0)`),
    suits: S('some()', `ui.go('wardrobe')`),
    suitsnew: S('', `ui.go('wardrobe')`),
    wardrobe: S('all()', `ui.go('wardrobe',LIST.filter(t=>t.outfit).sort((a,b)=>b.name.length-a.name.length)[0].id)`),
    wardrobenew: S('', `ui.go('wardrobe',LIST.find(t=>t.kind===15).id)`),
    wearing: S(
      'all()',
      `ui.go('wardrobe',LIST.find(t=>t.kind===14).id);await nap(300);q('#wardrobe .acts button').click();await nap(500)`,
    ),
  };
const HAUL = `const HAUL=async p=>{ui.go('packs',p);await nap(100);q('#packs .acts button').click();await nap(50);if(ui.cur.id==='open')ui.goBack?ui.goBack():history.back();for(let i=0;i<60&&ui.cur.id!=='haul';i++)await nap(50)};`;
/** Whatever is cut off, too small, outside the screen or under something else. A long name printed on a card may be a little smaller: the title says it again. Runs in the page. */
const LOOK = `await Promise.race([nap(3000),Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations<9).map(a=>a.finished.catch(()=>{})))]);const out=[],W=innerWidth,H=innerHeight,sh=q('#sheet:not([hidden])'),R=sh||ui.cur,V=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.visibility!=='hidden'&&!e.closest('[hidden],.vh')},name=e=>(e.id||e.className||e.tagName)+' "'+(e.textContent||e.ariaLabel||'').trim().slice(0,24)+'"',
  scroller=e=>{for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){const o=getComputedStyle(p);if(/auto|scroll/.test(o.overflowY)&&p.scrollHeight>p.clientHeight+1||/auto|scroll/.test(o.overflowX)&&p.scrollWidth>p.clientWidth+1)return p}return null};
  if(document.documentElement.scrollWidth>W)out.push('page wider');
  for(const e of R.querySelectorAll('button')){if(!V(e)||e.closest('[inert]'))continue;/* the next page only looks in at the edge */const r=e.getBoundingClientRect(),k=Math.max(1,1/(+getComputedStyle(e).scale||1));if(r.width<43.5||r.height<43.5)out.push('small '+name(e)+' '+Math.round(r.width)+'x'+Math.round(r.height));if(!scroller(e)&&(r.left<-3||r.right>W+3||r.top<-3||r.bottom>H+3))out.push('outside '+name(e)+' '+[r.left,r.right,r.top,r.bottom].map(Math.round));}
  for(const e of R.querySelectorAll('.slab b,.slab i,.pick h2,.pick h2 small,.pick b,.pick>button>small,.pick .art em,.acts button,.line small,.set small,.tag,.purse,h2,h3,h2 small,th,td,.sheet p,p,.new,.kard:not(.sm) .band>span:first-child')){if(!V(e)||e.closest('.haul')&&e.matches('.band *'))continue;const c=getComputedStyle(e);if(parseFloat(c.fontSize)<(e.matches('.band *')?13:14.9))out.push('tiny text '+name(e)+' '+c.fontSize);if(e.scrollWidth>e.clientWidth*(e.matches('.slab b')?1.03:1)+1&&c.display!=='inline'&&c.textOverflow!=='ellipsis'&&!e.classList.contains('fit'))out.push('wide '+name(e)+' '+e.scrollWidth+'>'+e.clientWidth);}
  if(!sh){const slab=R.querySelector(':scope>.slab'),a=R.querySelector('.acts'),i=slab?.querySelector('i');if(i&&V(i)&&i.textContent&&!ui.land.matches){const b=i.getBoundingClientRect().bottom,t=a?a.getBoundingClientRect().top:H;if(b>t+1)out.push('note under buttons '+Math.round(b-t))}
    for(const k of R.querySelectorAll('.deal .kard,.haul .kard')){if(scroller(k))continue;const r=k.getBoundingClientRect(),s=slab.getBoundingClientRect(),x=Math.min(r.right,s.right)-Math.max(r.left,s.left),y=Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top);if(x>8&&y>8)out.push('card under the words '+Math.round(x)+'x'+Math.round(y));if(r.width<44||r.top<-6||r.left<-6||r.right>W+6)out.push('card outside or tiny '+[r.left,r.right,r.top,r.width].map(Math.round))}}
  for(const e of R.querySelectorAll('.fit')){if(!V(e)||scroller(e)&&!e.closest('.list'))continue;const r=e.firstElementChild.getBoundingClientRect();if(getComputedStyle(e.firstElementChild).visibility!=='hidden'&&(r.left<-14||r.right>W+14))out.push('word outside '+name(e))}
  for(const i of R.querySelectorAll('img'))if(i.complete&&!i.naturalWidth&&i.getAttribute('src'))out.push('no picture '+i.getAttribute('src'));
  return [...new Set(out)];`;
const SIZES = [
  [280, 653],
  [320, 568],
  [375, 667],
  [402, 874],
  [844, 390],
  [768, 1024],
  [1440, 900],
  [280, 653, 2],
  [320, 568, 2],
  [402, 874, 2],
  [844, 390, 2],
];
const pick = o => Object.entries(o).filter(([k]) => (!ONLY && k !== 'best') || (ONLY && ONLY.split(',').includes(k))),
  sizes = () => SIZES.filter(([w, h, t]) => !SIZE || SIZE.split(',').includes(`${w}x${h}${t ? 'x' + t : ''}`));

async function chrome(at) {
  const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    b = await launch({ bundled: true, args: GL });
  const open = async ({ W = 402, H = 874, tx, calm, from = b, save = SAVE } = {}) => {
    const c = await from.newContext({
        viewport: { width: W, height: H },
        hasTouch: true,
        reducedMotion: calm ? 'reduce' : 'no-preference',
      }),
      p = await c.newPage();
    p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => {
      if (m.type() === 'error' && !/404/.test(m.text())) p.errs.push(m.text());
    });
    await p.addInitScript(
      ([s]) => {
        if (!sessionStorage.x && window === top) {
          sessionStorage.x = 1;
          localStorage.setItem('pepperdoku1', s);
        }
      },
      [JSON.stringify(save)],
    );
    await p.goto(at);
    await p.waitForFunction(() => document.querySelector('#pager .poster .slab b')?.textContent, null, {
      timeout: 8000,
    });
    if (tx) {
      await p.evaluate(tx => {
        document.documentElement.style.fontSize = 16 * tx + 'px';
        dispatchEvent(new Event('resize'));
      }, tx);
      await p.waitForFunction(() => document.querySelector('#app').classList.contains('huge'), null, { timeout: 3000 });
    }
    p.js = t => p.evaluate(`(async()=>{${PRE}${HAUL}${t}})()`);
    return p;
  };
  if (!PART || PART === 'look') {
    const jobs = sizes().flatMap(z => pick(SCREENS).map(s => [z, s]));
    const worker = async () => {
      for (let j; (j = jobs.shift());) {
        const [[w, h, tx], [n, code]] = j,
          name = `${w}x${h}${tx ? 'x' + tx : ''}-${n}`;
        try {
          const p = await open({ W: w, H: h, tx });
          await p.js(code);
          await p.waitForTimeout(/^haul/.test(n) ? 1700 : 650);
          let bad = await p.js(LOOK);
          if (bad.length) {
            // a card may still be flying in on a busy computer: what is really wrong is still wrong a second later
            await p.waitForTimeout(1200);
            bad = await p.js(LOOK);
          }
          await picture(p, name);
          ok(name, !bad.length && !p.errs.length, bad.concat(p.errs).slice(0, 4).join(' | '));
          await p.context().close();
        } catch (e) {
          ok(name, false, e.message.split('\n')[0]);
        }
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  }
  if (!PART || PART === 'flow')
    for (const [n, f] of pick(flows(open)))
      try {
        lose = null;
        await f(n);
      } catch (e) {
        ok(n, false, e.message.split('\n').slice(0, 12).join(' '));
      }
  lose = null;
  if (!PART || PART === 'speed') await speed(open).catch(e => ok('speed', false, e.message.split('\n')[0]));
  await b.close();
}
const cur = p => p.evaluate(async () => (await import(MODULES.ui)).cur.id),
  frame = p => p.frames().find(f => f.url().includes('opening/') || /open(ing)?\//.test(f.url())),
  until = async (p, id, ms = 6000) => {
    for (const t = Date.now(); (await cur(p)) !== id;) {
      if (Date.now() - t > ms) throw new Error(`never got to ${id}`);
      await nap(20);
    }
  };
/** Presses the first button in the frame until the five cards are there. */
async function play(p, most = 60) {
  for (let i = 0; i < most && (await cur(p)) === 'open'; i++) {
    await frame(p)
      ?.evaluate(() => document.querySelector('#bar button')?.click())
      .catch(() => {});
    await nap(500);
  }
}
const five = `const l=E.S.packs.log.length,h=qa('#haul .kard');return{n:h.length,log:E.S.packs.log,names:h.map(e=>e.getAttribute('aria-label'))}`;

/** Opens a pack whose Pepper sleeps behind it, with its film and without. openIt(page, { reaches, name }): what the fingers do until the pack is gone */
async function wakesHer(open, number, packName, itsFilm, openIt) {
  for (const hasFilm of [true, false]) {
    lose = hasFilm ? null : itsFilm;
    const p = await open(),
      want = await p.js(`const l=pack(${number},g=>g.every(t=>t.rung<2));ui.go('packs',${number});return l`),
      name = hasFilm ? packName : `${packName} without its film`,
      state = async () =>
        (await frame(p)
          ?.evaluate(async () => {
            const { opening } = await import(new URL('opening-state.js', location.href));
            const { phase, strikes = 0, charge = 0, time } = opening;
            return { phase, strikes, charge, time };
          })
          .catch(() => null)) || {},
      reaches = async test => {
        for (const start = Date.now(); Date.now() - start < 20000; await nap(50)) if (test(await state())) return true;
        return false;
      };
    await nap(2500);
    await p.click('#packs .acts button');
    await reaches(({ phase, time }) => phase === 'pack' && time > 0.6);
    await openIt(p, { reaches, name });
    if (hasFilm) {
      ok(`${name}: she wakes up`, await reaches(({ phase }) => phase === 'wake'));
      await nap(600);
      await p.touchscreen.tap(201, 400);
    }
    ok(`${name}: the cards come`, await reaches(({ phase }) => phase === 'deck'));
    await play(p);
    ok(`${name}: five cards`, (await p.js(five)).n === want.length && !p.errs.length, p.errs.join());
    await p.context().close();
  }
  lose = null;
}

const flows = open => ({
  async opening() {
    // the frame and the pictures come ahead, the tap answers at once, the cards are those that were paid for, and the same frame opens the next pack
    const p = await open(),
      want = await p.js(`const l=pack(0,g=>g.some(t=>t.outfit)&&g.some(t=>t.kind===4));ui.go('packs',0);return l`);
    await p.waitForSelector('#open iframe', { state: 'attached' });
    await nap(3500);
    const seen = await p.js(`return cards.peek(0).map(c=>c.id)`);
    ok('what comes next is known ahead', want.join() === seen.join());
    const t0 = await p.js(`q('#open iframe').mine=1;return cards.treats`);
    await p.click('#packs .acts button');
    await p.click('#packs .acts button', { timeout: 200, force: true }).catch(() => {});
    ok('a tap opens it', (await cur(p)) === 'open');
    ok(
      'two taps open one pack, for 15 treats',
      (await p.js(
        `return E.S.packs.log==='j0'&&cards.treats-K.collection({list:LIST,seed:E.S.packs.seed,log:'j0',from:-1}).back`,
      )) ===
        t0 - 15,
    );
    await play(p);
    const h = await p.js(five);
    ok('ends with five cards', (await cur(p)) === 'haul' && h.n === want.length && h.log === 'j0', JSON.stringify(h));
    const names = await p.js(`return ${JSON.stringify(want)}.map(id=>item(id).name)`);
    ok(
      'they are the five that were dealt',
      names.every((n, i) => h.names[i].startsWith(n)),
      h.names.join(),
    );
    await nap(1500);
    ok('the big button goes on with the game', /^Play/.test(await p.innerText('#haul .acts .go')));
    await p.click('#haul .acts button:has-text("Open another")');
    ok(
      'another one opens from there',
      (await cur(p)) === 'open' && (await p.js(`return !!q('#open iframe').mine&&E.S.packs.log==='j0j0'`)),
    );
    await p.js(`history.back()`);
    await until(p, 'haul').catch(() => {});
    ok('back shows the cards', (await cur(p)) === 'haul');
    await p.js(`ui.home(0)`);
    // without a graphics chip a card that is just being drawn takes over a second, and the frame goes after it
    const isGone = await p.waitForSelector('#open iframe', { state: 'detached', timeout: 5000 }).then(
      () => true,
      () => false,
    );
    ok('the frame is gone when nobody shops', isGone);
    await p.reload();
    await nap(500);
    ok('kept after a reload', (await p.js(`return E.S.packs.log`)) === 'j0j0');
    ok('no errors', !p.errs.length, p.errs.join(' | '));
    await p.context().close();
  },
  async bestlast() {
    // a full art comes after a super rare and waits in the dark, and the torn bag moves while the cards are on their way
    const p = await open({ W: 360, H: 560 });
    await p.route(PLACES.slowCards, async route => {
      await nap(6000);
      await route.continue().catch(() => {});
    });
    const want = await p.js(
      `const l=pack(0,g=>g.at(-1).rung===3&&g.at(-2).rung===2);ui.go('packs',0);return l.map(id=>item(id).name)`,
    );
    await nap(1500);
    await p.click('#packs .acts button');
    let isInTheDark = false;
    const lamps = [];
    for (let i = 0; i < 600 && (await cur(p)) === 'open'; i++) {
      const now = await frame(p)
        ?.evaluate(() => {
          const button = document.querySelector('#bar button');
          button?.click();
          return {
            isWaiting: !button && !document.querySelector('#deck .card'),
            lamp: +document.querySelector('#lamp').style.opacity,
            words: document.body.innerText,
          };
        })
        .catch(() => null);
      if (/found something/i.test(now?.words)) isInTheDark = true;
      if (now?.isWaiting) lamps.push(now.lamp);
      await nap(60);
    }
    ok('the best card waits in the dark', isInTheDark);
    ok('the torn bag goes on beating while the cards are on their way', Math.max(...lamps) > 0.72, lamps.join());
    const { names } = await p.js(five);
    ok('the best card lies last among the five', names.at(-1).startsWith(want.at(-1)), names.join());
    ok('no errors while the cards were late', !p.errs.length, p.errs.join(' | '));
    await p.context().close();
  },
  async every() {
    const { PACKS } = await packRules(paths.files(GAME));
    for (let k = +process.env.FROM || 0; k < PACKS.length; k++) {
      if (!PACKS[k].open) continue;
      const p = await open({ W: 375, H: 667 });
      await p.js(`rich();ui.go('packs',${k})`);
      await nap(2500);
      await p.click('#packs .acts button');
      await play(p);
      const h = await p.js(five);
      ok(`pack ${k} plays to its end`, h.n > 4 && !p.errs.length && (await cur(p)) === 'haul', p.errs.join(' | '));
      await p.context().close();
    }
  },
  async late() {
    // the frame never comes
    lose = PLACES.opening;
    const p = await open();
    await p.js(`rich();ui.go('packs',0)`);
    await nap(800);
    const t = Date.now();
    await p.click('#packs .acts button');
    await until(p, 'haul', 4000);
    ok(
      'without the frame the cards come by themselves',
      Date.now() - t < 3500 && (await p.js(five)).n > 4,
      Date.now() - t + ' ms',
    );
    await p.context().close();
  },
  async missing() {
    for (const [n, re] of [
      ['large pictures', PLACES.large],
      ['the pack and the scenery', PLACES.packArt],
    ]) {
      lose = re;
      const p = await open();
      await p.js(`rich();ui.go('packs',0)`);
      await nap(1500);
      await p.click('#packs .acts button');
      await play(p);
      ok(`opens without ${n}`, (await p.js(five)).n > 4 && (await cur(p)) === 'haul', p.errs.join(' | '));
      await p.context().close();
      lose = null;
    }
  },
  async hung() {
    const p = await open();
    await p.route(PLACES.slow, () => {});
    await p.js(`rich();ui.go('packs',3)`);
    await nap(1500);
    await p.click('#packs .acts button');
    await play(p);
    ok('opens when pictures never answer', (await p.js(five)).n > 4 && (await cur(p)) === 'haul', p.errs.join(' | '));
    await p.context().close();
  },
  async offline() {
    const p = await open();
    await p.js(`rich();ui.go('packs',0)`);
    await nap(4000);
    await p.context().setOffline(true);
    await p.click('#packs .acts button');
    ok('opens offline when it was ready', (await cur(p)) === 'open');
    await play(p);
    ok('five cards offline', (await p.js(five)).n > 4);
    await p.context().close();
  },
  async calm() {
    const p = await open({ calm: true });
    const want = await p.js(`const l=pack(0,g=>g.some(t=>t.kind===4));ui.go('packs',0);return l`);
    await nap(2500);
    await p.click('#packs .acts button');
    await nap(800);
    await picture(p, 'calm');
    await play(p);
    ok('less motion: five cards', (await p.js(five)).n === want.length, p.errs.join());
    await p.context().close();
  },
  async strike() {
    // Cat Gods is not torn: three taps, then she wakes up, and a tap ends the film. Once more without the film, which must not hold anybody up
    await wakesHer(open, 10, 'Cat Gods', /gods-wake/, async (p, { reaches, name }) => {
      for (let strikes = 1; strikes <= 3; strikes++) {
        await p.touchscreen.tap(201, 400);
        ok(`${name}: strike ${strikes} counts`, await reaches(now => now.strikes === strikes));
        await nap(900);
      }
    });
  },
  async launch() {
    // Far From Dinner is held until it flies. Who lets go too early has to begin again
    await wakesHer(open, 11, 'Far From Dinner', /far-wake/, async (p, { reaches, name }) => {
      await p.mouse.move(201, 480);
      await p.mouse.down();
      ok(`${name}: it charges while it is held`, await reaches(now => now.charge > 0.3));
      await p.mouse.up();
      ok(`${name}: and loses that again`, await reaches(now => now.phase === 'pack' && now.charge === 0));
      await p.mouse.down();
      if (await reaches(now => now.charge > 0.75)) await picture(p, 'launch-held');
      ok(`${name}: it flies`, await reaches(now => now.phase === 'burst'));
      await p.mouse.up();
      if (await reaches(now => now.phase !== 'burst' || now.time > 0.55)) await picture(p, 'launch-falls');
    });
  },
  async nogl() {
    const from = await launch({
        bundled: true,
        args: ['--disable-gpu', '--disable-3d-apis', '--disable-software-rasterizer'],
      }),
      p = await open({ from });
    await p.js(`rich();ui.go('packs',0)`);
    await nap(1500);
    const t = Date.now();
    await p.click('#packs .acts button');
    await until(p, 'haul', 4000);
    ok('without WebGL the five cards show', (await p.js(five)).n > 4, Date.now() - t + ' ms');
    await from.close();
  },
  async full() {
    const p = await open();
    await p.js(`rich();E.saveNow();ui.go('packs',0);Storage.prototype.setItem=()=>{throw Error('full')}`);
    await nap(300);
    await p.click('#packs .acts button');
    await nap(300);
    ok(
      'a phone that can’t save spends nothing',
      await p.js(`return cards.treats===99999-0&&!E.S.packs.log&&ui.cur.id==='packs'`),
      await cur(p),
    );
    await p.context().close();
  },
  async odds() {
    // the page shows what packs.js deals: compared with packs dealt for real
    const p = await open(),
      r = await p.js(
        `const out=[];for(const k of SHELF){let N=0;const hit={};for(let i=0;i<9000;i++){const C={list:LIST,seed:'t'+k+'-'+i,from:-1,keys:'',most:999,free:0},b=K.collection({...C,log:''}),x=K.step(b,C,K.openStep(K.PACKS[k].id));if(x.golden)continue;N++;for(const r of new Set(x.got.map(g=>g.item.rung)))hit[r]=(hit[r]||0)+1}const o=[...cards.odds(k),{rung:8,name:'Outfit',chance:1/K.DRESSED}];for(const r of o){const got=(hit[r.rung]||0)/N,e=4.5*Math.sqrt(r.chance*(1-r.chance)/N)+1e-3;if(Math.abs(got-r.chance)>e)out.push([k,r.name,got.toFixed(4),r.chance.toFixed(4)])}if(Object.keys(hit).some(x=>!o.some(r=>r.rung==x)))out.push([k,'a kind that is not listed'])}return out`,
      );
    ok('the odds are what comes out of packs', !r.length, JSON.stringify(r));
    for (const k of [0, 7]) {
      await p.js(`rich();ui.go('packs',${k});await nap(100);qa('#packs .acts button')[2].click();await nap(100)`);
      ok('every kind has a line', await p.js(`return qa('#sheet tr').length===cards.odds(${k}).length`));
      await p.click('#sheet [data-a=ok]');
      await nap(200);
    }
    await p.context().close();
  },
  async best() {
    // every pack with every kind of best card it can have, one frame after another in one page: a finger, a mouse, or the keyboard presses the buttons
    const p = await open({ W: 390, H: 780 }),
      all = await p.js(`return K.PACKS.map((P,k)=>P.open?[...cards.odds(k).map(r=>r.rung).filter(r=>r),8]:[])`);
    let n = 0;
    const mem = () => p.evaluate(() => performance.memory?.usedJSHeapSize / 1e6),
      m = [],
      c = await p.context().newCDPSession(p);
    for (const [k, kinds] of all.entries())
      for (const r of kinds) {
        const want = await p.js(
          `ui.go('packs',${k});try{return pack(${k},g=>g.at(-1).rung===${r}).at(-1)}catch{return ''}`,
        );
        if (!want) continue;
        await p.js(`ui.go('packs',${k})`);
        await nap(900);
        await p.click('#packs .acts button');
        const how = n++ % 3;
        for (let i = 0; i < 80 && (await cur(p)) === 'open'; i++) {
          const f = frame(p),
            b = await f?.$('#bar button').catch(() => null),
            x = await b?.boundingBox().catch(() => null);
          if (x) {
            if (how === 2)
              await f
                .evaluate(() => document.querySelector('#bar button')?.focus())
                .then(() => p.keyboard.press('Enter'))
                .catch(() => {});
            else if (how) await p.mouse.click(x.x + x.width / 2, x.y + x.height / 2);
            else await p.touchscreen.tap(x.x + x.width / 2, x.y + x.height / 2);
          }
          await nap(220);
        }
        const got = await p.js(
          `return qa('#haul .kard').at(-1)?.getAttribute('aria-label')===undefined?'':q('#haul .haul')&&qa('#haul .kard').at(-1).getAttribute('aria-label').startsWith(item(${JSON.stringify(want)}).name+', ')`,
        );
        ok(
          `pack ${k}, best ${r}, by ${['touch', 'mouse', 'keyboard'][how]}`,
          (await cur(p)) === 'haul' && got,
          `${await cur(p)} ${want}`,
        );
        await c.send('HeapProfiler.collectGarbage');
        m.push(Math.round(await mem()));
      }
    console.log(`${n} packs in one page, MB of script memory after each: ${m.join(' ')}`);
    ok('memory stays level', m.at(-1) - m[4] < 15, m.join());
    ok('no errors in any of them', !p.errs.length, [...new Set(p.errs)].join(' | ').slice(0, 400));
    await p.context().close();
  },
  async asleep() {
    const p = await open(),
      c = await p.context().newCDPSession(p);
    await p.js(`pack(3,g=>g.at(-1).kind===15);ui.go('packs',3)`);
    await nap(3000);
    await p.click('#packs .acts button');
    for (let i = 0; i < 60 && (await cur(p)) === 'open'; i++) {
      if (i % 6 === 3) {
        await c.send('Page.setWebLifecycleState', { state: 'frozen' });
        await nap(500);
        await c.send('Page.setWebLifecycleState', { state: 'active' });
      }
      await frame(p)
        ?.evaluate(() => document.querySelector('#bar button')?.click())
        .catch(() => {});
      await nap(400);
    }
    ok(
      'put away and taken out again on the way',
      (await cur(p)) === 'haul' && (await p.js(five)).n > 4 && !p.errs.length,
      p.errs.join(' | '),
    );
    await p.context().close();
  },
  async suits() {
    // cards drawn by the graphics chip: alive one at a time, still when somebody wants less motion, whole without WebGL
    const top = `LIST.find(t=>t.kind===15).id`,
      p = await open();
    await p.js(`pack(3,g=>g.at(-1).kind===15);await HAUL(3)`);
    await p.waitForSelector('#haul .live', { timeout: 15000 });
    ok(
      'the best outfit in the pack comes to life',
      await p.js(`return qa('.live').length===1&&!!q('#haul .kard:last-child .live')`),
    );
    await p.click('#haul .kard:last-child');
    ok('it opens as a card', (await cur(p)) === 'one');
    await p.waitForSelector('#one .kard.on .live', { timeout: 15000 });
    await nap(1500);
    ok('only one is alive', await p.js(`return qa('.live').length===1`));
    ok('it leads back to the pack', await p.js(`history.back();await nap(500);return ui.cur.id==='haul'`));
    await p.js(`ui.go('wardrobe',${top})`);
    await p.waitForSelector('#wardrobe.alive .scene canvas', { timeout: 15000 });
    await nap(350);
    /* the wardrobe came by itself: a tap in its first moment doesn't count (ui.js) */ await p.click('#wardrobe .mini');
    await nap(500);
    ok('from the wardrobe to the card', (await cur(p)) === 'one');
    await p.js(`ui.home(0)`);
    await nap(1700);
    ok(
      'nothing is left moving',
      await p.js(`return !q('.live,.scene canvas')`),
      await p.js(`return qa('.live,.scene canvas').map(e=>e.closest('.scr')?.id).join()`),
    );
    ok('no errors', !p.errs.length, p.errs.join(' | '));
    await p.context().close();
    const s = await open({ calm: true });
    await s.js(`all();ui.go('one',${top})`);
    await s.waitForSelector('#one .kard.on .live', { timeout: 15000 });
    await nap(1800);
    ok(
      'less motion: the card is there and still',
      await s.js(
        `const c=q('#one .kard').card,f=c.render;let n=0;c.render=(...a)=>(n++,f(...a));await nap(400);return n===0`,
      ),
    );
    await s.context().close();
    lose = PLACES.printed;
    const l = await open();
    await l.js(`all();ui.go('one',${top})`);
    await nap(2500);
    ok(
      'without the large pictures the small one stands in',
      await l.js(`return !q('.live')&&q('#one .face').style.backgroundImage.includes('art/cards/small/c_')`),
      await l.js(`return q('#one .kard').outerHTML.slice(0,400)`),
    );
    await l.context().close();
    lose = null;
    const from = await launch({
        bundled: true,
        args: ['--disable-gpu', '--disable-3d-apis', '--disable-software-rasterizer'],
      }),
      g = await open({ from });
    await g.js(`all();ui.go('one',${top})`);
    await nap(1500);
    ok(
      'without WebGL the card is whole',
      await g.js(`return !q('.live')&&q('#one .face').naturalWidth>0`),
      g.errs.join(),
    );
    await g.js(`ui.go('wardrobe',${top})`);
    await nap(1500);
    ok(
      'and so is she in the wardrobe',
      await g.js(`return !q('#wardrobe.alive')&&q('#wardrobe .pep img').naturalWidth>0`),
    );
    await from.close();
  },
  async watch() {
    // a card with a film on the whole of it: its name and foil stay in sight until somebody asks for the film
    const p = await open();
    await p.js(`all();window.FILM=[];ui.go('one','l9_storm')`);
    await p.waitForSelector('#one .kard.on .live', { timeout: 15000 });
    await p.js(`const m=q('#one .kard').card,f=m.film;m.film=(v,a)=>{window.FILM.push([a,v]);f(v,a)}`);
    await p.waitForSelector('#one .filmb', { timeout: 15000 });
    await nap(900);
    ok('no film before a tap', await p.js(`return !window.FILM.length`));
    await p.click('#one .filmb');
    await nap(1200);
    ok('Watch fills the screen', await p.js(`return !!q('dialog[open] video')&&!q('dialog video').paused`));
    await p.mouse.click(180, 300);
    await p.waitForFunction(() => window.FILM.at(-1)[0] === 0, null, { timeout: 15000 });
    ok(
      'then the card is back, and the film stands still',
      await p.js(`return !q('dialog')&&window.FILM.filter(x=>x[1]).at(-1)[1].paused`),
    );
    await p.click('#one .filmb');
    await nap(1200);
    ok('and again', await p.js(`return !!q('dialog[open] video')&&!q('dialog video').paused`));
    const plays = () =>
        p.js(`const v=q('dialog[open] video');return !!v&&!v.paused&&document.querySelectorAll('dialog').length===1`),
      shut = async () => {
        await p.mouse.click(180, 300);
        await p.waitForFunction(() => !document.querySelector('dialog'));
      };
    await p.js(`(function f(){q('dialog')?requestAnimationFrame(f):q('#one .filmb').click()})()`);
    await p.mouse.click(180, 300);
    await nap(2400);
    ok('tapped again at once: it goes on playing', await plays());
    await shut();
    await nap(1300);
    await p.js(`q('#one .filmb').click();q('#one .filmb').click()`);
    await nap(1600);
    ok('tapped twice: one film, and it plays', await plays());
    await shut();
    await nap(1300);
    const isBack = `window.FILM.at(-1)[0]===0&&window.FILM.filter(x=>x[1]).at(-1)[1].paused`;
    await p.waitForFunction(isBack, null, { timeout: 40000 }).catch(() => {}); // without a graphics chip the film fades for many seconds
    ok(
      'and the card is back after all that',
      await p.js(`return ${isBack}`),
      await p.js(`return window.FILM.slice(-6).map(([a,v])=>a+(v?(v.paused?' paused':' plays'):'')).join()`),
    );
    ok('no errors', !p.errs.length, p.errs.join(' | '));
    await p.context().close();
  },
  async old() {
    // everybody's first 32 cards
    const C = await import(paths.file('oldChests')),
      b = C.bookOf({ seed: '00000000000000aa', log: '', from: -1 }),
      book = { seed: '00000000000000aa', from: -1, keys: '', log: '' };
    for (let i = 0; i < 900 && Object.keys({ ...b.own, ...b.shiny }).length < 32; i++) {
      const st = 'xc'[i % 2];
      C.take(b, book, st);
      book.log += st;
    }
    const p = await open({ save: { ...SAVE, cards: { ...book, fav: '', at: 0 } } }),
      ids = Object.keys({ ...b.own, ...b.shiny });
    ok('the old book has them all', ids.length === 32, ids.length);
    const bad = await p.js(
      `const seen=new Set;for(const k of [...SHELF,9]){ui.go('album',k);for(let n=0;n<20;n++){qa('#album .kard').forEach(e=>seen.add(e.dataset.id));const b=q('#album .acts .ar:last-child');if(!b||b.getAttribute('aria-disabled'))break;b.click()}}return ${JSON.stringify(ids)}.filter(i=>!cards.own(i)||!seen.has(i))`,
    );
    ok('and each one is in the album', !bad.length, bad.join());
    await p.js(`ui.go('one','${ids[0]}')`);
    await nap(700);
    ok('and opens', await p.js(`return q('#one .kard.big .face').naturalWidth>0`));
    await p.context().close();
  },
  async wait() {
    const p = await open();
    await p.js(`rich('','');E.S.packs.keys='';ui.go('packs',0)`);
    await nap(200);
    const b = () => p.js(`return [cards.why(0),q('#packs .acts button').textContent]`);
    const a = await b();
    if (a[0] !== 'wait') ok('waits for seeds', false, a.join());
    else {
      ok('no seeds yet: it says that they are coming', /Fetching/.test(a[1]), a.join());
      await p.context().setOffline(true);
      await nap(200);
      ok('offline: it says what helps', /online/.test((await b())[1]), (await b()).join());
      await p.click('#packs .acts button', { force: true });
      await nap(100);
      ok('and nothing is spent', (await cur(p)) === 'packs' && (await p.js(`return !E.S.packs.log`)));
    }
    await p.context().close();
  },
  async making() {
    // stars take any missing piece: from the card's own page, and from the list
    const p = await open();
    await p.js(
      `rich('00000000000000aa','j1'.repeat(60));const t=LIST.find(t=>t.rung===4&&!cards.own(t.id));window.ID=t.id;ui.go('one',t.id)`,
    );
    await nap(400);
    const [s, t] = await p.js(`return [cards.stars,cards.treats]`),
      cost = await p.js(`return cards.wish(ID)`);
    ok('a legendary costs 40 stars', cost === 40 && s === 60, [cost, s].join());
    await p.click('#one .acts button');
    await nap(400);
    await p.click('#sheet [data-a=y]');
    await nap(500);
    ok(
      'a card for stars, and no treats',
      (await p.js(`return [cards.own(ID),cards.stars,cards.treats]`)).join() === [1, s - 40, t].join(),
    );
    ok('and is there', await p.js(`return ui.cur.id==='one'&&!!q('#one .kard.big')`));
    await p.click('#one .acts button:nth-child(2)');
    ok('on the shelf', await p.js(`return cards.fav().join()===ID`));
    await p.js(`ui.go('stars')`);
    await nap(500);
    ok('one row for each kind', await p.js(`return qa('#stars [data-r]').length===9`));
    await p.click('#stars [data-r="0"]');
    await nap(500);
    ok(
      'the list of what is missing',
      (await cur(p)) === 'wishes' &&
        (await p.js(
          `return qa('#wishes .pg-leaf:not([inert]) [data-id],#wishes .pg>.pg-grid [data-id]').every(e=>!cards.own(e.dataset.id)&&item(e.dataset.id).rung===0)`,
        )),
    );
    const have = await p.js(`return cards.stars`);
    await p.click('#wishes [data-id]');
    await nap(300);
    await p.click('#sheet [data-a=y]');
    await nap(600);
    ok('and one from there', (await cur(p)) === 'one' && (await p.js(`return cards.stars`)) === have - 5);
    await p.js(`ui.goBack()`);
    await nap(500);
    ok('back leads to the list', (await cur(p)) === 'wishes', await cur(p));
    await p.js(`rich('00000000000000aa','j1'.repeat(80));ui.go('wishes',8)`);
    await nap(500);
    await p.click('#wishes [data-id]');
    await nap(300);
    await p.click('#sheet [data-a=y]');
    await nap(600);
    ok(
      'an outfit for stars',
      (await cur(p)) === 'wardrobe' && (await p.js(`return cards.stars`)) === 50,
      await p.js(`return cards.stars`),
    );
    await nap(400);
    await p.click('#wardrobe .acts button');
    await nap(400);
    ok('she wears it', await p.js(`return cards.wear!=='none'&&item(cards.wear).ink===cards.ink`));
    await p.context().close();
  },
  async secrets() {
    const p = await open();
    const bad = await p.js(
      `rich();const seen=new Set;let h='';for(const k of [...SHELF,9]){ui.go('album',k,true);for(let n=0;n<30;n++){h+=q('#album').innerHTML;qa('#album .place').forEach(e=>seen.add(e.dataset.id));const b=q('#album .acts .ar:last-child');if(!b||b.getAttribute('aria-disabled'))break;b.click()}}window.H=h;return LIST.filter(t=>!t.outfit&&!seen.has(t.id)).map(t=>t.name)`,
    );
    ok('every missing card has its place, the family too', !bad.length, bad.join());
    ok('nobody is told about things that can’t be won yet', await p.js(`return !PRIZES.some(t=>H.includes(t.name))`));
    const left = await p.js(`return all()`);
    ok('everything in packs can be had', !left.length, left.join());
    ok('nothing earned is in a pack', await p.js(`return !LIST.some(t=>PRIZES.includes(t))`));
    await p.context().close();
  },
  async heard() {
    // the films of Nine Lives have sound: once, and only when the player has sound on
    for (const sound of [true, false]) {
      const p = await open(),
        asked = [];
      p.on('request', r => /\/l9_\w+\.mp3/.test(r.url()) && asked.push(r.url()));
      await p.evaluate(() => {
        window.runs = [];
        const A = AudioBufferSourceNode.prototype,
          a = A.start,
          b = A.stop;
        A.start = function (...x) {
          if (this.buffer?.duration > 9) {
            this.long = 1;
            runs.push('on');
          }
          return a.apply(this, x);
        };
        A.stop = function (...x) {
          if (this.long) runs.push('off');
          return b.apply(this, x);
        };
      });
      await p.js(`all();E.S.set.sound=${sound};E.S.set.music=false;E.emit('set','sound')`);
      await p.mouse.click(180, 300);
      await nap(1500);
      await p.js(`ui.go('one','l9_storm')`);
      await p.waitForSelector('#one .filmb', { timeout: 15000 });
      await nap(900);
      if (await p.evaluate(() => runs.length)) ok('silent until Watch is tapped', false);
      await p.click('#one .filmb');
      for (let i = 0; i < 60 && sound && !(await p.evaluate(() => runs.length)); i++) await nap(100);
      if (!sound) await nap(2500);
      await p.js(`ui.home()`);
      await nap(600);
      const r = await p.evaluate(() => runs.join());
      ok(
        sound ? 'a film is heard, and stops when its card is left' : 'with sound off nothing is heard or loaded',
        sound ? r === 'on,off' && asked.length === 1 : !r && !asked.length,
        r + ' ' + asked.length,
      );
      await p.context().close();
    }
  },
  async film() {
    // the film behind "Next" is here before the tap, and never more than two of them
    const p = await open(),
      id = await p.js(
        `all();const l=LIST.filter(t=>!t.outfit),i=l.findIndex((t,i)=>i&&t.art==='v'&&l[i-1].art!=='v'),j=i>0?i:l.findIndex((t,i)=>i&&t.art==='v');window.asked=[];window.ran=0;const v=HTMLMediaElement.prototype,pl=v.play;v.play=function(){ran++;return pl.call(this)};const f=fetch;window.fetch=(u,o)=>{if(/mp4/.test(u))asked.push(u);return f(u,o)};ui.go('one',l[j-1].id);return l[j].id`,
      );
    await nap(4000);
    ok(
      'the film of the next card comes ahead',
      await p.js(`return asked.includes('art/cards/large/${id}.mp4')`),
      await p.js(`return asked.join()`),
    );
    await p.js(
      `const n=asked.length;qa('#one .acts button').find(b=>b.textContent.trim()==='Next').click();window.n=n;return n`,
    );
    await p.waitForFunction(() => window.ran > 0, null, { timeout: 15000 });
    ok('and is not fetched again', await p.js(`return asked.filter(u=>u==='art/cards/large/${id}.mp4').length===1`));
    ok('nothing went wrong on the way', !p.errs.length, p.errs.join());
    await p.context().close();
  },
  async news() {
    // "New" stays until the card was open, and Next goes through what the card was opened from
    const p = await open(),
      tags = () => p.js(`return qa('#album .kard>strong').length`),
      title = () => p.js(`return q('#one .slab b').textContent`),
      /** A card's own page is open. Says where it got stuck instead of clicking on a page that isn't there. */
      isOpen = async from => {
        const there = await p
          .waitForFunction(() => document.querySelector('#one:not([hidden])'), null, { timeout: 20000 })
          .catch(() => null);
        if (!there) throw Error(`no card opened from ${from}, still on ${await cur(p)}`);
        await nap(900);
      },
      next = async () => {
        await p.click('#one .acts button:text-is("Next")');
        await nap(900);
      };
    await p.js(`rich();cards.open(0);cards.open(0);await HAUL(0)`);
    const acts = await p.js(`return qa('#haul .acts button').map(b=>b.textContent)`);
    ok(
      'after a pack My cards is there beside Open another',
      acts.slice(1).join() === 'Open another,My cards',
      acts.join(),
    );
    const names = await p.js(`return qa('#haul .kard').map(e=>e.getAttribute('aria-label').split(', ')[0])`),
      seen = [];
    await p.click('#haul .kard');
    await isOpen('the haul');
    for (let i = 0; i < 5; i++) {
      seen.push(await title());
      await next();
    }
    ok(
      'Next goes through the five of the pack',
      seen.join() === names.join() && (await title()) === names[0],
      seen.join(),
    );
    await p.js(`ui.go('album',-2)`);
    await nap(900);
    const have = await p.js(`return cards.found`),
      left = await tags();
    ok(
      'the cards of every pack say New, but not those looked at',
      left > 4 && left === have - new Set(names).size,
      [left, have].join(),
    );
    await p.js(`E.saveNow();return 1`);
    await p.reload();
    await p.waitForFunction(() => document.querySelector('#pager .poster .slab b')?.textContent);
    await p.js(`ui.go('album',-2)`);
    await nap(1500);
    ok('also after the game was closed', (await tags()) === left, await tags());
    const [first, second] = await p.js(
      `const l=qa('#album .kard'),i=l.findIndex(e=>e.querySelector('strong'));l[i].id='firstnew';return l.slice(i).map(e=>item(e.dataset.id).name)`,
    );
    await p.click('#firstnew');
    await isOpen('the album');
    const from = await title();
    await next();
    ok('Next follows the album', from === first && (await title()) === second, [from, await title()].join());
    await p.js(`ui.goBack()`);
    await nap(700);
    ok('the album hears of it', (await cur(p)) === 'album' && (await tags()) === left - 2);
    await p.js(`for(let i=0;i<60;i++)cards.open(3);ui.go('album',0,true)`);
    await nap(900);
    const gaps = await p.js(`return qa('#album [data-id]').map(e=>item(e.dataset.id).name)`);
    await p.click('#album [data-id]');
    await nap(900);
    await next();
    ok('and the missing ones', (await title()) === gaps[1], [await title(), gaps[1]].join());
    const bought = await p.js(
      `const id=LIST.find(t=>t.name===q('#one .slab b').textContent).id;qa('#one .acts button').find(b=>/stars/.test(b.textContent)).click();await nap(400);q('#sheet [data-a=y]').click();return id`,
    );
    await nap(900);
    await p.js(`ui.goBack()`);
    await nap(700);
    ok(
      'one that was bought on the way is no longer missing',
      await p.js(`return cards.own('${bought}')>0&&ui.cur.id==='album'&&!q('#album [data-id="${bought}"]')`),
    );
    await p.js(`ui.go('inside',0)`);
    await nap(700);
    const mine = await p.js(
      `return LIST.filter(t=>!t.outfit&&cards.own(t.id)&&(t.pack===0||kin(t))).sort((a,b)=>a.rung-b.rung).map(t=>t.name)`,
    );
    await p.js(
      `for(let i=q('#inside .pg-strip').children.length;i>1;i--){ui.cur.move(1);await nap(500)}const mine=()=>qa('#inside .pg-leaf:not([inert]) .kard:not(.gray)');for(let i=0;i<9&&!mine().length;i++){ui.cur.move(-1);await nap(500)}mine().at(-1).click()`,
    );
    await isOpen('inside the pack');
    const began = await title();
    await next();
    ok(
      'Next stays in the pack that was looked into, and begins again after its last card',
      began === mine.at(-1) && (await title()) === mine[0],
      [began, await title(), ...mine].join(),
    );
    ok('no errors', !p.errs.length, p.errs.join());
    await p.context().close();
  },
  async shelf() {
    const p = await open(),
      press = async () => {
        await p.click('#one .acts button:nth-child(2)');
        await nap(200);
        return p.js(
          `return [q('#one .acts button:nth-child(2)').textContent,cards.fav().join(),q('#toast').textContent]`,
        );
      };
    await p.js(`all();window.L=LIST.filter(t=>!t.outfit).map(t=>t.id);cards.setFav(L.slice(0,3));ui.go('one',L[4])`);
    await nap(900);
    const [ids, out] = await p.js(`return [L,item(L[2]).name]`);
    let [button, fav, says] = await press();
    ok(
      'a fourth says which one came off',
      button === 'Take off' && fav === [ids[4], ids[0], ids[1]].join() && says.includes(out),
      says,
    );
    [button, fav, says] = await press();
    ok(
      'the same button takes it off',
      button === 'Put on shelf' && fav === [ids[0], ids[1]].join() && says === 'Off your shelf.',
      says,
    );
    await p.js(
      `cards.setFav([]);await ui.go('who');await nap(500);qa('#who [role=tab]').at(-1).click();await nap(300);q('#who [data-k=shelf]').click()`,
    );
    await nap(900);
    ok(
      'an empty shelf says how to fill it',
      (await p.js(`return q('#album .slab i').textContent`)).startsWith('Tap a card, then Put on shelf.'),
    );
    await p.js(`ui.go('theirs',{name:'Pim',has:Object.fromEntries(LIST.map(t=>[t.id,1]))})`);
    await nap(900);
    const theirs = await p.js(`return qa('#theirs [data-id]').slice(0,2).map(e=>item(e.dataset.id).name)`);
    await p.click('#theirs [data-id]');
    await nap(900);
    const big = await p.js(
      `return [!!q('#one .kard.big'),q('#one .slab b').textContent,qa('#one .acts button').map(b=>b.textContent).join(),q('#one .slab i').textContent]`,
    );
    ok(
      'a friend’s card opens large, without your own buttons',
      big[0] && big[1] === theirs[0] && big[2] === 'Next' && /Pim has this card, and so do you/.test(big[3]),
      big,
    );
    await p.click('#one .acts button');
    await nap(900);
    ok('Next stays with the friend', (await p.js(`return q('#one .slab b').textContent`)) === theirs[1]);
    await p.js(`ui.goBack()`);
    await nap(600);
    ok('and back is their page', (await cur(p)) === 'theirs');
    ok('no errors', !p.errs.length, p.errs.join());
    await p.context().close();
  },
  async dressed() {
    // what she wears, taking it off, and the whole name of every outfit
    for (const [W, H] of [
      [280, 653],
      [320, 568],
      [390, 844],
      [844, 390],
      [1280, 800],
    ]) {
      const s = await open({ W, H });
      for (const [who, code] of [
        ['missing', ''],
        ['hers', 'all();'],
      ]) {
        await s.js(`${code}ui.go('wardrobe')`);
        await nap(600);
        const bad = await s.js(
          `return qa('.suits [data-o]').filter(e=>{const n=[...e.querySelectorAll('small,em b')].find(x=>x.offsetWidth);return !n||n.scrollWidth>n.clientWidth||n.getBoundingClientRect().bottom>e.getBoundingClientRect().bottom+1}).map(e=>e.dataset.o)`,
        );
        ok(`${W}x${H}: every name in full, ${who}`, !bad.length, bad.join());
        ok(
          `${W}x${H}: the tick isn’t on the words, ${who}`,
          await s.js(
            `const e=q('.suits .on'),w=e.querySelector('em'),c=getComputedStyle(e,'::after');return !w.offsetWidth||parseFloat(c.left)+parseFloat(c.width)<=w.offsetLeft`,
          ),
        );
      }
      await s.context().close();
    }
    const p = await open(),
      poster = () => p.js(`return q('[data-suit] img').getAttribute('src')`);
    await p.js(`all();cards.setWear('');ui.home(4)`);
    await nap(300);
    ok('the Outfits poster shows plain Pepper when she wears nothing', /none/.test(await poster()), await poster());
    await p.js(`cards.setWear('bee');ui.home(4)`);
    await nap(300);
    ok('and what she wears', /bee/.test(await poster()), await poster());
    await p.js(`ui.go('wardrobe')`);
    await nap(700);
    const ticks = `.filter(e=>/url|image/.test(getComputedStyle(e,'::after').backgroundImage)).map(e=>e.dataset.o).join()`;
    ok('only the worn one has a tick', (await p.js(`return qa('.suits [data-o]')${ticks}`)) === 'bee');
    await p.js(`ui.go('wardrobe','bee')`);
    await nap(900);
    ok('in the row, too', (await p.js(`return qa('.rail [data-o]')${ticks}`)) === 'bee');
    await p.click('#wardrobe .acts button:text-is("Take it off")');
    await nap(500);
    ok('Take it off', await p.js(`return cards.wear==='none'&&/Just Pepper/.test(ui.cur.textContent)`));
    ok('no errors', !p.errs.length, p.errs.join());
    await p.context().close();
  },
  async many() {
    // a wardrobe of hundreds: only the outfits near the screen have a picture
    const p = await open();
    await p.route('**/data/piece-list.js', async r => {
      const x = await r.fetch(),
        t = await x.text(),
        at = t.indexOf('];', t.indexOf('export const PIECES = [')),
        rows = t
          .slice(0, at)
          .split('\n')
          .filter(l => /^\s*\["\w+","[^"]*",\d+,1\d,/.test(l));
      await r.fulfill({
        response: x,
        body:
          t.slice(0, at) +
          Array.from({ length: 10 }, (_, i) => rows.map(l => l.replace(/\["(\w+)"/, `["$1_${i}"`)).join('\n')).join(
            '\n',
          ) +
          t.slice(at),
      });
    });
    const asked = new Set();
    await p.route(/_\d(-\w)?\.webp/, async r => {
      asked.add(r.request().url());
      await r.continue({
        url: r
          .request()
          .url()
          .replace(/_\d(?=(-\w)?\.webp)/, ''),
      });
    });
    await p.reload();
    await p.waitForFunction(() => document.querySelector('#pager .poster .slab b')?.textContent);
    await nap(3000);
    const all = await p.js(`return LIST.filter(t=>t.outfit).length`),
      tiles = () => [...asked].filter(u => /\/cards\/small\//.test(u)).length;
    ok('hundreds of outfits', all > 200, all);
    ok('few of them come at the start', tiles() < 60, tiles());
    await p.js(`ui.go('wardrobe')`);
    await nap(1500);
    const sight = () =>
      p.js(
        `const g=q('.suits'),h=g.getBoundingClientRect(),l=qa('.suits [data-o]').filter(e=>{const r=e.getBoundingClientRect();return r.bottom>h.top&&r.top<h.bottom});return{n:l.length,bare:l.filter(e=>{const i=e.querySelector('img');return !i?.complete||!i.naturalWidth}).length,all:qa('.suits [data-o] img').length}`,
      );
    let v = await sight();
    ok('what is in sight has its picture', v.n > 20 && !v.bare, JSON.stringify(v));
    await p.js(`const g=q('.suits');g.scrollTop=g.scrollHeight`);
    await nap(1500);
    v = await sight();
    ok('also at the far end', v.n > 20 && !v.bare, JSON.stringify(v));
    ok('those far away are gone again', v.all < all * 0.75, `${v.all} of ${all}`);
    await p.js(
      `const h=q('.suits').getBoundingClientRect();qa('.suits [data-o]').findLast(e=>e.getBoundingClientRect().bottom<h.bottom).click()`,
    );
    await nap(1500);
    await p.click('[data-all]');
    await nap(700);
    v = await sight();
    ok('and back from one far down', v.n > 20 && !v.bare, JSON.stringify(v));
    ok('nothing went wrong on the way', !p.errs.length, p.errs.join());
    await p.context().close();
  },
  async wardrobe() {
    const p = await open();
    await p.js(`all();ui.go('wardrobe')`);
    await nap(700);
    ok(
      'every outfit is on one screen',
      await p.js(
        `const g=q('.suits');return g.scrollHeight<=g.clientHeight&&g.querySelectorAll('[data-o]').length===LIST.filter(t=>t.outfit).length+1`,
      ),
    );
    await p.click('[data-o=pirate]');
    await nap(500);
    await p.click('[data-all]');
    await nap(500);
    ok(
      'and back to them all',
      await p.js(`return qa('.suits').length===1&&document.activeElement.dataset.o==='pirate'`),
    );
    await p.js(`ui.go('wardrobe',cards.wear)`);
    await nap(700);
    const n = () => p.js(`return q('#wardrobe [aria-current]').dataset.o`);
    const a = await n();
    await p.mouse.move(300, 300);
    await p.mouse.down();
    await p.mouse.move(120, 300, { steps: 4 });
    await p.mouse.up();
    await nap(200);
    const b = await n();
    ok('a swipe changes the outfit', a !== b);
    await p.js(`q('#wardrobe [aria-current]').focus()`);
    await p.keyboard.press('ArrowLeft');
    await nap(200);
    ok('the arrow keys, too', (await n()) === a);
    for (let i = 0; i < 12; i++) await p.js(`qa('#wardrobe .rail button')[${i * 2}].click()`);
    await nap(900);
    ok(
      'the last one asked for shows',
      await p.js(
        `const o=q('#wardrobe [aria-current]').dataset.o;return q('#wardrobe .pep img').src.includes('/'+o+'.webp')`,
      ),
    );
    ok('no errors', !p.errs.length, p.errs.join());
    await p.context().close();
  },
});

/* ---------- on a phone four times slower than this computer ---------- */
async function speed(open) {
  const p = await open(),
    c = await p.context().newCDPSession(p);
  await p.js(`all()`);
  await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  // the longest and the 95th percentile of the time the page's own thread was busy in one go, and between two frames
  const watch = async (n, act, { most = 50 } = {}) => {
    await p.evaluate(() => {
      window.W = { long: [], gaps: [], last: 0, on: true };
      W.o = new PerformanceObserver(l => W.long.push(...l.getEntries().map(e => Math.round(e.duration))));
      W.o.observe({ type: 'longtask' });
      const f = t => {
        if (!W.on) return;
        if (W.last) W.gaps.push(t - W.last);
        W.last = t;
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    await act();
    const r = await p.evaluate(() => {
      W.on = false;
      W.o.disconnect();
      const g = W.gaps.sort((a, b) => a - b);
      return { long: W.long, p50: g[g.length >> 1], p95: g[(g.length * 0.95) | 0], max: g.at(-1), frames: g.length };
    });
    console.log(
      `${n}: long tasks ${r.long.join(' ') || 'none'} (ms), frames p50 ${r.p50?.toFixed(0)} p95 ${r.p95?.toFixed(0)} max ${r.max?.toFixed(0)}`,
    );
    ok(`${n}: nothing holds the page for more than ${most} ms`, !r.long.some(x => x > most), r.long.join(' '));
    return r;
  };
  const tap = sel =>
    p.evaluate(async sel => {
      const ui = await import(MODULES.ui),
        e = document.querySelector(sel);
      return new Promise(done => {
        const t = performance.now();
        e.click();
        const js = performance.now() - t;
        requestAnimationFrame(() =>
          setTimeout(() => done([Math.round(js), Math.round(performance.now() - t), ui.cur.id])),
        );
      });
    }, sel);
  const swipe = async (x0, y0, x1, y1, n = 14) => {
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
    for (let i = 1; i <= n; i++) {
      await c.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: x0 + ((x1 - x0) * i) / n, y: y0 + ((y1 - y0) * i) / n }],
      });
      await nap(12);
    }
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const t0 = await p.evaluate(async () => {
    const ui = await import(MODULES.ui);
    const t = performance.now();
    ui.go('album');
    const js = performance.now() - t;
    await new Promise(r => requestAnimationFrame(() => setTimeout(r)));
    return [Math.round(js), Math.round(performance.now() - t)];
  });
  console.log(`album of 200 opens: script ${t0[0]} ms, on screen after ${t0[1]} ms`);
  await nap(1500);
  await watch('album, turning pages', async () => {
    for (let i = 0; i < 6; i++) {
      await swipe(340, 400, 60, 400);
      await nap(450);
    }
  });
  ok(
    'six swipes, six pages',
    /Page 7 of/.test(await p.textContent('#album')),
    (await p.textContent('#album')).match(/Page \d+ of \d+/)?.[0],
  );
  await p.js(`ui.go('packs',0)`);
  await nap(6000);
  await watch('packs, swiping', async () => {
    for (let i = 0; i < 3; i++) {
      await swipe(340, 400, 40, 400);
      await nap(500);
    }
  });
  await p.js(`ui.go('packs',0)`);
  await nap(5000);
  const t1 = await tap('#packs .acts button');
  console.log(`tap to open a pack: script ${t1[0]} ms, on screen after ${t1[1]} ms, now at ${t1[2]}`);
  ok('a tap opens a pack in under 50 ms of work', t1[0] < 50, t1.join());
  await nap(300);
  await p.js(`history.back()`);
  await until(p, 'haul', 4000);
  await p.js(`ui.go('wardrobe',cards.wear)`);
  await nap(2500);
  await watch('wardrobe, swiping', async () => {
    for (let i = 0; i < 6; i++) {
      await swipe(320, 300, 100, 300, 8);
      await nap(450);
    }
  });
  const t2 = await tap('#wardrobe .rail button:nth-child(20)');
  console.log(`tap on an outfit: script ${t2[0]} ms, on screen after ${t2[1]} ms`);
  ok('an outfit answers in under 50 ms', t2[0] < 50, t2.join());
  await p.context().close();
}

/* ---------- WebKit: the window can't be as narrow as a phone, so the game runs in a frame ---------- */
async function webkit(at) {
  const wk = await startWebKit({ width: 1500, height: 1090 });
  const js = (code, ...args) => wk.wait(`const w = document.getElementById('f')?.contentWindow; ${code}`, ...args),
    inner = async t => {
      return js(
        `return await w.eval(arguments[0])`,
        `(async()=>{const MODULES=${JSON.stringify(paths.urls(GAME))};${PRE}${HAUL}${t}})()`,
      );
    };
  const load = async (w, h, tx) => {
    await wk.goto(at + 'frame');
    await js(
      `localStorage.clear(); localStorage.setItem('pepperdoku1', arguments[0]); document.body.innerHTML = '<iframe id="f" style="border:0;display:block;width:' + arguments[1] + 'px;height:' + arguments[2] + 'px"></iframe>'; const f = document.getElementById('f'); await new Promise(r => { f.onload = r; f.src = arguments[3]; });`,
      JSON.stringify(SAVE),
      w,
      h,
      at,
    );
    if (tx)
      await js(`w.document.documentElement.style.fontSize = '${16 * tx}px'; w.dispatchEvent(new w.Event('resize'))`);
    await inner(
      `for (let i = 0; i < 60 && !q('#pager .poster .slab b')?.textContent; i++) await nap(50); await nap(100)`,
    );
  };
  const shot = name => wk.picture(`wk-${name}`);
  try {
    if (!PART || PART === 'look')
      for (const [w, h, tx] of sizes())
        for (const [n, code] of pick(SCREENS)) {
          const name = `${w}x${h}${tx ? 'x' + tx : ''}-${n}`;
          try {
            await load(w, h, tx);
            await inner(code);
            await nap(/^haul/.test(n) ? 1300 : 500);
            const bad = await inner(LOOK);
            await shot(name);
            ok('wk ' + name, !bad.length, bad.slice(0, 4).join(' | '));
          } catch (e) {
            ok('wk ' + name, false, e.message);
          }
        }
    if (!PART || PART === 'flow')
      for (const [k, r] of [
        [0, 4],
        [0, 14],
        [3, 15],
        [3, 13],
        [6, 8],
        [10, 4],
        [10, 14],
      ]) {
        await load(402, 874);
        await inner(`pack(${k},g=>g.at(-1).kind===${r});ui.go('packs',${k})`);
        await nap(3500);
        await inner(`q('#packs .acts button').click()`);
        let seen = 0;
        for (let i = 0; i < 60 && (await inner(`return ui.cur.id`)) === 'open'; i++) {
          if (i % 3 === 0) await shot(`open${k}-${r}-${String(i).padStart(2, '0')}`);
          seen++;
          await js(
            `w.document.querySelector('#open iframe')?.contentWindow.document.querySelector('#bar button')?.click()`,
          );
          await nap(500);
        }
        ok(`wk pack ${k}, best ${r}, plays`, seen > 4 && (await inner(five)).n > 4, seen + ' steps');
        if (r > 11) {
          const alive = () => inner(`return !!q('#haul .alive canvas,#haul .kard canvas,#haul canvas')`);
          await nap(2500);
          for (let i = 0; i < 30 && !(await alive()); i++) await nap(300); // drawn without a graphics card, it takes longer
          await shot(`haul${k}-${r}`);
          ok(`wk pack ${k}: the outfit is alive`, await alive());
        }
      }
  } finally {
    await wk.stop();
  }
}
server.listen(0, '127.0.0.1', async () => {
  const at = `http://localhost:${server.address().port}/`;
  try {
    await (WEB ? webkit : chrome)(at);
  } catch (e) {
    ok(e.message, false);
  }
  end();
});
