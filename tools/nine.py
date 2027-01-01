# Puts the pack "Nine Lives" into the game: python3 tools/nine.py <folder of the pack> [outfits|cards|films ...]     Needs Pillow and ffmpeg.
# A card of this pack was printed ahead (engine/a in the folder), because each has a frame of its own: game/art/cards/nine-lives/<id>-*.webp are its sheets, game/data/nine-lives-prints.js says how they shine.
# Its outfits stand in places of their own (game/graphics/outfit-stage.js). Ids: l9_ a card, w9_ an outfit. Afterwards: node tools/print.cjs <ids>, python3 tools/eyes.py, node site/og.mjs.
import json, os, re, subprocess, sys, importlib.util
from multiprocessing import Pool
from PIL import Image, ImageChops
HERE = os.path.dirname(os.path.abspath(__file__)); GAME = os.path.join(HERE, '../game/'); SRC = os.path.join(sys.argv[1] if len(sys.argv) > 1 else '.', '')
sp = importlib.util.spec_from_file_location('cards', os.path.join(HERE, 'cards.py')); C = importlib.util.module_from_spec(sp); sp.loader.exec_module(C); save = C.save
INK = dict(storm='marigold', glass='cobalt', koi='tomato', moon='leaf', diver='pink', mech='marigold', garden='cobalt', clock='pink')  # what her posters turn
SUITS = 'storm glass koi moon diver mech garden clock'.split()
KIND = {'paper': 0, 'etched': 1, 'life': 4}; SUIT = {'koi': 12, 'moon': 12, 'garden': 12, 'clock': 13, 'diver': 13, 'glass': 14, 'mech': 14, 'storm': 15}  # how rare


def cards():
    js = subprocess.run(['node', '--input-type=module', '-e', "const m=await import('file://'+process.argv[1]);console.log(JSON.stringify(m.CARDS))", os.path.abspath(SRC + 'engine/cards.js')], capture_output=True, text=True, check=True).stdout
    return json.loads(js)
def new(c): return 'w9_' + c['outfit'] if c['kind'] == 'outfit' else 'l9_' + c['id']


def sheets(c):
    i = new(c); os.makedirs(GAME + 'art/cards/nine-lives', exist_ok=True)
    for k in ('art', 'bg', 'geo', 'tex', 'num', 'ink', 'mask'):
        p = f'{SRC}engine/a/{c["id"]}-{k}.webp'
        if not os.path.exists(p): continue
        if k == 'art': save(Image.open(p).convert('RGB'), f'{GAME}art/cards/nine-lives/{i}-art.webp', 80)
        else: open(f'{GAME}art/cards/nine-lives/{i}-{k}.webp', 'wb').write(open(p, 'rb').read())
    return i


def film(c): reel(f'{SRC}films/{c["id"]}.mp4', new(c)); return new(c)
def reel(src, i):  # the film, and its sound beside it
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-vn', '-af', 'loudnorm=I=-19:TP=-2:LRA=11,afade=t=in:d=0.05', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '96k', f'{GAME}art/cards/large/{i}.mp3'], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-an', '-vf', 'scale=760:-2', '-c:v', 'libx264', '-crf', '31', '-preset', 'medium', '-threads', '1', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-f', 'mp4', f'{GAME}art/cards/large/{i}.mp4'], check=True)


