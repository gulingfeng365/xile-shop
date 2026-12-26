"""Exact local foot obstacle repair on an approved active main. No deployment."""
import argparse,base64,gzip,hashlib,json,re
from pathlib import Path
PAT=re.compile(r'"(/[A-Za-z0-9_.-]+\.(?:js|mjs|css|html))":"([A-Za-z0-9+/=]+)"')
URL=re.compile(r'(city2d(?:-[\w]+)*\.(?:js|mjs|css))(?:\?v=[\w.-]+)?(?=["\'])')
VERSION=re.compile(r'(city2d(?:-[\w]+)*\.(?:js|mjs|css))\?v=[\w.-]+')
sha=lambda s:hashlib.sha256(s if isinstance(s,bytes) else s.encode()).hexdigest()
def norm(s):return VERSION.sub(r'\1',s)
def once(s,a,b):
 if s.count(a)!=1:raise ValueError('missing/nonunique anchor '+a[:120])
 return s.replace(a,b,1)
CALL="""  if(door&&world63OwnerPlay&&!proof&&remaining<=420&&
     (target.mode??waypoint?.mode)==='步行'&&waypoint?.station?.point?.personalWalk===true){
   const walkers=roadWalkers.concat(outerCrossings);
   const local=localFootObstacleDetour(from,[target.x,target.y],{roadPlace,groundPassable,
    edgePassable:(a,b,u,v)=>edgePassable(a,b,u,v)&&!pedestrianVehicleBlocked(walkers,a,b,u,v)});
   if(local){if(local.waiting)return null;nav='';curbEgressPath=path=local.path;refresh();return path}
  }
"""
def source_patch(city,guide,helper):
 if 'export function localFootObstacleDetour' in guide or 'const local=localFootObstacleDetour(' in city:raise ValueError('already applied')
 city=once(city,'preferPedestrianPath,buildingDoorDetour,streetMovementInput','preferPedestrianPath,buildingDoorDetour,localFootObstacleDetour,streetMovementInput')
 anchor='  const detour=door&&buildingDoorDetour(from,[target.x,target.y],door[4],{roadPlace,edgePassable});'
 city=once(city,anchor,CALL+anchor)
 anchor='export function findFootPath(start,end,options){'
 guide=once(guide,anchor,helper.rstrip()+'\n\n'+anchor)
 return city,guide
def patch(base,expected,helper):
 if sha(base)!=expected:raise ValueError('wrong exact active main')
 old=dict(PAT.findall(base))
 if len(old)!=len(PAT.findall(base)):raise ValueError('duplicate packed assets')
 data={n:gzip.decompress(base64.b64decode(b)).decode()for n,b in old.items()}
 city,guide=source_patch(data['/city2d.js'],data['/city2d-journey-guide.js'],helper)
 updated={'/city2d.js':city,'/city2d-journey-guide.js':guide};touched=set(updated)
 while True:
  more={n for n,t in data.items() if n not in touched and any('/'+m[1]in touched for m in URL.finditer(t))}
  if not more:break
  touched.update(more)
 suffix='-local-foot-'+sha(helper)[:12]
 for n in touched:
  s=updated.get(n,data[n]);s=URL.sub(lambda m:(m[0]+suffix if '?v=' in m[0] else m[0]+'?v=localfoot'+suffix)if '/'+m[1] in touched else m[0],s)
  if n not in ('/city2d.js','/city2d-journey-guide.js')and norm(s)!=norm(data[n]):raise ValueError('unrelated source drift')
  if s!=data[n]:updated[n]=s
 out=base
 for n,s in updated.items():out=once(out,json.dumps(n)+':'+json.dumps(old[n]),json.dumps(n)+':'+json.dumps(base64.b64encode(gzip.compress(s.encode(),mtime=0)).decode()))
 packed=dict(PAT.findall(out))
 if old.keys()!=packed.keys()or {n for n,b in old.items()if b!=packed[n]}!=set(updated):raise ValueError('asset drift')
 if PAT.sub(lambda m:m[1],base)!=PAT.sub(lambda m:m[1],out):raise ValueError('server drift')
 fields={m[1]:m[0]for m in PAT.finditer(out)}
 delta=[[len(base[:m.start()].encode('utf-16-le'))//2,len(m[0].encode('utf-16-le'))//2,fields[m[1]]]for m in PAT.finditer(base)if m[0]!=fields[m[1]]];delta.sort(reverse=True)
 return out,delta,{'prior':sha(base),'main':sha(out),'assets':len(old),'unchanged':len(old)-len(updated),'changed':{k:sha(v)for k,v in updated.items()},'cacheOnly':sorted(set(updated)-{'/city2d.js','/city2d-journey-guide.js'}),'serverUnchanged':True}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('base');p.add_argument('candidate');p.add_argument('hash');p.add_argument('helper');p.add_argument('--delta');a=p.parse_args()
 out,delta,r=patch(Path(a.base).read_text(),a.hash,Path(a.helper).read_text())
 Path(a.candidate).write_text(out);Path(a.candidate+'.json').write_text(json.dumps(r,indent=2))
 if a.delta:Path(a.delta).write_text(json.dumps(delta,ensure_ascii=True,separators=(',',':'))+'\n')
 print(json.dumps(r))