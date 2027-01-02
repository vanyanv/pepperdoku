// Signing in, the account, friends, player pages, asks, the lookout, the hello, the letter and the tour, with a pretend server.
// node tests/browser/social.cjs            Chrome
// ENGINE=webkit xvfb-run -a -s "-screen 0 1400x1100x24" node tests/browser/social.cjs    the engine Safari uses, for layout
// SHOTS=folder keeps pictures. GAME=folder tests another copy of the game. FALL=folder is looked in for files the game folder lacks.
const http = require('http'),
  fs = require('fs'),
  path = require('path'),
  paths = require('../paths.cjs'),
  { launch } = require('../lib/browser.cjs'),
  { SHOTS, picture } = require('../lib/pictures.cjs'),
  { report } = require('../lib/report.cjs'),
  { nap } = require('../lib/wait.cjs'),
  { startWebKit } = require('../lib/webkit.cjs');
const GAME = path.resolve(process.env.GAME || paths.GAME),
  FALL = process.env.FALL,
  WEB = process.env.ENGINE === 'webkit',
  ONLY = process.env.ONLY,
  /** SIZE=320x568,402x874x2,keys looks at those only (x2: text twice as large, keys: with the keyboard up) */
  isAsked = size => !process.env.SIZE || process.env.SIZE.split(',').includes(size),
  { ok, end } = report(WEB ? 'social in WebKit' : 'social', { quiet: true });

/* ---------- the pretend server: one player who may look after the board, and a crowd ---------- */
const EVIL = '<img src=x onerror=boom()>',
  NAMES = ['SofaPirate', EVIL, 'Moon Whisker', 'WWWWWWWWWWWWWW', 'Pim', 'Zoë', 'ÀÉÎÕÜ', 'Ник', 'O’Malley', 'a&b"c'];
let W;
const fresh = () => ({
  calls: [],
  on: false,
  name: '',
  boss: true,
  down: false,
  shy: false,
  closed: false,
  friends: ['SofaPirate', 'Pim'],
  asks: ['WWWWWWWWWWWWWW', EVIL],
  sent: ['Zoë'],
  link: 'abcdefghjk',
  code: '482913',
});
W = fresh();
const how = { perfect: 61, one: 20, more: 9 },
  me = () => ({
    email: 'you@example.com',
    name: W.name,
    points: 774,
    levels: 90,
    rank: 214,
    days: 12,
    best: 9000,
    asks: W.asks.length,
    pals: W.friends.length,
    how,
    boss: W.boss,
    ...(W.suits && { suits: true }),
    rev: 1,
  });
const pals = () => ({
  ok: true,
  shy: W.shy,
  closed: W.closed,
  takeback: true,
  friends: W.friends.map((name, i) => ({ name, levels: 5, points: 100 * i, fav: 'globe', wear: 'bee', mine: true })),
  asks: W.asks,
  wears: { [EVIL]: 'pirate', WWWWWWWWWWWWWW: '"><img src=x onerror=boom()>' },
  sent: W.sent,
});
/** The lists of version 2: most points first. */
function list(q) {
  const span = q.get('span'),
    day = span === 'day',
    f = q.get('of') === 'friends',
    me = W.on && W.name,
    crowd = f ? W.friends : NAMES.concat(Array.from({ length: 40 }, (_, i) => 'Player ' + i)),
    wear = ['frostqueen', 'knit', 'cowgirl', 'none', 'bee'],
    ends = Date.UTC(2027, 0, 4);
  const one = (name, i, mine) => ({
      name,
      me: !!mine,
      wear: mine ? 'pirate' : wear[i % 5],
      levels: 9,
      perfect: Math.max(0, 17 - i * 4),
      points: Math.max(0, 1240 - i * 300),
    }),
    own = { ...one(W.name, 1, true), perfect: 14, points: 1085 };
  let rows = f
    ? [...crowd.map((n, i) => one(n, i && i + 1)), ...(me ? [own] : [])]
    : crowd.map((n, i) => ({ ...one(n, i), perfect: 96 - i, points: 14000 - i * 60 }));
  if (W.empty) rows = rows.map(r => ({ ...r, perfect: 0, points: 0, rank: null, total: null }));
  if (day) {
    rows = rows
      .map((r, i) => ({
        ...r,
        total: r.me ? 143000 : 61000 + (i + 1) * 9000 + (i % 3 ? 0 : 120000),
        extra: r.me || i % 3 ? 0 : 120000,
        perfect: !!(r.me || i % 3),
        points: 40,
      }))
      .sort((a, b) => a.total - b.total);
    if (f && rows.length > 4)
      for (let n = 0; n < 2; n++)
        rows.push({
          ...rows.splice(
            rows.findIndex((r, i) => i > 2 && !r.me),
            1,
          )[0],
          total: null,
          extra: 0,
          perfect: false,
          points: 0,
          rank: null,
        });
  } else if (!W.empty) rows.sort((a, b) => b.points - a.points);
  rows = rows.map((r, i) => ({ rank: r.total === null || W.empty ? null : i + 1, ...r })).slice(0, 50);
  const out = me && !f,
    last = span === 'last';
  if (last) rows = rows.filter((r, i) => i < 3 || r.me);
  const low = { ...own, rank: 214, total: 222000, extra: 0, perfect: day ? true : 14, points: day ? 40 : 1085 };
  return {
    rows: out ? [...rows, low] : rows,
    me: me ? (f ? { ...rows.find(r => r.me), ...(last && { before: 935 }) } : low) : null,
    of: f ? rows.length : 300,
    ends,
    near: out
      ? [
          {
            ...low,
            me: false,
            name: 'Pudding',
            wear: 'none',
            rank: 213,
            total: 219000,
            perfect: day ? false : 15,
            points: day ? 20 : 1105,
          },
          {
            ...low,
            me: false,
            name: 'Waffles',
            wear: 'bee',
            rank: 215,
            total: 229000,
            perfect: day ? true : 13,
            points: day ? 40 : 1060,
          },
        ]
      : [],
  };
}
const no = (s, error) => {
  throw { s, error };
};
const DO = {
  code: b => (/nobody/.test(b.email) ? no(400, 'That email doesn’t look right.') : { ok: true }),
  enter: b => {
    if (b.otp !== W.code) no(400, 'That’s not the code. Check the newest email.');
    W.on = true;
    return { ...me(), isNew: !W.name, save: null };
  },
  name: b => {
    if (/pepper/i.test(b.name)) no(400, 'Somebody already has that name.');
    W.name = b.name;
    return { name: b.name };
  },
  me: () => (W.on ? me() : no(401, 'signed out')),
  sync: b => ({ ok: true, rev: (b.rev || 0) + 1 }),
  out: () => {
    W.on = false;
    return { ok: true };
  },
  delete: () => {
    W.on = false;
    W.name = '';
    return { ok: true };
  },
  rivals: () => ({
    ok: true,
    calm: false,
    on: null,
    ask: null,
    friends: W.friends.map((name, i) => ({ id: 'r' + i, name, awake: !i, won: 1, lost: 2 })),
  }),
  friends: pals,
  invite: b => {
    if (b.fresh) W.link = 'zzzzzzzzzz';
    return { ok: true, code: W.link };
  },
  inviter: b =>
    b.code === 'mmmmmmmmmm'
      ? no(404, 'This link doesn’t work any more. Ask your friend for a new one.')
      : { ok: true, name: 'Moon Whisker', fav: '', wear: 'pirate' },
  befriend: () => {
    W.sent.push('Moon Whisker');
    return { ...pals(), name: 'Moon Whisker', now: false };
  },
  shy: b => {
    W.shy = b.on;
    return pals();
  },
  closed: b => {
    W.closed = b.on;
    return pals();
  },
  ask: b => {
    if (b.name === 'nobody') no(404, 'Pepper doesn’t know anybody by that name. Check how it’s spelled.');
    W.sent.push(b.name);
    return { ...pals(), name: b.name, now: false };
  },
  answer: b => {
    W.asks = W.asks.filter(n => n !== b.name);
    if (b.yes && !W.late) W.friends.push(b.name); // late: the request was taken back
    return pals();
  },
  asks: () => ({ ok: true, asks: W.asks.length, pals: W.friends.length }),
  takeback: b => {
    W.sent = W.sent.filter(n => n !== b.name);
    return pals();
  },
  unfriend: b => {
    W.friends = W.friends.filter(n => n !== b.name);
    return pals();
  },
  finish: () => ({ ok: true }),
  trouble: b => {
    W.trouble = b;
    return { ok: true };
  },
  packs: () => no(503, 'later'),
  report: () => ({ ok: true }),
  solve: () => ({ ok: true, points: 774, levels: 90 }),
  chest: () => no(400, 'no'),
  open: () => ({ ok: true }),
  leave: () => ({ ok: true }),
  start: () => ({ ok: true }),
  deal: () => no(400, 'no'),
  review: () => ({
    ok: true,
    at: '2026-12-27T00:00:00.000Z',
    players: [
      {
        id: 'a',
        name: EVIL,
        points: 9000,
        levels: 300,
        odd: 'fast',
        today: 4,
        typical: 3000,
        size: 8,
        signs: [{ why: 'order', c: 9, of: 10 }],
        read: 10,
        more: 0,
      },
      { id: 'b', name: 'Pim', points: 300, levels: 10, odd: null, today: 0, signs: [], read: 10, more: 0 },
    ],
    times: [],
    troubles: [
      {
        id: 'c',
        name: null,
        what: 'load',
        about: '2.9.0 390x844 Safari iOS',
        text: '',
        at: '2026-12-27T00:00:00.000Z',
      },
      {
        id: 'd',
        name: EVIL,
        what: 'cards',
        about: '2.9.0 390x844 Safari iOS',
        text: EVIL,
        at: '2026-12-27T00:00:00.000Z',
      },
    ],
    reports: [{ id: 'a', name: EVIL, total: 2, names: 1, others: 1, was: [EVIL], odd: 'fast' }],
  }),
  judge: () => ({ ...DO.review(), players: [], reports: [], troubles: [] }),
};
const TYPES = {
  js: 'text/javascript',
  css: 'text/css',
  html: 'text/html',
  webp: 'image/webp',
  woff2: 'font/woff2',
  json: 'application/json',
  jpg: 'image/jpeg',
  png: 'image/png',
  svg: 'image/svg+xml',
};
const server = http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x'),
    send = (s, j) => {
      r.writeHead(s, { 'content-type': 'application/json' });
      r.end(JSON.stringify(j));
    };
  if (u.pathname.startsWith('/api/')) {
    if (W.down) return r.destroy();
    let b = '';
    for await (const c of q) b += c;
    b = b ? JSON.parse(b) : null;
    W.calls.push(b?.do || u.search);
    if (W.slow) await nap(W.slow);
    try {
      if (b) return send(200, DO[b.do](b));
      const book = u.searchParams.get('book'),
        near = W.friends.includes(book) || (book === W.name && u.searchParams.get('as') !== 'anybody');
      if (book === 'Zoë') return send(200, { name: book, near: false, closed: true, wear: 'pirate' });
      if (book && !near)
        return send(200, {
          name: book,
          near,
          title: 3,
          levels: 90,
          fav: 'moon',
          wear: 'pirate',
          card: 'moon globe northern',
        });
      if (book)
        return send(200, {
          near,
          ...(book !== W.name && { duel: { won: 4, lost: 3, last: [true, false, false, true, true] } }),
          name: book,
          how,
          naps: 1200,
          rank: 12,
          points: 3040,
          levels: 90,
          streak: 26,
          rush: 14,
          own: { moon: 1, globe: 2 },
          shiny: {},
          fav: 'moon',
        });
      return send(200, list(u.searchParams));
    } catch (e) {
      if (!e.s) console.log('server', b, e);
      return send(e.s || 500, { error: e.error });
    }
  }
  const f = u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname.slice(1));
  if (f === 'frame') {
    r.writeHead(200, { 'content-type': 'text/html' });
    return r.end('<body style="margin:0">');
  }
  for (const d of [GAME, FALL, path.join(__dirname, '../../site/src')].filter(Boolean)) {
    const p = path.join(d, f);
    if (p.startsWith(d) && fs.existsSync(p) && fs.statSync(p).isFile()) {
      let t = fs.readFileSync(p);
      if (f === 'index.html')
        t = String(t).replace(
          '</title>',
          '</title><meta name="pd-api" content="/api/board"><meta name="pd-duel" content="1">',
        );
      r.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream' });
      return r.end(t);
    }
  }
  r.writeHead(404);
  r.end();
});

