"""Apply only team4 backpack-view and session changes to actual packed official baseline.
No runtime deployment, no production data or bindings. Verify explicit current main SHA.
"""
import argparse,base64,difflib,gzip,hashlib,json,re,subprocess
from pathlib import Path
PAT=re.compile(r'"(/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"')
URL=re.compile(r'(city2d(?:-[\w]+)*\.(?:js|mjs|css))(?:\?v=[\w.-]+)?(?=["\'])')
VERSION=re.compile(r'(city2d(?:-[\w]+)*\.(?:js|mjs|css))\?v=[\w.-]+')
FILES=('city2d-official-backpack.js','city2d-owner-equipment-refresh.js','city2d-pocket.js','city2d-society.js','city2d.css','city2d.js')
sha=lambda s:hashlib.sha256(s if isinstance(s,bytes) else s.encode()).hexdigest()
norm=lambda s:VERSION.sub(r'\1',s)
def exactly(s,before,after):
 if s.count(before)!=1:raise ValueError('missing or ambiguous anchor '+before[:120])
 return s.replace(before,after,1)
def source_patch(actual,old,new):
 # Preserve the current packed source even where an unrelated patch added code.
 old,new=old.splitlines(keepends=True),new.splitlines(keepends=True)
 target=norm(actual)
 if target==''.join(old):target=''.join(new)
 else:
  matcher=difflib.SequenceMatcher(None,old,new,autojunk=False)
  for op,i,j,k,l in matcher.get_opcodes():
   if op=='equal':continue
   if i==j:
    if i==0 or i==len(old):raise ValueError('edge insertion requires explicit anchor')
    before=''.join(old[i-1:i+1]);after=old[i-1]+''.join(new[k:l])+old[i]
   else:
    before=''.join(old[i:j]);after=''.join(new[k:l])
   target=exactly(target,before,after)
 versions={}
 for m in VERSION.finditer(actual):
  versions.setdefault(m[1],set()).add(m[0])
 if any(len(v)!=1 for v in versions.values()):raise ValueError('ambiguous existing cache references')
 restored=URL.sub(lambda m:next(iter(versions[m[1]])) if m[1] in versions else m[0],target)
 if norm(restored)!=target:raise ValueError('source mismatch')
 return restored
def assemble(base,expected,src,gitbase):
 if sha(base)!=expected:raise ValueError('active SHA mismatch')
 old=dict(PAT.findall(base))
 if len(old)!=len(PAT.findall(base)):raise ValueError('duplicate packed asset')
 texts={k:gzip.decompress(base64.b64decode(v)).decode()for k,v in old.items()}
 updates={}
 for file in FILES:
  before=subprocess.check_output(['git','-C',str(src),'show',gitbase+':site/'+file]).decode()
  after=(src/'site'/file).read_text()
  name='/'+file
  updates[name]=source_patch(texts[name],before,after)
 if any(updates[n]==texts[n] for n in updates):raise ValueError('unexpected already-applied implementation')
 behavior=set(updates)
 touched=behavior.copy()
 while True:
  added={n for n,t in texts.items()if n not in touched and any('/'+m[1] in touched for m in URL.finditer(t))}
  if not added:break
  touched.update(added)
 tag='-xl32pack533-'+sha(''.join(updates[n]for n in sorted(updates)))[:12]
 for n in touched:
  s=updates.get(n,texts[n])
  s=URL.sub(lambda m:(m[0]+tag if '?v=' in m[0] else m[0]+'?v=xl32pack533'+tag) if '/'+m[1] in touched else m[0],s)
  if n not in behavior and norm(s)!=norm(texts[n]):raise ValueError('non-target behavior changed')
  if s!=texts[n]:updates[n]=s
 out=base
 for n,s in updates.items():
  b=base64.b64encode(gzip.compress(s.encode(),mtime=0)).decode()
  out=exactly(out,json.dumps(n)+':'+json.dumps(old[n]),json.dumps(n)+':'+json.dumps(b))
 packed=dict(PAT.findall(out))
 if old.keys()!=packed.keys() or {n for n in old if packed[n]!=old[n]}!=set(updates):raise ValueError('wrong asset set')
 if PAT.sub(lambda m:m.group(1),base)!=PAT.sub(lambda m:m.group(1),out):raise ValueError('server modified')
 lookup={m[1]:m[0]for m in PAT.finditer(out)}
 delta=[[len(base[:m.start()].encode('utf-16-le'))//2,len(m[0].encode('utf-16-le'))//2,lookup[m[1]]]for m in PAT.finditer(base)if m[0]!=lookup[m[1]]]
 delta.sort(reverse=True)
 return out,delta,{'prior':sha(base),'main':sha(out),'assets':len(old),'unchanged':len(old)-len(updates),'sourceChanged':sorted(behavior),'cacheOnly':sorted(set(updates)-behavior),'changed':{n:sha(v)for n,v in updates.items()},'serverUnchanged':True}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('base');p.add_argument('sha');p.add_argument('repo');p.add_argument('gitbase');p.add_argument('out');a=p.parse_args()
 out,delta,info=assemble(Path(a.base).read_text(),a.sha,Path(a.repo),a.gitbase)
 prefix=Path(a.out);prefix.write_text(out);prefix.with_suffix('.delta.json').write_text(json.dumps(delta,ensure_ascii=True,separators=(',',':'))+'\n')
 prefix.with_suffix('.manifest.json').write_text(json.dumps(info,indent=2)+'\n')
 print(json.dumps(info,ensure_ascii=False))
