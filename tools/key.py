import sys,numpy as np
from PIL import Image,ImageFilter
from collections import deque
def key(im):
    """Flat green screen to soft alpha; eyes (also yellow-green) are kept because only green connected to the border is removed."""
    a=np.asarray(im.convert('RGB')).astype(np.int16); r,g,b=a[...,0],a[...,1],a[...,2]
    ex=g-np.maximum(r,b)                       # greenness
    full=np.median(np.concatenate([ex[0],ex[-1],ex[:,0],ex[:,-1]]))
    al=np.clip(1-(ex-8)/(full*.78-8),0,1)
    m=Image.fromarray(((ex>full*.35)*255).astype(np.uint8)); w,h=m.size
    from PIL import ImageDraw
    p=Image.new('L',(w+2,h+2),255); p.paste(m,(1,1)); ImageDraw.floodfill(p,(0,0),128)
    bg=np.asarray(p)[1:-1,1:-1]==128
    # enclosed pure-green holes (between tail and body)
    hole=(ex>full*.8)&(r<b+90)&(np.abs(r-np.median(r[bg]))<45)
    bg|=hole
    near=np.asarray(Image.fromarray((bg*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)))>0
    al=np.where(near,al,1); g2=np.where(near,np.minimum(g,np.maximum(r,b)+2),g)
    dark=a.max(2)<125; g2=np.where(dark,np.minimum(g2,np.maximum(r,b)),g2)
    al=np.where(bg&(ex>full*.72),0,al)
    # undo the green mixed into soft edges
    out=np.dstack([r,g2,b,(al*255)]).clip(0,255).astype(np.uint8)
    return Image.fromarray(out,'RGBA')
if __name__=='__main__': key(Image.open(sys.argv[1])).save(sys.argv[2],compress_level=1)
