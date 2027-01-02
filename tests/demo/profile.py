"""The profile test page: the game's own files, opened at "You", with a made-up player and made-up friends. Nothing of it reaches a server.
python3 tests/demo/profile.py /tmp/profile-page"""
import glob, json, os, re, shutil, sys
G = os.path.join(os.path.dirname(__file__), '../../game/'); O = sys.argv[1].rstrip('/') + '/'; shutil.rmtree(O, ignore_errors=True)
def cp(f): os.makedirs(os.path.dirname(O + f), exist_ok=True); shutil.copy(G + f, O + f)
OUTFITS = 'pirate bee frostqueen cowgirl racer pyjamas'.split()
CARDS = ['moon', 'globe', 'northern', 'bath'] + [c for c in sorted(os.path.basename(f)[:-5] for f in glob.glob(G + 'art/cards/small/*.webp')) if '_' not in c and '-' not in c and c not in ('moon', 'globe', 'northern', 'bath')][::6]
EXTRA = ['angel', 'arcade'] if 'angel' not in CARDS else []
for p in ['**/*.js', '**/*.css', 'art/poses/*.webp', 'anybody.woff2', 'data/levels.json', 'art/outfits/none*.webp', 'art/cards/small/n_*.webp', 'art/cards/small/back*.webp', 'art/cards/small/w[a-z]*.webp']:
    for f in glob.glob(G + p, recursive=True): cp(os.path.relpath(f, G))
for c in CARDS + EXTRA: cp(f'art/cards/small/{c}.webp')
for w in OUTFITS:
    for f in glob.glob(G + f'art/outfits/{w}*.webp'): cp(os.path.relpath(f, G))
    if os.path.exists(G + f'art/cards/small/o_{w}.webp'): cp(f'art/cards/small/o_{w}.webp')