/* ---------- states ---------- */
const days = Object.fromEntries(
  Array.from({ length: 9 }, (_, i) => [
    new Date(Date.now() - i * 864e5 - 864e5 * (i > 6)).toISOString().slice(0, 10),
    { ms: 60000 + i * 17000, stars: i % 3 ? 3 : 2 },
  ]),
);
const OLD = {
  seen: '1.21.0',
  age: { ok: true, under: 0 },
  join: { lvl: true, rare: 3, day: '' },
  lvl: 57,
  stars: { 0: 3, 1: 3, 2: 2, 3: 1 },
  best: { 0: 21000, 7: 40000, 20: 71000, 40: 99000 },
  fast: { 9: 120000, 10: 240000, 11: 420000 },
  daily: days,
  naps: 1412,
  rush: { best: 12, runs: 4 },
  endless: { n: 8, tier: 2, won: 31 },
  packs: { seed: '', keys: '', free: 10, log: '' },
};
const READ = { ...OLD, seen: '99.0.0' },
  IN = {
    ...READ,
    me: { key: '', name: 'NapInspector' },
    acct: { on: true, email: 'you@example.com', near: true, pals: 2, asks: 2, points: 774, levels: 90, rank: 214, how },
  },
  NEW = { ...READ, lvl: 0, daily: {}, stars: {}, best: {}, fast: {}, naps: 0, age: { ok: false, under: 0 } };
const go = (...a) => ({ do: `await ui.go(${a.map(x => JSON.stringify(x)).join(',')})` });

/** Every screen, how to get there, and what it is called in the pictures. `on` signs the pretend player in. */
const SCREENS = {
  hello: { state: null, wait: '#hello:not([hidden])' },
  update: { state: OLD, wait: '#update:not([hidden])' },
  news: { ...go('news') },
  duel: { ...go('duel') },
  gift: { ...go('gift') },
  giftone: { state: { ...OLD, seen: '2.0.0', packs: { seed: '', keys: '', free: 1, log: '' } }, ...go('gift') },
  age: { state: NEW, ...go('age') },
  agebad: { state: NEW, do: `await ui.go('age'); q('#age .go').click()` },
  young: { ...go('young') },
  email: { ...go('email') },
  emailbad: { do: `await ui.go('email'); q('#email input').value='nap@sofa'; q('#email .go').click()` },
  code: {
    do: `await people.sendCode('a.very.long.address.of.somebody@somewhere.example.com'); await ui.go('email'); q('#email input').value='a.very.long.address.of.somebody@somewhere.example.com'; q('#email .go').click(); await nap(300)`,
    wait: '#code:not([hidden])',
  },
  codebad: {
    do: `await people.sendCode('you@example.com'); await ui.go('email'); q('#email input').value='you@example.com'; q('#email .go').click(); await nap(300); const i=q('#code input'); i.value='111111'; i.dispatchEvent(new Event('input',{bubbles:true})); await nap(300)`,
    wait: '#code .err:not([hidden])',
  },
  nick: { on: 1, do: `await ui.go('nick')` },
  nickbad: {
    on: 1,
    do: `await ui.go('nick'); q('#nick input').value='Pepper'; q('#nick .go').click(); await nap(300)`,
    wait: '#nick .err:not([hidden])',
  },
  seek: { on: 1, do: `await ui.lazy('social'); await ui.go('seek')` },
  hi: { on: 1, ...go('hi') },
  hiback: { on: 1, ...go('hi', true) },
  account: { on: 1, ...go('account') },
  signout: { on: 1, do: `await ui.go('account'); q('[data-k=out]').click()` },
  erase: { on: 1, do: `await ui.go('account'); q('[data-k=del]').click()` },
  gone: { ...go('gone') },
  guard: { ...go('guard') },
  guardcard: {
    do: `const {LIST}=await import(MODULES.data); await ui.go('guard', LIST.find(c=>!c.outfit&&c.r===2)); await nap(400)`,
  },
  guardsuit: {
    do: `const {LIST}=await import(MODULES.data); await ui.go('guard', LIST.find(c=>c.outfit)); await nap(300)`,
  },
  friends: { on: 1, ...go('table') },
  everyone: { on: 1, do: `E.S.acct.side='all'; await ui.go('table')` },
  today: { on: 1, do: `E.S.acct.side='all'; await ui.go('table'); q('[data-span=day]').click()` },
  many: { on: 1, crew: 1, ...go('table') },
  todaypals: {
    on: 1,
    crew: 1,
    do: `E.S.daily[E.dayKey()]={ms:143000,stars:3}; await ui.go('table'); q('[data-span=day]').click()`,
  },
  todaynot: { on: 1, do: `delete E.S.daily[E.dayKey()]; await ui.go('table'); q('[data-span=day]').click()` },
  alltime: { on: 1, crew: 1, do: `await ui.go('table'); q('[data-span=all]').click()` },
  alone: { on: 1, crew: 0, ...go('table') },
  newweek: { on: 1, empty: 1, ...go('table') },
  how: { on: 1, do: `await ui.go('table'); await nap(500); q('[data-how]').click()` },
  howday: { on: 1, do: `await ui.go('table'); q('[data-span=day]').click(); await nap(500); q('[data-how]').click()` },
  winlevel: {
    on: 1,
    crew: 1,
    do: `const { answerColumn: colOf }=await import(MODULES.logic); await people.standings('best',true); await E.play(); for(let i=0;i<60&&(!E.G||ui.cur.id!=='play');i++)await nap(50); await nap(500); const g=E.G; for(let y=0;y<g.n;y++){E.guess(y*g.n+colOf(g.s,y),false,true);await nap(60)}`,
    wait: '#end:not([hidden])',
  },
  over: { on: 1, crew: 1, do: `await ui.go('table'); await nap(1100); q('[data-last]').click(); await nap(300)` },
  tableout: { do: `E.S.acct.near=true; await ui.go('table')` },
  player: { on: 1, do: `E.S.acct.near=false; (await import(MODULES.openPlayer)).openPlayer('Moon Whisker')` },
  friend: { on: 1, do: `(await import(MODULES.openPlayer)).openPlayer('SofaPirate')` },
  me: { on: 1, ...go('who') },
  more: {
    on: 1,
    do: `await (await import(MODULES.openPlayer)).openPlayer('SofaPirate'); q('#who .acts button:last-child').click()`,
  },
  stats: { on: 1, ...go('stats') },
  statsnew: { state: { ...NEW, lvl: 1 }, ...go('stats') },
  medays: { on: 1, do: `await ui.go('who'); q('#who [data-key] [role=tab]:nth-child(2)').click()` },
  merecords: { on: 1, do: `await ui.go('who'); q('#who [data-key] [role=tab]:nth-child(3)').click()` },
  mecards: { on: 1, do: `await ui.go('who'); q('#who [data-key] [role=tab]:nth-child(4)').click()` },
  mefriends: { on: 1, do: `await ui.go('who'); q('#who [data-key] [role=tab]:nth-child(5)').click()` },
  meout: { ...go('who') },
  menew: { state: NEW, ...go('who') },
  friendtwo: {
    on: 1,
    do: `await people.pals(); await (await import(MODULES.openPlayer)).openPlayer('SofaPirate'); q('#who [data-key] [role=tab]:nth-child(2)').click()`,
  },
  friendnumbers: {
    on: 1,
    do: `await people.pals(); await (await import(MODULES.openPlayer)).openPlayer('SofaPirate'); q('#who [data-key] [role=tab]:nth-child(3)').click()`,
  },
  shut: { on: 1, do: `await people.pals(); (await import(MODULES.openPlayer)).openPlayer('Zoë')` },
  wide: { on: 1, do: `await people.pals(); (await import(MODULES.openPlayer)).openPlayer('WWWWWWWWWWWWWW')` },
  paws: { on: 1, ...go('paws') },
  pawsnumbers: { on: 1, do: `await ui.go('paws'); q('#paws [data-key] [role=tab]:nth-child(2)').click()` },
  records: { on: 1, ...go('records') },
  recordsrest: { on: 1, do: `await ui.go('records'); q('#records [data-key] [role=tab]:nth-child(2)').click()` },
  recordsnew: { state: { ...NEW, lvl: 1 }, ...go('records') },
  sees: { on: 1, do: `await people.pals(); await ui.go('sees')` },
  seesfriends: {
    on: 1,
    do: `await people.pals(); await ui.go('sees'); q('#sees [data-key] [role=tab]:nth-child(2)').click()`,
  },
  seesyou: {
    on: 1,
    do: `await people.pals(); await ui.go('sees'); q('#sees [data-key] [role=tab]:nth-child(3)').click()`,
  },
  poster: { on: 1, ...go('poster') },
  asks: { on: 1, do: `await people.pals(); await ui.go('asks')` },
  asksent: { on: 1, do: `await people.pals(); await ui.go('asks', 'sent')` },
  askfriends: { on: 1, crew: 2, do: `await people.pals(); await ui.go('asks', 'friends')` },
  invite: { on: 1, do: `await ui.go('table'); (await ui.lazy('social')).inviteFriend()` },
  review: { on: 1, ...go('review') },
  linked: { state: READ, hash: '#friend=abcdefghjk', wait: '#sheet:not([hidden])' },
  settings: { ...go('settings') },
  wrong: { do: `await ui.go('settings'); q('[data-k=trouble]').click()` },
  wrongsay: {
    on: 1,
    do: `await ui.go('settings'); q('[data-k=trouble]').click(); await nap(200); q('[data-a=cards]').click()`,
  },
  month: { ...go('month') },
  dayend: {
    on: 1,
    do: `const { answerColumn: colOf }=await import(MODULES.logic); const d=E.dayKey(); delete E.S.daily[d]; await E.playDaily(); for(let i=0;i<60&&(!E.G||ui.cur.id!=='play');i++)await nap(50); await nap(500); const g=E.G; for(let y=0;y<g.n;y++){E.guess(y*g.n+colOf(g.s,y),false,true);await nap(60)}`,
    wait: '#end:not([hidden])',
  },
  put: {
    on: 1,
    do: `Object.defineProperty(navigator,'userAgent',{value:'iPhone'}); (await import('/parts/install-sheet.js')).open()`,
  },
  tour: { do: `(await ui.lazy('tour')).tour()` },
  tour2: { do: `(await ui.lazy('tour')).tour(); q('#tour .go').click(); await nap(400)` },
  tour4: { do: `(await ui.lazy('tour')).tour(); for (let i=0;i<4;i++) { q('#tour .go').click(); await nap(450); }` },
  tour6: { do: `(await ui.lazy('tour')).tour(); for (let i=0;i<5;i++) { q('#tour .go').click(); await nap(450); }` },
};
const PRE = `const nap=ms=>new Promise(r=>setTimeout(r,ms)), q=s=>document.querySelector(s); const ui=await import(MODULES.ui),{E}=await import(MODULES.engine),{people}=await import(MODULES.account);`;
/** Whatever is cut off, too small, outside the screen or under something else. Runs in the page. */
const LOOK = `const out=[], tx0=parseFloat(getComputedStyle(document.documentElement).fontSize)/16; if(tx0>1.5&&!document.querySelector('#app').classList.contains('huge'))out.push('text did not grow'); const W=innerWidth, H=innerHeight, sheet=document.querySelector('#sheet:not([hidden])'), S=sheet||ui.cur, V=e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.visibility!=='hidden'&&!e.closest('[hidden],.vh')}, keys=arguments0;
  const name=e=>(e.id||e.className||e.tagName)+' "'+(e.textContent||e.ariaLabel||'').trim().slice(0,24)+'"', scroller=e=>{for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){const o=getComputedStyle(p);if(/auto|scroll/.test(o.overflowY)&&p.scrollHeight>p.clientHeight+1)return p}return null};
  if(document.documentElement.scrollWidth>W)out.push('page wider');
  const touring=document.querySelector('#home.touring')&&ui.cur.id==='home', root=touring?document.querySelector('#tour'):S;
  for(const e of root.querySelectorAll('button,input,select')){if(!V(e)||e.classList.contains('out'))continue;const r=e.getBoundingClientRect();if(r.width<43.5&&!e.closest('.days,.cal,.pf-paws')||r.height<43.5)out.push('small '+name(e)+' '+Math.round(r.width)+'x'+Math.round(r.height));if(!scroller(e)&&!touring&&(r.left<-1||r.right>W+1||r.top<-1||r.bottom>H-keys+1)&&!e.closest('.fan'))out.push('outside '+name(e)+' '+Math.round(r.top)+'-'+Math.round(r.bottom));}
  for(const e of root.querySelectorAll('.slab b,.slab i,.acts button,.line span:first-child,.line small,.row span:first-child,.err,.ask p,.fine,.facts dt,.facts dd,.keep dt,.keep dd,.says p,h2,.seg button')){if(!V(e))continue;const c=getComputedStyle(e);if(parseFloat(c.fontSize)<14.9)out.push('tiny text '+name(e)+' '+c.fontSize);if(e.scrollWidth>e.clientWidth+(e.closest('.row')?5:e.matches('.slab b')?3:1)&&c.display!=='inline'&&c.textOverflow!=='ellipsis')out.push('wide '+name(e)+' '+e.scrollWidth+'>'+e.clientWidth);}
  const slab=root.querySelector(':scope>.slab');if(slab&&V(slab)&&!ui.land.matches){const i=slab.querySelector('i'),a=root.querySelector('.acts');if(V(i)&&i.textContent){const b=i.getBoundingClientRect().bottom,t=a?a.getBoundingClientRect().top:H;if(b>t+1)out.push('note under buttons '+Math.round(b-t))}}
  const s=document.querySelector('.scr:not([hidden]) .form .six, .scr:not([hidden]) .form .big');if(s&&!sheet){const r=s.getBoundingClientRect(),a=S.querySelector('.acts .go').getBoundingClientRect();for(const [n,x] of [['field',r],['button',a]]){const el=document.elementFromPoint(x.left+x.width/2,x.top+x.height/2);if(!el||x.bottom>H-keys+1||x.top<0||!(S.querySelector('.form').contains(el)||el.closest('.acts')))out.push(n+' covered at '+Math.round(x.top)+'-'+Math.round(x.bottom))}}
  const inp=S.querySelector('.form .big, .form .six, .form .two');if(inp&&!sheet){const r=inp.getBoundingClientRect(),sl=S.querySelector('.slab').getBoundingClientRect();if(!ui.land.matches&&r.bottom>sl.top+1)out.push('field under the slab '+Math.round(r.bottom-sl.top))}for(const e of S.querySelectorAll('.fit')){if(e.closest('#pager'))continue;const r=e.firstElementChild.getBoundingClientRect(),o=getComputedStyle(e.firstElementChild);if(o.visibility!=='hidden'&&V(e)&&(r.left<-14||r.right>W+14))out.push('word outside')}
  for(const i of S.querySelectorAll('img'))if(!i.closest('#pager')&&i.complete&&!i.naturalWidth&&i.getAttribute('src'))out.push('no picture '+i.getAttribute('src'));
  return [...new Set(out)];`;
