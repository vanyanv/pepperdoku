// Does every page run at 60 pictures a second? Opens each one from home, looks at it for a moment and scrolls it, on a slow phone and on a computer.
// node tests/speed/fps.cjs           prints the worst second and the longest job of every page, and fails when one is over the budgets below
//   ONLY=home,board,packs,cards,outfits,gods,people,levels,rest   some parts      PAGE=album    pages whose name has that in it      VIEW=phone,desk   also tablet, small, large
//   RUNS=4   how often a page may try: other programs only ever make it slower, so the first run within the budget counts      WHY=1   what the longest jobs did
//   HZ=120   counts the places of a screen with 120 pictures a second (8.3 ms)
//   NIGHT=1   in night mode      GAME=folder   another copy of the game      LOCK=folder   for several of these at once: they measure one after the other
// About eight minutes for everything, on a computer that does nothing else. One part takes a minute.
//
// How it counts: a second has sixty places of 16.7 ms. A picture is lost when the page's own thread was busy in all of its place (less than 0.7 ms free). Chrome writes a task down twice,
// one entry inside the other, so entries are joined first; adding them up counts every task double. The drawing itself is not judged:
// there is no graphics chip here, and what moves on the compositor stays smooth meanwhile. So 60 here means "the page is never in the way".
const http = require('http'),
  fs = require('fs'),
  path = require('path'),
  paths = require('../paths.cjs'),
  { launch } = require('../lib/browser.cjs'),
  { nap } = require('../lib/wait.cjs'),
  { TYPES } = require('../lib/serve.cjs');
const GAME = path.resolve(process.env.GAME || path.join(__dirname, '../../game')),
  RUNS = +process.env.RUNS || 4,
  ONLY = process.env.ONLY?.split(','),
  PAGE = process.env.PAGE && new RegExp(process.env.PAGE),
  LOCK = process.env.LOCK,
  HZ = +process.env.HZ || 60,
  SLOT = 1000 / HZ;
// slow: how many times slower than this computer. A cheap Android phone, a laptop.
const VIEWS = {
  phone: { size: [390, 844], dots: 3, touch: true, slow: 4 },
  desk: { size: [1440, 900], dots: 2, touch: false, slow: 1.5 },
  tablet: { size: [834, 1194], dots: 2, touch: true, slow: 2 },
  small: { size: [320, 568], dots: 2, touch: true, slow: 4 },
  large: { size: [2560, 1440], dots: 1, touch: false, slow: 1.5 },
};
/** Pages that draw with WebGL. Without a graphics chip the page waits in "Commit" until that is drawn by hand, 70 ms at a time. That wait says nothing about a phone, so it is left out here. */
const GL =
  /^(opening|film|new:? |five cards|outfits|outfit, |living outfit|outfit card|album, card in|deep card|mega card)/;
/** [pictures in the worst second, longest job in ms]. Room for a busy moment of the computer, but not for a page that got slow. */
const BUDGET =
    HZ > 60
      ? { phone: [HZ - 6, 20], desk: [HZ - 3, 12], tablet: [HZ - 4, 16], small: [HZ - 6, 20], large: [HZ - 3, 12] }
      : { phone: [46, 60], desk: [55, 35], tablet: [50, 45], small: [46, 60], large: [55, 35] },
  OWN = {};

/* ---------- a player who has everything, and a pretend server ---------- */
const how = { perfect: 61, one: 20, more: 9 },
  day = i => new Date(Date.now() - i * 864e5).toISOString().slice(0, 10),
  many = (n, f) => Array.from({ length: n }, (_, i) => f(i)),
  HEADS = fs
    .readdirSync(GAME + '/art/outfits')
    .filter(f => /-h\.webp$/.test(f))
    .map(f => f.slice(0, -7));
const SAVE = {
  seen: '99.0.0',
  age: { ok: true, under: 0 },
  join: { lvl: true, rare: 9, day: '' },
  set: { sound: false },
  lvl: 1057,
  stars: Object.fromEntries(many(1057, i => [i, i % 4 ? 3 : 2])),
  best: { 0: 21000, 7: 40000 },
  fast: { 8: 60000, 9: 120000, 10: 240000, 11: 420000 },
  naps: 9000,
  rush: { best: 12, runs: 4 },
  endless: { n: 8, tier: 2, won: 31 },
  daily: Object.fromEntries(many(60, i => [day(i), { ms: 60000 + i * 1700, stars: 3 }])),
  packs: { seed: '', keys: '', free: 10, log: '' },
  me: { key: '', name: 'NapInspector' },
  acct: {
    on: true,
    email: 'you@example.com',
    near: false,
    pals: 30,
    asks: 12,
    // she has told about them already: no line comes over a page
    knows: true,
    met: Array.from({ length: 12 }, (_, i) => 'Asker ' + i),
    points: 774,
    levels: 90,
    rank: 214,
    how,
    boss: true,
  },
};
const PALS = many(30, i => 'Pal ' + i),
  pals = {
    ok: true,
    shy: false,
    link: 'abcdefghjk',
    friends: PALS.map((name, i) => ({ name, levels: 5, points: 100 * i, fav: 'globe' })),
    asks: many(12, i => 'Asker ' + i),
    wears: Object.fromEntries(many(12, i => ['Asker ' + i, HEADS[(i * 3) % HEADS.length]])),
    sent: ['Zoë'],
  };
