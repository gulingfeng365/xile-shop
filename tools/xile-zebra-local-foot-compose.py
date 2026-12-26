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
def zebra_source_patch(street):
 for a,b in json.loads("[[\"export function surveyedZebraExit(tile,[x,y],{groundPassable,edgePassable,nearbyRoad=false,ordinaryLimit=8}){\",\"function sameZebraAlternate(tile,from,candidates,{groundPassable,edgePassable,bays,end}){\\n const [x,y]=from,place=(a,b)=>pedestrianRoadPlace(tile,a,b),inTile=([a,b])=>a>=tile.x+14&&a<=tile.x+826&&b>=tile.y+14&&b<=tile.y+end-14;\\n const sample=(a,b,visit)=>{const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2));for(let i=1;i<=n;i++)if(!visit(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,i,n))return false;return true};\\n const alternatives=[];\\n for(const q of candidates){\\n  const horizontal=q.axis==='horizontal',tangent=horizontal?[1,0]:[0,1],originAlong=horizontal?x-tile.x:y-tile.y;\\n  for(const shift of [0,-4,4,-8,8,-12,12,-16,16]){\\n   const a=[x+tangent[0]*shift,y+tangent[1]*shift];\\n   if(!inTile(a)||!sample(from,a,(u,v)=>place(u,v)==='zebra')||!groundPassable(...from,...a)||!edgePassable(...from,...a))continue;\\n   const along=originAlong+shift,span=localFootwaySpan(tile,q.axis,along,q.side,bays);\\n   if(!span||!dryFootway(tile,q.axis,along,span[0],span[1]))continue;\\n   const near=q.side<0?span[1]:span[0],far=q.side<0?span[0]:span[1],dir=Math.sign(far-near);\\n   // Preserve a pedestrian-sized margin inside the authored footway.\\n   // The midpoint is still preferred by the normal path before this fallback.\\n   for(const cross of [(span[0]+span[1])/2,near+dir*9,far-dir*9]){\\n    if(cross<span[0]+8||cross>span[1]-8)continue;\\n    const b=horizontal?[tile.x+along,tile.y+cross]:[tile.x+cross,tile.y+along];\\n    const d=Math.hypot(b[0]-a[0],b[1]-a[1]);\\n    if(!inTile(b)||d<.01||d+Math.abs(shift)>192||Math.hypot(...[b[0]-q.point[0],b[1]-q.point[1]])>38||place(...b)!=null)continue;\\n    let left=false;\\n    // The alternative never enters an unmarked road or invents a second\\n    // crossing. Once it leaves its original zebra, it remains on footway.\\n    if(!sample(a,b,(u,v)=>{const k=place(u,v);if(k==='road'||left&&k!=null||tile.footwayRail?.some(clear=>!clear(u-tile.x,v-tile.y,8)))return false;if(k==null)left=true;return true})||!left||\\n       !groundPassable(...a,...b)||!edgePassable(...a,...b))continue;\\n    alternatives.push({point:b,...(shift?{approach:a}:{}),waiting:false,cost:d+Math.abs(shift)*1.5});\\n   }\\n  }\\n }\\n alternatives.sort((a,b)=>a.cost-b.cost);\\n const best=alternatives[0];if(!best)return null;delete best.cost;return best;\\n}\\n\\nexport function surveyedZebraExit(tile,[x,y],{groundPassable,edgePassable,nearbyRoad=false,ordinaryLimit=8,sideAlternative=true}){\"],[\"ordinaryLimit:Math.max(0,ordinaryLimit-d)}\",\"ordinaryLimit:Math.max(0,ordinaryLimit-d),sideAlternative:false}\"],[\"candidates.push({point,d});\\n  }\\n }\\n candidates.sort((a,b)=>a.d-b.d);\\n if(!candidates.length)return null;\",\"candidates.push({point,d,axis,side});\\n  }\\n }\\n candidates.sort((a,b)=>a.d-b.d);\\n if(!candidates.length)return null;\"],[\"return open?{point:open.point,waiting:false}:{point:null,waiting:true}\\n}\\n\\nfunction dryFootway\",\"return open?{point:open.point,waiting:false}:sideAlternative?(sameZebraAlternate(tile,[x,y],candidates,{groundPassable,edgePassable,bays,end})??{point:null,waiting:true}):{point:null,waiting:true}\\n}\\n\\nfunction dryFootway\"]]"):
  street=once(street,a,b)
 return street
def patch(base,expected,helper,combined=False):
 if sha(base)!=expected:raise ValueError('wrong exact active main')
 old=dict(PAT.findall(base))
 if len(old)!=len(PAT.findall(base)):raise ValueError('duplicate packed assets')
 data={n:gzip.decompress(base64.b64decode(b)).decode()for n,b in old.items()}
 updated={'/city2d-streets.js':zebra_source_patch(data['/city2d-streets.js'])}
 if combined:
  city,guide=source_patch(data['/city2d.js'],data['/city2d-journey-guide.js'],helper)
  updated.update({'/city2d.js':city,'/city2d-journey-guide.js':guide})
 behavior=set(updated);touched=set(updated)
 while True:
  more={n for n,t in data.items() if n not in touched and any('/'+m[1]in touched for m in URL.finditer(t))}
  if not more:break
  touched.update(more)
 suffix='-zebra-foot-'+sha(updated['/city2d-streets.js'])[:12]
 for n in touched:
  s=updated.get(n,data[n]);s=URL.sub(lambda m:(m[0]+suffix if '?v=' in m[0] else m[0]+'?v=localfoot'+suffix)if '/'+m[1] in touched else m[0],s)
  if n not in behavior and norm(s)!=norm(data[n]):raise ValueError('unrelated source drift')
  if s!=data[n]:updated[n]=s
 out=base
 for n,s in updated.items():out=once(out,json.dumps(n)+':'+json.dumps(old[n]),json.dumps(n)+':'+json.dumps(base64.b64encode(gzip.compress(s.encode(),mtime=0)).decode()))
 packed=dict(PAT.findall(out))
 if old.keys()!=packed.keys()or {n for n,b in old.items()if b!=packed[n]}!=set(updated):raise ValueError('asset drift')
 if PAT.sub(lambda m:m[1],base)!=PAT.sub(lambda m:m[1],out):raise ValueError('server drift')
 fields={m[1]:m[0]for m in PAT.finditer(out)}
 delta=[[len(base[:m.start()].encode('utf-16-le'))//2,len(m[0].encode('utf-16-le'))//2,fields[m[1]]]for m in PAT.finditer(base)if m[0]!=fields[m[1]]];delta.sort(reverse=True)
 return out,delta,{'prior':sha(base),'main':sha(out),'assets':len(old),'unchanged':len(old)-len(updated),'changed':{k:sha(v)for k,v in updated.items()},'cacheOnly':sorted(set(updated)-behavior),'serverUnchanged':True}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('base');p.add_argument('candidate');p.add_argument('hash');p.add_argument('helper');p.add_argument('--delta');p.add_argument('--combined',action='store_true');a=p.parse_args()
 out,delta,r=patch(Path(a.base).read_text(),a.hash,Path(a.helper).read_text(),a.combined)
 Path(a.candidate).write_text(out);Path(a.candidate+'.json').write_text(json.dumps(r,indent=2))
 if a.delta:Path(a.delta).write_text(json.dumps(delta,ensure_ascii=True,separators=(',',':'))+'\n')
 print(json.dumps(r))