const SIZES = [
  [280, 653],
  [320, 568],
  [375, 667],
  [402, 874],
  [844, 390],
  [768, 1024],
  [1440, 900],
  [320, 568, 2],
  [402, 874, 2],
  [844, 390, 2],
];
/* What a phone's keyboard leaves: width, height, keyboard. */
const KEYS = [
  [320, 568, 260],
  [375, 667, 260],
  [402, 874, 336],
  [568, 320, 200],
  [844, 390, 210],
  [320, 568, 260, 2],
  [280, 653, 280],
];
const pick = o => Object.entries(o).filter(([k]) => !ONLY || ONLY.split(',').includes(k));

async function chrome(at) {
  const b = await launch(),
    errs = [];
  const open = async (
    state,
    { W: w = 402, H: h = 874, tx, hash = '', on, crew, empty, calm, wait, keys = 0, ...o } = {},
  ) => {
    W = fresh();
    W.empty = empty;
    if (calm) W.asks = []; // nobody asks
    if (crew === 1) W.friends = ['Moon Whisker', 'Pim', 'Zoë', 'SofaPirate', 'WWWWWWWWWWWWWW'];
    if (crew === 2) W.friends = NAMES.concat(Array.from({ length: 13 }, (_, i) => 'Player ' + i));
    if (crew === 0) W.friends = [];
    W.on = !!on;
    if (on) W.name = 'NapInspector';
    const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, ...o }),
      p = await c.newPage();
    p.errs = [];
    p.on('pageerror', e => {
      p.errs.push(e.message);
      errs.push(e.message);
    });
    await p.addInitScript(
      ([s, tx]) => {
        if (!sessionStorage.x) {
          sessionStorage.x = 1;
          if (s) localStorage.setItem('pepperdoku1', s);
        }
        window.boom = () => {
          throw new Error('a nickname ran as code');
        };
        if (tx) {
          const big = () => {
            const r = document.documentElement;
            if (r) r.style.fontSize = 16 * tx + 'px';
            return !!r;
          };
          if (!big())
            new MutationObserver((_, o) => {
              if (big()) o.disconnect();
            }).observe(document, { childList: true });
        }
      },
      [state && JSON.stringify(state), tx],
    );
    if (keys)
      await p.addInitScript(k => {
        const v = window.visualViewport;
        const on = true;
        Object.defineProperty(v, 'height', { get: () => (on ? innerHeight - k : innerHeight) });
      }, keys);
    await p.goto(at + hash);
    await p
      .waitForFunction(() => document.querySelector('#pager .poster .slab b')?.textContent, null, { timeout: 8000 })
      .catch(e => {
        throw new Error('the game never started: ' + (p.errs[0] || e.message));
      });
    await p.waitForTimeout(150);
    p.js = t => p.evaluate(`(async()=>{${PRE}${t}})()`);
    p.look = () => p.evaluate(`(async()=>{${PRE}const arguments0=${keys};${LOOK}})()`);
    return p;
  };
  const visit = async (n, s, o) => {
    const p = await open(s.state !== undefined ? s.state : s.on ? IN : READ, {
      on: s.on,
      hash: s.hash,
      crew: s.crew,
      empty: s.empty,
      ...o,
    });
    if (s.do) await p.js(s.do);
    if (s.wait) await p.waitForSelector(s.wait, { timeout: 6000 });
    await p.waitForTimeout(700);
    return p;
  };
  const jobs = [];
  if (process.env.PART !== 'flow')
    for (const [w, h, tx] of SIZES)
      if (isAsked(`${w}x${h}${tx ? 'x' + tx : ''}`))
        for (const [n, s] of pick(SCREENS))
          jobs.push([`${w}x${h}${tx ? 'x' + tx : ''}-${n}`, n, s, { W: w, H: h, tx }]);
  if (process.env.PART !== 'flow')
    for (const [w, h, k, tx] of KEYS)
      if (isAsked('keys'))
        for (const [n, s] of pick(SCREENS))
          if (/^(email|code|nick|seek)/.test(n))
            jobs.push([`keys-${w}x${h}${tx ? 'x' + tx : ''}-${n}`, n, s, { W: w, H: h, tx, keys: k }]);
  if (process.env.PART === 'look' && !jobs.length) ok(`there is a size ${process.env.SIZE}`, false);
  // one page at a time: the pretend server knows one player
  let dead = 0;
  for (const [name, n, s, o] of jobs) {
    if (dead > 2) {
      ok('the rest, because the game never starts', false);
      break;
    }
    try {
      const p = await visit(n, s, o),
        bad = await p.look();
      await picture(p, name, {
        clip: o.keys ? { x: 0, y: 0, width: o.W, height: o.H - o.keys } : undefined,
      });
      ok(name, !bad.length && !p.errs.length, bad.concat(p.errs).slice(0, 4).join(' | '));
      await p.context().close();
    } catch (e) {
      if (/never started/.test(e.message)) dead++;
      ok(name, false, e.message.split('\n')[0]);
    }
  }
  if (process.env.PART !== 'look')
    await flows(open).catch(e => ok('flows', false, e.stack.split('\n').slice(0, 4).join(' ')));
  ok('no nickname ran as code', !errs.some(e => /nickname ran/.test(e)));
  await b.close();
}