const DO = {
  me: {
    email: 'you@example.com',
    name: 'NapInspector',
    points: 774,
    levels: 90,
    rank: 214,
    days: 12,
    best: 9000,
    asks: 12,
    pals: 30,
    how,
    boss: true,
    rev: 1,
  },
  rivals: {
    ok: true,
    calm: false,
    on: null,
    ask: null,
    friends: PALS.map((name, i) => ({ id: 'r' + i, name, awake: i < 9, won: i % 4, lost: i % 3, fav: 'globe' })),
  },
  friends: pals,
  invite: { ok: true, code: 'abcdefghjk' },
  review: {
    ok: true,
    at: day(0) + 'T00:00:00.000Z',
    players: many(150, i => ({
      id: 'a' + i,
      name: 'Player ' + i,
      points: 9000 - i,
      levels: 300,
      odd: i % 5 ? null : 'fast',
      today: 4,
      typical: 3000,
      size: 8,
      signs: i % 7 ? [] : [{ why: 'order', c: 9, of: 10 }],
      read: 10,
      more: 0,
    })),
    times: [],
    reports: [],
  },
};
const answer = (u, b) => {
  if (b?.do === 'runleave' || (b?.do === 'race' && run)) return alone(b);
  if (b?.do === 'raceleave') run = null;
  if (b) return b.do === 'sync' ? { ok: true, rev: (b.rev || 0) + 1 } : DO[b.do] || { ok: true };
  const name = u.searchParams.get('book');
  if (name)
    return {
      name,
      how,
      naps: 1200,
      rank: 12,
      points: 3040,
      levels: 90,
      streak: 26,
      rush: 14,
      own: { moon: 1, globe: 2 },
      shiny: {},
      fav: 'moon globe northern',
    };
  return {
    rows: (u.searchParams.get('of') === 'friends' ? PALS : many(150, i => 'Player ' + i)).map((name, i) => ({
      rank: i + 1,
      name,
      points: 99999 - i * 77,
      perfect: 90 - (i >> 1),
      extra: i % 3 ? 0 : 30000,
      levels: 200,
      me: false,
      fav: '',
      wear: HEADS[i % HEADS.length],
      total: 61000 + i * 900,
      helps: 1,
    })),
    me: { rank: 214, points: 774, perfect: 12, before: 9, levels: 90, total: 222000, named: true },
    ends: Date.now() + 2 * 864e5,
    of: 300,
  };
};
/* A friend who is asleep: the player's run against r20, on one board. */
let QUILT,
  run = null;
const quilt = import(paths.file('generator')).then(l => {
  const q = l.generate({ n: 8, tier: 3, seed: 'fps', tries: 300 });
  QUILT = { r: q.r, spots: Array.from({ length: 8 }, (_, y) => y * 8 + parseInt(String(q.s)[y], 36)) };
});
const alone = b => {
  if (b.do === 'runleave') run = { start: Date.now() + 4500, trail: [] };
  else
    for (const m of (b.moves || []).slice(run.trail.length - b.from))
      run.trail.push([m[0], m[1], QUILT.spots.includes(m[1])]);
  const { start, trail } = run,
    done = trail.filter(m => m[2]).length === 8;
  return {
    ok: true,
    race: 'run1',
    solo: 'run',
    state: done ? 'done' : 'on',
    why: '',
    mine: true,
    them: { id: 'r20', name: 'Pal 20', wear: 'pirate' },
    n: 8,
    tier: 3,
    round: 1,
    wins: [0, 0],
    won: null,
    log: done ? [{ me: trail.at(-1)[0], them: null, won: null }] : [],
    ...(!done && {
      left: start - Date.now(),
      r: QUILT.r,
      have: trail.length,
      trail,
      found: 0,
      stuck: false,
      away: 0,
      says: null,
    }),
  };
};
const server = http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x'),
    f = u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname.slice(1));
  if (f.startsWith('api/')) {
    let b = '';
    for await (const c of q) b += c;
    r.writeHead(200, { 'content-type': TYPES.json });
    return r.end(JSON.stringify(answer(u, b && JSON.parse(b))));
  }
  const p = path.join(GAME, f);
  if (!p.startsWith(GAME) || !fs.existsSync(p)) {
    r.writeHead(404);
    return r.end();
  }
  let t = fs.readFileSync(p);
  if (f === 'index.html')
    t = String(t).replace(
      '</title>',
      '</title><meta name="pd-api" content="/api/board"><meta name="pd-duel" content="1"><meta name="pd-pages" content="1">',
    );
  r.writeHead(200, {
    'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream',
    'cache-control': 'max-age=600',
  });
  r.end(t);
});