h = open(G + 'index.html').read()
h = h.replace('<title>PepperDoku</title>', '<title>PepperDoku profile test</title>')
h = re.sub(r'<meta name="claude:search"[^>]*>', '<meta name="claude:search" content="A tappable test of the new player profile in PepperDoku, a cat logic puzzle in the style of Star Battle and Queens. A made-up player with a big black cat in a pirate outfit, records, a calendar of paws, cards, friends and who sees what.">', h, count=1)
h = h.replace('</title>', '</title><meta name="pd-api" content="/api/board"><meta name="pd-duel" content="1">', 1)
shim = """<script>history.pushState = () => { };
{ // a made-up player, and a made-up server that only this page knows
  const D = 864e5, day = i => { const d = new Date(Date.now() - i * D); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, how = { perfect: 38, one: 12, more: 7 }, F = ['Moon Whisker', 'Pim', 'SofaPirate'], W = ['frostqueen', 'bee', 'cowgirl'], NAME = 'NapInspector'; let closed = false;
  const daily = {}, late = {}, stars = {}; for (let i = 1; i < 27; i++) { if (i === 8) late[day(i)] = { ms: 90000, stars: 2 }; else if (i !== 13 && i !== 20) daily[day(i)] = { ms: 91000 + (i * 7919 % 120) * 1000, stars: i % 3 ? 3 : 2 }; }
  for (let i = 0; i < 57; i++) stars[i] = i % 9 === 4 || i === 55 ? 2 : i % 13 === 5 ? 1 : 3;
  try { localStorage.pepperdoku1 = JSON.stringify({ seen: '99.0.0', age: { ok: true, under: 0 }, join: { lvl: true, rare: 3, day: '' }, lvl: 57, stars, best: { 0: 21000, 3: 34000, 8: 58000 }, fast: { 8: 78000, 9: 124000, 10: 221000 }, daily, late, naps: 912, endless: { n: 8, tier: 2, won: 31 }, rush: { best: 12, runs: 4 }, packs: { seed: '', keys: '', free: 0, log: '' }, me: { key: '', name: NAME }, acct: { on: true, email: 'you@example.com', near: true, pals: 3, asks: 0, points: 774, levels: 57, rank: 2, how } }); } catch { }
  const pals = () => ({ ok: true, shy: false, closed, friends: F.map((name, i) => ({ name, levels: 90 - 20 * i, points: 1000 - 100 * i, wear: W[i] })), asks: [], sent: [], link: 'abcdefghjk' }), found = Object.fromEntries('CARDS bee pirate'.split(' ').map(c => [c, 1]));
  const DO = { me: () => ({ email: 'you@example.com', name: NAME, points: 774, levels: 57, rank: 2, days: 12, best: 9000, asks: 0, pals: 3, how, rev: 1 }), sync: b => ({ ok: true, rev: (b.rev || 0) + 1 }), friends: pals, closed: b => { closed = b.on; return pals(); }, rivals: () => ({ ok: true, calm: false, on: null, ask: null, friends: F.map((name, i) => ({ id: 'r' + i, name, awake: !i, won: [4, 3, 1][i], lost: [3, 2, 2][i], wear: W[i] })) }), invite: () => ({ ok: true, code: 'abcdefghjk' }) };
  const book = (n, as) => { const i = F.indexOf(n), me = n === NAME; if (i < 0 && as !== 'friend') return me && closed ? { name: n, near: false, closed: true, wear: 'pirate' } : { name: n, near: false, title: me ? 2 : 3, levels: me ? 57 : 90, fav: '', card: 'moon globe northern', wear: me ? 'pirate' : 'bee' };
    return { near: true, name: n, how: me ? how : { perfect: [61, 34, 12][i], one: 20, more: 9 }, streak: me ? 12 : [26, 9, 4][i], naps: 1200, rush: me ? 12 : [14, 9, 11][i], rank: 12, points: 3040, levels: me ? 57 : [90, 70, 50][i], own: {}, shiny: {}, found, fav: '', card: 'northern moon bath', wear: me ? 'pirate' : W[i], ...(!as && { duel: { won: [4, 3, 1][i], lost: [3, 2, 2][i], last: [[true, false, false, true, true], [true, true, false, true, false], [false, true, false]][i] } }) }; };
  const real = fetch; globalThis.fetch = async (u, o) => { const a = new URL(u?.url || u, location.href); if (!a.pathname.startsWith('/api/')) return real(u, o); const J = (c, j) => new Response(JSON.stringify(j), { status: c, headers: { 'content-type': 'application/json' } }); await new Promise(r => setTimeout(r, 120));
    if (o?.body) { const b = JSON.parse(o.body); return DO[b.do] ? J(200, DO[b.do](b)) : J(503, { error: 'This is only a test page.' }); } const q = a.searchParams, n = q.get('book'); return J(200, n ? book(n, q.get('as')) : { rows: F.map((name, i) => ({ rank: i + 1, name, days: 5, levels: 90 - 20 * i, points: 1000 - 100 * i, wear: W[i] })), me: { rank: 4, name: NAME, levels: 57, points: 574, wear: 'pirate' }, of: 4 }); };
}</script>
""".replace('CARDS', ' '.join(CARDS[::2] + EXTRA))
h = h.replace('<script type="module" src="main.js">', shim + '<script type="module" src="main.js">'); assert shim in h
h = h.replace('</body>', """<script type="module">
// Only the profile is in this page: every way home leads back to it.
import * as ui from './ui/screens.js';
import { cards } from './state/collection/collection.js';
import { people } from './state/account/account.js';
let wear = 'pirate', fav = ['moon', 'globe', 'northern']; const own = new Set(OWN), put = (k, get) => Object.defineProperty(cards, k, { configurable: true, get });
put('wear', () => wear); put('setWear', () => id => { wear = id; ui.dress(); return true; }); put('own', () => id => own.has(id)); put('fav', () => () => fav); put('found', () => CARDS); put('newest', () => [...own]); put('set', () => p => p == null ? { have: CARDS, all: 164 } : { have: p === 1 ? 17 : 3, all: 20 }); put('outfits', () => ({ have: 5, all: 37 }));
ui.dress(); await ui.lazy('profile'); const start = () => ui.go('who'); ui.plug({ home: start }); start(); people.pals().catch(() => { }); people.refresh?.();
</script>
</body>""".replace('OWN', json.dumps(CARDS + OUTFITS + ['none'])).replace('CARDS', str(len(CARDS))))
open(O + 'index.html', 'w').write(h); n = [f for f in glob.glob(O + '**/*', recursive=True) if os.path.isfile(f)]; print(len(n), 'files', round(sum(map(os.path.getsize, n)) / 1e6, 1), 'MB')