/** The picture that was shared, as the page got it. */
const PIC = async () => {
  const f = window.pic;
  if (!f) return null;
  const i = await createImageBitmap(f),
    b = new Uint8Array(await f.arrayBuffer());
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return { type: f.type, name: f.name, w: i.width, h: i.height, kb: Math.round(f.size / 1024), data: btoa(s) };
};
/* ---------- what players do ---------- */
async function flows(open) {
  {
    // the end of a daily, a word about the game, and the table from a friend's page
    let p = await open({ ...IN, daily: Object.fromEntries(Object.entries(days).slice(1)) }, { on: 1 });
    await p.js(SCREENS.dayend.do);
    await p.waitForSelector('#end:not([hidden])');
    await p.waitForTimeout(1500);
    const t = await p.innerText('#end .extras');
    ok('the daily: the way to mend the streak comes first, alone', /^\s*Mend your streak: 10 days\s*$/.test(t), t);
    {
      const q = await open({ ...IN, daily: Object.fromEntries(Object.entries(days).slice(1, 7)) }, { on: 1 });
      await q.js(SCREENS.dayend.do);
      await q.waitForSelector('#end:not([hidden])');
      await q.waitForTimeout(1500);
      const t = await q.innerText('#end .extras').catch(() => '');
      ok('without a gap it says how you did among friends', /\d(st|nd|rd|th) of 3 friends today/.test(t), t);
      await q.context().close();
    }
    await p.evaluate(() => {
      navigator.canShare = o => !o?.files;
      navigator.share = async o => {
        window.shared = o.text;
        window.pic = o.files?.[0];
      };
    });
    await p.click('#end .acts button:has-text("Share")');
    await p.waitForFunction(() => window.shared);
    ok('no picture where none can be sent', !(await p.evaluate(() => window.pic)));
    await p.evaluate(() => {
      navigator.canShare = () => true;
      window.shared = '';
    });
    await p.waitForTimeout(400);
    await p.click('#end .acts button:has-text("Share")');
    await p.waitForFunction(() => window.shared);
    {
      const f = await p.evaluate(PIC);
      ok('a win is shared with a picture', f?.w === 1080 && f.kb > 40 && f.kb < 600, JSON.stringify(f));
      if (f && SHOTS) fs.writeFileSync(`${SHOTS}/card-win.jpg`, Buffer.from(f.data, 'base64'));
    }
    ok(
      'what is shared leads to the game',
      (await p.evaluate(() => window.shared)).includes(' ' + new URL(p.url()).origin),
      await p.evaluate(() => window.shared),
    );
    await p.context().close();
    p = await open(IN, { on: 1 });
    await p.js(SCREENS.wrongsay.do);
    await p.waitForTimeout(400);
    await p.fill('#panel textarea', ' Pack 3 <b> ');
    await p.click('#panel [data-a=y]');
    await p.waitForTimeout(400);
    ok(
      'what is wrong gets there',
      W.trouble?.what === 'cards' &&
        W.trouble.text === 'Pack 3 <b>' &&
        /^\d+\.\d+\.\d+ 402x874 \w+ \w+$/.test(W.trouble.about),
      JSON.stringify(W.trouble),
    );
    await p.js(
      `E.S.acct.side='all'; await people.pals(); await (await import(MODULES.openPlayer)).openPlayer('SofaPirate'); for (let i=0;i<50&&!q('#who .acts button:last-child');i++) await nap(50); q('#who .acts button:last-child').click(); for (let i=0;i<50&&!q('[data-a=near]');i++) await nap(50); await nap(100); q('[data-a=near]').click(); await nap(400)`,
    );
    ok(
      'the table of a friend is the friends’ side',
      (await p.getAttribute('#table [data-side="0"]', 'aria-pressed')) === 'true',
    );
    await p.context().close();
    p = await open(READ);
    await p.js(SCREENS.wrong.do);
    await p.click('#panel [data-a=board]');
    await p.waitForTimeout(400);
    ok('a guest only picks', W.trouble?.what === 'board' && !('text' in W.trouble), JSON.stringify(W.trouble));
    await p.context().close();
  }
  const cur = p => p.js('return ui.cur.id'),
    until = async (p, id) => {
      for (let i = 0; i < 60; i++) {
        if ((await cur(p)) === id) return p.waitForTimeout(380);
        await p.waitForTimeout(80);
      }
      throw new Error(`never came to ${id}, still at ${await cur(p)}`);
    },
    go = (p, s) => p.click(`#${s} .acts .go`),
    toast = p => p.textContent('#toast'),
    sv = p =>
      p.evaluate(() => {
        dispatchEvent(new Event('pagehide'));
        return JSON.parse(localStorage.pepperdoku1);
      });
  // a new player signs up, with every mistake on the way
  let p = await open(null);
  await until(p, 'hello');
  await p.click('#hello .acts button:nth-child(2)');
  await until(p, 'age');
  await go(p, 'age');
  ok('age: asks for both', /Pick a month and a year/.test(await p.textContent('#age .err')));
  const y = new Date().getFullYear();
  await p.selectOption('#age [data-m]', '0');
  ok('age: the mistake is forgotten', await p.isHidden('#age .err'));
  await p.selectOption('#age [data-y]', String(y - 30));
  await go(p, 'age');
  await p.waitForTimeout(400);
  ok('age: asks once more', /January/.test(await p.textContent('#panel h2')));
  await p.click('[data-a=y]');
  await until(p, 'email');
  ok('email: the field is ready', await p.evaluate(() => document.activeElement.type === 'email'));
  await go(p, 'email');
  ok('email: empty', /Type your email first/.test(await p.textContent('#email .err')));
  await p.fill('#email input', 'nap@sofa');
  await p.keyboard.press('Enter');
  ok('email: not one yet', /doesn’t look like an email/.test(await p.textContent('#email .err')));
  await p.fill('#email input', 'nobody@example.com');
  await go(p, 'email');
  await p.waitForSelector('#email .err:not([hidden])');
  ok(
    'email: the server’s no says what to do',
    /Check it and try again/.test(await p.textContent('#email .err')) &&
      (await p.textContent('#email .go')) === 'Send my code',
  );
  W.down = true;
  await p.fill('#email input', 'you@example.com');
  await go(p, 'email');
  await p.waitForSelector('#email .err:not([hidden])');
  ok('email: offline', /connection and try again/.test(await p.textContent('#email .err')));
  W.down = false;
  W.calls = [];
  await p.evaluate(() => {
    const b = document.querySelector('#email .go');
    b.click();
    b.click();
  });
  await until(p, 'code');
  ok('email: two taps, one mail', W.calls.filter(c => c === 'code').length === 1);
  ok('code: says where it went', /you@example.com/.test(await p.textContent('#code .em')));
  ok(
    'code: a new one has to wait',
    (await p.getAttribute('#code .acts button:nth-child(2)', 'aria-disabled')) === 'true',
  );
  ok(
    'code: iPhone fills it in',
    (await p.getAttribute('#code input', 'autocomplete')) === 'one-time-code' &&
      (await p.getAttribute('#code input', 'inputmode')) === 'numeric',
  );
  await p.keyboard.type('123');
  await go(p, 'code');
  ok('code: too short', /all six digits/.test(await p.textContent('#code .err')));
  await p.keyboard.type('456');
  await p.waitForSelector('#code .err:not([hidden])');
  ok(
    'code: a wrong one',
    /Check the newest email/.test(await p.textContent('#code .err')) &&
      (await p.inputValue('#code input')) === '' &&
      (await cur(p)) === 'code',
  );
  await p.evaluate(() => {
    const d = new DataTransfer();
    d.setData('text', '482 913 is your PepperDoku code');
    document
      .querySelector('#code input')
      .dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true }));
  });
  await until(p, 'nick');
  ok('code: pasted, and signed in', true);
  await go(p, 'nick');
  ok('nick: empty', /tap Pick one/.test(await p.textContent('#nick .err')));
  await p.fill('#nick input', 'Pepper');
  await go(p, 'nick');
  await p.waitForSelector('#nick .err:not([hidden])');
  ok('nick: taken, try another', /Try another/.test(await p.textContent('#nick .err')));
  await p.click('#nick .acts button:nth-child(2)');
  const n = await p.inputValue('#nick input');
  ok('nick: Pick one picks', n.length > 3 && n.length <= 14);
  await p.fill('#nick input', 'a&b"<i>c');
  await go(p, 'nick');
  await until(p, 'hi');
  ok('hi: shows the name as typed', (await p.textContent('#hi .rword')).includes('a&b"<i>c'));
  await go(p, 'hi');
  await until(p, 'home');
  ok('signed up', (await sv(p)).acct.on);
  ok('no errors', !p.errs.length, p.errs[0]);
  // the account
  await p.js(`ui.go('account')`);
  await until(p, 'account');
  await p.click('[data-k=name]');
  await until(p, 'nick');
  ok('nickname: the old one is there', (await p.inputValue('#nick input')) === 'a&b"<i>c');
  await p.fill('#nick input', 'NapInspector');
  await go(p, 'nick');
  await until(p, 'account');
  ok('nickname changed', /changed/.test(await toast(p)) && W.name === 'NapInspector');
  W.down = true;
  await p.click('[data-k=out]');
  await p.waitForTimeout(350);
  await p.click('[data-a=y]');
  await p.waitForTimeout(600);
  ok(
    'sign out offline: stays, and says why',
    /try again/.test(await p.textContent('[data-p]')) && (await sv(p)).acct.on,
    await p.textContent('#panel'),
  );
  W.down = false;
  await p.click('[data-a=y]');
  await until(p, 'hello');
  ok('signed out', !(await sv(p)).acct.on && !W.on);
  await p.context().close();
  p = await open(IN, { on: 1 });
  await p.js(`ui.go('account')`);
  await until(p, 'account');
  await p.click('[data-k=del]');
  await p.waitForTimeout(350);
  await p.click('[data-a=y]');
  await until(p, 'gone');
  ok('deleted', !W.name && !(await sv(p)).acct.on && (await sv(p)).lvl === 0);
  await go(p, 'gone');
  await until(p, 'hello');
  ok('no errors', !p.errs.length, p.errs[0]);
  await p.context().close();
  // every outfit, for an account that looks after the game
  p = await open(IN, { on: 1 });
  await p.js(`ui.go('account')`);
  await until(p, 'account');
  await p.waitForTimeout(400);
  ok('suits: nobody else sees the switch', !(await p.locator('#account [data-k=suits]').count()));
  await p.context().close();
  p = await open(IN, { on: 1 });
  W.suits = true;
  await p.reload();
  await until(p, 'home');
  const had = () =>
    p.js(
      `const { cards } = await import(MODULES.collection); return [cards.outfits.have, cards.outfits.all, cards.wear, cards.stars, cards.treats].join()`,
    );
  for (let i = 0; i < 40 && +(await had()).split(',')[0] < 30; i++) await p.waitForTimeout(100);
  const all = (await had()).split(',');
  ok('suits: all of them are hers to wear', all[0] === all[1] && +all[1] >= 52, all);
  await p.js(`ui.go('wardrobe')`);
  await until(p, 'wardrobe');
  ok(
    'suits: the wardrobe is full',
    (await p.textContent('#wardrobe .slab b')).includes('All ' + all[1]) &&
      !(await p.locator('#wardrobe .suits .no').count()),
  );
  await p.waitForTimeout(500);
  await picture(p, 'suits-all');
  await p.click('#wardrobe [data-o=laurel]');
  await p.waitForTimeout(700);
  await go(p, 'wardrobe');
  await p.waitForTimeout(700);
  ok('suits: put on, and saved', (await sv(p)).picks.wear === 'laurel' && (await sv(p)).packs.log === '');
  await p.js(`ui.home(4)`);
  await p.waitForTimeout(900);
  await picture(p, 'suits-home');
  await p.reload();
  await until(p, 'home');
  ok('suits: still on after a new start', (await had()).split(',')[2] === 'laurel');
  await p.js(`ui.go('account')`);
  await until(p, 'account');
  await p.waitForTimeout(400);
  await picture(p, 'suits-account');
  await p.click('#account [data-k=suits]');
  await p.waitForTimeout(400);
  const off = (await had()).split(','),
    WON_BY_PLAYING = 9; // outfits that no pack has
  ok(
    'suits: switched off, only what was found is left',
    off[0] === '0' &&
      +off[1] === +all[1] - WON_BY_PLAYING &&
      off[2] === 'none' &&
      off[3] === all[3] &&
      off[4] === all[4] &&
      (await sv(p)).picks.wear === '' &&
      (await p.getAttribute('#account [data-k=suits]', 'aria-checked')) === 'false',
    off,
  );
  ok('no errors', !p.errs.length, p.errs[0]);
  W.suits = false;
  await p.context().close();
  // too young, and coming back
  p = await open(NEW);
  await p.js(`(await ui.lazy('signin')).join()`);
  await until(p, 'age');
  await p.selectOption('#age [data-m]', '0');
  await p.selectOption('#age [data-y]', String(y - 8));
  await go(p, 'age');
  await p.waitForTimeout(350);
  await p.click('[data-a=y]');
  await until(p, 'young');
  await go(p, 'young');
  await until(p, 'home');
  await p.js(`ui.go('table')`);
  await until(p, 'table');
  ok(
    'young: only looks at the board',
    !(await p.locator('#table .seg [data-side]').count()) &&
      /other players/.test(await p.textContent('#table .slab i')),
  );
  await p.waitForSelector('#table [data-n]');
  await p.click('#table [data-n] >> nth=0');
  await until(p, 'who');
  await p.waitForTimeout(400);
  ok('young: cannot ask anybody', !/Ask/.test(await p.textContent('#who .acts')));
  await p.context().close();
  p = await open(READ);
  W.name = 'SofaPirate';
  await p.js(`window.went = 0; (await ui.lazy('signin')).join(() => { window.went = 1; ui.home(0); })`);
  await until(p, 'email');
  await p.fill('#email input', 'you@example.com');
  await go(p, 'email');
  await until(p, 'code');
  await p.keyboard.type('482913');
  await until(p, 'hi');
  ok(
    'coming back: no nickname step',
    /came back with you/.test(await p.textContent('#hi .slab i')) && (await p.textContent('#hi .go')) === 'Carry on',
  );
  await go(p, 'hi');
  await until(p, 'home');
  ok('and on with what it was for', await p.evaluate(() => window.went === 1));
  await p.context().close();
  // Pepper asks
  p = await open({ ...READ, lvl: 3, join: { lvl: false, rare: 0, day: '' } });
  ok(
    'guard: once, after level 3',
    await p.js(
      `await ui.lazy('signin'); const s = await import(MODULES.join); return s.askAfterLevel(() => { window.next = 1; }) && !s.askAfterLevel()`,
    ),
  );
  await until(p, 'guard');
  await p.click('#guard .acts button:nth-child(2)');
  ok('guard: Not now goes on', await p.evaluate(() => window.next === 1));
  ok(
    'guard: a rare card, one a day',
    await p.js(
      `const s = await ui.lazy('signin'); return s.guardCard('northern') && !s.guardCard('moon') && !s.guardCard('angel')`,
    ),
  );
  await p.context().close();
  // friends
  p = await open(IN, { on: 1 });
  await p.js(`ui.go('table')`);
  await until(p, 'table');
  await p.waitForSelector('#table [data-n]');
  ok(
    'friends: only friends and you',
    (await p.locator('#table [data-n]').count()) === 3,
    await p.locator('#table [data-n]').count(),
  );
  await p.click('[data-side="1"]');
  await p.waitForSelector('#table .between');
  await p
    .waitForFunction(() => /behind/.test(document.querySelector('#table .slab i').textContent), null, { timeout: 2000 })
    .catch(() => {});
  /* the words come one frame after the list */ ok(
    'everyone: a page that fits, with the ones around you',
    (await p.locator('#table [data-n]').count()) < 9 &&
      /210 players between/.test(await p.textContent('#table .between')) &&
      /Of 300 players[\s\S]*20 points behind Pudding/.test(await p.textContent('#table .slab i')),
    await p.textContent('#table .slab'),
  );
  ok('everyone, a strange name stays text', (await p.locator('#table li b', { hasText: '<img src=x' }).count()) === 1);
  ok('no page before the first', (await p.getAttribute('[data-page="-1"]', 'aria-disabled')) === 'true');
  {
    const seen = new Set(),
      all = async () => {
        for (const n of await p.$$eval('#table [data-n]', l => l.map(e => e.dataset.n))) seen.add(n);
      };
    await all();
    for (let i = 0; i < 20 && (await p.getAttribute('[data-page="1"]', 'aria-disabled')) !== 'true'; i++) {
      await p.click('[data-page="1"]');
      await p.waitForTimeout(320);
      await all();
    }
    ok('the arrows lead to everybody', seen.size === 53, seen.size);
    await p.click('[data-side="0"]');
    await p.waitForTimeout(300);
    await p.click('[data-side="1"]');
    await p.waitForSelector('#table .between');
  }
  ok(
    'you are always in sight',
    await p.evaluate(() => {
      const r = document.querySelector('#table .me').getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight;
    }),
  );
  await p.click('[data-span=day]');
  await p.waitForFunction(() => /1:19/.test(document.querySelector('#table ol').textContent));
  ok('today is a race in time', true);
  ok(
    'and what was added is said',
    /With 2:00 added/.test(await p.textContent('#table ol')) || (await p.locator('#table .gpaw.no').count()) > 0,
  );
  await p.click('#table [data-how]');
  await until(p, 'how');
  ok(
    'how a day counts',
    /2:00/.test(await p.textContent('#how .list')) && /4:00/.test(await p.textContent('#how .list')),
  );
  await p.click('#how .acts button');
  await until(p, 'table');
  await p.waitForSelector('#table [data-n]');
  W.down = true;
  await p.click('[data-span=all]');
  await p.waitForSelector('#table [data-again]');
  ok('table offline: a way on', /needs a connection/.test(await p.textContent('#table ol')));
  W.down = false;
  await p.click('[data-again]');
  await p.waitForSelector('#table [data-n]');
  ok('and it works again', true);
  for (let i = 0; i < 9 && !(await p.locator('#table [data-n]', { hasText: 'Moon Whisker' }).count()); i++) {
    await p.click('[data-page="1"]');
    await p.waitForTimeout(320);
  }
  await p.locator('#table [data-n]', { hasText: 'Moon Whisker' }).click();
  await until(p, 'who');
  await p.waitForFunction(() => /Ask to be friends/.test(document.querySelector('#who .go').textContent));
  await go(p, 'who');
  await p.waitForFunction(() => document.querySelector('#who .go').textContent === 'Asked');
  ok('asked', W.sent.includes('Moon Whisker') && /off to ask/.test(await toast(p)));
  ok(
    'a stranger’s page is short',
    (await p.locator('#who .pf-only').count()) === 1 &&
      !(await p.locator('#who .pf-s').count()) &&
      /Quilt Captain/.test(await p.textContent('#who .slab b')),
  );
  await p.waitForTimeout(350);
  await p.click('#who .acts button:last-child');
  await p.waitForTimeout(350);
  await p.click('[data-a=rep]');
  await p.waitForTimeout(400);
  await p.click('[data-a=name]');
  await p.waitForTimeout(400);
  ok('reported', W.calls.includes('report') && /Thank you/.test(await toast(p)));
  await p.click('#who .acts button:last-child');
  await p.waitForTimeout(350);
  await p.click('[data-a=hide]');
  await until(p, 'table');
  await p.waitForSelector('#table [data-n]');
  await p.waitForTimeout(400);
  ok(
    'hidden',
    !/Moon Whisker/.test(await p.textContent('#table ol')) && (await sv(p)).blocked.includes('Moon Whisker'),
  );
  await p.click('#table .acts button:last-child');
  await until(p, 'asks');
  await p.waitForSelector('[data-y]');
  ok('two ask', (await p.locator('[data-y]').count()) === 2);
  {
    const on = await p.$$eval('#asks .rq img', l => l.map(e => e.getAttribute('src')));
    ok(
      'each in their own outfit, and a made-up one is none',
      on.join() === 'art/outfits/none-h.webp,art/outfits/pirate-h.webp',
      on,
    );
  }
  await p.click('[data-y] >> nth=0');
  await p.waitForFunction(() => document.querySelectorAll('[data-y]').length === 1);
  ok('yes makes a friend', W.friends.length === 3);
  {
    // taken back while the page still shows it
    const friends = [...W.friends],
      [asker] = W.asks;
    W.late = true;
    await p.waitForTimeout(350);
    await p.click('[data-y]');
    await p.waitForFunction(() => !document.querySelector('[data-y]'));
    ok(
      'a yes that comes too late makes no friend, and says so',
      /isn’t on your list/.test(await toast(p)),
      await toast(p),
    );
    Object.assign(W, { friends, asks: [asker], late: false });
    await p.js(`await people.pals()`);
    await p.waitForSelector('[data-y]');
  }
  await p.waitForTimeout(350);
  await p.click('[data-x]');
  await p.waitForFunction(() => !document.querySelector('[data-y]'));
  ok(
    'a no stays in sight, and isn’t sent yet',
    /You said no/.test(await p.textContent('#asks .rq')) &&
      W.asks.length === 1 &&
      /No requests/.test(await p.textContent('#asks .slab b')),
  );
  await p.waitForTimeout(350);
  await p.click('[data-u]');
  await p.waitForSelector('[data-y]');
  ok('and can be undone', W.asks.length === 1 && /1 request/.test(await p.textContent('#asks .slab b')));
  await p.waitForTimeout(350);
  await p.click('[data-x]');
  await p.waitForSelector('[data-u]');
  await p.click('#asks [role=tab] >> nth=1');
  await p.waitForSelector('[data-t]');
  ok('who you asked', (await p.$$eval('#asks [data-n]', l => l.map(e => e.dataset.n))).join() === W.sent.join());
  ok('going to another tab doesn’t send the no', W.asks.length === 1);
  await p.waitForTimeout(350);
  await p.click('[data-t] >> nth=0');
  await p.waitForFunction(() => document.querySelectorAll('[data-t]').length === 1);
  ok('taken back, and nobody is told', W.sent.length === 1 && /They aren’t told/.test(await toast(p)));
  await p.waitForTimeout(350);
  await p.click('#asks [role=tab] >> nth=2');
  await p.waitForFunction(() => document.querySelectorAll('#asks .rq').length === 3);
  ok(
    'all friends from A to Z',
    (await p.$$eval('#asks [data-n]', l => l.map(e => e.dataset.n))).join() === 'Pim,SofaPirate,WWWWWWWWWWWWWW',
  );
  ok('hidden players are behind the last line', /Hidden players\s*1/.test(await p.textContent('#asks [data-off]')));
  await p.waitForTimeout(350);
  await p.click('#asks [data-n=Pim]');
  await until(p, 'who');
  await p.waitForFunction(() => document.querySelector('#who .pf-tab'));
  ok('leaving the page sends the no', !W.asks.length && W.friends.length === 3);
  await p.waitForTimeout(350);
  await p.click('#who > .corner');
  await until(p, 'asks');
  ok(
    'and back comes to the same tab',
    (await p.locator('#asks [aria-selected=true]').textContent()).startsWith('Friends'),
  );
  await p.waitForTimeout(350);
  await p.click('#asks [role=tab] >> nth=0');
  await p.waitForSelector('[data-sees]');
  await p.waitForTimeout(350);
  await p.click('[data-sees]');
  await until(p, 'sees');
  await p.waitForTimeout(350);
  await p.click('[data-shy]');
  await p.waitForTimeout(400);
  ok('shy', W.shy && (await p.getAttribute('[data-shy]', 'aria-checked')) === 'true');
  W.down = true;
  await p.click('[data-shy]');
  await p.waitForTimeout(500);
  ok('shy offline: the switch goes back', (await p.getAttribute('[data-shy]', 'aria-checked')) === 'true');
  W.down = false;
  await p.click('#sees > .corner');
  await until(p, 'asks');
  await p.waitForTimeout(350);
  await go(p, 'asks');
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    navigator.canShare = () => true;
    navigator.clipboard.writeText = async t => {
      window.copied = t;
    };
    navigator.share = async o => {
      window.shared = o.text;
      window.pic = o.files?.[0];
    };
  });
  await p.click('[data-a=send]');
  await p.waitForFunction(() => window.shared);
  await p.waitForTimeout(200);
  {
    const f = await p.evaluate(PIC);
    ok(
      'with a picture of her',
      f?.type === 'image/jpeg' && f.w === 1080 && f.h === 1350 && f.kb > 40 && f.kb < 600,
      JSON.stringify(f),
    );
    if (f && SHOTS) fs.writeFileSync(`${SHOTS}/card-invite.jpg`, Buffer.from(f.data, 'base64'));
    ok('and nothing is copied that nobody asked for', !(await p.evaluate(() => window.copied)));
  }
  ok(
    'the link is shared',
    / http\S+\/s\/friend#abcdefghjk$/.test((await p.evaluate(() => window.shared)).replace(/\n/g, ' ')),
    await p.evaluate(() => window.shared),
  );
  await p.click('[data-a=copy]');
  await p.waitForFunction(() => window.copied);
  ok(
    'Copy my link copies the link alone',
    /^http\S+\/s\/friend#abcdefghjk$/.test(await p.evaluate(() => window.copied)) && /Copied/.test(await toast(p)),
    await p.evaluate(() => window.copied),
  );
  await p.click('[data-a=new]');
  ok('a new link asks first', W.link === 'abcdefghjk');
  await p.click('[data-a=new]');
  await p.waitForTimeout(400);
  ok('and then changes', W.link === 'zzzzzzzzzz');
  await p.js(`(await ui.lazy('social')).inviteFriend()`);
  await p.waitForTimeout(400);
  await p.click('[data-a=name]');
  await until(p, 'seek');
  await p.fill('#seek input', 'nobody');
  await go(p, 'seek');
  await p.waitForSelector('#seek .err:not([hidden])');
  ok('nobody by that name', /Check how it/.test(await p.textContent('#seek .err')));
  await p.fill('#seek input', 'O’Malley');
  await p.keyboard.press('Enter');
  await until(p, 'asks');
  ok(
    'asked by name, and the page shows whom you asked',
    W.sent.includes('O’Malley') && /O’Malley/.test(await p.textContent('#asks .pg')),
  );
  await p.js(`(await import(MODULES.openPlayer)).openPlayer('Pim')`);
  await p.waitForFunction(() => /^Race again$/.test(document.querySelector('#who .go')?.textContent));
  await p.waitForTimeout(350);
  ok(
    'a friend’s page: the score, and the last five',
    /4 : 3/.test(await p.textContent('#who .pf-score')) &&
      (await p.locator('#who .pf-last li').count()) === 5 &&
      /26/.test(await p.textContent('#who .pf-vs')),
  );
  await p.click('#who .acts button:nth-child(2)');
  await until(p, 'theirs');
  await p.waitForTimeout(400);
  ok('a friend’s cards: a tab for what is new to you', /New to you/.test(await p.textContent('#theirs .halves')));
  ok(
    'every card says its name, the family too',
    await p.js(
      `const { pieceById: item } = await import(MODULES.data), l = [...document.querySelectorAll('#theirs [data-id]')]; return l.length > 0 && l.every(e => e.getAttribute('aria-label').startsWith(item(e.dataset.id).name))`,
    ),
  );
  await p.locator('#theirs [role=tab]', { hasText: 'New to you' }).click();
  await p.waitForTimeout(400);
  ok(
    'new to you: only what is not yours',
    await p.js(
      `const { cards } = await import(MODULES.collection); return [...document.querySelectorAll('#theirs [data-id]')].every(e => !cards.own(e.dataset.id))`,
    ),
  );
  await p.click('#theirs .corner');
  await until(p, 'who');
  await p.waitForTimeout(400);
  await p.click('#who .acts button:last-child');
  await p.waitForTimeout(350);
  await p.click('[data-a=drop]');
  await p.waitForTimeout(400);
  await p.click('[data-a=y]');
  await until(p, 'table');
  ok('removed', !W.friends.includes('Pim'));
  await p.js(`ui.go('review')`);
  await p.waitForSelector('[data-at]');
  await p.waitForTimeout(350);
  ok('lookout: a strange name stays text', (await p.locator('.case b', { hasText: '<img' }).count()) > 0);
  await p.locator('[data-at]', { hasText: 'Remove nickname' }).first().click();
  ok('lookout: asks once more', !W.calls.includes('judge'));
  await p.locator('[data-at]', { hasText: 'Tap again' }).click();
  await p.waitForFunction(() => !document.querySelector('.case'));
  ok('lookout: done', W.calls.includes('judge'));
  ok('no errors', !p.errs.length, p.errs[0]);
  await p.context().close();
  {
    // the leaderboard and 1v1 have a button each on the Friends poster, whatever the poster itself opens
    const two = p => p.$$eval('.p-friends .twin button:not([hidden])', l => l.map(e => e.textContent).join()),
      press = (p, t) => p.locator('.p-friends .twin button', { hasText: t }).click();
    const NOBODY = { ...IN, acct: { ...IN.acct, asks: 0 } },
      lime = `const lime = () => [...document.querySelectorAll('.p-friends .twin .go:not([hidden])')].map(e => e.textContent).join(), say = () => document.querySelector('.p-friends .slab i').textContent;`;
    {
      const p = await open({ ...IN, acct: { ...IN.acct, over: 0 } }, { on: 1, crew: 1 });
      await p.js(`ui.home(5)`);
      await p.waitForTimeout(1500);
      const l = await p.js(`${lime} people.awake = 'Pim'; ui.home(5); return [say(), lime()]`);
      ok(
        'friends poster: requests come before last week and before somebody who is awake',
        /^2 players want to be friends/.test(l[0]) && l[1] === '2 requests',
        l,
      );
      ok('and the other two are still there', (await two(p)) === '2 requests,Leaderboard,1v1', await two(p));
      await picture(p, 'poster-requests');
      await press(p, '2 requests');
      await until(p, 'asks');
      ok('it opens the requests', /Requests/.test(await p.textContent('#asks [aria-selected=true]')));
      await p.waitForTimeout(500);
      await p.click('#asks > .corner');
      await until(p, 'home');
      ok(
        'and the X comes back to the poster',
        /5/.test(
          await p.js(
            `return String(Math.round(document.querySelector('#pager').scrollLeft / document.querySelector('#pager').clientWidth))`,
          ),
        ),
      );
      await p.context().close();
    }
    {
      // somebody asks while you play: nothing during the puzzle, one line after it, and never again
      const p = await open(NOBODY, { on: 1, calm: 1 }),
        line = () => p.textContent('#toast').catch(() => '');
      await p.js(`await E.play()`);
      await until(p, 'play');
      await p.waitForTimeout(5000); // the lookout for friends starts four seconds after the game
      W.asks = ['Moon Whisker'];
      await p.waitForTimeout(1500);
      ok('nobody is asked during a puzzle', !W.calls.includes('asks') && !/wants to be/.test(await line()));
      await p.js(`ui.home(0)`);
      const isTold = () =>
        p
          .waitForFunction(() => /wants to be friends/.test(document.querySelector('#toast')?.textContent), null, {
            timeout: 8000,
          })
          .then(line, () => '');
      const told = await isTold();
      ok('back in the menus she says who asks', told.includes('Moon Whisker wants to be friends.'), told);
      await p.js(`await E.play()`);
      await until(p, 'play');
      await p.waitForTimeout(600);
      ok('the line doesn’t come along to the next board', !/wants to be/.test(await line()));
      await p.js(`ui.home(0)`);
      await p.waitForTimeout(5500);
      await p.js(`document.querySelector('#toast').textContent = ''; ui.go('album'); ui.home(0)`);
      await p.waitForTimeout(2500);
      ok('and only once', !/wants to be/.test(await line()), await line());
      ok('with one look at the server', W.calls.filter(c => c === 'asks').length === 1, W.calls.join());
      await p.context().close();
    }
    const p = await open(NOBODY, { on: 1, calm: 1 });
    {
      const l = await p.js(
        `${lime} people.awake = 'Pim'; ui.home(5); const a = [say(), lime()]; people.awake = ''; ui.home(5); const b = lime(); people.awake = 'Pim'; ui.home(5); return [...a, b]`,
      );
      ok(
        'friends poster: the leaderboard is the lime one when nobody asks',
        /Pim is awake/.test(l[0]) && l[1] === 'Leaderboard' && l[2] === 'Leaderboard',
        l,
      );
    }
    await p.locator('.p-friends .twin button', { hasText: 'Last week' }).waitFor();
    await p.js(`(await import('/state/last-week.js')).lastWeekSeen(); ui.home(5)`);
    await p.waitForTimeout(700);
    ok('friends poster: two buttons', (await two(p)) === 'Leaderboard,1v1', await two(p));
    await picture(p, 'poster-friends');
    await press(p, 'Leaderboard');
    await until(p, 'table');
    ok('the leaderboard in one tap while a friend is awake', true);
    await p.waitForTimeout(500);
    await p.click('#cornerBack, .corner', { timeout: 500 }).catch(() => p.js(`ui.goBack()`));
    await until(p, 'home');
    await p.waitForTimeout(700);
    await press(p, '1v1');
    await until(p, 'rivals');
    await p.waitForTimeout(700);
    await picture(p, 'rivals-friends');
    await p.locator('#rivals .acts button', { hasText: 'Leaderboard' }).click();
    await until(p, 'table');
    ok('and from 1v1', true);
    await p.js(`ui.go('rivals')`);
    await until(p, 'rivals');
    await p.waitForTimeout(500);
    await p.locator('#rivals .acts button', { hasText: 'More' }).click();
    await p.waitForTimeout(400);
    await p.click('#panel [data-a=a]');
    await p.waitForSelector('#panel [data-a=send]');
    ok('“Add a friend” in 1v1 asks for a friend', true);
    ok('no errors', !p.errs.length, p.errs[0]);
    await p.context().close();
    const n = await open(READ);
    await n.js(`ui.home(5)`);
    await n.waitForTimeout(700);
    await picture(n, 'poster-guest');
    await press(n, 'Leaderboard');
    await until(n, 'table');
    ok('without an account the leaderboard opens too', true);
    await n.context().close();
    const k = await open({ ...READ, age: { ok: true, under: Date.now() } });
    await k.js(`ui.home(5)`);
    await k.waitForTimeout(700);
    await picture(k, 'poster-young');
    ok('children: only the leaderboard', (await two(k)) === 'Leaderboard', await two(k));
    await k.context().close();
  }
  {
    // how last week ended: once, from the home screen, and again from the list
    const p = await open({ ...IN, acct: { ...IN.acct, over: 0, asks: 0 } }, { on: 1, crew: 1, calm: 1 });
    await p.waitForTimeout(700);
    await p.js(`ui.home(5)`);
    await p.waitForFunction(() => /Last week is over/.test(document.querySelector('.p-friends').textContent));
    await p.js(`people.awake = 'Pim'; ui.home(5)`);
    await p.waitForTimeout(500);
    ok(
      'last week comes before a friend who is awake',
      /Last week is over/.test(await p.textContent('.p-friends')),
      await p.textContent('.p-friends'),
    );
    ok(
      'last week: the lime button says so',
      (await p.$$eval('.p-friends .twin .go:not([hidden])', l => l.map(e => e.textContent).join())) === 'Last week',
    );
    await p.locator('.p-friends .twin button', { hasText: 'Last week' }).click();
    await until(p, 'over');
    await p.js(`people.awake = ''`);
    ok(
      'last week: your place, three on the podium, and how you did',
      (await p.textContent('#over .fit')) === '2nd!' &&
        (await p.locator('#over .podium .nm').count()) === 3 &&
        /150 more points/.test(await p.textContent('#over .slab')),
      await p.textContent('#over'),
    );
    await p.click('#over .corner');
    await until(p, 'table');
    await p.js(`await people.refresh(); ui.home(5)`);
    await p.waitForTimeout(600);
    ok('once', !/Last week/.test(await p.textContent('.p-friends')));
    ok(
      'home: how far to the next one',
      /155 points behind Moon Whisker/.test(await p.textContent('.p-friends')),
      await p.textContent('.p-friends'),
    );
    await p.click('.p-friends .hit');
    await until(p, 'asks');
    await p.waitForTimeout(500);
    ok('the poster opens the friends', /5 friends/.test(await p.textContent('#asks .slab b')));
    await p.js(`ui.go('table')`);
    await until(p, 'table');
    await p.waitForSelector('[data-last]');
    await p.click('[data-last]');
    await until(p, 'over');
    ok('no errors', !p.errs.length, p.errs[0]);
    await p.context().close();
    const w = await open({ ...IN, met: {} /* a new way to play is due as well, and waits */ }, { on: 1, crew: 1 });
    /* somebody is one point ahead before this win */ await w.js(
      `const t=people.tally; people.tally=n=>{const w=t.call(people,n); return w&&n?{...w,pals:w.pals.map((r,i)=>i?r:{...r,points:w.points-1})}:w}; ` +
        SCREENS.winlevel.do,
    );
    await until(w, 'end');
    ok(
      'a win: the points it brought, and your place',
      /^\+\d+ points\. You’re \d+(st|nd|rd|th) this week/.test(await w.innerText('#end .extras').catch(() => '')),
      await w.innerText('#end'),
    );
    await w.context().close();
  }
  // the own page, and everything behind it
  p = await open(IN, { on: 1 });
  await p.js(`await ui.go('who')`);
  await p.waitForTimeout(500);
  const tap = async (k, id) => {
      await p.click(k);
      await until(p, id);
      await p.waitForTimeout(400);
    },
    tab = async (id, i) => {
      await p.click(`#${id} [role=tab]:nth-child(${i})`);
      await p.waitForTimeout(250);
    },
    on = id =>
      p.evaluate(
        id =>
          [...document.querySelectorAll(`#${id} [role=tab]`)].findIndex(
            e => e.getAttribute('aria-selected') === 'true',
          ) + 1,
        id,
      ),
    up = async id => {
      await p.click(`#${id} .corner`);
      await until(p, 'who');
      await p.waitForTimeout(400);
    };
  ok(
    'own page: three numbers',
    /90levels solved61perfect boards|57levels solved61perfect boards/.test(await p.textContent('#who .pf-facts')),
    await p.textContent('#who .pf-facts'),
  );
  ok(
    'the last weeks in paws',
    [14, 28].includes(await p.locator('#who .pf-paws i').count()) &&
      (await p.locator('#who .pf-paws .t').count()) === 1,
  );
  await p.waitForFunction(() => /1 : 2/.test(document.querySelector('#who .races').textContent));
  ok('1v1 scores come by themselves', true);
  ok(
    'own page: five tabs, the first one open',
    (await p.locator('#who [role=tab]').count()) === 5 && (await on('who')) === 1,
  );
  await tab('who', 2);
  ok(
    'a tap opens a tab, and only that one',
    (await on('who')) === 2 &&
      (await p.locator('#who .pf-tab:visible').count()) === 1 &&
      (await p.isVisible('#who .pf-paws')),
  );
  await p.focus('#who [role=tab]:nth-child(2)');
  await p.keyboard.press('ArrowRight');
  ok('tabs: the arrow keys', (await on('who')) === 3);
  await p.keyboard.press('Home');
  ok('tabs: Home', (await on('who')) === 1);
  const swipe = (dx, dy = 0) =>
    p.evaluate(
      ([dx, dy]) => {
        const e = document.querySelector('#who .pf-tab.on'),
          t = (x, y) => new Touch({ identifier: 1, target: e, clientX: x, clientY: y }),
          f = (n, l, c) => e.dispatchEvent(new TouchEvent(n, { bubbles: true, touches: l, changedTouches: c }));
        const a = t(200, 300),
          b = t(200 + dx, 300 + dy);
        f('touchstart', [a], [a]);
        f('touchend', [], [b]);
      },
      [dx, dy],
    );
  await swipe(-120);
  ok('tabs: a swipe goes to the next one', (await on('who')) === 2);
  await swipe(-60, 200);
  ok('tabs: a finger going down stays', (await on('who')) === 2);
  await swipe(120);
  await swipe(120);
  ok('tabs: the first one is the end', (await on('who')) === 1);
  await tab('who', 2);
  await tap('[data-k=paws]', 'paws');
  ok('the month', (await p.locator('#paws .pf-paws i').count()) >= 28);
  await up('paws');
  ok('back to the same tab', (await on('who')) === 2);
  await tab('who', 3);
  await tap('[data-k=records]', 'records');
  ok(
    'every size',
    (await p.locator('#records .bed').count()) === 8 && /0:21/.test(await p.textContent('#records .bed')),
  );
  await up('records');
  await tap('[data-k=stats]', 'stats');
  ok('how you find her', /61/.test(await p.textContent('#stats .pf-row')));
  await up('stats');
  await tab('who', 5);
  await tap('#who [data-n]', 'who');
  await p.waitForFunction(() => document.querySelector('#who .pf-score'));
  await up('who');
  ok('from a friend back to the own page', /NapInspector/.test(await p.textContent('#who .hero')));
  await tap('[data-k=sees]', 'sees');
  await p.waitForFunction(() => !document.querySelector('[data-closed]').hasAttribute('aria-disabled'));
  await p.click('[data-closed]');
  await p.waitForTimeout(400);
  ok(
    'only friends: on',
    W.closed &&
      (await p.getAttribute('[data-closed]', 'aria-checked')) === 'true' &&
      /On/.test(await p.textContent('[data-closed] em')),
  );
  W.down = true;
  await p.click('[data-closed]');
  await p.waitForTimeout(500);
  ok('offline: the switch goes back', (await p.getAttribute('[data-closed]', 'aria-checked')) === 'true');
  W.down = false;
  await tap('#sees [data-as=anybody]', 'who');
  ok(
    'the way anybody sees it',
    /anybody sees/.test(await p.textContent('#who .slab i')) &&
      (await p.locator('#who .pf-only').count()) === 1 &&
      (await p.locator('#who .acts button').count()) === 1,
  );
  await p.click('#who .acts button');
  await until(p, 'sees');
  await p.waitForTimeout(400);
  await tab('sees', 2);
  await tap('[data-as=friend]', 'who');
  ok(
    'the way a friend sees it',
    (await p.locator('#who .pf-vs').count()) === 1 && !(await p.locator('#who .pf-score').count()),
  );
  await p.click('#who .acts button');
  await until(p, 'sees');
  await p.waitForTimeout(400);
  await p.click('#sees .acts button');
  await until(p, 'who');
  await p.waitForTimeout(400);
  await tap('#who .acts button:last-child', 'poster');
  await p.waitForSelector('.pf-pic img[src^=blob]');
  const first = await p.getAttribute('.pf-pic img', 'src');
  await p.click('#poster .pf-switch');
  await p.waitForFunction(s => {
    const e = document.querySelector('.pf-pic img');
    return e.src !== s && e.complete && e.naturalWidth === 1080;
  }, first);
  ok('the picture without the nickname is another one', true);
  await p.evaluate(() => {
    navigator.canShare = () => true;
    navigator.share = async o => {
      window.shared = o.text;
      window.pic = o.files?.[0];
    };
  });
  await p.click('#poster .go');
  await p.waitForFunction(() => window.shared);
  ok('the picture is shared', (await p.evaluate(PIC))?.w === 1080);
  await p.js(`await ui.go('who')`);
  await p.waitForTimeout(400);
  await tab('who', 4);
  await p.js(`ui.home()`);
  await p.waitForTimeout(700);
  await p.js(`await ui.go('who')`);
  await p.waitForTimeout(400);
  ok('from home the first tab is open again', (await on('who')) === 1);
  await tab('who', 4);
  await tap('[data-k=album]', 'album');
  await p.js(`await ui.go('who')`);
  await p.waitForTimeout(400);
  await tab('who', 1);
  ok(
    'the name is drawn on a tab that opened later',
    await p.evaluate(() => {
      const r = document.querySelector('#who .hero .fit').firstElementChild.getBoundingClientRect();
      return r.width > 100 && r.height > 20;
    }),
  );
  for (const [w, h] of [
    [360, 640],
    [390, 844],
  ]) {
    await p.setViewportSize({ width: w, height: h });
    if (process.env.SNAP)
      for (const i of [1, 2]) {
        await p.js(`await ui.go('who')`);
        await p.waitForTimeout(400);
        await tab('who', i);
        await p.screenshot({ path: `/tmp/w/s${w}-${i}.png` });
      }
    for (const id of ['who', 'paws', 'records', 'stats', 'sees']) {
      await p.js(`await ui.go('${id}')`);
      await p.waitForTimeout(500);
      const l = await p.evaluate(async id => {
        const s = document.querySelector('#' + id),
          out = [],
          pg = s.querySelector('.page'),
          look = t => {
            const n = pg.scrollHeight - pg.clientHeight;
            if (n > 1) out.push(`${t} ${n}`);
          };
        const ts = [...s.querySelectorAll('[role=tab]')];
        if (!ts.length) look(id);
        for (const t of ts) {
          t.click();
          await new Promise(r => setTimeout(r, 250));
          look(t.textContent);
        }
        return out;
      }, id);
      ok(`${id}: nothing to scroll at ${w}x${h}`, !l.length, l.join(', '));
    }
  }
  ok('no errors on the own page', !p.errs.length, p.errs[0]);
  await p.context().close();
  p = await open(NEW);
  await p.js(`await ui.go('who')`);
  ok(
    'day one: no zeros',
    !/\b0\b/.test(await p.textContent('#who')) && (await p.textContent('#who .go')) === 'Play level 1',
    await p.textContent('#who'),
  );
  await p.waitForTimeout(400);
  await p.click('#who .go');
  await until(p, 'play');
  await p.context().close();
  // a friend's link
  p = await open(READ, { hash: '#friend=abcdefghjk' });
  await p.waitForSelector('#sheet:not([hidden])');
  ok('link: who it is', /Moon Whisker/.test(await p.textContent('#panel h2')));
  ok(
    'link: and how their Pepper is dressed',
    (await p.getAttribute('#sheet .duo img', 'src')) === 'art/outfits/pirate.webp',
  );
  await p.waitForTimeout(400);
  await p.click('[data-a=y]');
  await until(p, 'email');
  ok('link: waits in the address', /friend=/.test(p.url()));
  await p.fill('#email input', 'you@example.com');
  W.name = 'Mia';
  await go(p, 'email');
  await until(p, 'code');
  await p.keyboard.type('482913');
  await until(p, 'hi');
  await go(p, 'hi');
  await until(p, 'home');
  await p.waitForTimeout(500);
  ok(
    'link: asked after signing in',
    W.calls.includes('befriend') && !/friend=/.test(p.url()) && /off to ask/.test(await toast(p)),
  );
  await p.context().close();
  p = await open(READ, { hash: '#friend=abcdefghjk' });
  await p.waitForSelector('#sheet:not([hidden])');
  await p.waitForTimeout(400);
  await p.click('[data-a=y]');
  await until(p, 'email');
  await p.fill('#email input', 'you@example.com');
  W.name = 'Mia';
  W.calls = [];
  await go(p, 'email');
  await until(p, 'code');
  await p.keyboard.type('482913');
  await until(p, 'hi');
  await p.js(`E.S.packs.free = 3; E.emit('people')`);
  await p.waitForTimeout(400);
  await p.locator('#hi .acts button', { hasText: 'Free packs' }).click();
  await until(p, 'gift');
  await p.waitForTimeout(600);
  ok(
    'link: asked with the packs open, too',
    W.calls.includes('befriend') && (await cur(p)) === 'gift' && !/friend=/.test(p.url()),
    W.calls,
  );
  await p.context().close();
  p = await open(READ, { hash: '#friend=ABCDEFGHJK' });
  await p.waitForSelector('#sheet:not([hidden])');
  ok(
    'link: in capitals, too',
    /Moon Whisker/.test(await p.textContent('#panel h2')) && !W.calls.slice(-1).includes('befriend'),
  );
  await p.context().close();
  p = await open(READ);
  await p.js(`E.play(3)`);
  await until(p, 'play');
  await p.evaluate(() => {
    location.hash = '#friend=abcdefghjk';
  });
  await p.waitForTimeout(1500);
  ok(
    'link: a running board stays, the question waits',
    (await cur(p)) === 'play' && (await p.isHidden('#sheet')) && /opens when/.test(await toast(p)),
    await cur(p),
  );
  await p.js(`ui.home()`);
  await p.waitForSelector('#sheet:not([hidden])', { timeout: 5000 }).catch(() => {});
  ok(
    'link: and comes after it',
    (await p.isVisible('#sheet')) && /Moon Whisker/.test(await p.textContent('#panel h2')),
  );
  await p.context().close();
  p = await open(READ, { hash: '#friend=mmmmmmmmmm' });
  await p.waitForTimeout(700);
  ok('link: an old one says so', /Ask your friend for a new one/.test(await toast(p)) && (await p.isHidden('#sheet')));
  await p.context().close();
  // the letter, the tour, the hello
  p = await open(OLD);
  await until(p, 'update');
  const newest = await p.js(
    `const m = await ui.lazy('news'); return m.NEWS.find(n => n.letter && m.items(n).length)?.letter.title`,
  );
  ok(
    `letter: the newest one, whole (${newest})`,
    !!newest &&
      (await p.textContent('#update')).includes(newest) &&
      !/undefined|NaN/.test(await p.textContent('#update')),
    await p.textContent('#update'),
  );
  /* what counts as new to somebody who was away for long: the newest few, and the letter */
  const fresh = await p.js(`const m = await ui.lazy('news'); return m.unread().flatMap(m.items).length`),
    letters = await p.js(`return (await ui.lazy('news')).unread().length`);
  await p.click('#update .acts button:nth-child(2)');
  await until(p, 'home');
  ok('letter: Later leaves the dot', (await sv(p)).seen === '1.21.0');
  await p.reload();
  await p.waitForTimeout(1500);
  ok('and does not jump out again', (await cur(p)) === 'home');
  await p.js(`ui.go('news')`);
  await until(p, 'news');
  let marked = 0,
    words = '';
  for (let i = 0; i < 40; i++) {
    marked += await p.locator('#news em').count();
    const t = await p.textContent('#news');
    words += t;
    if (/2\.0\b/.test(await p.textContent('#news .slab b'))) break;
    await p.click('#news .acts button:last-child');
  }
  ok(
    'news: new ones marked, no "soon"',
    letters >= 3 &&
      letters <= 4 &&
      marked === fresh &&
      !/soon/i.test(words) &&
      (await sv(p)).seen === (await p.evaluate(async () => (await import(MODULES.engine)).E.VERSION)),
  );
  await p.js(`ui.home(); await nap(300); ui.go('news')`);
  await until(p, 'news');
  for (let i = 0; i < 40 && !(await p.locator('#news .line', { hasText: 'The whole game' }).count()); i++)
    await p.click('#news .acts button:last-child');
  await p.locator('#news .line', { hasText: 'The whole game' }).click();
  await until(p, 'home');
  await p.waitForSelector('#tour .go');
  for (let i = 0; i < 5; i++) {
    await p.click('#tour .go');
    await p.waitForTimeout(420);
  }
  ok('tour: six stops', (await p.locator('#tour .pips2 .on').count()) === 6);
  await p.click('#tour .go');
  await until(
    p,
    (await p.js(`const { cards } = await import(MODULES.collection); return cards.free`)) ? 'gift' : 'home',
  );
  ok('tour: gone', !(await p.locator('#home.touring').count()));
  ok('no errors', !p.errs.length, p.errs[0]);
  await p.context().close();
  // 1v1, announced: once, to somebody who knows the last letter
  p = await open({ ...OLD, seen: '2.6.0' });
  await until(p, 'update');
  ok('letter: not read before a button is pressed', (await sv(p)).seen === '2.6.0');
  await go(p, 'update');
  await until(p, 'packs');
  await p.waitForTimeout(500);
  ok(
    'letter: Show me opens the packs',
    /pack/i.test(await p.textContent('#packs .slab')),
    await p.textContent('#packs .slab'),
  );
  ok(
    'letter: read after that, and the letters since then are not',
    await p.js(
      `const m = await ui.lazy('news'), newer = m.NEWS.slice(0, m.NEWS.findIndex(n => n.letter)); return m.unread().every(n => newer.includes(n))`,
    ),
  );
  await p.reload();
  await p.waitForTimeout(1500);
  ok('letter: only once', (await cur(p)) === 'home');
  await p.js(`ui.go('news')`);
  await until(p, 'news');
  for (let i = 0; i < 40 && !(await p.locator('#news .line', { hasText: '1v1 is here' }).count()); i++)
    await p.click('#news .acts button:last-child');
  await p.locator('#news .line', { hasText: '1v1 is here' }).click();
  await until(p, 'rivals');
  ok('1v1: leads to who is up', !p.errs.length, p.errs[0]);
  await p.context().close();
  p = await open({ ...OLD, seen: '2.6.0', age: { ok: false, under: Date.now() - 864e5 } });
  await p.waitForTimeout(1500);
  ok('1v1: not for a child', (await cur(p)) !== 'duel');
  await p.js(`ui.go('news')`);
  await until(p, 'news');
  ok(
    '1v1: nor in their news',
    await p.js(
      `let t = '';for (let i = 0; i < 40; i++) { t += q('#news').textContent; q('#news .acts button:last-child').click(); } return !/1v1/.test(t) && /Pepper cards/.test(t)`,
    ),
  );
  await p.context().close();
  p = await open(READ);
  {
    const lost = [],
      n = await p.js(`const m = await ui.lazy('news'); return m.NEWS.flatMap(m.items).length`);
    for (let i = 0; i < n; i++) {
      const at = await p.js(
        `ui.home(); await nap(250); await ui.go('news'); await nap(20); let i = ${i}; for (; ;) { const l = q('#news').querySelectorAll('.line'); if (i < l.length) { l[i].click(); break; } i -= l.length; q('#news .acts button:last-child').click(); } await nap(250); return ui.cur.id`,
      );
      if (at === 'news') lost.push(i);
    }
    ok('news: every item leads somewhere', !lost.length && !p.errs.length, lost + ' ' + p.errs);
  }
  await p.context().close();
  p = await open(READ);
  await p.js(`(await ui.lazy('tour')).tour()`);
  await p.evaluate(() => {
    const g = document.querySelector('#pager');
    g.scrollTo({ left: g.clientWidth * 3, behavior: 'instant' });
  });
  await p.waitForTimeout(400);
  ok('tour: follows a swipe', /Cards/.test(await p.textContent('#tour .slab b')));
  await p.click('#tour .acts button:nth-child(2)');
  await p.waitForTimeout(400);
  ok('tour: Skip ends it', !(await p.locator('#home.touring').count()) && (await cur(p)) === 'home');
  await p.context().close();
  p = await open(null);
  await until(p, 'hello');
  await p.reload();
  await p.waitForTimeout(1200);
  ok('hello: only once', (await cur(p)) === 'home');
  await p.context().close();
  p = await open(null, { reducedMotion: 'reduce' });
  await until(p, 'hello');
  await go(p, 'hello');
  await until(p, 'play');
  ok('hello: her first nap', !p.errs.length, p.errs[0]);
  await p.context().close();
}

