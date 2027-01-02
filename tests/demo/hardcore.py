"""The hardcore test page: the game's own files, opened at the page before a run, with made-up friends on the list. Boards are dealt on the device. Nothing of it reaches a server.
python3 tests/demo/hardcore.py /tmp/hardcore-page"""
import glob, os, re, shutil, sys
G = os.path.join(os.path.dirname(__file__), '../../game/'); O = sys.argv[1].rstrip('/') + '/'; shutil.rmtree(O, ignore_errors=True)
def cp(f): os.makedirs(os.path.dirname(O + f), exist_ok=True); shutil.copy(G + f, O + f)
for p in ['**/*.js', '**/*.css', 'art/poses/*.webp', 'anybody.woff2', 'data/levels.json', 'art/outfits/none*.webp', 'art/outfits/wsnow.webp', 'art/cards/small/n_*.webp', 'art/cards/small/back*.webp']:
    for f in glob.glob(G + p, recursive=True): cp(os.path.relpath(f, G))
for w in 'pirate bee frostqueen cowgirl'.split(): cp(f'art/outfits/{w}.webp'); cp(f'art/outfits/{w}-h.webp')
h = open(G + 'index.html').read()
h = re.sub(r'<title>[^<]*</title>', '<title>PepperDoku hardcore test</title><meta name="pd-api" content="/api/board">', h, count=1)
h = re.sub(r'<meta name="claude:search"[^>]*>', '<meta name="claude:search" content="A playable test of hardcore mode in PepperDoku, a cat logic puzzle in the style of Star Battle and Queens. One life, no hints, no help, and boards that get bigger and harder, with a leaderboard of made-up friends.">', h)
shim = """<script>history.pushState = () => { };
{ // a made-up player whose own run is on the list, and a made-up server that only this page knows
  try { if (!localStorage.pepperdoku1) localStorage.pepperdoku1 = JSON.stringify({ seen: '99.0.0', age: { ok: true, under: 0 }, lvl: 57, naps: 900, join: { lvl: true, rare: 3, day: '' } }); } catch { }
  const L = [['Moon Whisker', 9, 2214000, 11, 'frostqueen'], ['Pim', 6, 1105000, 6, 'bee'], ['SofaPirate', 4, 512000, 8, 'pirate'], ['Biscuit Boots', 2, 97000, 5, 'cowgirl']], real = fetch;
  globalThis.fetch = async (u, o) => { const a = new URL(u?.url || u, location.href); if (!a.pathname.startsWith('/api/')) return real(u, o); const J = (c, j) => new Response(JSON.stringify(j), { status: c, headers: { 'content-type': 'application/json' } }); await new Promise(r => setTimeout(r, 120)); if (o?.body) return J(503, { error: 'This is only a test page.' });
    const w = globalThis.pdHard?.() || {}, rows = [...L.map(([name, boards, ms, ever, wear]) => ({ name, boards, ms, ever, wear })), ...(w.boards ? [{ name: 'You', boards: w.boards, ms: w.ms, ever: w.boards, me: true }] : [])].sort((x, y) => y.boards - x.boards || x.ms - y.ms).map((r, i) => ({ rank: i + 1, ...r }));
    return J(200, a.searchParams.get('span') === 'hard' ? { rows, me: rows.find(r => r.me) || null, near: [], of: rows.length, ends: (Math.floor((Date.now() - 3456e5) / 6048e5) + 1) * 6048e5 + 3456e5 } : { rows: [], me: null, of: 0 }); };
}</script>
"""
h = h.replace('<script type="module" src="main.js">', shim + '<script type="module" src="main.js">'); assert shim in h
h = h.replace('</body>', """<script type="module">
// Only hardcore and its list are in this page: every way home leads back to the page before a run.
import * as ui from './ui/screens.js';
import { E } from './state/game.js';
globalThis.pdHard = () => E.S.hard.week; const start = () => ui.go('hardcore'); ui.plug({ home: start }); await ui.lazy('hardcore'); start();
</script>
</body>""")
open(O + 'index.html', 'w').write(h); n = [f for f in glob.glob(O + '**/*', recursive=True) if os.path.isfile(f)]; print(len(n), 'files', round(sum(map(os.path.getsize, n)) / 1e6, 1), 'MB')
