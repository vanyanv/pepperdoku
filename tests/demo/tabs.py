"""The whole game to tap through, with a made-up player who has much of everything, so the tabs and pages have something to show. Nothing of it reaches a server.
python3 tests/demo/tabs.py /tmp/tabs-page        (the large card pictures, the films and most outfits are left out: small ones stand in)"""
import glob, os, re, shutil, sys
G = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../game/'); O = sys.argv[1].rstrip('/') + '/'; shutil.rmtree(O, ignore_errors=True)
def cp(f, to=None): to = O + (to or f); os.makedirs(os.path.dirname(to), exist_ok=True); shutil.copy(G + f, to)
for p in ['**/*.js', '**/*.css', 'art/poses/*.webp', '*.woff2', 'data/levels.json', 'art/cards/medium/*.webp', 'art/cards/small/*.webp', 'art/outfits/none*.webp', 'screens/packs/opening/**', 'data/levels/0.json', 'data/levels/1.json']:
    for f in glob.glob(G + p, recursive=True): os.path.isfile(f) and cp(os.path.relpath(f, G))
for w in 'bee pirate frostqueen cowgirl racer pyjamas'.split():
    for f in glob.glob(G + f'art/outfits/{w}*.webp'): cp(os.path.relpath(f, G))
for f in glob.glob(G + 'art/album/*.webp'): cp(os.path.relpath(f, G))
h = open(G + 'index.html').read()
h = re.sub('<title>.*?</title>', '<title>PepperDoku tabs test</title><meta name="pd-api" content="/api/board"><meta name="pd-duel" content="1">', h, count=1, flags=re.S)
h = re.sub(r'<meta name="claude:search"[^>]*>', '<meta name="claude:search" content="A tappable test of PepperDoku, a cat logic puzzle in the style of Star Battle and Queens, with tabs and pages instead of long scrolling: my cards, packs, levels, pictures, settings, news, friend requests. Made-up player and friends.">', h, count=1)
shim = """<script>history.pushState = () => { };
{ // a made-up player, and a made-up server that only this page knows
  const D = 864e5, day = i => { const d = new Date(Date.now() - i * D); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, many = (n, f) => Array.from({ length: n }, (_, i) => f(i)), how = { perfect: 212, one: 60, more: 31 }, NAME = 'NapInspector', H = 'bee pirate frostqueen cowgirl racer pyjamas'.split(' ');
  try { localStorage.pepperdoku1 = JSON.stringify({ seen: '2.14.0', age: { ok: true, under: 0 }, join: { lvl: true, rare: 9, day: '' }, lvl: 303, stars: Object.fromEntries(many(303, i => [i, i % 4 ? 3 : 2])), best: { 0: 21000, 7: 40000 }, fast: { 8: 60000, 9: 120000, 10: 240000 }, naps: 2400, rush: { best: 12, runs: 4 }, endless: { n: 8, tier: 2, won: 31 }, daily: Object.fromEntries(many(40, i => [day(i + 1), { ms: 60000 + i * 1700, stars: 3 }])), packs: { seed: '', keys: '', free: 0, log: '' }, me: { key: '', name: NAME }, acct: { on: true, email: 'you@example.com', near: true, pals: 14, asks: 7, points: 774, levels: 303, rank: 4, how } }); } catch { }
  const A = 'Moon Biscuit Sofa Tuna Velvet Pocket Noodle Pickle Maple Clover Waffle Pebble Marble Button'.split(' '), B = 'Whisker Pirate Tornado Loaf Paws Napper Comet'.split(' '), F = many(14, i => `${A[i]} ${B[i % 7]}`); let asks = ['Mochi Paws', 'Pumpkin Loaf', 'Ziggy', 'Captain Crumb', 'Olive Purr', 'Sir Naps', 'Bean'], shy = false, closed = false;
  const pals = () => ({ ok: true, shy, closed, link: 'abcdefghjk', friends: F.map((name, i) => ({ name, levels: 300 - 17 * i, points: 1400 - 90 * i, wear: H[i % 6] })), asks, wears: Object.fromEntries(asks.map((n, i) => [n, H[i % 6]])), sent: ['Zo\\u00eb'] });
  const DO = { me: () => ({ email: 'you@example.com', name: NAME, points: 774, levels: 303, rank: 4, days: 12, best: 9000, asks: asks.length, pals: F.length, how, rev: 1 }), sync: b => ({ ok: true, rev: (b.rev || 0) + 1 }), friends: pals, closed: b => { closed = b.on; return pals(); }, shy: b => { shy = b.on; return pals(); }, answer: b => { asks = asks.filter(n => n !== b.name); if (b.yes) F.unshift(b.name); return pals(); }, invite: () => ({ ok: true, code: 'abcdefghjk' }),
    rivals: () => ({ ok: true, calm: false, on: null, ask: null, friends: F.map((name, i) => ({ id: 'r' + i, name, awake: i < 5, won: i % 5, lost: i % 3, wear: H[i % 6] })) }) };
  const book = n => { const i = Math.max(0, F.indexOf(n)); return { near: true, name: n, how: { perfect: 160 - 9 * i, one: 40, more: 12 }, streak: 9, naps: 1200, rush: 14, rank: 3 + i, points: 3040, levels: 300 - 17 * i, own: window.THEIRS || {}, shiny: {}, found: window.THEIRS || {}, fav: '', card: 'northern moon bath', wear: H[i % 6], duel: { won: 4, lost: 3, last: [[true, false, false, true, true], [true, true, false, true, false]] } }; };
  const real = fetch; globalThis.fetch = async (u, o) => { const a = new URL(u?.url || u, location.href); if (!a.pathname.startsWith('/api/')) return real(u, o); const J = (c, j) => new Response(JSON.stringify(j), { status: c, headers: { 'content-type': 'application/json' } }); await new Promise(r => setTimeout(r, 120));
    if (o?.body) { const b = JSON.parse(o.body); return DO[b.do] ? J(200, DO[b.do](b)) : J(503, { error: 'This is only a test page.' }); } const n = a.searchParams.get('book'); return J(200, n ? book(n) : { rows: F.slice(0, 3).map((name, i) => ({ rank: i + 1, name, days: 5, levels: 90 - 20 * i, perfect: [19, 17, 15][i], points: 1000 - 100 * i, wear: H[i] })), me: { rank: 4, name: NAME, levels: 57, perfect: 14, points: 574, wear: 'pirate' }, of: 4 }); };
}</script>
"""
h = h.replace('<script type="module" src="main.js">', shim + '<script type="module" src="main.js">'); assert shim in h
h = h.replace('</body>', """<script type="module">
import * as ui from './ui/screens.js';
import { E } from './state/game.js';
import { LIST } from './rules/piece-catalog.js';
import * as K from './rules/packs/replay.js';
await E.ready(); const C = { list: LIST, seed: '00000000000000aa', from: -1, keys: '', most: 1e9, free: 0 }, own = K.replayLog({ ...C, log: '' }); let log = '';
for (let i = 0; i < 60; i++) if (K.takeStep(own, C, 'abcdefg'[i % 7])) log += 'abcdefg'[i % 7];
Object.assign(E.S.jar, { on: true, was: 1348, days: {} }); Object.assign(E.S.packs, { seed: C.seed, keys: '', free: 0, log }); window.THEIRS = Object.fromEntries(LIST.filter((t, i) => i % 2).map(t => [t.id, 1])); E.emit('cards'); ui.home(0);
</script>
</body>""")
open(O + 'index.html', 'w').write(h); n = [f for f in glob.glob(O + '**/*', recursive=True) if os.path.isfile(f)]; print(len(n), 'files', round(sum(map(os.path.getsize, n)) / 1e6, 1), 'MB')
