"""Paint four pinnate sprays of individually veined fan leaves, plus bark."""
from PIL import Image,ImageDraw
import math as m
import numpy as np
import random,io


def png(im):
    dst=io.BytesIO()
    im.save(dst,'PNG',optimize=True)
    return dst.getvalue()


def branchlets():
    sheet=Image.new('RGBA',(1024,1024),(81,112,47,0))
    for index in range(4):
        rng=random.Random(401+index)
        uniform=rng.uniform
        im=Image.new('RGBA',(512,512),(85,113,48,0))
        d=ImageDraw.Draw(im)
        def draw_leaf(root,theta,r):
            def polar(a,b):
                return root[0]+m.sin(a)*b,root[1]-m.cos(a)*b
            tip=polar(theta,.35*r)
            spread=uniform(.6,1.08)
            arc=[]
            for j in range(-10,11):
                t=j*.1
                length=(1-.059*abs(t)+uniform(-.04,.04)-(.22 if j==0 else .0))*r
                arc.append(polar(theta+t*spread*.71,length))
            brightness=uniform(.64,1.25)*(1.15-.35*root[1]/512)
            tint=[(126,153,68),(113,143,60),(143,158,65),(97,136,72)][index]
            def col(a):
                return tuple(min(255,int(x*brightness*a)) for x in tint)
            d.line([root,tip],fill=col(.86),width=2)
            d.polygon([tip]+arc,fill=col(.94))
            d.polygon([tip]+arc[:11],fill=col(1.10))
            for end in arc[1:-1:3]:d.line([tip,end],fill=col(1.21),width=1)
            d.line(arc,fill=col(1.27),width=1)
        trunk=[(256,507),(250+index*4,402),(220+index*15,278),(246,175),(248,72)]
        d.line(trunk,fill='#705031',width=8,joint='curve')
        d.line([(x+3,y) for x,y in trunk],fill='#a48645',width=3)
        nodes=[]
        for i in range(15):
            t=i*3.83/15
            k=int(t)
            x,y=(a+(b-a)*(t-k) for a,b in zip(trunk[k],trunk[k+1]))
            side=1 if i%2 else -1
            length=uniform(147,196)*(1-.52*(i/15)**2)
            dx=length*side
            dy=-min(y-55,uniform(83,144))
            path=[(x,y),(x+dx*.5,y+dy*.28),(x+dx*.8,y+dy*.67),(x+dx,y+dy)]
            d.line(path,fill='#78652e',width=4,joint='curve')
            for j in range(8):
                q=(j+.52)*3/8
                start=tuple(a+(b-a)*(q-int(q)) for a,b in zip(path[int(q)],path[int(q)+1]))
                angle=side*(.63+(.87 if j%2 else -.75)+uniform(-.52,.48))
                nodes.append((start,angle,uniform(32,57)))
        for x,y in trunk[1:]:
            for j in range(5):nodes.append(((x,y),(j-2)*.66,uniform(36,62)))
        for node in sorted(nodes,key=lambda p:-p[0][1]):draw_leaf(*node)
        sheet.paste(im,(512*(index%2),512*(index//2)))
    return png(sheet)


def bark():
    rnd=np.random.default_rng(731)
    y,x=np.mgrid[0:512,0:256]
    def field(n,h):
        im=Image.fromarray(rnd.standard_normal((h,n)).astype('<f4'))
        return np.array(im.resize((256,512),Image.Resampling.BICUBIC))
    u=(x+field(11,8)*2+field(41,25)*1.3).round().astype(int)%256
    broad=field(22,8)[y,u]
    lines=field(82,18)[y,u]
    split=np.clip((lines-1.01)*1.9,0,1)
    value=.94+.14*broad+.08*field(55,42)+.055*field(256,512)-.40*split+.13*np.roll(split,2,axis=1)
    # Make the bark periodic in both axes so no horizontal line appears
    # when a trunk spans more than one texture length.
    for axis in (0,1):
        value=np.swapaxes(value,axis,0)
        edge=(value[0]+value[-1])*.5
        for k in range(15):
            blend=(1-k/15)**2
            value[k]+=blend*(edge-value[k])
            value[-k-1]+=blend*(edge-value[-k-1])
        value=np.swapaxes(value,axis,0)
    return png(Image.fromarray(np.clip(value[:,:,None]*np.array([122,102,80]),0,255).astype('uint8')))
