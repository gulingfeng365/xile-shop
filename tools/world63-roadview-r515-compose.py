"""Exact independent #514 road-view visual/dialog update. No geometry or solver change.
All inputs are explicit; never deploy, use only an approved active baseline.
"""
import argparse,base64,gzip,hashlib,json,re
from pathlib import Path
PAT=re.compile(r'"(/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"')
URL=re.compile(r'(city2d(?:-[\w]+)*\.(?:js|mjs|css))(?:\?v=[\w.-]+)?(?=["\'])')
VERSION=re.compile(r'(city2d(?:-[\w]+)*\.(?:js|mjs|css))\?v=[\w.-]+')
sha=lambda s:hashlib.sha256(s if isinstance(s,bytes) else s.encode()).hexdigest()
def norm(s):return VERSION.sub(r'\1',s)
def exactly(s,before,after):
 if s.count(before)!=1:raise ValueError('Missing or duplicate anchor '+before[:100])
 return s.replace(before,after,1)
def patch(base,expected,before_source,after_source):
 if sha(base)!=expected:raise ValueError('wrong exact active baseline hash')
 old=dict(PAT.findall(base))
 if len(old)!=len(PAT.findall(base)):raise ValueError('duplicate assets')
 texts={n:gzip.decompress(base64.b64decode(b)).decode()for n,b in old.items()}
 k='/city2d-road-view.js'; prior=texts[k]
 if norm(prior)!=before_source:raise ValueError('road-view source drift, do not overwrite')
 # Preserve every existing exact versioned import. New fleet dependency must
 # match the unique currently deployed URL used in other modules.
 mapping={m[1]:m[0] for m in VERSION.finditer(prior)}
 fleet={m[0]for text in texts.values()for m in VERSION.finditer(text)if m[1]=='city2d-fleet.js'}
 if len(fleet)!=1:raise ValueError('ambiguous fleet module version')
 mapping['city2d-fleet.js']=fleet.pop()
 depnames={m[1]for m in URL.finditer(after_source)}
 if not depnames.issubset(mapping):raise ValueError('unexpected dependency: '+str(depnames-set(mapping)))
 revised=URL.sub(lambda m:mapping[m[1]],after_source)
 if norm(revised)!=after_source:raise ValueError('import source drift')
 updated={k:revised};suffix='-xl32roadview514-'+sha(revised)[:12]
 touched={k}
 # All and only importers of changed assets receive cache-reference changes.
 while True:
  more={n for n,t in texts.items() if n not in touched and any('/'+m[1] in touched for m in URL.finditer(t))}
  if not more:break
  touched.update(more)
 for n in touched:
  s=updated.get(n,texts[n])
  s=URL.sub(lambda m:(m[0]+suffix if '?v=' in m[0] else m[0]+'?v=xl32roadview514'+suffix) if '/'+m[1] in touched else m[0],s)
  if n!=k and norm(s)!=norm(texts[n]):raise ValueError('non-target source change')
  if s!=texts[n]:updated[n]=s
 out=base
 for n,t in updated.items():
  b=base64.b64encode(gzip.compress(t.encode(),mtime=0)).decode()
  out=exactly(out,json.dumps(n)+':'+json.dumps(old[n]),json.dumps(n)+':'+json.dumps(b))
 packed=dict(PAT.findall(out))
 if packed.keys()!=old.keys() or {n for n,b in old.items() if packed[n]!=b}!=set(updated):raise ValueError('packed asset set changed')
 if PAT.sub(lambda m:m.group(1),base)!=PAT.sub(lambda m:m.group(1),out):raise ValueError('business Worker changed')
 # Durable, descending JavaScript string indexes (UTF-16, not Python bytes).
 fieldre=re.compile(PAT.pattern);lookup={m[1]:m[0] for m in fieldre.finditer(out)}
 delta=[]
 for m in fieldre.finditer(base):
  if m[0]!=lookup[m[1]]:delta.append([len(base[:m.start()].encode('utf-16-le'))//2,len(m[0].encode('utf-16-le'))//2,lookup[m[1]]])
 delta.sort(reverse=True)
 return out,delta,{'prior':sha(base),'main':sha(out),'assets':len(old),'unchanged':len(old)-len(updated),'sourceChanged':[k],'cacheOnly':sorted(set(updated)-{k}),'changed':{n:sha(t)for n,t in updated.items()},'serverUnchanged':True}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('base');p.add_argument('candidate');p.add_argument('hash');p.add_argument('before_source');p.add_argument('after_source');p.add_argument('--delta');a=p.parse_args()
 out,delta,info=patch(Path(a.base).read_text(),a.hash,Path(a.before_source).read_text(),Path(a.after_source).read_text())
 Path(a.candidate).write_text(out);Path(a.candidate+'.json').write_text(json.dumps(info,indent=2))
 if a.delta:Path(a.delta).write_text(json.dumps(delta,ensure_ascii=True,separators=(',',':'))+'\n')
 print(json.dumps(info))
