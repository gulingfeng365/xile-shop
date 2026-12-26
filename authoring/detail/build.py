"""Run against extracted base GLBs, never against previous outputs."""
from pathlib import Path
import sys,json,io,struct
from PIL import Image,ImageDraw
import numpy as np
from form import shape
src,dst=map(Path,sys.argv[1:3])
def view(i):
    v=d['bufferViews'][i];k=v.get('byteOffset',0)
    return memoryview(buf)[k:k+v['byteLength']]
def add(data):
    k=len(buf)
    buf.extend(data);buf.extend(bytes(-len(buf)%4))
    d['bufferViews'].append(dict(buffer=0,byteOffset=k,byteLength=len(data)))
    return len(d['bufferViews'])-1
def png(im):
    f=io.BytesIO();im.save(f,'PNG');return f.getvalue()
def replace(i,im):
    image=d['images'][i];idx=image['bufferView']
    payload=png(im);v=d['bufferViews'][idx]
    start=v['byteOffset'];end=start+(v['byteLength']+3)//4*4
    buf[start:end]=payload+bytes(-len(payload)%4)
    for other in d['bufferViews']:
        if other.get('byteOffset',0)>=end:other['byteOffset']+=(len(payload)+3)//4*4-(end-start)
    v['byteLength']=len(payload);image['mimeType']='image/png'
def pos(p):
    a=d['accessors'][p['attributes']['POSITION']]
    return np.frombuffer(view(a['bufferView']),'<f4').reshape(-1,3)
def walker():
    for p in d['meshes'][0]['primitives']:
        v=pos(p);shape(v,p['material'])
        a=d['accessors'][p['attributes']['POSITION']]
        a.update(min=v.min(0).tolist(),max=v.max(0).tolist())
    del v
    t=np.array(Image.open(io.BytesIO(view(10))).convert('RGB'),float)
    y,x=np.indices(t.shape[:2]);r,g,b=t.T.swapaxes(1,2)
    # Lift dark neutral coat panels without tinting denim or striped shirting.
    mask=np.clip((14-np.ptp(t,axis=2))/9,0,1)*np.clip((100-g)/45,0,1)*np.clip(g/18,0,1)
    weave=2.7*np.cos((x+y)*2.09)+1.8*np.cos((x-y)*1.57)
    t+=mask[:,:,None]*(np.array([14,36,44])+weave[:,:,None])
    replace(3,Image.fromarray(np.clip(t,0,255).astype('uint8')))
def sedan():
    for m in d['meshes']:
        p=m['primitives'][0];i=p['material']
        if i not in (4,11):continue
        x,y,z=pos(p).copy().T
        if i==4:
            uv=np.stack([x/5+.5,np.clip((1.47-y)/.65,0,1)],1)
            a,b=np.indices((256,256))/255
            light=.45+.53*(1-a)**2+.19*np.exp(-((a-.43-.08*b)/.047)**2)
            rgb=light[:,:,None]*[182,225,255]
            color=[.075,.149,.212,1]
        else:
            uv=np.stack([np.arctan2(y,x)/np.pi+.5,(z+.12)/.24],1)
            a,b=np.indices((256,1024))/256
            groove=np.minimum.reduce([abs(a-c) for c in (.26,.42,.58,.74)])
            shade=np.where((groove<.018)|((np.cos(b*32*np.pi+abs(a-.5)*22)>.78)&(abs(a-.5)<.31)),90,218)
            rgb=np.repeat(shade[:,:,None],3,2);color=[.039,.041,.045,1]
        p['attributes']['TEXCOORD_0']=len(d['accessors'])
        d['accessors'].append(dict(bufferView=add(uv.astype('<f4').tobytes()),componentType=5126,count=len(x),type='VEC2'))
        d.setdefault('images',[]).append(dict(bufferView=add(png(Image.fromarray(rgb.astype('uint8')))),mimeType='image/png'))
        d.setdefault('textures',[]).append(dict(source=len(d['images'])-1))
        d['materials'][i]['pbrMetallicRoughness'].update(baseColorFactor=color,baseColorTexture=dict(index=len(d['textures'])-1))
def mart():
    im=Image.open(io.BytesIO(view(61))).convert('RGB')
    draw=ImageDraw.Draw(im)
    for i,c in enumerate(('#175885','#367043','#ae390d','#753929')):
        x=i*256
        draw.rounded_rectangle((x+5,5,x+250,122),10,outline=c,width=4)
        draw.rectangle((x+12,110,x+244,119),fill=c)
        for j in range(3):
            cx=x+24+10*j
            draw.ellipse((cx,84-j*4,cx+8,92-j*4),fill=c)
        for j in range(11):draw.line((x+191+j*4,82,x+191+j*4,98),fill=c,width=1+j%3)
    replace(5,im)
    d['materials'][11]['pbrMetallicRoughness']['baseColorFactor']=[.15,.36,.39,.13]
for name,fn in [('ginkgo-walker',walker),('xile-sedan',sedan),('xile-mart',mart)]:
    if len(sys.argv)>3 and name not in sys.argv[3:]:continue
    f=name+'.glb';raw=(src/f).read_bytes();n=int.from_bytes(raw[12:16],'little')
    d=json.loads(raw[20:20+n]);buf=bytearray(raw[28+n:])
    fn();d['buffers'][0]['byteLength']=len(buf)
    j=json.dumps(d,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
    (dst/f).write_bytes(struct.pack('<4sIII4s',b'glTF',2,len(j)+len(buf)+28,len(j),b'JSON')+j+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