def eyes(i): e = [float(v) for v in re.search(r'\n  ' + i + r': \{ eyes: \[([^\]]+)', open(GAME + 'graphics/outfit-stage.js').read()).group(1).split(',')]; return (e[0] + e[2]) / 2, (e[1] + e[3]) / 2, abs(e[0] - e[2])
def suit(i): return dress('w9_' + i, i, f'{SRC}outfits/{i}.png', f'{SRC}outfits/rooms/{i}.png', f'{SRC}outfits/living/s_{i}', INK[i])
def dress(o, i, cut, place, live, ink):  # o: its id, i: its name in stage.js, live: the pictures for its place
    a = Image.open(cut).convert('RGBA'); a = a.crop(a.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()); x, y, d = eyes(i); x, y, d = x * a.width, y * a.height, d * a.width
    s = max(130 / d, min(218 / d, 610 / x, 630 / (a.width - x), 594 / y)); im = Image.new('RGBA', (1240, 1560)); im.paste(a.resize((round(a.width * s), round(a.height * s)), Image.LANCZOS), (round(600 - x * s), round(600 - y * s)))  # her eyes where every outfit has them
    if (a.width - x) * s > 640: k = Image.new('L', (1240, 1), 255); [k.putpixel((v, 0), round(255 * min(1, (1236 - v) / 110) if v < 1236 else 0)) for v in range(1126, 1240)]; im.putalpha(ImageChops.multiply(im.getchannel('A'), k.resize((1240, 1560))))  # a very long train fades out
    save(im, f'{GAME}art/outfits/{o}.webp', 82); save(im.crop((230, 130, 970, 870)).resize((200, 200), Image.LANCZOS), f'{GAME}art/outfits/{o}-h.webp', 80); im.resize((248, 312), Image.LANCZOS).save(f'{GAME}art/outfits/{o}-s.webp', 'WEBP', quality=50, alpha_quality=60, method=6)
    for k in 'rh': open(f'{GAME}art/cards/large/s_{o}-{k}.webp', 'wb').write(open(f'{live}-{k}.webp', 'rb').read())
    open(f'{GAME}art/cards/depth/s_{o}.webp', 'wb').write(open(f'{live}.webp', 'rb').read())
    W, H = 960, 1280; room = C.fitted(place, W, H).convert('RGBA')
    k = min(W * .94 / a.width, H * .86 / a.height); b = a.resize((round(a.width * k), round(a.height * k)), Image.LANCZOS); her = room.copy(); her.alpha_composite(b, ((W - b.width) // 2, H - b.height - 40)); save(her.convert('RGB').resize((180, 240), Image.LANCZOS), f'{GAME}art/cards/small/o_{o}.webp', 72)
    m = Image.new('RGBA', (W, H)); m.alpha_composite(b, ((W - b.width) // 2, H - b.height - 40)); m = m.getchannel('A').resize((180, 240), Image.LANCZOS);
    head = im.crop((230, 130, 970, 870)).resize((176, 176), Image.LANCZOS); save(Image.alpha_composite(room.crop((0, 60, 960, 1020)).resize((176, 176), Image.LANCZOS), head).convert('RGB'), f'{GAME}art/outfits/{o}-w.webp', 76)
    old = Image.open(f'{GAME}art/cards/small/n_samurai.webp').convert('RGBA'); INKRGB = C.INKS[ink]; bg = old.getpixel((2, 2)); f = Image.new('RGBA', (180, 240), bg); f.alpha_composite(Image.composite(Image.new('RGBA', (180, 240), tuple(round(v * .8) for v in INKRGB) + (255,)), Image.new('RGBA', (180, 240)), m)); save(f if bg[3] < 255 else f.convert('RGB'), f'{GAME}art/cards/small/n_{o}.webp', 72)
    return o


def main():
    do = sys.argv[2:] or ['cards', 'films', 'outfits', 'rows']; all_ = cards()
    with Pool(4) as p:
        if 'cards' in do:
            print(len(p.map(sheets, all_)), 'cards')
            for k in ('ink', 'mask'): open(f'{GAME}art/cards/nine-lives/back-{k}.webp', 'wb').write(open(f'{SRC}engine/a/back-{k}.webp', 'rb').read())
        if 'films' in do: print(p.map(film, [c for c in all_ if c['kind'] == 'life']))
        if 'outfits' in do: print(p.map(suit, SUITS))
    if 'rows' in do:
        tidy = lambda s: s.replace("'", '’'); rows, lines, how = [], {}, []
        for c in sorted(all_, key=lambda c: c['no']):
            i = new(c); name = tidy(' '.join(c['name'])); lines[i] = tidy(c['line']); how.append({'id': i, **{k: v for k, v in c.items() if k in ('kind', 'no', 'ink', 'nink', 'foil', 'nfoil', 'see', 'tune', 'at', 'edge', 'lift', 'rare', 'cy', 'stamp', 'body')}})
            rows.append([i, name, 7, SUIT[c['outfit']], 0, INK[c['outfit']]] if c['kind'] == 'outfit' else [i, name, 7, 8 if c['id'] == 'ninth' else KIND[c['kind']], 0, 'v' if c['kind'] == 'life' else 'd'])
        print('\n'.join('  ' + json.dumps(r, ensure_ascii=False, separators=(',', ':')) + ',' for r in rows)); d = lambda v: json.dumps(v, ensure_ascii=False)
        open(GAME + 'data/nine-lives-prints.js', 'w').write('// Made by tools/nine.py. How the cards of "Nine Lives" shine: they were printed ahead, each with a frame of its own (nine/), see mountCard in foil.js.\nexport const NINE = new Map([\n' + ',\n'.join('  ' + d(h) for h in how) + '\n].map(c => [c.id, c]));\n')
        L = json.load(open(GAME + 'lines.json')); L.update(lines); open(GAME + 'lines.json', 'w').write(json.dumps(L, ensure_ascii=False, indent=1) + '\n')


if __name__ == '__main__': main()
