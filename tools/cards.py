"""Everything the game needs to show the cards and outfits, from one folder of the cards thread.

    python3 tools/cards.py <folder> [--posters <folder with finished art/outfits/*.webp>] [--force]

The folder holds list.json, cards/ and outfits/. This writes game/data/pieces.js and
    art/cards/small/<id>.webp     300 x 400   the album                       art/cards/small/back<n>.webp, art/cards/small/w<pack>.webp   backs and packs, small
    art/cards/medium/<id>.webp     480 x 640   what a pack held
    art/cards/large/<id>-b.webp   840 x 1120  one card and the opening        art/cards/large/<id>-d.webp    where Pepper is, soft (white, seen through its alpha)
    art/cards/large/<id>-f.webp   840 x 1120  Pepper cut out, on some cards   art/cards/large/<id>.mp4       on cards that move
    art/outfits/<id>.webp   1240 x 1560 the outfit, her eyes always at (600, 600) and 218 apart        art/outfits/<id>-h.webp  her head
    art/outfits/<id>-s.webp 248 x 312   the whole outfit, small: the wardrobe shows it until the sharp one can be drawn
    and for the outfit as a card, where super rare and better ones stand in a painted place and the others on flat ink:
    art/cards/medium/o_<id>.webp   480 x 640   what a pack held               art/cards/large/o_<id>-f.webp  640 x 853   her, on nothing
    art/cards/small/o_<id>.webp   180 x 240   small                          art/cards/large/o_<id>-b.webp  720 x 960   the place
    art/outfits/<id>-w.webp 176 x 176   her head in that place
A picture is only made again when its source changed. tools/cards.lock.json remembers that, and the order of the list:
packs.js finds things by their place, so what is there keeps its place, its pack and its kind, and new things go to the end.
"""
import argparse, hashlib, json, os, subprocess, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image
from scipy import ndimage as nd

GAME = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../game/'); LOCK = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cards.lock.json')
VERSION = 1  # one more makes every picture again
PACK = ['Snowed In', 'Christmas', 'The Day After', 'Classic', 'Deluxe', 'World Tour', 'Make Believe']
SUIT = {'Regular': 10, 'Rare': 11, 'Super rare': 12, 'Legendary': 13, 'Ultra rare': 14, 'Mega rare': 15}
INKS = {'tomato': (255, 90, 54), 'cobalt': (79, 125, 255), 'marigold': (255, 190, 20), 'pink': (255, 140, 190), 'leaf': (47, 191, 107)}
INK = dict(zip('none bow knit icedragon astronaut mermaid frostqueen bee witch pirate hero strawberry polar ballerina cowgirl raincoat pyjamas detective bandana'.split(),
               'tomato tomato leaf pink cobalt marigold tomato cobalt marigold leaf marigold leaf cobalt leaf pink pink tomato marigold marigold'.split()))
# No soda makers in the game: these two get a name of their own.
NEUTRAL = [('diner', 'The usual, please'), ('drivein', 'Drive-in night')]


def save(im, to, q): os.makedirs(os.path.dirname(to), exist_ok=True); im.save(to + '.tmp', 'WEBP', quality=q, method=6, exact=False); os.replace(to + '.tmp', to)
def fitted(p, w, h, mode='RGB'):  # cuts the longer side, never squeezes
    im = Image.open(p).convert(mode); k = max(w / im.width, h / im.height); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2; return im.crop((x, y, x + w, y + h))


def card(job):
    src, c, i = job; g = lambda k: os.path.join(src, c[k])
    full = g('full'); save(fitted(full, 300, 400), f'{GAME}art/cards/small/{i}.webp', 72); save(fitted(full, 480, 640), f'{GAME}art/cards/medium/{i}.webp', 74); save(fitted(g('plate'), 840, 1120), f'{GAME}art/cards/large/{i}-b.webp', 76)
    if 'pepper' in c: save(fitted(g('pepper'), 840, 1120, 'RGBA'), f'{GAME}art/cards/large/{i}-f.webp', 80)
    if 'depth' in c: d = Image.open(g('depth')).convert('L').resize((96, 128), Image.LANCZOS); o = Image.new('RGBA', d.size, (255, 255, 255, 0)); o.putalpha(d); o.save(f'{GAME}art/cards/large/{i}-d.webp', 'WEBP', quality=60, alpha_quality=80, method=6, exact=True)
    if 'video' in c: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', g('video'), '-an', '-vf', 'scale=600:-2', '-c:v', 'libx264', '-crf', '27', '-preset', 'veryslow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-f', 'mp4', f'{GAME}art/cards/large/{i}.mp4'], check=True)
    return i


