# Keys the green-screen paintings and packs them into the board's one picture: game/art/board.webp.
# Usage: python3 tools/board-art.py <folder of paintings> game/art/board.webp
# Row by row: ten poses with open eyes, the same ten with closed eyes, then the two strides of her run.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from key import key
import numpy as np
from PIL import Image, ImageFilter
from concurrent.futures import ProcessPoolExecutor
SRC, OUT = sys.argv[1], sys.argv[2]; T = 240; U = T / 1.24          # one tile covers 1.24 squares of the board
P = ['sit','blep','sleepy','curl','flop','stare','loaf','stretch','peek','wave']
W = {'stretch': (1.1, 1.08), 'curl': (1.0, .98), 'flop': (1.12, 1.08), 'sleepy': (1.16, 1.0)}
def k(n): return key(Image.open(f'{SRC}/{n}.png').convert('RGB'))
def box(im): return im.getchannel('A').filter(ImageFilter.MinFilter(9)).point(lambda v: 255*(v > 140)).getbbox()   # without the whiskers
def eye(im):
    a = np.asarray(im).astype(int); m = (a[...,3] > 200) & (a[...,0] > 170) & (a[...,1] > 180) & (a[...,2] < 120); y, x = np.nonzero(m); return x.mean(), y.mean()
def place(im, b, s, w, h, foot):
    t = Image.new('RGBA', (w, h)); r = im.resize((round(im.width*s), round(im.height*s)), Image.LANCZOS, reducing_gap=3)
    t.alpha_composite(r.crop((max(0,x0:=round((b[0]+b[2])/2*s-w/2)), max(0,y0:=round(b[3]*s-foot)), x0+w, y0+h)), (max(0,-x0), max(0,-y0))); return t
if __name__ == '__main__':
    names = P + [p+'2' for p in P] + ['run','run2']
    with ProcessPoolExecutor() as ex: im = dict(zip(names, ex.map(k, names)))
    A = Image.new('RGBA', (T*5, T*5))
    for i, p in enumerate(P):
        b = box(im[p]); mw, mh = W.get(p, (1.12, 1.08)); s = min(mw*U/(b[2]-b[0]), mh*U/(b[3]-b[1]))
        for j, n in enumerate((p, p+'2')):
            bb = b if j == 0 else box(im[n]); s2 = s*(b[3]-b[1])/(bb[3]-bb[1]); A.alpha_composite(place(im[n], bb, s2, T, T, T/2 + U*.47), ((i%5)*T, (i//5 + 2*j)*T))
    s = .94*T/max(box(im[n])[3]-box(im[n])[1] for n in ('run','run2'))      # both strides share one eye position, so her head runs level
    for j, n in enumerate(('run','run2')):
        x, y = eye(im[n]); r = im[n].resize((round(im[n].width*s), round(im[n].height*s)), Image.LANCZOS)
        X, Y = round(T*2.5*.8 - x*s), round(T*.32 - y*s); t = Image.new('RGBA', (T*5//2, T)); t.alpha_composite(r.crop((max(0,-X), max(0,-Y), r.width, r.height)), (max(0,X), max(0,Y))) if X < T*2.5 else 0; A.alpha_composite(t, (j*T*5//2, 4*T))
    A.save(OUT, quality=84, alpha_quality=85, method=6); print(A.size, os.path.getsize(OUT)//1024, 'KB')
