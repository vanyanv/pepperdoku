"""The whole game to tap through with the design of 2.30: a made-up player at level 25, two treats short of a pack, so one win leads to a pack and on. index.html#new starts as a new player. Nothing of it reaches a server.
python3 tests/demo/design.py /tmp/design-page        [list of files to take, one a line: without it, everything. Opening packs works, for that the player has no account]"""
import glob, os, re, shutil, sys
G = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../game/'); O = sys.argv[1].rstrip('/') + '/'; shutil.rmtree(O, ignore_errors=True)
def cp(f, to=None): to = O + (to or f); os.makedirs(os.path.dirname(to), exist_ok=True); shutil.copy(G + f, to)
KEEP = set(open(sys.argv[2]).read().split()) if len(sys.argv) > 2 else None
for f in glob.glob(G + '**/*', recursive=True):
    f2 = os.path.relpath(f, G); g = f2
    if os.path.isfile(f) and not f.endswith('.md') and (KEEP is None or '/' not in f2 or g in KEEP): cp(f2, g)
h = open(G + 'index.html').read()
h = re.sub('<title>.*?</title>', '<title>PepperDoku new design</title><meta name="pd-api" content="/api/board"><meta name="pd-duel" content="1">', h, count=1, flags=re.S)
h = re.sub(r'<meta name="claude:search"[^>]*>', '<meta name="claude:search" content="A tappable test of PepperDoku, a cat logic puzzle in the style of Star Battle and Queens, with the new design: board, mistakes that say why, win, packs, menu, treats, levels. Made-up player and friends.">', h, count=1)
shim = """<script>history.pushState = () => { }; const NEW = location.hash === '#new'; 
{ // a made-up player, and a made-up server that only this page knows
  const D = 864e5, day = i => { const d = new Date(Date.now() - i * D); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, many = (n, f) => Array.from({ length: n }, (_, i) => f(i)), how = { perfect: 212, one: 60, more: 31 }, NAME = 'NapInspector', H = 'bee pirate frostqueen cowgirl racer pyjamas'.split(' ');
  if (NEW) localStorage.removeItem('pepperdoku1'); else try { localStorage.pepperdoku1 = JSON.stringify({ seen: '99.0.0', age: { ok: true, under: 0 }, join: { lvl: true, rare: 9, day: '' }, lvl: 24, stars: Object.fromEntries(many(24, i => [i, i % 4 ? 3 : 2])), best: { 0: 21000, 7: 40000 }, fast: { 8: 60000, 9: 120000, 10: 240000 }, naps: 260, rush: { best: 12, runs: 4 }, endless: { n: 8, tier: 1, won: 5 }, daily: Object.fromEntries(many(12, i => [day(i + 1), { ms: 60000 + i * 1700, stars: 3 }])), packs: { seed: '', keys: '', free: 0, log: '' }, acct: { on: false, email: 'you@example.com', near: true, pals: 14, asks: 7, points: 774, levels: 24, rank: 4, how } }); } catch { }
  const A = 'Moon Biscuit Sofa Tuna Velvet Pocket Noodle Pickle Maple Clover Waffle Pebble Marble Button'.split(' '), B = 'Whisker Pirate Tornado Loaf Paws Napper Comet'.split(' '), F = many(14, i => `${A[i]} ${B[i % 7]}`); let asks = ['Mochi Paws', 'Pumpkin Loaf', 'Ziggy', 'Captain Crumb', 'Olive Purr', 'Sir Naps', 'Bean'], shy = false, closed = false;
  const pals = () => ({ ok: true, shy, closed, link: 'abcdefghjk', friends: F.map((name, i) => ({ name, levels: 300 - 17 * i, points: 1400 - 90 * i, wear: H[i % 6] })), asks, wears: Object.fromEntries(asks.map((n, i) => [n, H[i % 6]])), sent: ['Zo\\u00eb'] });
  const DO = { me: () => ({ email: 'you@example.com', name: NAME, points: 774, levels: 24, rank: 4, days: 12, best: 9000, asks: asks.length, pals: F.length, how, rev: 1 }), sync: b => ({ ok: true, rev: (b.rev || 0) + 1 }), friends: pals, closed: b => { closed = b.on; return pals(); }, shy: b => { shy = b.on; return pals(); }, answer: b => { asks = asks.filter(n => n !== b.name); if (b.yes) F.unshift(b.name); return pals(); }, invite: () => ({ ok: true, code: 'abcdefghjk' }),
    rivals: () => ({ ok: true, calm: false, on: null, ask: null, friends: F.map((name, i) => ({ id: 'r' + i, name, awake: i < 5, won: i % 5, lost: i % 3, wear: H[i % 6] })) }) };
  const book = n => { const i = Math.max(0, F.indexOf(n)); return { near: true, name: n, how: { perfect: 160 - 9 * i, one: 40, more: 12 }, streak: 9, naps: 1200, rush: 14, rank: 3 + i, points: 3040, levels: 300 - 17 * i, own: window.THEIRS || {}, shiny: {}, found: window.THEIRS || {}, fav: '', card: 'northern moon bath', wear: H[i % 6], duel: { won: 4, lost: 3, last: [[true, false, false, true, true], [true, true, false, true, false]] } }; };
  const real = fetch; globalThis.fetch = async (u, o) => { const a = new URL(u?.url || u, location.href); if (!a.pathname.startsWith('/api/')) return real(u, o); const J = (c, j) => new Response(JSON.stringify(j), { status: c, headers: { 'content-type': 'application/json' } }); await new Promise(r => setTimeout(r, 120));
    if (o?.body) { const b = JSON.parse(o.body); if (b.do === 'me') return J(401, { error: 'A test page has no accounts.' }); return DO[b.do] ? J(200, DO[b.do](b)) : J(503, { error: 'This is only a test page.' }); } const n = a.searchParams.get('book'); return J(200, n ? book(n) : { rows: F.slice(0, 3).map((name, i) => ({ rank: i + 1, name, days: 5, levels: 90 - 20 * i, perfect: [19, 17, 15][i], points: 1000 - 100 * i, wear: H[i] })), me: { rank: 4, name: NAME, levels: 57, perfect: 14, points: 574, wear: 'pirate' }, of: 4 }); };
}</script>
"""
h = h.replace('<script type="module" src="main.js">', shim + '<script type="module" src="main.js">'); assert shim in h
h = h.replace('</body>', """<script type="module">
import * as ui from './ui/screens.js';
import { E } from './state/game.js';
import { LIST } from './rules/piece-catalog.js';
import * as K from './rules/packs/replay.js';
await E.ready(); if (NEW) { E.S.packs.seed ||= '0000000000bb5c0c'; } /* no server gives a new player seeds here, and the present after level 3 is a pack. With this one the first two packs hold cards whose pictures the short list has */ else { const C = { list: LIST, seed: '00000000000000aa', from: -1, keys: '', most: 1e9, free: 0 }, own = K.replayLog({ ...C, log: '' }); let log = '';
for (let i = 0; i < 14; i++) if (K.takeStep(own, C, 'abcdefg'[i % 7])) log += 'abcdefg'[i % 7];
Object.assign(E.S.jar, { on: true, was: 9999, days: {} }); Object.assign(E.S.packs, { seed: C.seed, keys: '', free: 0, log }); window.THEIRS = Object.fromEntries(LIST.filter((t, i) => i % 2).map(t => [t.id, 1])); E.emit('cards'); const { cards } = await import('./state/collection/collection.js'); E.S.jar.was -= cards.treats - 13; E.emit('cards'); ui.home(0); }
</script>
</body>""")
if KEEP: # a page may have 512 files at most: what the game fetches (large pictures) goes into a few files, and fetch takes its piece out again. Each such file begins with a whole picture, so it counts as one
    import json
    small = sorted(f for d in ['art/cards/large', 'art/cards/depth', 'art/cards/nine-lives', 'art/cards/sin-pack', 'screens/packs/opening/a'] for f in glob.glob(O + d + '/*.webp') if '/screens/packs/opening/a/' not in f or re.match(r'(w|s|back)', os.path.basename(f)))
    by = {}; [by.setdefault(re.sub(r'^o_|(-\w+)?\.webp$', '', os.path.basename(f)), []).append(f) for f in small]; where, k, buf = {}, 0, b''
    os.makedirs(O + 'b')
    def out():
        global buf, k
        if buf: open(O + f'b/{k}.webp', 'wb').write(buf); k += 1; buf = b''
    for l in by.values():
        for f in l: x = open(f, 'rb').read(); where[f[len(O):]] = [k, len(buf), len(x)]; buf += x; os.remove(f)
        if len(buf) > 9e5: out()
    out(); cut = """<script>{ const AT = %s, root = new URL(location.pathname.includes('/screens/packs/opening/') ? '../../../' : './', location.href).href, real = fetch, T = (() => { try { return top.PIECES ? top : parent.PIECES ? parent : self; } catch { return self; } })(), got = T.PIECES ||= new Map();
  globalThis.fetch = (u, o) => { const h = new URL(u?.url || u, location.href).href.split('?')[0], a = h.startsWith(root) && AT[decodeURI(h.slice(root.length))]; if (!a) return real(u, o); const [k, i, n] = a; if (!got.has(k)) got.set(k, real(root + 'b/' + k + '.webp').then(r => { if (!r.ok) throw Error(r.status); return r.blob(); }).catch(e => { got.delete(k); throw e; }));
    return got.get(k).then(b => new Response(b.slice(i, i + n, 'image/webp'), { headers: { 'content-type': 'image/webp' } })); };
  // the same for a picture that is simply on the page, like the packs up close: it asks for its own file, which isn't there, and then gets its piece
  addEventListener('error', e => { const i = e.target, u = i?.tagName === 'IMG' && i.src; if (u && u.startsWith(root) && AT[decodeURI(u.slice(root.length))]) fetch(u).then(r => r.blob()).then(b => { i.src = URL.createObjectURL(b); }).catch(() => { }); }, true); }</script>""" % json.dumps(where, separators=(',', ':'))
    h = h.replace('<script>history.pushState', cut + '<script>history.pushState', 1); q = open(O + 'screens/packs/opening/index.html').read(); q2 = q.replace('<script type="module"', cut + '<script type="module"', 1); assert q != q2 and cut in h; open(O + 'screens/packs/opening/index.html', 'w').write(q2)
open(O + 'index.html', 'w').write(h); n = [f for f in glob.glob(O + '**/*', recursive=True) if os.path.isfile(f)]; print(len(n), 'files', round(sum(map(os.path.getsize, n)) / 1e6, 1), 'MB')
