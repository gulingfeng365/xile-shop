"""Join the same camera pair side by side without rescaling."""
from pathlib import Path
import sys
from PIL import Image

before,after,out=map(Path,sys.argv[1:])
out.mkdir(exist_ok=True,parents=True)
assert len(list(before.glob('*.jpg'))) in (4,12)
for left in before.glob('*.jpg'):
    with Image.open(left) as a,Image.open(after/left.name) as b:
        assert a.size==b.size
        w,h=a.size
        pair=Image.new('RGB',(2*w,h))
        pair.paste(a,(0,0))
        pair.paste(b,(w,0))
        pair.save(out/left.name,quality=94,optimize=True,subsampling=0)