def eyes(im):
    """The middle between her eyes and how far they are apart."""
    r, g, b, A = [np.asarray(im).astype(int)[..., i] for i in range(4)]; k = im.width / 620
    m = nd.binary_closing((A > 200) & (g > 150) & (r > 110) & (b < 110) & (g - r > -14) & (r - b > 70), iterations=2); L, c = nd.label(m)
    size = nd.sum(m, L, range(1, c + 1)) if c else []; box = nd.find_objects(L); top = sorted(range(c), key=lambda i: -size[i])[:8]; best = None
    mid = lambda i, a: (box[i][a].start + box[i][a].stop) / 2
    for i in top:
        for j in top:
            if i < j and min(size[i], size[j]) > 80 * k * k and abs(mid(i, 0) - mid(j, 0)) < 25 * k and 50 * k < abs(mid(i, 1) - mid(j, 1)) < 220 * k:
                s = size[i] + size[j]
                if not best or s > best[0]: best = (s, (mid(i, 1) + mid(j, 1)) / 2, (mid(i, 0) + mid(j, 0)) / 2, abs(mid(i, 1) - mid(j, 1)))
    if not best: sys.exit('No eyes found in ' + im.filename)
    return best[1:]


def outfit(job):
    src, o, posters = job; i = o['id']; ready = posters and os.path.join(posters, i + '.webp')
    if ready and os.path.exists(ready): im = Image.open(ready).convert('RGBA'); assert im.size == (1240, 1560), ready
    else:
        a = Image.open(os.path.join(src, o['file'])).convert('RGBA'); x, y, d = eyes(a); s = 218 / d; big = a.resize((round(a.width * s), round(a.height * s)), Image.LANCZOS)
        im = Image.new('RGBA', (1240, 1560)); im.paste(big, (round(600 - x * s), round(600 - y * s)))
    save(im, f'{GAME}art/outfits/{i}.webp', 82); save(im.crop((230, 130, 970, 870)).resize((200, 200), Image.LANCZOS), f'{GAME}art/outfits/{i}-h.webp', 80)
    im.resize((248, 312), Image.LANCZOS).save(f'{GAME}art/outfits/{i}-s.webp', 'WEBP', quality=50, alpha_quality=60, method=6)
    return i


