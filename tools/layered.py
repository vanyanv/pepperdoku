# Puts a pack whose cards are little stages (game/graphics/layered-card.js) into the game: python3 tools/layered.py <folder of the pack> [cards|films|outfits|rows ...]
# Needs Pillow and ffmpeg. Works as nine.py does, which it uses.
# The folder: pack.json { pack: its number, prints: [file, name] in game/data, ink: { outfit: what her posters turn } }, cards.json [{ row: how it is made, title, line, film }],
# layers/<id>-<sky|mid|her|frame>.webp, outfits/<id>-her.png and -sky.png, films/<id>.mp4.
# Afterwards: node tools/print.cjs <ids>, python3 tools/eyes.py, node site/og.mjs.
import json, os, shutil, sys, importlib.util
import piece_lists
from multiprocessing import Pool
from PIL import Image, ImageChops, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location('nine', os.path.join(HERE, 'nine.py')); N = importlib.util.module_from_spec(sp); sp.loader.exec_module(N); GAME, SRC = N.GAME, N.SRC
KIND = dict(regular=0, rare=1, superRare=2, fullArt=3, legendary=4, special=5, movie=4); SUITS = [12, 13, 14]  # the kinds of the outfits, in the order they come in
HEAD = '''// How the cards of "{name}" are made, one row each: {{ id, kind: which of the stages in layered-card.js, name: her name in rows, ink, light: its colors, back, frame: whose
// back and frame it shares }}, where its layers stand (see mountLayered), and text: how its words are set. Written by tools/layered.py.'''


def read(name): return json.load(open(SRC + name, encoding='utf-8'))


def living(i):
    """The three pictures of an outfit's own place, see outfit-stage.js. How near things are is made up: a body is rounder in the middle, the floor comes nearer at the bottom."""
    out = f'{SRC}outfits/living'; os.makedirs(out, exist_ok=True); out += f'/s_{i}'
    a = Image.open(f'{SRC}outfits/{i}-her.png').convert('RGBA'); a = a.crop(a.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()); N.save(a.resize((round(a.width * 1200 / a.height), 1200), Image.LANCZOS), out + '-h.webp', 82)
    N.save(N.C.fitted(f'{SRC}outfits/{i}-sky.png', 900, 1200), out + '-r.webp', 80)
    W, H = 336, 448; flat = a.getchannel('A').resize((W, H), Image.LANCZOS); round_ = Image.new('L', (W, H))
    for r in (6, 14, 28, 50): round_ = ImageChops.add(round_, flat.filter(ImageFilter.GaussianBlur(r)).point(lambda v: max(0, v - 90) * .32))
    slope = Image.linear_gradient('L').resize((W, H)); near = Image.new('L', (W * 2, H))
    near.paste(ImageChops.multiply(ImageChops.add(round_, slope.point(lambda v: v * .35)), flat), (0, 0)); near.paste(slope.point(lambda v: max(0, v - 130) * 1.7), (W, 0)); near.convert('RGB').save(out + '.webp', 'WEBP', quality=70, method=6)
    return out


def suit(job): i, ink = job; return N.dress(i, i, f'{SRC}outfits/{i}-her.png', f'{SRC}outfits/{i}-sky.png', living(i), ink)
def film(i): N.reel(f'{SRC}films/{i}.mp4', i)


def main():
    do = sys.argv[2:] or ['cards', 'films', 'outfits', 'rows']; pack, all_ = read('pack.json'), read('cards.json'); ids = [c['row']['id'] for c in all_]
    with Pool(4) as p:
        if 'cards' in do: shutil.copytree(SRC + 'layers', GAME + 'art/cards/layered', dirs_exist_ok=True)
        if 'films' in do: p.map(film, [i for i in ids if os.path.exists(f'{SRC}films/{i}.mp4')])
        if 'outfits' in do: p.map(suit, pack['ink'].items())
    if 'rows' in do:
        tidy = lambda s: s.replace("'", '’'); order = ['regular', 'rare', *list(KIND)[2:], 'outfit']; all_.sort(key=lambda c: order.index(c['row']['kind'])); suits = iter(SUITS); rows = []
        for c in all_:
            i, k = c['row']['id'], c['row']['kind']; c['row']['name'] = [tidy(s) for s in c['row']['name']]
            rows.append([i, tidy(c['title']), pack['pack'], next(suits), 0, pack['ink'][i]] if k == 'outfit' else [i, tidy(c['title']), pack['pack'], KIND[k], 0, 'v' if k == 'movie' else 'd'])
        file, name = pack['prints']; piece_lists.write(file, HEAD.format(name=pack['name']), {name: [c['row'] for c in all_]}, piece_lists.loose)
        piece_lists.add_pieces(rows); piece_lists.add_lines({c['row']['id']: tidy(c['line']) for c in all_})


if __name__ == '__main__': main()