/* ---------- the pages: what opens them, the screen that has to be there afterwards, how long to look, and what comes before, unmeasured: one page is judged by its own work and not by that of the page before it ---------- */
const go = (id, ...a) => [`ui.go(${[id, ...a].map(x => JSON.stringify(x)).join()})`, id],
  one = test => [`ui.go('one',LIST.find(t=>${test}).id)`, 'one'],
  size = n => [`(async()=>{for(let i=0;i<1100;i++)if(E.levelInfo(i).n===${n})return E.play(i)})()`, 'play'];
/** What can be in the biggest pack, and none of it is found, so its cards are gray. Only while that page is open. */
const GRAY = `(async () => { if (!window.pdGray) { const { cards } = await import(MODULES.collection), own = cards.own.bind(cards), V = ui.VIEW, page = V.inside; let on = false; window.pdGray = true; cards.own = id => (on || ui.cur.id === 'inside') && LIST.find(t => t.id === id)?.pack === 8 ? 0 : own(id); V.inside = (...a) => { on = true; try { return page(...a); } finally { on = false; } }; } `;
/** In the opening: the pack opens by itself. Strikes, film and the five cards follow. */
const TEAR = `(async()=>{const find=()=>[...document.querySelector('#open iframe')?.contentDocument?.querySelectorAll('button')||[]].find(b=>/for me/.test(b.textContent));for(let i=0;i<100&&!find();i++)await nap(50);if(!find())throw Error('The pack never asked to be torn: '+ui.cur.id);find().click()})()`;
const PARTS = {
  home: {
    ...Object.fromEntries(
      ['level', 'daily', 'modes', 'cards', 'outfits', 'friends'].map((n, i) => [
        'poster ' + n,
        [`ui.home(${i})`, 'home'],
      ]),
    ),
    More: [`document.querySelector('#more').click()`, 'home'],
    'More, closed': [`ui.goBack()`, 'home', 1700, `document.querySelector('#more').click()`],
    swipes: [(p, d, touch) => swipe(p, d, touch), 'home', 300],
    'board, home': [`ui.home()`, 'home', 1700, `E.play(150)`],
    ...Object.fromEntries(
      'album packs wardrobe table levels settings'
        .split(' ')
        .map(n => [n + ', back', [`ui.goBack()`, 'home', 1700, `ui.go('${n}')`]]),
    ),
  },
  board: {
    'board 5x5': size(5),
    'board 8x8': size(8),
    'board 11x11': size(11),
    'board 12x12': ['E.play(1549)', 'play'],
    hint: [`E.play(150).then(()=>E.hint())`, 'play'],
    'after a board': [
      `(()=>{const s=LV[0];for(let y=0;y<s.length;y++)E.guess(y*s.length+ +s[y])})()`,
      'end',
      3500,
      `E.play(0)`,
    ],
  },
  packs: {
    'all packs': go('packs'),
    'one pack': go('packs', 0),
    'pack, zoom in': [`document.querySelector('[data-p="3"]').click()`, 'packs', 1700, `ui.go('packs')`],
    'pack, zoom out': [`document.querySelector('#packs [data-all]').click()`, 'packs', 1700, `ui.go('packs',3)`],
    opening: [
      `document.querySelector('#packs .acts button').click()`,
      'open',
      3000,
      `(E.S.acct.on=false,ui.go('packs',0))`,
    ],
    'new pack, zoom in': [`document.querySelector('[data-p="8"]').click()`, 'packs', 1700, `ui.go('packs')`],
    'opening, new pack': [
      `document.querySelector('#packs .acts button').click()`,
      'open',
      3000,
      `(E.S.acct.on=false,ui.go('packs',8))`,
    ],
    'five cards': [
      `ui.goBack()`,
      'haul',
      2500,
      `(async()=>{E.S.acct.on=false;ui.go('packs',0);await nap(1200);while(!document.querySelector('#packs .acts button'))await nap(50);document.querySelector('#packs .acts button').click();for(let i=0;i<60&&ui.cur.id!=='open';i++)await nap(50)})()`,
    ],
    treats: go('treats'),
    stars: go('stars'),
  },
  cards: {
    album: go('album'),
    'album, packs': go('album', -3),
    'album, one pack': go('album', 0),
    'album, next page': [
      `document.querySelector('#album .acts button:last-child').click()`,
      'album',
      900,
      `ui.go('album',0)`,
    ],
    'album, missing': go('album', 0, true),
    'a friend’s cards': [
      `ui.go('theirs',{name:'SofaPirate',has:Object.fromEntries(LIST.filter((t,i)=>i%2).map(t=>[t.id,1]))})`,
      'theirs',
    ],
    'album, card in': [`document.querySelector('#album .kard:not(.no)').click()`, 'one', 1700, `ui.go('album')`],
    'album, card out': [
      `ui.goBack()`,
      'album',
      1700,
      `(async()=>{ui.go('album');await nap(1200);document.querySelector('#album .kard:not(.no)').click()})()`,
    ],
    'deep card': one(`t.art==='d'`),
    'film card': one(`t.art==='v'`),
    'new card': one(`t.id==='sin_blinds'`),
    'film, whole screen': [
      `(async()=>{while(!document.querySelector('.filmb'))await nap(50);document.querySelector('.filmb').click()})()`,
      'one',
      2600,
      `(async()=>{ui.go('one','sin_wheel');while(!document.querySelector('.filmb'))await nap(100)})()`,
    ],
    'film, back in the card': [
      `document.querySelector('dialog')?.click()`,
      'one',
      1500,
      `(async()=>{ui.go('one','sin_wheel');while(!document.querySelector('.filmb'))await nap(100);await nap(300);document.querySelector('.filmb').click()})()`,
    ],
    'see inside': [`ui.go('inside',8)`, 'inside', 1700, GRAY + '})()'],
    'see inside, next page': [
      `document.querySelector('#inside .acts button:last-child').click()`,
      'inside',
      900,
      GRAY + `ui.go('inside',8)})()`,
    ],
    'see inside, swipes': [
      async (p, d, touch) => {
        if (!touch)
          return p.evaluate(async () => {
            for (const k of [1, 1, 1, 0, 0]) {
              ui.cur.querySelector(`.acts button:${k ? 'last' : 'first'}-child`).click();
              await nap(450);
            }
          });
        const send = (type, x) =>
          d.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y: 400 }] });
        for (const k of [1, 1, 1, 0, 0]) {
          const [a, z] = k ? [330, 60] : [60, 330];
          await send('touchStart', a);
          for (let i = 1; i <= 9; i++) {
            await send('touchMove', a + ((z - a) * i) / 9);
            await nap(10);
          }
          await send('touchEnd');
          await nap(450);
        }
      },
      'inside',
      300,
      GRAY + `ui.go('inside',8)})()`,
    ],
    'mega card': one(`t.kind===9`),
    'outfit card': one(`t.world`),
  },
  outfits: {
    outfits: go('wardrobe'),
    'outfit, zoom in': [`document.querySelector('[data-o=samurai]').click()`, 'wardrobe', 1700, `ui.go('wardrobe')`],
    'outfit, zoom out': [
      `document.querySelector('#wardrobe [data-all]').click()`,
      'wardrobe',
      1700,
      `ui.go('wardrobe','samurai')`,
    ],
    'outfit, and back out': [
      `document.querySelector('#wardrobe [data-all]').click()`,
      'wardrobe',
      1700,
      `(async()=>{ui.go('wardrobe');await nap(700);document.querySelector('[data-o=samurai]').click()})()`,
    ],
    'new outfits': [`ui.go('wardrobe','sin_queen')`, 'wardrobe', 2500],
    'new outfit, next': [`ui.go('wardrobe','sin_halo')`, 'wardrobe', 2000, `ui.go('wardrobe','sin_queen')`],
    'living outfit': [`ui.go('wardrobe',LIST.find(t=>t.kind===14).id)`, 'wardrobe'],
  },
  gods: {
    'new: one pack': go('packs', 10),
    'new: zoom in': [`document.querySelector('[data-p="10"]').click()`, 'packs', 1700, `ui.go('packs')`],
    'new: opening': [
      TEAR,
      'open',
      13000,
      `(async()=>{E.S.acct.on=false;ui.go('packs',10);await nap(1500);document.querySelector('#packs .acts button').click()})()`,
    ],
    'new: album page': go('album', 10),
    'new: inside': go('inside', 10),
    'new: layered card': one(`/^cg_/.test(t.id)&&!t.outfit`),
    'new: layered card in': [
      `document.querySelector('#album .kard:not(.no)').click()`,
      'one',
      1700,
      `ui.go('album',10)`,
    ],
    ...Object.fromEntries(
      [0, 1, 2].map(i => [
        `new: outfit ${i + 1}`,
        [`ui.go('wardrobe',LIST.filter(t=>t.pack===10&&t.outfit)[${i}].id)`, 'wardrobe', 2500],
      ]),
    ),
  },
  people: {
    ...Object.fromEntries(
      'table who stats paws records poster asks seek review account nick guard age young email code hi gone'
        .split(' ')
        .map(n => [n, go(n)]),
    ),
  },
  levels: {
    levels: go('levels'),
    'levels, next page': [
      `document.querySelector('#levels .acts button:last-child').click()`,
      'levels',
      900,
      `ui.go('levels')`,
    ],
    month: go('month'),
    endless: go('endless'),
    pictures: go('pictures'),
  },
  race: {
    'who is up': [`(async()=>{await ui.go('rivals')})()`, 'rivals'],
    'race ready': [
      `(async()=>{await ui.go('rivals');await nap(1200);(document.querySelector('[data-id=p-zoomy]')||(document.querySelector('#rivals [role=tab]:last-child').click(),document.querySelector('[data-id=p-zoomy]'))).click()})()`,
      'versus',
      2900,
    ],
    'surprise us': [
      `(async()=>{await ui.go('rivals');await nap(1200);(document.querySelector('[data-id=p-zoomy]')||(document.querySelector('#rivals [role=tab]:last-child').click(),document.querySelector('[data-id=p-zoomy]'))).click();await nap(1200);document.querySelector('#versus .acts button:nth-child(2)').click()})()`,
      'versus',
      3400,
    ],
    'change the board': [
      `(async()=>{E.S.duel={n:7,tier:3};await ui.go('rivals');await nap(1200);(document.querySelector('[data-id=p-zoomy]')||(document.querySelector('#rivals [role=tab]:last-child').click(),document.querySelector('[data-id=p-zoomy]'))).click();await nap(1200);document.querySelector('#versus .pickb').click();await nap(500);document.querySelector('#panel [data-a=plus]').click();await nap(300);document.querySelector('#panel [data-a=plus]').click()})()`,
      'versus',
      4000,
    ],
    'before a race': [
      `(async()=>{E.S.duel={n:8,tier:3};await ui.go('rivals');await nap(1200);(document.querySelector('[data-id=p-zoomy]')||(document.querySelector('#rivals [role=tab]:last-child').click(),document.querySelector('[data-id=p-zoomy]'))).click();await nap(1200);document.querySelector('#versus .acts .go').click()})()`,
      'versus',
      6200,
    ],
    'a race': [
      `(async()=>{E.S.duel={n:8,tier:3};await ui.go('rivals');await nap(1200);(document.querySelector('[data-id=p-zoomy]')||(document.querySelector('#rivals [role=tab]:last-child').click(),document.querySelector('[data-id=p-zoomy]'))).click();await nap(1200);document.querySelector('#versus .acts .go').click()})()`,
      'play',
      12500,
    ],
    'ready, asleep': [
      `(async()=>{E.S.duel={n:8,tier:3};await ui.go('rivals');await nap(900);document.querySelectorAll('#rivals [role=tab]')[1].click();await nap(600);document.querySelector('#rivals .off:has(.tag)').click()})()`,
      'versus',
      2900,
    ],
    'a run, to its end': [
      `(async()=>{document.querySelector('#versus .acts .go').click();while(E.G?.mode!=='v')await nap(100);await nap(500);const s=[...E.G.s].map((v,y)=>y*E.G.n+parseInt(v,36));for(const i of s){E.guess(i);await nap(350)}})()`,
      'end',
      10500,
      `(async()=>{E.S.duel={n:8,tier:3};await ui.go('rivals');await nap(900);document.querySelectorAll('#rivals [role=tab]')[1].click();await nap(600);document.querySelector('#rivals .off:has(.tag)').click()})()`,
    ],
  },
  rest: { ...Object.fromEntries('settings privacy hidden news hello update gift'.split(' ').map(n => [n, go(n)])) },
};

