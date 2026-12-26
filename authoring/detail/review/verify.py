from pathlib import Path
import json, numpy as np
def read(path):
    raw=path.read_bytes()
    size=int.from_bytes(raw[12:16],'little')
    assert len(raw)==int.from_bytes(raw[8:12],'little')
    d=json.loads(raw[20:20+size])
    assert all('bufferView' in im and 'uri' not in im for im in d.get('images',[]))
    def data(i):
        v=d['bufferViews'][i];start=size+28+v.get('byteOffset',0)
        return raw[start:start+v['byteLength']]
    return d,data
for file in Path('site/three-walk/assets').glob('*.glb'):
    old,base=read(Path('orig')/file.name)
    new,current=read(file)
    for k in ('nodes','skins','animations','scenes'):
        assert old.get(k)==new.get(k)
    for i,a in enumerate(old['accessors']):
        idx=a['bufferView']
        if 'walker' in file.name and i in [p['attributes']['POSITION'] for p in old['meshes'][0]['primitives']]:continue
        assert new['accessors'][i]==a and base(idx)==current(idx)
    if 'walker' in file.name:assert len(new['skins'][0]['joints'])==37
    if 'sedan' in file.name:
        axles=[n for n in new['nodes'] if n['name'].startswith('Axle_')]
        assert len(axles)==4
        radius=-new['accessors'][39]['min'][1]
        print('stationary clearance mm',[(n['translation'][1]-radius+.018-.017)*1000 for n in axles])
    print(file,'OK')
for path in ['baseline','after']:
    f=json.load(open(path+'/feet.json'))
    assert len(f)==49
    print(path,'maximum ground error mm',1000*max(abs(min(v[0][0] for v in s)) for s in f))
    print('support Z range mm',[float(1000*np.ptp([s[1-i%2][0][1] for s in f[i*12:i*12+13]])) for i in range(4)])