def stand(job):
    """The outfit as a card. outfit-world.js and wardrobe.css know how her picture lies on the place: it is 1/.913 as large as the frame, and the frame shows .87 of the place."""
    src, o = job; i = o['id']; a = Image.open(os.path.join(src, o['file'])).convert('RGBA'); k = min(625 / a.width, 722 / a.height); a = a.resize((round(a.width * k), round(a.height * k)), Image.LANCZOS)
    f = Image.new('RGBA', (640, 853)); f.paste(a, ((640 - a.width) // 2, 840 - a.height)); save(f, f'{GAME}art/cards/large/o_{i}-f.webp', 84)
    W, H = 960, 1280; w, h = round(W / .913), round(H / .913); her = Image.new('RGBA', (W, H)); her.paste(f.resize((w, h), Image.LANCZOS), ((W - w) // 2, round(-.11 * h)))
    if o.get('background'):
        b = fitted(os.path.join(src, o['background']), 900, 1200); save(b.resize((720, 960), Image.LANCZOS), f'{GAME}art/cards/large/o_{i}-b.webp', 70)
        place = b.crop((round(900 * .065), 0, round(900 * .935), round(1200 * .87))).resize((W, H), Image.LANCZOS).convert('RGBA'); her = Image.alpha_composite(place, her).convert('RGB')
        head = Image.open(f'{GAME}art/outfits/{i}.webp').convert('RGBA').crop((230, 130, 970, 870)).resize((176, 176), Image.LANCZOS); save(Image.alpha_composite(place.crop((0, 60, 960, 1020)).resize((176, 176), Image.LANCZOS), head).convert('RGB'), f'{GAME}art/outfits/{i}-w.webp', 76)
    save(her.resize((480, 640), Image.LANCZOS), f'{GAME}art/cards/medium/o_{i}.webp', 76); save(her.resize((180, 240), Image.LANCZOS), f'{GAME}art/cards/small/o_{i}.webp', 72)
    return i


def ink(src, o):
    """The poster color that is furthest from what she wears."""
    if o['id'] in INK: return INK[o['id']]
    a = np.asarray(Image.open(os.path.join(src, o['file'])).convert('RGBA').resize((90, 90))).reshape(-1, 4).astype(float); a = a[a[:, 3] > 200][:, :3]; a = a[a.max(1) > 90]
    lab = lambda v: np.asarray(Image.fromarray(np.asarray(v, 'uint8').reshape(1, -1, 3)).convert('LAB')).reshape(-1, 3).astype(float) if len(v) else np.zeros((1, 3))
    c = lab(a); names = list(INKS); d = [np.percentile(np.hypot(*(c - lab([INKS[n]])[0])[:, 1:].T), 30) for n in names]; return names[int(np.argmax(d))]


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('folder'); ap.add_argument('--posters'); ap.add_argument('--force', action='store_true', help='forget the old order: only while no pack is out'); A = ap.parse_args(); src = A.folder
    L = json.load(open(os.path.join(src, 'list.json'))); lock = json.load(open(LOCK)) if os.path.exists(LOCK) else {'order': [], 'earned': [], 'made': {}}
    if L['packs'] != PACK: sys.exit('The packs in list.json are not the ones packs.js knows')
    items, earned, jobs, new = {}, {}, [], NEUTRAL[:]; tidy = lambda s: s.replace("'", '’')
    for c in L['cards']:
        i, name = c['id'], c['name']
        if name.startswith('Drinking '): i, name = new.pop(0)
        art = 'f' if 'pepper' in c else 'v' if 'video' in c else 'd' if 'depth' in c else ''
        if c.get('inPacks', True): items[i] = [i, tidy(name), PACK.index(c['pack']), c['rarity'], c.get('effect') or 0, art]
        else: earned[i] = [i, tidy(name), -1, c['rarity'], c.get('effect') or 0, art, c['earnedBy']]
        jobs.append((card, (src, c, i), [c[k] for k in ('full', 'plate', 'pepper', 'depth', 'video') if k in c]))
    for o in L['outfits']:
        row = [o['id'], tidy(o['name']), o['pack'], SUIT[o['rarityName']], o.get('effect') or 0, ink(src, o)]; place = [o['world'], o['glow']] if o.get('background') else []
        if o.get('inPacks', True): items[o['id']] = [*row, *([0] if place else []), *place]
        else: earned[o['id']] = [row[0], row[1], -1, *row[3:], o['earnedBy'], *place]
        jobs.append((outfit, (src, o, A.posters), [o['file']])); jobs.append((stand, (src, o), [o[k] for k in ('file', 'background') if o.get(k)]))
    if len(items) + len(earned) != len(L['cards']) + len(L['outfits']) or items.keys() & earned.keys(): sys.exit('An id is used twice')
    was = [] if A.force else lock['order']; bad = [w for w in was if w[0] not in items or items[w[0]][2:4] != w[1:]]
    if bad: sys.exit(f'These are gone, or moved to another pack or kind, and that would change cards players own: {bad}')
    if [i for i in items if i not in [w[0] for w in was]]: sys.exit('ITEMS is closed since Nine Lives came out: new things go at the end of MORE in cards.tail.js, or they would change what players own')
    order = [w[0] for w in was]; order += [i for i in items if i not in order]; first = [i for i in lock['earned'] if i in earned]; first += [i for i in earned if i not in first]

    todo, made = [], {}
    for f, job, files in jobs:
        i = job[1]['id'] if f is outfit else 'o_' + job[1]['id'] if f is stand else job[2]; h = hashlib.sha256(str(VERSION).encode())
        for p in files: h.update(open(os.path.join(src, p), 'rb').read())
        made[i] = h.hexdigest()[:16]; there = f'{GAME}art/outfits/{i}.webp' if f is outfit else f'{GAME}art/cards/medium/{i}.webp' if f is stand else f'{GAME}art/cards/large/{i}-b.webp'
        if lock['made'].get(i) != made[i] or not os.path.exists(there): todo.append((f, job))
    with Pool() as p:
        for part in ([t for t in todo if t[0] is not stand], [t for t in todo if t[0] is stand]):  # her head in its place needs the finished outfit
            for n, r in enumerate([p.apply_async(f, (j,)) for f, j in part]): print(f'\r{n + 1} of {len(part)} {r.get()}   ', end='', flush=True)
    for n in range(len(PACK)):
        b = f'{GAME}screens/packs/opening/a/back{n}.webp'
        if os.path.exists(b): save(Image.open(b).convert('RGBA').resize((240, 336), Image.LANCZOS), f'{GAME}art/cards/small/back{n}.webp', 78)
    for n in 'snow xmas after classic deluxe tour dream'.split():
        w = Image.open(f'{GAME}screens/packs/opening/a/w{n}.webp').convert('RGBA'); save(w.resize((260, round(260 * w.height / w.width)), Image.LANCZOS), f'{GAME}art/cards/small/w{n}.webp', 78)

    line = lambda r: '  ' + json.dumps(r, ensure_ascii=False, separators=(',', ':')) + ','
    open(GAME + 'data/pieces.js', 'w').write('\n'.join(['''// Made by tools/cards.py. Don't edit it by hand, and never change the order: packs.js finds things by their place in ITEMS.
// One row: id, name, pack (a place in PACKS of packs.js), kind (a place in KIND of packs.js), moving light in the opening, and
// for a card what her big picture is made of: d one picture and where Pepper is in it, f Pepper on top of a room, v a film;
// for an outfit (kind 10 and up) the ink her posters turn. Things to earn have no pack, and say how. The finest outfits end with the
// place they stand in and the color of their light, see world.js.''',
        'const ITEMS = [', *[line(items[i]) for i in order], '];', 'const EARNED = [', *[line(earned[i]) for i in first], '];', open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cards.tail.js')).read()]))
    json.dump({'note': 'Made by cards.py: the order of everything in packs (append only), and which source each picture was made from.', 'order': [[i, *items[i][2:4]] for i in order], 'earned': first, 'made': made}, open(LOCK, 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f'\n{sum(items[i][3] < 10 for i in order)} cards and {sum(items[i][3] > 9 for i in order)} outfits in packs, {len(first)} to earn. {len(todo)} made again.')


if __name__ == '__main__': main()