/* ---------- the meter ---------- */
const lock = async () => {
    if (!LOCK) return;
    for (;;)
      try {
        fs.mkdirSync(LOCK);
        fs.writeFileSync(LOCK + '/pid', '' + process.pid);
        return;
      } catch {
        try {
          process.kill(+fs.readFileSync(LOCK + '/pid', 'utf8'), 0);
        } catch (e) {
          if (e.code === 'ESRCH') fs.rmSync(LOCK, { recursive: true, force: true });
        }
        await nap(200);
      }
  },
  unlock = () => {
    if (LOCK) fs.rmSync(LOCK, { recursive: true, force: true });
  };
const JOBS =
  /^(FunctionCall|EventDispatch|UpdateLayoutTree|Layout|Paint|PrePaint|Layerize|Commit|TimerFire|FireAnimationFrame|EvaluateScript|MajorGC|MinorGC|ParseHTML|Decode Image|v8\.compile|RunMicrotasks)$/;
/** What the page's thread did while fn ran: { fps in the worst second, longest job, why }. */
async function measure(b, p, fn, gl) {
  await b.startTracing(p, {
    categories: ['toplevel', 'devtools.timeline', 'disabled-by-default-devtools.timeline', '__metadata'],
  });
  let ev;
  try {
    await fn();
  } finally {
    ev = JSON.parse(String(await b.stopTracing())).traceEvents;
  }
  const at = p.url().slice(0, 20),
    pid = ev
      .find(e => e.name === 'TracingStartedInBrowser')
      ?.args.data.frames.find(f => f.url.startsWith(at))?.processId,
    tid = ev.find(e => e.name === 'thread_name' && e.pid === pid && e.args.name === 'CrRendererMain')?.tid;
  if (!tid) throw Error('the page is not in the trace');
  const main = ev.filter(e => e.pid === pid && e.tid === tid && e.ph === 'X'),
    from = main.reduce((m, e) => Math.min(m, e.ts), Infinity),
    to = main.reduce((m, e) => Math.max(m, e.ts + (e.dur || 0)), 0),
    jobs = [];
  for (const e of main.filter(e => /RunTask$/.test(e.name) && e.dur > 200).sort((a, b) => a.ts - b.ts)) {
    const l = jobs.at(-1);
    if (l && e.ts < l.ts + l.dur) l.dur = Math.max(l.dur, e.ts + e.dur - l.ts);
    else jobs.push({ ts: e.ts, dur: e.dur });
  } // a task inside a task counts once
  if (gl)
    for (const c of main.filter(e => e.name === 'Commit')) {
      const k = jobs.findIndex(j => j.ts <= c.ts && j.ts + j.dur >= c.ts + c.dur),
        j = jobs[k];
      if (j) jobs.splice(k, 1, { ts: j.ts, dur: c.ts - j.ts }, { ts: c.ts + c.dur, dur: j.ts + j.dur - c.ts - c.dur });
    } // see GL
  const n = Math.max(HZ, Math.floor((to - from) / 1000 / SLOT)),
    busy = new Float64Array(n + 1);
  for (const j of jobs) {
    const a = (j.ts - from) / 1000,
      z = a + j.dur / 1000;
    for (let i = Math.floor(a / SLOT); i <= n && i * SLOT < z; i++)
      busy[i] += Math.min(z, (i + 1) * SLOT) - Math.max(a, i * SLOT);
  }
  let lost = 0,
    most = 0;
  for (let i = 0; i < n; i++) {
    lost += busy[i] > SLOT - 0.7;
    if (i > HZ - 1) lost -= busy[i - HZ] > SLOT - 0.7;
    most = Math.max(most, lost);
  }
  const long = jobs.sort((a, b) => b.dur - a.dur).slice(0, 3),
    why = long
      .filter(j => j.dur > 12000)
      .map(
        j =>
          `${(j.dur / 1000).toFixed(1)} ms at ${Math.round((j.ts - from) / 1000)}: ` +
          main
            .filter(e => JOBS.test(e.name) && e.dur > 1500 && e.ts >= j.ts && e.ts + e.dur <= j.ts + j.dur)
            .sort((a, b) => b.dur - a.dur)
            .slice(0, 5)
            .map(
              e => `${e.name} ${e.args?.data?.functionName || e.args?.data?.type || ''} ${(e.dur / 1000).toFixed(1)}`,
            )
            .join(' | '),
      );
  const page = [
    ...new Set(
      ev
        .filter(e => e.name === 'Animation' && e.pid === pid && e.args.data?.compositeFailed)
        .map(e => e.args.data.compositeFailed + ' ' + (e.args.data.unsupportedProperties || []).join()),
    ),
  ]; // animations that the page's thread has to run itself, for the scripts that use this meter
  return { fps: HZ - most, longest: +((long[0]?.dur || 0) / 1000).toFixed(1), why, page };
}
/** From poster to poster and back: a quick finger, or a click on the next tab, and what the page does until it lies still. */
async function swipe(p, d, touch) {
  const send = (type, x) => d.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y: 300 }] });
  let at = 0;
  for (const i of [1, 2, 3, 4, 5, 4, 3, 2, 1, 0]) {
    const [a, z] = i > at ? [330, 60] : [60, 330];
    at = i;
    if (!touch) {
      await p.click(`#index button:nth-child(${i + 1})`);
      await nap(550);
      continue;
    }
    await send('touchStart', a);
    for (let i = 1; i <= 9; i++) {
      await send('touchMove', a + ((z - a) * i) / 9);
      await nap(10);
    }
    await send('touchEnd');
    await nap(550);
  }
}
/** A real finger or wheel, down and back up. */
async function scroll(p, d, touch, [x, top, bottom]) {
  if (!touch) {
    await p.mouse.move(x, (top + bottom) / 2);
    for (let i = 0; i < 60; i++) {
      await p.mouse.wheel(0, i < 36 ? 120 : -120);
      await nap(16);
    }
    return;
  }
  const send = (type, y) => d.send('Input.dispatchTouchEvent', { type, touchPoints: y == null ? [] : [{ x, y }] });
  for (let k = 0; k < 5; k++) {
    const [a, z] = k < 3 ? [bottom, top] : [top, bottom];
    await send('touchStart', a);
    for (let i = 1; i <= 16; i++) {
      await send('touchMove', a + ((z - a) * i) / 16);
      await nap(10);
    }
    await send('touchEnd');
  }
  await nap(400);
}

