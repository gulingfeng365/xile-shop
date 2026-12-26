"""Deterministic sRGB swatches for the 4 x 4 atlas, generated locally."""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

# Each cell has independent stone flecks, saw marks or brushed grain.
SWATCHES = [
    ('stone', [230,213,179]), ('stone',[160,139,109]), ('blind',[72,101,109]),
    ('oak',[117,66,39]), ('oak',[76,45,33]), ('metal',[217,167,89]),
    ('metal',[56,62,59]), ('metal',[151,169,173]), ('enamel',[153,67,40]),
    ('enamel',[31,94,111]), ('metal',[28,54,67]), ('stone',[218,223,212]),
    ('canvas',[221,179,105]), ('canvas',[158,76,43]), ('canvas',[33,108,133]),
    ('canvas',[212,229,218])
]


def generate(seed=416):
    rng=np.random.default_rng(seed)
    n=256
    y,x=np.indices((n,n),dtype=float)
    atlas=np.zeros((4*n,4*n,3),np.uint8)
    for i,(kind,color) in enumerate(SWATCHES):
        def noise(sigma):
            g=gaussian_filter(rng.standard_normal(x.shape),sigma,mode='wrap')
            return g/g.std()
        fine=noise(.41)
        broad=noise(11)
        if kind=='blind':
            # A slatted inner blind under a cool reflected sky.
            a=17*np.cos(y*.28)+4*np.cos(y*.56)+fine*1.18+(.5-y/n)*53
            a+=12*(x-y*.82>22)+13*(x-y*.82>52)
            a-=21*np.exp(-(.09*(x-15))**2)
        elif kind=='stone':
            pores=np.maximum(0,-noise(.82)-1.82)
            a=4.1*fine+2.6*broad+2.9*noise(2.8)-pores*31
            a+=2*np.sin(.09*y+broad+1.1*noise(4))
        elif kind=='oak':
            warp=x+4.5*noise((41,18))+1.6*noise((28,7))
            a=6*np.cos(warp*.52)+3*np.sin(warp*1.75)
            a+=7.5*noise((18,.82))+1.9*fine+2.5*broad
        elif kind=='metal':
            a=2.6*noise((15,.34))+2.7*broad+1.6*fine
        elif kind=='canvas':
            a=4*np.sin(x*2.3)+3*np.cos(y*2.7)+fine*2.5+broad*1.9
        else:
            a=fine*2+noise(3)+2.4*broad
        r,c=divmod(i,4)
        atlas[n*r:n*r+n,n*c:n*c+n]=np.clip(a[:,:,None]+color,0,255)
    return Image.fromarray(atlas)


if __name__=='__main__':
    generate().save(sys.argv[1],quality=90,subsampling=0)