/* ---------- WebKit: the window can't be as narrow as a phone, so the game runs in a frame ---------- */
async function webkit(at) {
  const wk = await startWebKit({ width: 1400, height: 1090 });
  const js = (code, ...args) => wk.wait(`const w = document.getElementById('f')?.contentWindow; ${code}`, ...args),
    inner = code =>
      js(
        `return await w.eval(arguments[0])`,
        `(async()=>{const MODULES=${JSON.stringify(paths.urls(GAME))};${PRE}${code}})()`,
      );
  try {
    for (const [w, h, tx] of SIZES)
      if (w < 1400 && isAsked(`${w}x${h}${tx ? 'x' + tx : ''}`))
        for (const [n, s] of pick(SCREENS)) {
          const name = `wk-${w}x${h}${tx ? 'x' + tx : ''}-${n}`,
            st = s.state !== undefined ? s.state : s.on ? IN : READ;
          W = fresh();
          W.on = !!s.on;
          if (s.on) W.name = 'NapInspector';
          try {
            await wk.goto(at + 'frame');
            await js(
              `localStorage.clear(); if (arguments[0]) localStorage.setItem('pepperdoku1', arguments[0]); document.body.innerHTML = '<iframe id="f" style="border:0;display:block;width:' + arguments[1] + 'px;height:' + arguments[2] + 'px"></iframe>'; const f = document.getElementById('f'); await new Promise(r => { f.onload = r; f.src = arguments[3]; });`,
              st && JSON.stringify(st),
              w,
              h,
              at + (s.hash || ''),
            );
            if (tx)
              await js(
                `w.document.documentElement.style.fontSize = '${16 * tx}px'; w.dispatchEvent(new w.Event('resize'))`,
              );
            await inner(
              `for (let i = 0; i < 60 && !q('#pager .poster .slab b')?.textContent; i++) await nap(50); await nap(150)`,
            );
            if (s.do) await inner(s.do);
            if (s.wait) await inner(`for (let i = 0; i < 60 && !q(${JSON.stringify(s.wait)}); i++) await nap(50)`);
            await nap(500);
            const bad = await inner(`const arguments0=0;${LOOK}`);
            await wk.picture(name);
            ok(name, Array.isArray(bad) && !bad.length, [].concat(bad).slice(0, 4).join(' | '));
          } catch (e) {
            ok(name, false, e.message);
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
