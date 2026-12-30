import json, hashlib, pathlib, threading, urllib.parse, os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent
SITE=pathlib.Path(os.environ['XILE_PUBLIC_ASSET_ROOT']);MAP=pathlib.Path(os.environ['XILE_SIGNED_MAP_ROOT'])
proof=json.loads((ROOT/'fixtures/world63-resident-lru-r1033.json').read_text());sha=lambda b:hashlib.sha256(b).hexdigest()
patched={}
for name,key in [('city2d-map-reader.js','reader'),('city2d-rebuild-world.js','world')]:
 before=(SITE/name).read_text();assert sha(before.encode())==proof['beforeSHA'][key];after=before
 for a in proof['anchors'][key]:
  assert after.count(a['before'])==a['count'];after=after.replace(a['before'],a['after'])
 assert sha(after.encode())==proof['afterSHA'][key];rev=after
 for a in reversed(proof['anchors'][key]):
  assert rev.count(a['after'])==a['count'];rev=rev.replace(a['after'],a['before'])
 assert rev==before;patched[name]=after.encode()
pin=json.loads((MAP/'pin.json').read_text());mraw=(MAP/'manifest.json').read_bytes();assert hashlib.sha256(mraw).hexdigest()==pin['manifestDigest']
man=json.loads(mraw);draw=(MAP/'directory.json').read_bytes();assert hashlib.sha256(draw).hexdigest()==man['directory']['digest']
directory={s['id']:s for s in json.loads(draw)}
queries=[{'id':v['id'],'door':directory[v['id']]['doors'][0]} for v in sorted(man['districts'],key=lambda x:x['bytes']) if v['id'] not in ['YD-XL-XLC-YX','YD-XL-XLC-NW']][:5]
MODE='old';requests=[]
JS="""
import {createNationalMap} from './city2d-map-reader.js';
import {createRebuildWorld,districtWindow} from './city2d-rebuild-world.js';
import {region,simulate} from './city2d-region.js';
import {expand} from './city2d-roam.js';
(async()=>{
const A=[8114343,8514472],B=[8114583,8514472],C=[8313423,8590444],yx='YD-XL-XLC-YX',nw='YD-XL-XLC-NW';
const assert=(x,m)=>{if(!x)throw Error(m)};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),pin=PIN_JSON,queries=QUERY_JSON;
let reads={},hold=null,signal;
const fetcher=async path=>{
 reads[path]=(reads[path]||0)+1;
 if(hold&&path==='districts/'+nw+'.json'){signal?.();await hold}
 const q=await fetch('/fixture/'+path,{cache:'no-store'});assert(q.ok,'asset read');return new Uint8Array(await q.arrayBuffer());
};
const make=async()=>{const map=await createNationalMap({pin,acceptCandidate:true,read:fetcher});
 const v=createRebuildWorld(map),world=v.install(expand(region(simulate(0)),0,()=>{}),()=>{});
 return {map,v,world};
};
const eqWindows=(v,points)=>assert(same(v.districtIds(),districtWindow(...points)),'window mismatch');
const tileSig=(w,p)=>{const t=w.world.at(...p);assert(t&&w.v.ground().clear(p,p),'real signed legal ground not present '+p);
 return {key:t.key,area:t.area,stops:Object.keys(t.stops??{}).sort(),bounds:t.rebuild?.bounds??null,roads:t.rebuild?.segments.map(s=>({id:s.id,points:s.points,restrictions:s.restrictions}))??[],lots:t.lots.map(l=>({id:l.plotId,measured:l.measured?.id??null,position:l.measured?.point??[l.u,l.v],units:l.measuredUnits??null}))};}
const w=await make(),lru=[];
await w.v.ensure(...A);eqWindows(w.v,A);const doorA=await w.map.locate('xlb-yd-xl-xlc-dispersed-0001-y');assert([doorA.point,doorA.sidewalk].some(p=>same(p,A)),'original A door provenance');const a1=tileSig(w,A);const heldA=await w.map.district(yx);lru.push(w.map.view().loaded());
for(const q of queries){const d=await w.map.locate(q.door);assert(d,'existing signed public address not found '+q.door);}
lru.push(w.map.view().loaded());assert(w.map.view().loaded().length===6,'not six original cache slots');
if(w.map.view().touch){const prev=w.map.view().loaded();assert(w.map.view().touch(yx,{...heldA})===false&&same(prev,w.map.view().loaded()),'wrong object must not touch');}
await w.v.ensure(...B);eqWindows(w.v,B);assert(w.v.ground().clear(A,B),'actual legal A to B');const b1=tileSig(w,B);lru.push(w.map.view().loaded());
await w.v.ensure(...C);eqWindows(w.v,C);const doorC=await w.map.locate('xlb-yd-xl-xlc-dispersed-0026-1g');assert(same(doorC.sidewalk,C),'original C door provenance');const c1=tileSig(w,C);lru.push(w.map.view().loaded());
const now=performance.now();
await w.v.ensure(...B);const returnMs=performance.now()-now;eqWindows(w.v,B);const b2=tileSig(w,B);assert(same(b1,b2),'same tile output changed');lru.push(w.map.view().loaded());
await w.v.ensure(...A);const a2=tileSig(w,A);assert(same(a1,a2),'same final tile data changed');lru.push(w.map.view().loaded());
const journeyReads={...reads},maxCache=Math.max(...lru.map(x=>x.length));assert(maxCache===6,'LRU capacity changed');
const sig=JSON.stringify({a1,b1,c1});const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(sig))),x=>x.toString(16).padStart(2,'0')).join('');
// #1941 original real same-pin request winner: return to resident A wins over
// a delayed B. Verified late district bytes may remain in original reader.
reads={};const race=await make();await race.v.ensure(...A);let release;hold=new Promise(r=>release=r);let started=new Promise(r=>signal=r);
const obsolete=race.v.ensure(...B);await started;assert(await race.v.ensure(...A),'current return should succeed');release();assert(await obsolete===false,'obsolete request won');
assert(same(race.v.districtIds(),districtWindow(...A)),'late requested B replaced A');assert(await race.v.ensure(...B),'subsequent valid B refused');assert(same(race.v.districtIds(),districtWindow(...B)),'valid B missing');
assert(reads['districts/'+nw+'.json']===1,'late lawful bytes not reused');
const raceReads={...reads};
if(race.map.view().touch){const held=await race.map.district(yx);await race.map.district(nw);for(const q of queries)await race.map.locate(q.door);const prev=race.map.view().loaded();assert(!prev.includes(yx),'test did not evict actual YX');assert(!race.map.view().touch(yx,held)&&same(prev,race.map.view().loaded()),'evicted data was reinserted');}
window.result={lru,maxCache,digest,returnMs,journeyReads,raceReads};
})().catch(e=>window.error=String(e.stack??e));
""".replace('PIN_JSON',json.dumps(pin)).replace('QUERY_JSON',json.dumps(queries))
class H(BaseHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  u=urllib.parse.urlsplit(self.path);p=u.path
  requests.append(p)
  if p=='/':b=b'<!doctype html><html data-nation="63"><script type="module" src="/assets/fixture.js"></script></html>';typ='text/html'
  elif p=='/assets/fixture.js':b=JS.encode();typ='text/javascript'
  elif p.startswith('/fixture/'):
   f=MAP/p[len('/fixture/'):]
   if not f.is_file():self.send_error(404);return
   b=f.read_bytes();typ='application/json'
  elif p.startswith('/assets/'):
   name=p[len('/assets/'):]
   f=SITE/name
   if MODE in ('new','mixed-reader') and name=='city2d-map-reader.js':b=patched[name]
   elif MODE in ('new','mixed-world') and name=='city2d-rebuild-world.js':b=patched[name]
   else:
    if not f.is_file():self.send_error(404);return
    b=f.read_bytes()
   typ='text/javascript'
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(b)));self.send_header('Cache-Control','private, no-store');self.end_headers();self.wfile.write(b)
server=ThreadingHTTPServer(('127.0.0.1',0),H);th=threading.Thread(target=server.serve_forever,daemon=True);th.start()
try:
 with sync_playwright() as pw:
  br=pw.chromium.launch(executable_path=os.environ.get('XILE_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  baseline=None
  for mode in os.environ.get('MODES','old,new,mixed-reader,mixed-world').split(','):
   MODE=mode;requests.clear();c=br.new_context();p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(f'http://127.0.0.1:{server.server_port}',wait_until='load')
   try:p.wait_for_function('window.result || window.error',timeout=90000)
   except Exception as e:raise RuntimeError(str(e)+str(errors))
   assert not p.evaluate('window.error'),p.evaluate('window.error');r=p.evaluate('window.result');assert not errors,errors
   if baseline is None:baseline=r['digest']
   else:assert baseline==r['digest']
   yx='districts/YD-XL-XLC-YX.json';nw='districts/YD-XL-XLC-NW.json'
   actual=sum(1 for path in requests if path=='/fixture/'+yx)
   assert actual==r['journeyReads'][yx]+r['raceReads'][yx]
   assert r['journeyReads'][yx]==(1 if mode=='new' else 2),(mode,r['journeyReads'])
   print(json.dumps({'mode':mode,'cache':r['lru'],'maxCache':r['maxCache'],'yxJourneyGET':r['journeyReads'][yx],'nwJourneyGET':r['journeyReads'][nw],'yxDirectWireGET':actual,'yxBytes':next(v['bytes'] for v in man['districts'] if v['id']=='YD-XL-XLC-YX'),'returnMs':r['returnMs'],'sameTileDigest':r['digest'],'raceNwGET':r['raceReads'][nw],'exactTouchChecks':'passed' if mode in ('new','mixed-reader') else 'not available in old reader'}),flush=True);c.close()
  br.close()
finally:server.shutdown();server.server_close();th.join()