/** Everything loaded, every card found, and ui, E, LIST, LV and nap in reach of the lines in PARTS. */
const full = p =>
  p.evaluate(async () => {
    // every module is here and every card is found
    const [ui, { E }, { LIST }, K, lv] = await Promise.all([
      import(MODULES.ui),
      import(MODULES.engine),
      import(MODULES.data),
      packRules(MODULES),
      fetch(MODULES.levels).then(r => r.json()),
    ]);
    for (const m of ['menus', 'news', 'shop', 'album', 'wardrobe', 'social', 'signin', 'tour', 'play'])
      await ui.lazy(m);
    await E.ready();
    const C = { list: LIST, seed: '00000000000000aa', from: -1, keys: '', most: 1e9, free: 0 },
      own = K.collection({ ...C, log: '' });
    let log = '';
    const step = s => {
      const r = K.step(own, C, s);
      if (r) log += s;
      return r;
    };
    for (let i = 0; i < 900; i++) step('abcdefg'[i % 7]);
    for (let i = 0; i < 4000 && LIST.some(t => !own.own[t.id]); i++) {
      for (const t of LIST) if (!own.own[t.id]) step(K.makingStep(LIST, t)) || step(K.starStep(LIST, t));
      step('e');
    }
    Object.assign(E.S.jar, { on: true, was: 9999999, days: {} });
    Object.assign(E.S.packs, { seed: C.seed, keys: '', free: 12, log });
    E.saveNow();
    Object.assign(window, {
      ui,
      E,
      LIST,
      LV: lv.journey.slice(0, 1).map(l => String(l.s)),
      nap: ms => new Promise(r => setTimeout(r, ms)),
    });
  });
