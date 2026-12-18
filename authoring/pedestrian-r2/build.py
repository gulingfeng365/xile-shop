"""Rebuild the pedestrian from the first fit in PR 2. No GLB re-interpolation."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import struct

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter

from sculpt import bell, smooth, sculpt, sculpt_normals


class Model:
    def __init__(self, path):
        raw = path.read_bytes()
        self.digest = hashlib.sha256(raw).hexdigest()
        n = int.from_bytes(raw[12:16], 'little')
        self.doc = json.loads(raw[20:20+n])
        self.parts = []
        for v in self.doc['bufferViews']:
            a = 28+n+v.get('byteOffset',0)
            self.parts.append(bytearray(raw[a:a+v['byteLength']]))
        self.prims = self.doc['meshes'][0]['primitives']

    def data(self, i):
        a = self.doc['accessors'][i]
        b = self.parts[a['bufferView']]
        dtype = {5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']]
        return np.frombuffer(b,dtype=dtype,offset=a.get('byteOffset',0)).reshape(a['count'],-1)

    def attr(self, m, name):
        return self.data(self.prims[m]['attributes'][name])

    def texture(self, i):
        im = self.doc['images'][i]
        return Image.open(io.BytesIO(self.parts[im['bufferView']]))

    def replace(self, i, image):
        im = self.doc['images'][i]
        out = io.BytesIO()
        if im['mimeType']=='image/png':
            image.save(out,'PNG')
        else:
            image.save(out,'JPEG',quality=94,subsampling=0)
        self.parts[im['bufferView']] = out.getvalue()

    def write(self, path):
        data = bytearray()
        for part, view in zip(self.parts,self.doc['bufferViews']):
            view.update(byteOffset=len(data),byteLength=len(part))
            data.extend(part)
            data.extend(b'\0'*(-len(data)%4))
        self.doc['buffers'][0]['byteLength'] = len(data)
        doc = json.dumps(self.doc,ensure_ascii=False,separators=(',',':')).encode()
        doc += b' '*(-len(doc)%4)
        path.write_bytes(struct.pack('<4s4I',b'glTF',2,28+len(doc)+len(data),len(doc),0x4e4f534a)
                         +doc+struct.pack('<I4s',len(data),b'BIN\0')+data)


def uv_samples(model, size, material, occlusion):
    """Barycentrically interpolate rest coordinates and baked occlusion to UV pixels."""
    p = model.attr(material,'POSITION')
    uv = model.attr(material,'TEXCOORD_0').astype(float)*size-.5
    indices = model.data(model.prims[material]['indices']).reshape(-1,3)
    height = 1.459 if material==0 else .89
    pick = p[:,1]>height
    attributes = np.column_stack([p,occlusion])
    xyz = np.zeros((size,size,4),np.float32)
    for tri in indices[pick[indices].any(1)]:
        a,b,c = uv[tri]
        u,v = b-a,c-a
        det = u[0]*v[1]-u[1]*v[0]
        if abs(det)<1e-6:
            continue
        l,t = np.maximum(0,np.ceil(uv[tri].min(axis=0)).astype(int))
        r,bottom = np.minimum(size,np.floor(uv[tri].max(axis=0)).astype(int)+1)
        x = np.arange(l,r)[None,:]-a[0]
        y = np.arange(t,bottom)[:,None]-a[1]
        w1 = (x*v[1]-y*v[0])/det
        w2 = (y*u[0]-x*u[1])/det
        mask = (w1>=0) & (w2>=0) & (w1+w2<=1)
        j,i = np.nonzero(mask)
        bary = np.stack([1-w1[mask]-w2[mask],w1[mask],w2[mask]],axis=1)
        xyz[j+t,i+l] = bary @ attributes[tri]
    # Pad every UV island before filtering to avoid pale seams on the neck.
    valid = xyz[:,:,1]>height
    distance,nearest = distance_transform_edt(~valid,return_indices=True)
    edge = (distance>0)&(distance<=7)
    xyz[edge] = xyz[tuple(nearest[:,edge])]
    idx = np.nonzero(xyz[:,:,1]>height)
    xyz[:,:,3] = gaussian_filter(xyz[:,:,3],1.35)
    return idx, xyz[idx].T


def shade_face(model, occlusion):
    rgb = np.array(model.texture(0))
    idx,(x,y,z,ao) = uv_samples(model,len(rgb),0,occlusion)
    a = abs(x)
    mask = smooth((z-.065)/.048)
    # Cool stubble and soft ambient occlusion along the jaw and the lower lip.
    jaw = smooth((1.593+.061*(a/.072)**2-y)/.023)
    chin = bell((y-1.573)/.019)*bell(a/.029)
    lip = bell((y-1.603)/.014)*bell(a/.024)
    moustache = bell((y-1.623+.007*(a/.026)**2)/.007)*bell(a/.023)
    beard = np.clip(jaw+.35*chin+.55*moustache-1.5*lip,0,1)*mask*smooth((y-1.545)/.022)
    noise = np.random.default_rng(431).normal(size=x.shape)
    shade = (.10*bell((y-1.588)/.006)*bell(a/.016)
             +.105*bell((y-1.68)/.016)*bell((a-.033)/.026)
             +.095*bell((y-1.63)/.006)*bell(a/.019)
             +.05*bell((y-1.631)/.035)*bell((a-.059)/.016)
             +.15*bell((y-1.756)/.021))*mask
    light = .045*bell((y-1.66)/.012)*bell((a-.046)/.022)*mask
    # Distinguish the lower lip, philtrum, orbital rim and bridge in street shade.
    upper = bell((y-1.621)/.005)*bell(a/.022)*mask
    aperture = bell((y-1.603+.0005*np.cos(160*x))/.0011)*bell(a/.019)*mask
    plane = bell((y-1.649)/.029)*bell((a-.012)/.007)*mask
    temple = bell((y-1.69)/.035)*bell((a-.066)/.015)*mask
    ear = smooth((a-.069)/.01)*bell((y-1.665)/.038)*bell((z-.063)/.033)
    lower = bell((y-1.57)/.045)*smooth((.109-z)/.042)
    shade += .39*ao+.085*plane+.065*temple+.105*upper+.13*aperture+.075*lower
    light += .067*bell(a/.006)*bell((y-1.656)/.024)*mask
    light += .042*bell((y-1.69)/.043)*bell((x+.025)/.047)*mask
    ear_colour = (rgb[idx][:,2].astype(float)-rgb[idx][:,0]+70).clip(min=0,max=55)
    rgb[idx] = np.clip(rgb[idx]*(1-shade+light)[:,None]
                       -beard[:,None]*[28,20,16]+(noise*beard*7)[:,None]
                       +lip[:,None]*[-6,1,3]+upper[:,None]*[20,2,-12]
                       +(ear*ear_colour)[:,None]*[.62,.02,-.61]
                       +ear[:,None]*[7,1,-5],0,255)
    model.doc['materials'][0]['pbrMetallicRoughness']['roughnessFactor'] = .81
    model.doc['materials'][0]['normalTexture']['scale'] = .108
    model.replace(0,Image.fromarray(rgb))
    model.doc['materials'][5]['pbrMetallicRoughness']['baseColorFactor'][3] = .52
    model.doc['materials'][6]['pbrMetallicRoughness']['baseColorFactor'] = [.94,.88,.78,1]
    # Match the same small reflected patch in both irises.
    eyes = model.texture(10)
    for u,v in [(149,364),(362,152)]:
        iris = eyes.crop((u-67,v-67,u+67,v+67)).resize((120,120),Image.Resampling.LANCZOS)
        eyes.paste(iris,(u-60,v-60))
    draw = ImageDraw.Draw(eyes)
    for x,y in [(149,364),(362,152)]:
        draw.ellipse((x-21,y-21,x-12,y-12),fill=(250,242,221,250))
        draw.ellipse((x-8,y-22,x-4,y-18),fill=(218,222,229,220))
    model.replace(10,eyes)
    model.doc['materials'][4]['pbrMetallicRoughness']['baseColorFactor'][3] = .81
    hair = np.array(model.texture(7))
    v = hair[:,:,:3].astype(float)
    noise = gaussian_filter(v.mean(axis=2),3)
    v = v*[1.45,1.24,1.05]+(v.mean(axis=2)-noise)[:,:,None]*.52
    hair[:,:,:3] = np.clip(v+[5,3,2],0,255)
    model.replace(7,Image.fromarray(hair))
    model.doc['materials'][3]['pbrMetallicRoughness']['roughnessFactor'] = .61


def waxed_canvas(model, occlusion):
    """Overdye the cloth, retaining baked seams and the original denim islands."""
    rgb = np.array(model.texture(3))
    y,x = np.indices(rgb.shape[:2],dtype=np.float32)*540/len(rgb)
    r,g,b = np.moveaxis(rgb.astype(np.float32),-1,0)
    jacket = (g>20)&(g>r+5)&(abs(g-b)<19)&(y<300) | ((x>320)&(y>350)&(g>22))
    jacket |= (x>438)&(x<490)&(y>304)&(y<344)&(g>20)
    jacket &= ~((x>310)&(x<377)&(y<164))
    jacket &= ~((x>450)&(y>131)&(y<302))
    jacket &= ~((x<117)&(y>96)&(y<124))
    jacket &= ~((x<93)&(y<100))
    collar = (((x>160)&(x<221)&(y<151))|((x>376)&(x<435)&(y<161)))
    flap = ((x>453)&(y>75)&(y<130))|((x>129)&(x<160)&(y>179)&(y<298))
    pocket = ((x>438)&(x<490)&(y>304)&(y<344))|((x>94)&(x<141)&(y>54)&(y<92))
    pocket |= (x>224)&(x<276)&(y>66)&(y<150)
    tone = np.array([169,129,83],float)
    warp = 3*np.sin(6.9*(x+y)) + 2*np.cos(8.5*x-1.7*y)
    grain = np.random.default_rng(25).normal(0,2.3,size=x.shape)
    weave = ((g-90)*1.67+warp+grain)[:,:,None]
    dyed = tone+weave
    dyed[collar] = [122,80,53]+weave[collar]
    dyed[pocket] = [155,110,66]+weave[pocket]
    dyed[flap] = [131,88,53]+weave[flap]
    # Piping and short dashed topstitch just inside each cloth pattern piece.
    edge = distance_transform_edt(jacket)
    gy,gx = np.gradient(gaussian_filter(edge,2))
    along = np.where(abs(gy)>abs(gx),x,y)
    stitch = (abs(edge-4.4)<.85) & (np.cos(along*3.0)>.02)
    dyed[stitch] += [49,49,45]
    dyed[edge<2] *= .81
    rgb[jacket] = np.clip(dyed[jacket],0,255)
    # Horn snaps on the upper and lower pocket flaps, UV coordinates / 540.
    for u,v in [(475,118.2),(478,88.5),(145.2,271.7),(144.3,214.2)]:
        dx,dy = x-u,y-v
        dist = np.hypot(dx,dy)
        rgb[dist<2.83] = [72,43,27]
        rgb[dist<2.56] = [224,174,105]
        rgb[dist<2.12] = [59,49,42]
        rgb[dist<1.35] = [145,110,71]
        rgb[np.hypot(dx+.55,dy+.68)<.55] = [255,221,162]
    # A narrow pinstripe on a muted blue-grey oxford shirt.
    shirt = ((x>310)&(x<377)&(y<164))|((x>450)&(y>131)&(y<302))
    shirt |= ((x<117)&(y>96)&(y<124))|((x<93)&(y<100))
    shirt |= (x>326)&(x<435)&(y>298)&(y<340)
    shirt &= (r+g+b>24)
    grey = (.55*r+.25*g+.2*b)[shirt,None]
    rgb[shirt] = np.clip([14,29,39]+grey*[1.04,1.01,.93],0,255)
    idx,(_,height,_,ao) = uv_samples(model,len(rgb),1,occlusion)
    # Local contact shadows for patch pockets, inner collar and sleeve roots.
    shade = 1-.37*ao*smooth((height-.91)/.02)
    rgb[idx] = np.clip(rgb[idx]*shade[:,None],0,255)
    model.replace(3,Image.fromarray(rgb))


def verify(base, changed):
    for k in ['nodes','skins','animations','scenes','meshes']:
        assert base.doc[k] == changed.doc[k],k
    assert len(changed.doc['skins'][0]['joints'])==37
    assert {clip['name'] for clip in changed.doc['animations']}=={'Walk','Idle'}
    assert all('bufferView' in image and 'uri' not in image for image in changed.doc['images'])
    affected = {p['attributes'][key] for i,p in enumerate(base.prims)
                if i!=2 for key in ('POSITION','NORMAL')}
    for i,accessor in enumerate(base.doc['accessors']):
        if i not in affected:
            assert accessor == changed.doc['accessors'][i]
            assert np.array_equal(base.data(i),changed.data(i)),i
        else:
            assert np.isfinite(changed.data(i)).all()
    for i, p in enumerate(base.prims):
        tri = base.data(p['indices']).reshape(-1,3)
        def area_vector(model):
            a,b,c = model.attr(i,'POSITION')[tri].transpose(1,0,2)
            return np.cross(b-a,c-a)
        before, after = area_vector(base),area_vector(changed)
        valid = np.linalg.norm(before,axis=1)>1e-8
        assert np.all((before[valid]*after[valid]).sum(axis=1)>0), 'triangle reversed'
        assert np.allclose(np.linalg.norm(changed.attr(i,'NORMAL'),axis=1),1,atol=1e-5)
    print('All 37 joints, original clips, weights, topology and shoes match.',changed.digest)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('baseline', type=Path)
    parser.add_argument('occlusion', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    model = Model(args.baseline)
    assert model.digest=='c55ca0a1c13771f4c067eae23826dad8253a2b9db58dc56555f0e9c75ccf517a'
    assert args.baseline.resolve()!=args.output.resolve()
    with np.load(args.occlusion) as bake:
        shade_face(model,bake['skin'])
        waxed_canvas(model,bake['cloth'])
    for i,primitive in enumerate(model.prims):
        if i==2:
            continue
        p,n = model.attr(i,'POSITION'), model.attr(i,'NORMAL')
        n[:] = sculpt_normals(p,n,i)
        p[:] = sculpt(p,i)
        model.doc['accessors'][primitive['attributes']['POSITION']].update(
            min=p.min(axis=0).tolist(),max=p.max(axis=0).tolist())
    model.write(args.output)
    verify(Model(args.baseline), Model(args.output))


if __name__=='__main__':
    main()
