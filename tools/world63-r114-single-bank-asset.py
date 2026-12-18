#!/usr/bin/env python3
"""Generate just the reviewed bank-copy asset swap on the exact R114 Worker.
Usage: python tools/world63-r114-single-bank-asset.py R114_BASE.mjs[.gz] CF619_CITY2D_SOCIETY_JS > CANDIDATE.mjs
Outputs the bundle only. Does not fetch sources or deploy.
"""
import base64,builtins,gzip,hashlib,pathlib,re,subprocess,sys
if len(sys.argv)!=3:
 raise SystemExit('Supply the exact R114 Worker bundle and cf619a0 site/city2d-society.js')
def debug_print(*args,**kwargs):
 kwargs.setdefault('file',sys.stderr)
 builtins.print(*args,**kwargs)
print=debug_print
p=pathlib.Path(sys.argv[1])
src=pathlib.Path(sys.argv[2]).read_bytes().decode('utf-8')
sha=lambda b:hashlib.sha256(b).hexdigest()
blob=lambda raw:hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()
assert blob(src.encode())=='7317bdd3b213c5cd0709f092b5d1d503be888cee'
def only(s,a,b):
 assert s.count(a)==1,(a,s.count(a)); return s.replace(a,b,1)
new=only(src,'export function connect(',"const displayBankUnit=world63OwnerPlay?' 联邦币':' 元';\nexport function connect(")
new=only(new,"x.delta)\n  }else{","x.delta+(world63OwnerPlay?displayBankUnit:''))\n  }else{")
new=only(new,"result.account.deposit+' 元'","result.account.deposit+displayBankUnit")
new=only(new,"data.account.deposit+' 元'","data.account.deposit+displayBankUnit")
assert blob(new.encode())=='c21f12608d577c2ea54723333dead62b3921db88'
def official(s):
 s=re.sub(r"(city2d(?:-[a-z]+)*\.(?:css|js|mjs))(?:\?v=r[0-9]+)?(?=['\"])",r'\1?v=r78',s)
 s=re.sub(r"([\"'])/(city2d(?:-[a-z]+)*\.(?:html|css|js|mjs))\?v=r78(?=[\"'])",r'\1/world63-assets/\2?v=w63r1',s)
 s=re.sub(r"(\./city2d(?:-[a-z]+)*\.(?:css|js|mjs))\?v=r78(?=['\"])",r'\1?v=w63r1',s).replace('?v=w63r1','?v=w63owner2-bridge-walk')
 s=only(s,"const endpoint='/api/world/society';","const endpoint='/api/world/world63/society';")
 before="fetch(url,command?{method:'POST',headers:{'Content-Type':'application/json'},body:heartbeat?requestBody():pending.body,...(command.type==='stride'&&command.run===false?{keepalive:true}:{})}:{})"
 after="fetch(url,command?{method:'POST',headers:{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:heartbeat?requestBody():pending.body,...(command.type==='stride'&&command.run===false?{keepalive:true}:{})}:{headers:{'X-Xile-Map-Mode':'national-63'}})"
 return only(s,before,after).encode()
raw=p.read_bytes()
worker=gzip.decompress(raw) if raw.startswith(b'\x1f\x8b') else raw
assert sha(worker)=='207a01019ff548ba3f7a1dc1729305d5bd5be8b5eb270c4b3f0d59d0d727d48d'
oldf=official(src); fresh=official(new)
pattern=br'("/city2d-society\.js":")([A-Za-z0-9+/=]+)(")'
m=list(re.finditer(pattern,worker));assert len(m)==1
offset=m[0]
old64=offset[2]
assert gzip.decompress(base64.b64decode(old64))==oldf
packed=base64.b64encode(gzip.compress(fresh,mtime=0))
out=worker[:offset.start(2)]+packed+worker[offset.end(2):]
asset=lambda payload:{a:b for a,b in re.findall(br'"(/[^" ]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]{100,})"',payload)}
old,now=asset(worker),asset(out)
assert old.keys()==now.keys() and [k for k in old if old[k]!=now[k]]==[b'/city2d-society.js']
m=list(re.finditer(pattern,out));assert len(m)==1
fixed=m[0];assert out[:fixed.start(2)]+old64+out[fixed.end(2):]==worker
for source in [fresh,out]:
 p=subprocess.run(['node','--input-type=module','--check'],input=source,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
 assert p.returncode==0,p.stderr[:300]
assert sha(out)=='6f0da1b2a81f7ffccc3d20d46a1d32ac087b6928eff46964d047c0636d032752'
print('SIZES',len(new.encode()),len(fresh),len(out),len(now),file=sys.stderr)
print('RAW CF',sha(src.encode()),file=sys.stderr);print('RAW CANDIDATE',sha(new.encode()),file=sys.stderr)
print('PACKED OLD CONTENT',sha(oldf),file=sys.stderr);print('PACKED NEW CONTENT',sha(fresh),file=sys.stderr)
print('BASE WORKER',sha(worker),file=sys.stderr);print('RESULT WORKER',sha(out));print('B64 new digest',sha(packed),file=sys.stderr)
print('OLD GZIP REPRO',gzip.compress(oldf,mtime=0)==base64.b64decode(old64),file=sys.stderr)

sys.stdout.buffer.write(out)
