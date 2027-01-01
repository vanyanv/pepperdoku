# Puts "The Sin Pack" into the game: python3 tools/sin.py <folder of the pack> [cards|films|outfits|rows ...]     Needs Pillow and ffmpeg. Works as nine.py does, which it uses.
# The folder: pack.json, frame/cards.js and frame/baked (sheets), films/master, outfits (cut-outs), rooms, living (tools for that: see stage.js), pack (the back of a card).
# Afterwards: node tools/print.cjs <ids>, python3 tools/eyes.py, node site/og.mjs.
import json, os, re, subprocess, sys, importlib.util
from multiprocessing import Pool
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location('nine', os.path.join(HERE, 'nine.py')); N = importlib.util.module_from_spec(sp); sp.loader.exec_module(N); GAME, SRC = N.GAME, N.SRC
KIND = {'Regular': 0, 'Rare': 1, 'Super rare': 2, 'Full art': 3, 'Legendary': 4, 'Gold': 5, 'Baby': 6, 'Ultra rare': 8}; SUIT = {'Super rare': 12, 'Legendary': 13, 'Ultra rare': 14}
INK = dict(sin_roller='leaf', sin_devil='marigold', sin_halo='cobalt', sin_queen='pink')  # what her posters turn


def sheets(i):
    for k in ('art', 'bg', 'geo', 'tex', 'num', 'ink', 'mask'):
        p = f'{SRC}frame/baked/sn-{i[4:]}-{k}.webp'
        if not os.path.exists(p): continue
        if k == 'art': N.save(Image.open(p).convert('RGB'), f'{GAME}art/cards/sin-pack/{i}-art.webp', 80)
        else: open(f'{GAME}art/cards/sin-pack/{i}-{k}.webp', 'wb').write(open(p, 'rb').read())
def film(i): N.reel(f'{SRC}films/master/{i}.mp4', i)
def suit(i): N.dress(i, i, f'{SRC}outfits/{i}.png', f'{SRC}rooms/{i}.png', f'{SRC}living/s_{i}', INK[i])


def main():
    do = sys.argv[2:] or ['cards', 'films', 'outfits', 'rows']; pack = json.load(open(SRC + 'pack.json'))['items']; os.makedirs(GAME + 'art/cards/sin-pack', exist_ok=True)
    with Pool(4) as p:
        if 'cards' in do:
            p.map(sheets, [c['id'] for c in pack])
            for k in ('ink', 'mask'): open(f'{GAME}art/cards/sin-pack/back-{k}.webp', 'wb').write(open(f'{SRC}pack/back-{k}.webp', 'rb').read())
        if 'films' in do: p.map(film, [c['id'] for c in pack if c.get('film')])
        if 'outfits' in do: p.map(suit, INK)
    if 'rows' in do:
        js = subprocess.run(['node', '--input-type=module', '-e', "const m=await import('file://'+process.argv[1]);console.log(JSON.stringify(m.CARDS))", os.path.abspath(SRC + 'frame/cards.js')], capture_output=True, text=True, check=True).stdout
        how = {c['id'][3:]: c for c in json.loads(js) if c['id'].startswith('sn-')}; tidy = lambda s: s.replace("'", '’'); lines, shine = {}, []
        for c in sorted(pack, key=lambda c: c['no']):
            i = c['id']; h = how[i[4:]]; lines[i] = tidy(c['line']); shine.append({'id': i, **{k: v for k, v in h.items() if k in ('kind', 'no', 'of', 'ink', 'nink', 'foil', 'nfoil', 'see', 'tune', 'at', 'edge', 'lift', 'rare', 'cy', 'stamp', 'body', 'deep', 'shape', 'num', 'core', 'hole', 'step', 'set')}})
            print('  ' + json.dumps([i, tidy(c['name']), 8, SUIT[c['kind']], 0, INK[i]] if c['type'] == 'outfit' else [i, tidy(c['name']), 8, KIND[c['kind']], 0, 'v' if c.get('film') else 'd'], ensure_ascii=False, separators=(',', ':')) + ',')
        open(GAME + 'data/sin-pack-prints.js', 'w').write('// Made by tools/sin.py. How the cards of "The Sin Pack" shine: they were printed ahead (sin/), see mountCard in foil.js.\nexport const SIN = new Map([\n' + ',\n'.join('  ' + json.dumps(h, ensure_ascii=False) for h in shine) + '\n].map(c => [c.id, c]));\n')
        L = json.load(open(GAME + 'lines.json')); L.update(lines); open(GAME + 'lines.json', 'w').write(json.dumps(L, ensure_ascii=False, indent=1) + '\n')


if __name__ == '__main__': main()
