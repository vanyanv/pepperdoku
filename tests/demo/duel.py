"""The 1v1 test page: the game's own files, opened at "Who's up?", with only Pepper to race. Nothing of it reaches a server.
python3 tests/demo/duel.py /tmp/duel-page"""
import glob, os, re, shutil, sys
G = os.path.join(os.path.dirname(__file__), '../../game/'); O = sys.argv[1].rstrip('/') + '/'; shutil.rmtree(O, ignore_errors=True)
def cp(f): os.makedirs(os.path.dirname(O + f), exist_ok=True); shutil.copy(G + f, O + f)
for p in ['**/*.js', '**/*.css', 'art/poses/*.webp', 'anybody.woff2', 'data/levels.json']:
    for f in glob.glob(G + p, recursive=True): cp(os.path.relpath(f, G))
for w in 'none pyjamas bee racer pirate frostqueen astronaut'.split(): cp(f'art/outfits/{w}.webp'); cp(f'art/outfits/{w}-h.webp')
cp('art/outfits/none2.webp'); cp('art/outfits/wsnow.webp'); cp('art/cards/small/northern.webp'); cp('art/cards/small/globe.webp')
h = open(G + 'index.html').read()
h = h.replace('<title>PepperDoku</title>', '<title>PepperDoku 1v1 test</title>')
h = re.sub(r'<meta name="claude:search"[^>]*>', '<meta name="claude:search" content="A playable test of 1v1 races in PepperDoku, a cat logic puzzle in the style of Star Battle and Queens. Pick a practice opponent, a board size, how hard it is and a board style, then race on the same board, best of three, with two lanes that show who is ahead. The opponent is played by the computer."><meta name="pd-duel" content="1">', h)
shim = """<script>history.pushState = () => { }; try { if (!localStorage.pepperdoku1) localStorage.pepperdoku1 = JSON.stringify({ seen: '99.0.0', age: { ok: true, under: 0 }, lvl: 12, naps: 60, join: { lvl: true, rare: 3, day: '' } }); } catch { }</script>
"""
h = h.replace('<script type="module" src="main.js">', shim + '<script type="module" src="main.js">'); assert shim in h
h = h.replace('</body>', """<script type="module">
// Only 1v1 is in this page: every way home leads back to who is up.
import * as ui from './ui/screens.js';
const start = () => ui.go('rivals'); ui.plug({ home: start }); await ui.lazy('duel'); start();
</script>
</body>""")
open(O + 'index.html', 'w').write(h); n = [f for f in glob.glob(O + '**/*', recursive=True) if os.path.isfile(f)]; print(len(n), 'files', round(sum(map(os.path.getsize, n)) / 1e6, 1), 'MB')
