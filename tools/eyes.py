# Measures Pepper in the picture of every outfit and writes game/data/pepper-eyes.js, for living-pepper.js. Run it after adding an outfit, then look at her:
#   python3 tools/eyes.py          (needs Pillow)
import glob, json, os
from PIL import Image

GAME = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'game')
SPOTS = ((203, 240), (285, 242))  # where the eyes are in most pictures, at 500 by 629
# What an outfit can't take, seen by eye: how far the left and the right ear may flick (1 all the way, 0 not at all: something sits
# on it or right behind it), and how far the head may turn (a helmet of glass shows every bend).
STILL = 'ff_captain ff_gown ff_bot cg_gold cg_valk cg_hades w9_storm w9_glass w9_koi w9_moon w9_diver w9_mech w9_garden w9_clock sin_roller sin_devil sin_halo sin_queen astronaut baroque bee burgerhat butterfly cowgirl frostqueen icedragon knight knit laurel masquerade pharaoh phoenixgown pirate polar pyjamas racer raincoat samurai shadow sun trail witch'
EARS = {**{name: [0, 0] for name in STILL.split()}, 'kimono': [1, 0], **{name: [.5, .5] for name in ('bow', 'detective', 'empress', 'galaxy', 'mermaid', 'strawberry')}}
HEAD = {'astronaut': .6, 'w9_diver': .6}


def parts(points):
    while points:
        todo = [points.pop()]
        part = set(todo)
        while todo:
            x, y = todo.pop()
            for q in ((x + i, y + j) for i in (-1, 0, 1) for j in (-1, 0, 1)):
                if q in points:
                    points.discard(q)
                    part.add(q)
                    todo.append(q)
        yield part


def eye(dots, x, y):
    """Everything yellow and green around the spot, but not the gold of a hat that reaches into it."""
    R, green = 34, lambda r, g, b, a: g > 70 and g > r * .97 and b < g * .62
    found = [p for p in parts({(i, j) for j in range(y - R, y + R) for i in range(x - R, x + R) if green(*dots[i, j])})
             if len(p) > 24 and all(abs(i - x) < R - 1 and abs(j - y) < R - 1 for i, j in p)]
    xs, ys = [i for p in found for i, _ in p], [j for p in found for _, j in p]
    if len(xs) < 110:
        raise SystemExit('no eye found')
    return [(min(xs) + max(xs) + 1) / 2, (min(ys) + max(ys) + 1) / 2, (max(xs) - min(xs)) / 2 + 2, (max(ys) - min(ys)) / 2 + 2]


def lid(dots, eyes):
    """The color of the fur right around the eyes: what is dark there, and the middle of that."""
    near = sorted((r + g + b, r, g, b) for x, y, w, h in eyes for i in range(int(x - w * 2), int(x + w * 2)) for j in range(int(y - h * 2), int(y + h * 2))
                  if 1.7 < ((i - x) / w) ** 2 + ((j - y) / h) ** 2 < 3 for r, g, b, a in [dots[i, j]] if 45 < r + g + b < 130)
    return list(near[len(near) // 2][1:])


lines = []
for path in sorted(glob.glob(os.path.join(GAME, 'art/outfits', '*.webp'))):
    name, im = os.path.basename(path)[:-5], Image.open(path).convert('RGBA')
    if not name.endswith(('-s', '-h', '-w')) and abs(im.width / im.height - 500 / 629) < .01:
        w, h = im.size
        x0, y0, x1, y1 = im.getchannel('A').point(lambda a: 255 * (a > 8)).getbbox()
        dots = im.resize((500, 629), Image.LANCZOS).load()
        eyes = [eye(dots, *s) for s in SPOTS]
        more = [[round(x0 / w - .005, 2), round(y0 / h - .005, 2), round(x1 / w + .005, 2), round(y1 / h + .005, 2)], lid(dots, eyes), EARS.get(name, [1, 1]), HEAD.get(name, 1)]
        lines.append(f"  {name if name.isidentifier() else json.dumps(name)}: {json.dumps(eyes + more)},\n")
with open(os.path.join(GAME, 'data/pepper-eyes.js'), 'w') as f:
    f.write('// Pepper in the picture of every outfit. Written by tools/eyes.py, which also says why an ear or the head keeps still.\n'
            '// Both eyes: middle, half width, half height, at 500 by 629. Then the part of the picture that is not empty (0 to 1), the color of\n'
            '// her lids, how far each ear may flick, how far the head may turn.\nexport const EYES = {\n' + ''.join(lines) + '};\n')
print(len(lines), 'pictures')
