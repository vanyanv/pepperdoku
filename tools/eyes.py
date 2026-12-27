# Finds Pepper's eyes in the picture of every outfit and writes game/eyes.js, for alive.js. Run it after adding an outfit:
#   python3 tools/eyes.py          (needs Pillow)
import glob, json, os
from PIL import Image

GAME = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'game')
SPOTS = ((208, 243), (286, 242))  # where they are in most pictures, at 500 by 629


def eyes(path):
    dots, out = Image.open(path).convert('RGBA').resize((250, 314)).load(), []
    for x, y in SPOTS:
        hits = [(i, j) for j in range(y - 38, y + 38, 2) for i in range(x - 36, x + 36, 2)
                for r, g, b, _ in [dots[i >> 1, j >> 1]] if g > 130 and g > r * .97 and b < g * .55]
        if len(hits) > 40:
            xs, ys = [i for i, _ in hits], [j for _, j in hits]
            out.append([(min(xs) + max(xs)) // 2, (min(ys) + max(ys)) // 2, (max(xs) - min(xs)) // 2 + 4, (max(ys) - min(ys)) // 2 + 4])
        else:
            out.append([x, y, 25, 24])
    return out


lines = []
for path in sorted(glob.glob(os.path.join(GAME, 'fit', '*.webp'))):
    name, (w, h) = os.path.basename(path)[:-5], Image.open(path).size
    if abs(w / h - 500 / 629) < .01:
        lines.append(f"  {name if name.isidentifier() else json.dumps(name)}: {json.dumps(eyes(path))},\n")
with open(os.path.join(GAME, 'eyes.js'), 'w') as f:
    f.write("// Where Pepper's eyes are in the picture of every outfit: middle, half width, half height, at 500 by 629. Written by tools/eyes.py.\nexport const EYES = {\n" + ''.join(lines) + '};\n')
print(len(lines), 'pictures')
