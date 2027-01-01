"""Bake shelf contacts in UV1. No extra faces, alpha planes or dynamic shadows."""
import io
import numpy as np
from PIL import Image


def bake(g, bins, oak, wood, positions, normals, packs, fronts):
    width, height = 1024, 2048
    pixels = np.full((height, width), 255, np.uint8)
    uv = np.full((len(positions), 2), (0.875, 0.92), dtype='<f4')
    decks = [p for p in wood if abs(p[1][1]-p[0][1]-.034) < 1e-5]
    backs = [p for p in wood if abs(p[1][1]-p[0][1]-1.415) < 1e-5]
    assert (len(decks),len(backs)) == (18,5)
    count = 0
    for i,(a,b) in enumerate(decks+backs):
        top = i < len(decks)
        x,y,w,h = (0,i*72,1024,72) if top else (512*(i%2),1296+((i-18)//2)*248,512,248)
        along = 0 if b[0]-a[0] > b[2]-a[2] else 2
        depth = 2-along
        down = depth if top else 1
        face = 1 if top else depth
        take = ((positions>=a)&(positions<=b)).all(1)&(positions[:,face]==b[face])&(normals[:,face]>.99)
        assert take.sum()==4
        border = 5
        for axis,dim,offset,length,total in [(along,0,x,w,width),(down,1,y,h,height)]:
            t=(positions[take,axis]-a[axis])/(b[axis]-a[axis])
            uv[take,dim]=(offset+border+t*(length-2*border))/total
        u,v=np.meshgrid(*[a[axis]+(np.arange(size)+.5-border)/(size-2*border)*(b[axis]-a[axis])
                          for axis,size in [(along,w),(down,h)]])
        def edges(u,axis):
            return np.minimum(abs(u-a[axis]),abs(b[axis]-u))
        light = 1-.42*np.exp(-edges(u,along)/.06)
        if top:
            light *= 1-.7*np.exp(-np.maximum(0,v-a[depth]-.027)/.075)
        else:
            light *= .87-.35*np.exp(-edges(v,1)/.075)
            for c,d in decks:
                if abs(c[along]-a[along])<.001 and abs(c[depth]-a[depth])<.02:
                    light *= 1-.69*np.exp(-np.maximum(0,np.maximum(c[1]-v,v-d[1]))/.059)
        for (c,d),(_,px,py,pz,sku) in zip(packs,fronts,strict=True):
            centre=(px,py,pz)
            if not a[along]<centre[along]<b[along] or not 0<centre[depth]-a[depth]<.26:
                continue
            du = (u-centre[along])
            if top:
                if abs(py-b[1])>.0001:continue
                count+=1
                dv=v-centre[depth]
                power=(12,2,2,3)[sku]
                rx,rz=[(.050,.044),(.057,.057),(.044,.044),(.061,.038)][sku]
                rad=((abs(du)/rx)**power+(abs(dv)/rz)**power)**(1/power)
                outside=np.maximum(0,(rad-1)*min(rx,rz))
                light *= 1-.68*np.exp(-outside/.010)-.27*np.exp(-outside/.039)
            else:
                dv=np.maximum(0,np.maximum(py-v,v-d[1]))
                light *= 1-.37*np.exp(-(du/.087)**2-(dv/.065)**2)
        pixels[y:y+h,x:x+w]=np.round(255*light).astype(np.uint8)
    assert count==162
    buf=io.BytesIO()
    Image.fromarray(pixels).save(buf,'PNG',optimize=True)
    views=g['bufferViews']
    oak['attributes']['TEXCOORD_1']=len(g['accessors'])
    g['accessors'].append(dict(bufferView=len(views),type='VEC2',count=len(uv),componentType=5126))
    views.append(dict(buffer=0,target=34962))
    bins.append(uv.tobytes())
    g['materials'][oak['material']]['occlusionTexture']=dict(index=len(g['textures']),texCoord=1)
    g['textures'].append(dict(source=len(g['images']),sampler=0))
    g['images'].append(dict(bufferView=len(views),name='Shelf contacts',mimeType='image/png'))
    views.append(dict(buffer=0))
    bins.append(buf.getvalue())
