from pathlib import Path
import hashlib, base64, gzip, re, ast, json, subprocess, sys
before,after,r118_gz,w0_gz,out=map(Path,sys.argv[1:])
sha=lambda b:hashlib.sha256(b).hexdigest()
blob=lambda b:hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
r118=gzip.decompress(r118_gz.read_bytes()); w0=gzip.decompress(w0_gz.read_bytes())
assert sha(r118)=='58d6f3481727ea8cf3fbaa8bc9852f09b616bf624e5845d9bd2cabaa3e213208'
assert sha(w0)=='250aff945d9a2f118068685f110e0f9a4897be6a54df590cf8fb996a5ac6d019'
compile((after/'tools/build-city2d-worker.py').read_text(),'build-city2d-worker.py','exec')
def allow(root):
 t=ast.parse((root/'tools/build-city2d-worker.py').read_text())
 f=next(a for a in t.body if isinstance(a,ast.For) and isinstance(a.target,ast.Name) and a.target.id=='name')
 return list(ast.literal_eval(f.iter))
ma,mb=allow(before),allow(after)
added='city2d-building-frontage.js'
assert len(mb)==136 and len(mb)==len(ma)+1 and [x for x in mb if x!=added]==ma and mb.count(added)==1
existing=['city2d.js','city2d-art.js','city2d-orbit.js','city2d-perspective.js','city2d-roam.js']
hashes={'city2d.js':'b13c0aecd43b59b40f85bab5b7848e7e8384ac4f','city2d-art.js':'144b3e615d2def51ef8e51b2acc59fc5b737e26a','city2d-orbit.js':'ed48357483b0e9c98b1ebe5e9016a275704ebf24','city2d-perspective.js':'22f3fc40eb808e9ab5141788943af46ffd15d83c','city2d-roam.js':'a4717c620766295e9bce0a24e17c28efc6bcadd1',added:'2c5f44e249f0d773a4bbd25213ae56b183711f78'}
def normalize(text):
 text=text.replace(b'city-lab-engine.mjs',b'city2d-engine.mjs')
 text=re.sub(rb'''(city2d(?:-[a-z]+)*\.(?:css|js|mjs))(?:\?v=r[0-9]+)?(?=['"])''', rb'\1?v=r78',text)
 text=re.sub(rb'''(["'])/(city2d(?:-[a-z]+)*\.(?:css|js|mjs))\?v=r78(?=["'])''', rb'\1/world63-assets/\2?v=w63r1',text)
 text=re.sub(rb'''(\./city2d(?:-[a-z]+)*\.(?:css|js|mjs))\?v=r78(?=["'])''',rb'\1?v=w63r1',text)
 return text.replace(b'?v=w63r1',b'?v=w63owner2-bridge-walk')
def matcher(n):return re.compile(rb'"/'+re.escape(n.encode())+rb'":"(H4sI[A-Za-z0-9+/=]+)"')
def rawassets(w):
 return {name.decode():val for name,val in re.findall(rb'"/([A-Za-z0-9._-]+\.(?:js|mjs|css|html))":"(H4sI[A-Za-z0-9+/=]+)"',w)}
def unpack(encoded):return gzip.decompress(base64.b64decode(encoded))
def zap(w,name,encoded):
 [m]=matcher(name).finditer(w)
 return w[:m.start(1)]+encoded+w[m.end(1):]
def z(data):return base64.b64encode(gzip.compress(data,mtime=0))
base=rawassets(w0); prior=rawassets(r118)
assert len(base)==134 and base.keys()==prior.keys()
assert zap(w0,'city2d.js',prior['city2d.js'])==r118
source={}
compiled={}
for name in existing+[added]:
 if name in existing:
  assert normalize((before/'site'/name).read_bytes())==unpack(base[name]),name
 s=(after/'site'/name).read_bytes();assert hashes[name]==blob(s),name
 a=normalize(s)
 source[name]=sha(a);compiled[name]=a; (out/name).write_bytes(a)
expected=set(mb)-{'city2d.html','city-lab-engine.mjs'}|{'city2d-engine.mjs'}
assert expected==set(base)|{added},sorted(expected^set(base))
targets=set(re.findall(r"from\s+['\"]\./([^'\"]+)\?v=w63owner2-bridge-walk",compiled[added].decode()))
assert targets=={'city2d-geometry.js','city2d-journey-guide.js','city2d-streets.js'} and targets<=base.keys()
def pack():
 w=w0
 for n in existing: w=zap(w,n,z(compiled[n]))
 [m]=matcher('city2d-roam.js').finditer(w)
 return w[:m.end()]+b',"/'+added.encode()+b'":"'+z(compiled[added])+b'"'+w[m.end():]
w=pack(); assert w==pack()
updated=rawassets(w)
assert {x for x in base if base[x]!=updated[x]}==set(existing)
assert set(updated)-set(base)=={added};assert len(updated)==135
rollback=w
[m]=matcher(added).finditer(w)
assert w[m.start()-1:m.start()]==b','
rollback=w[:m.start()-1]+w[m.end():]
for n in existing:rollback=zap(rollback,n,base[n])
assert rollback==w0
(out/'candidate.mjs').write_bytes(w); zipped=subprocess.check_output(['gzip','-n','-c'],input=w)
(out/'candidate.mjs.gz').write_bytes(zipped)
manifest={'commit':'086509578c94e4dbcd221d3908649e26e6355e94','tree':'5a7a8c056668be11b950442812d2facb843070b0','baseW0':'5b9e6ccdd3d5336b221873f14a88352041e5226a','baseW0Raw':sha(w0),'officialBaseRaw':sha(r118),'raw':sha(w),'gzip':sha(zipped),'routeAssets':[len(base),len(updated)],'compressedAssetCount':len(updated),'normalizedAssetSHA256':source,'allNonAssetBytesUnchanged':True,'rollbackExactlyW0':True}
(out/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
print(json.dumps(manifest))