module.exports = { PARTS, full, measure, lock, unlock, server, nap, VIEWS, BUDGET, SAVE, RUNS, HZ }; // for moves-fps.cjs and night.cjs
if (require.main === module)
  (async () => {
    await quilt;
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const b = await launch({ bundled: true, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] }),
      rows = [],
      seen = new Set(),
      bad = [];
    for (const view of (process.env.VIEW || 'phone,desk').split(',')) {
      const V = VIEWS[view],
        [width, height] = V.size,
        c = await b.newContext({
          viewport: { width, height },
          deviceScaleFactor: V.dots,
          isMobile: V.touch,
          hasTouch: V.touch,
          colorScheme: process.env.NIGHT ? 'dark' : 'light',
        }),
        p = await c.newPage(),
        d = await c.newCDPSession(p),
        errs = new Set();
      p.on('pageerror', e => errs.add(e.message));
      await c.addInitScript(s => {
        if (top === window && !localStorage.pepperdoku1) localStorage.pepperdoku1 = s;
      }, JSON.stringify(SAVE)); // not in the frame of a pack: the page would take it for another tab
      /* There is no graphics chip here, and drawing by hand holds up the page for up to half a second. A phone draws beside the page, and takes the pictures of a film straight from its film chip, so both are left out: everything else the page does for it still counts. GPU=1 draws */
      if (!process.env.GPU)
        await c.addInitScript(() => {
          for (const P of [self.WebGL2RenderingContext, self.WebGLRenderingContext])
            if (P) {
              const f = P.prototype;
              f.drawArrays = f.drawElements = f.drawArraysInstanced = f.drawElementsInstanced = f.finish = () => {};
              const up = f.texImage2D;
              f.texImage2D = function (...a) {
                if (!(a.at(-1) instanceof HTMLVideoElement)) return up.apply(this, a);
              };
            }
          const d = CanvasRenderingContext2D.prototype,
            old = d.drawImage;
          d.drawImage = function (i, ...a) {
            if (!i?.gl) return old.call(this, i, ...a);
          };
          const g = HTMLCanvasElement.prototype,
            get = g.getContext;
          g.getContext = function (t, o) {
            if (/webgl/.test(t)) this.gl = true;
            return get.call(this, t, o);
          };
          if (self.OffscreenCanvas) {
            const o = OffscreenCanvas.prototype,
              h = o.getContext;
            o.getContext = function (t, x) {
              if (/webgl/.test(t)) this.gl = true;
              return h.call(this, t, x);
            };
          }
        });
      await p.goto(`http://localhost:${server.address().port}/`);
      await nap(1000);
      await full(p);
      await nap(3000);
      const home = async () => {
        await p.evaluate(async () => {
          E.S.acct.on = true;
          /* opening a pack goes without the account */ ui.closeSheet();
          if (ui.cur.id === 'open') {
            ui.goBack();
            await nap(600);
          }
          /* a pack that is left another way stays half open */ if (E.G) E.quit();
          ui.home(0);
        });
        await nap(1000);
      };
      const judge = async (name, before, fn) => {
        const [least, most] = OWN[`${view} ${name}`] || BUDGET[view],
          all = [];
        let best;
        for (let i = 0; i < RUNS; i++) {
          await lock();
          try {
            await before();
            await d.send('Emulation.setCPUThrottlingRate', { rate: V.slow });
            await nap(150);
            const r = await measure(b, p, fn, GL.test(name));
            all.push(`${r.fps}/${Math.round(r.longest)}`);
            if (!best || r.fps - r.longest / 10 > best.fps - best.longest / 10) best = r;
          } finally {
            await d.send('Emulation.setCPUThrottlingRate', { rate: 1 });
            unlock();
          }
          if (best.fps >= least && best.longest <= most) break;
        }
        const ok = best.fps >= least && best.longest <= most;
        rows.push({ view, name, ...best });
        if (!ok) bad.push(`${view} ${name}`);
        console.log(
          `${ok ? 'ok  ' : 'FAIL'} ${view.padEnd(5)} ${name.padEnd(24)} ${String(best.fps).padStart(2)} in the worst second, longest job ${String(best.longest).padStart(5)} ms${ok ? '' : `   (budget ${least} and ${most} ms, runs ${all.join(' ')})`}`,
        );
        if (process.env.WHY || !ok) best.why.forEach(w => console.log('       ' + w));
      };
      for (const part in PARTS)
        if (!ONLY || ONLY.includes(part))
          for (const name in PARTS[part]) {
            if (PAGE && !PAGE.test(name)) continue;
            const [code, id, wait = 1700, first] = PARTS[part][name],
              run = c =>
                typeof c === 'string'
                  ? p.evaluate(c => {
                      (0, eval)(c);
                    }, c)
                  : c(p, d, V.touch),
              open = () => run(code),
              there = async () => {
                const at = await p.evaluate(() => ui.cur.id);
                if (at === id) seen.add(id);
                else {
                  console.log(`FAIL ${view} ${name}: ${at} is there and not ${id}`);
                  bad.push(`${view} ${name} did not open`);
                }
              };
            await judge(
              name,
              async () => {
                await home();
                if (first) {
                  await run(first);
                  await nap(2000);
                }
              },
              async () => {
                await open();
                await nap(wait);
              },
            );
            await there();
            const box = await p.evaluate(() => {
              const e = [ui.cur, ...ui.cur.querySelectorAll('*')].find(
                e =>
                  /auto|scroll/.test(getComputedStyle(e).overflowY) &&
                  e.scrollHeight > e.clientHeight + 40 &&
                  e.clientHeight > 100,
              );
              if (!e) return null;
              const r = e.getBoundingClientRect();
              return [r.x + r.width / 2, r.y + 20, r.y + r.height - 30];
            });
            if (box)
              await judge(
                name + ', scrolled',
                async () => {
                  await home();
                  if (first) {
                    await run(first);
                    await nap(2000);
                  }
                  await open();
                  await nap(wait);
                },
                () => scroll(p, d, V.touch, box),
              );
          }
      for (const e of errs) {
        console.log('FAIL', view, 'error on the page:', e);
        bad.push(`${view} error`);
      }
      await c.close();
    }
    if (!ONLY && !PAGE)
      for (const [, id] of fs.readFileSync(GAME + '/index.html', 'utf8').matchAll(/<section class="scr" id="(\w+)"/g))
        if (!seen.has(id) && !/^(find|letter)$/.test(id)) {
          /* these two are empty: #seek took the place of one, #update of the other */ console.log(
            `FAIL nobody looked at #${id}: add it to PARTS`,
          );
          bad.push(id);
        }
    await b.close();
    server.close();
    console.log(
      `\n${rows.length} measured. The slowest: ${[...rows]
        .sort((a, b) => a.fps - b.fps || b.longest - a.longest)
        .slice(0, 5)
        .map(r => `${r.view} ${r.name} ${r.fps} (${r.longest} ms)`)
        .join(', ')}`,
    );
    console.log(bad.length ? `fps FAILS ${bad.length}: ${bad.join(', ')}` : 'fps: all passed');
    process.exit(bad.length ? 1 : 0);
  })().catch(e => {
    unlock();
    console.log(e);
    process.exit(1);
  });
