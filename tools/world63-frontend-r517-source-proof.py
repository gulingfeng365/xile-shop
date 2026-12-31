"""Compare exact formal artifact delta with this integrated source's Git delta.
Prior in-service runtime may include older generated additions not in the Git baseline;
compare *only the edits in this release*, ignoring regenerated cache references.
Usage: python tools/world63-frontend-r517-source-proof.py R516.mjs R517.mjs
"""
import base64, difflib, gzip, hashlib, re, subprocess, sys
from pathlib import Path
base, candidate = [Path(p).read_text() for p in sys.argv[1:]]
sha=lambda s:hashlib.sha256(s.encode()).hexdigest()
assert sha(base)=='504e9fda23445138bfe17a3f60fb01f911370d15020e4fe114ff00ebe1686f9d'
assert sha(candidate)=='73a4ac8c7133a87474ed9c5141f3d9c92ba9a89c4a60636eacaf9f14604b712c'
pattern=r'"(/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"'
before,after=map(lambda s:dict(re.findall(pattern,s)),[base,candidate])
assert len(before)==len(after)==188 and before.keys()==after.keys()
norm=lambda s:re.sub(r'(city2d(?:-[\w]+)*\.(?:js|mjs|css))\?v=[\w.-]+',r'\1',s)
def delta(a,b):
    return [l for l in difflib.unified_diff(norm(a).splitlines(),norm(b).splitlines(),n=0) if l.startswith(('+','-')) and l[:3] not in ('+++','---')]
pchanges={}
for name in before:
    if before[name]==after[name]:continue
    prior,next_=map(lambda s:gzip.decompress(base64.b64decode(s)).decode(),[before[name],after[name]])
    path=Path('site'+name)
    gitprior=subprocess.check_output(['git','show','1c55869723bc52b7b9571bf0a3da42fcdfada9b8:'+path.as_posix()]).decode()
    d=delta(prior,next_)
    assert d==delta(gitprior,path.read_text()),name
    pchanges[name]=len(d)
assert len(pchanges)==14
anchor='if(k&&!D0&&!G2&&!Q&&!J&&!A.has(x)&&!N0&&!k2&&I?.name!=="境外水域")widenDistrict(L);'
extra='if(k&&!D0&&x0?.closed){let N=y+x0.closed;if(v4(w,N)||Kr.has(w+","+N))L.network=void 0}'
assert base.count(anchor)==1 and candidate.count(anchor+extra)==1
assert re.sub(pattern,r'"\1"',candidate.replace(anchor+extra,anchor))==re.sub(pattern,r'"\1"',base)
print('Exact R516->R517 source/packed delta match:',pchanges,'; one separately verified server generator anchor; 174 packed assets unchanged')
