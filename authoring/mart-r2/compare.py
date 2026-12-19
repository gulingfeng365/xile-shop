"""Pair unaltered camera frames. Left is the baseline and right is the candidate."""
from pathlib import Path
from PIL import Image
import sys

before,after,out=map(Path,sys.argv[1:4])
out.mkdir(parents=True,exist_ok=True)
for key in sys.argv[4:] or ('aisle','juice','pack','display','door','windows','counter','street'):
    left,right=[Image.open(p/(key+'.jpg')) for p in (before,after)]
    assert left.size==right.size
    w,h=left.size
    pair=Image.new('RGB',(w*2,h))
    pair.paste(left)
    pair.paste(right,(w,0))
    pair.save(out/(key+'.jpg'),quality=94,subsampling=0,optimize=True)
