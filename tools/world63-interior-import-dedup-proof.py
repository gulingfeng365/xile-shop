import json, hashlib, pathlib, threading, urllib.parse, os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent
SITE=pathlib.Path(os.environ['XILE_PUBLIC_ASSET_ROOT'])
MAP=pathlib.Path(os.environ['XILE_SIGNED_MAP_ROOT'])
MANIFEST=json.loads((ROOT/'fixtures/world63-interior-import-dedup-r1025.json').read_text())
PIN=json.loads((MAP/'pin.json').read_text()); MAN=(MAP/'manifest.json').read_bytes(); assert hashlib.sha256(MAN).hexdigest()==PIN['manifestDigest']
D=(MAP/'districts/YD-XL-XLC-YX.json').read_bytes(); assert hashlib.sha256(D).hexdigest()=='8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4'
district=json.loads(D);specs=[s for s in district['specs'] if s['kind']=='service' and 'police' not in s['type']]
sha=lambda b:hashlib.sha256(b).hexdigest()
SVC='city2d-rebuild-services.js';PHY='city2d-rebuild-physics.js';VIEW='city2d-rebuild-interior3d.js';FLOOR='city2d-rebuild-floor.js'
assert sha((SITE/SVC).read_bytes())=='647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9'
assert sha((SITE/PHY).read_bytes())=='1e4ed55cd93496d88d3d23013a12146616d744d639ef44c8f71879eddbfaca99'
assert sha((SITE/VIEW).read_bytes())=='12f6e711001990cb2c5675c16030eecd721846f820f0047b76960d234c1370e1'
before=(SITE/VIEW).read_text(); after=before
for d in MANIFEST['changes']:
 assert after.count(d['before'])==1
 after=after.replace(d['before'],d['after'])
assert sha(after.encode())==MANIFEST['afterSHA']
reverse=after
for d in reversed(MANIFEST['changes']):
 assert reverse.count(d['after'])==1
 reverse=reverse.replace(d['after'],d['before'])
assert reverse==before
assert sha((SITE/FLOOR).read_bytes())=='b5481dad4ae902ddedf9d3bc3af4314b65a34a8b9a56eda964034507952272db'
MODE='old'; requests=[];PREFIX='/world63-assets/national/xl-map-02-05f56dbbb7a3b6f9ac5af2f9/'
JAVASCRIPT="""
import {createFloorVisit} from './city2d-rebuild-floor.js?v=w63owner3-nation296';
import {serviceFloor,isRetailStore} from './city2d-rebuild-services.js?v=w63owner3-nation296';
import {floorClear} from './city2d-rebuild-physics.js?v=w63owner3-nation296';
const specs=SPEC_JSON;
const assert=(x,m)=>{if(!x)throw Error(m)};
function walk(visit,p){
 const before=visit.pose(),route=visit.planTo(...p);assert(route,'real signed door route missing');
 for(const q of route.slice(1)){const r=visit.pose();assert(floorClear(r.spec,r.plan,[r.x,r.y],q),'illegal route segment');
 visit.move(q[0]-r.x,q[1]-r.y);const moved=visit.pose();assert(Math.hypot(moved.x-q[0],moved.y-q[1])<1e-6,'route foot mismatch')}
 return route
}
const floorChecks=[];let floors=0,doors=0;
for (const spec of specs){
 const visit=createFloorVisit({lot:{spec}});assert(visit&&visit.near()?.kind==='exit','valid entrance');
 assert(!visit.change(0)&&!visit.change(spec.levels+1),'invalid level admitted');
 const planChecks=[];
 for(let level=1;level<=spec.levels;level++){
  const plan=serviceFloor(spec,level);floors++;doors+=plan.rooms.filter(r=>r.door).length;
  assert(floorClear(spec,plan,level===1?plan.entry:plan.core),'invalid legal landing');
  const view=visit.pose();assert(view.level===level,'wrong floor');
  const room=plan.rooms.find(r=>r.door);
  if(room)planChecks.push(walk(visit,room.door));
  if(level<spec.levels){planChecks.push(walk(visit,plan.core));assert(visit.near()?.kind==='stairs'&&visit.change(level+1),'cannot climb real stair');}
 }
 floorChecks.push({type:spec.type,levels:spec.levels,planChecks});
}
const samples=[specs.find(s=>isRetailStore(s)),specs.find(s=>s.levels>1&&!isRetailStore(s))].filter(Boolean);
const c=document.querySelector('canvas');document.querySelector('button').onclick=async()=>{
 try{
  await c.requestFullscreen();assert(document.fullscreenElement===c,'fullscreen not confirmed');
  const results=[];
  for(const spec of samples){
   const v=createFloorVisit({lot:{spec}});let snapshot;
   const renderer={domElement:c,render(scene,camera){scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
    const objects=[];scene.traverse(o=>{objects.push({type:o.type,visible:o.visible,position:o.position.toArray(),rotation:[o.rotation.x,o.rotation.y,o.rotation.z],scale:o.scale.toArray(),geometry:o.geometry?.attributes?.position?.count??null,color:o.material?.color?.getHex?.()??null})});
    snapshot={objects,camera:camera.position.toArray(),rotation:[camera.rotation.x,camera.rotation.y,camera.rotation.z],fov:camera.fov};}};
   const first=await v.first(c,{renderer,pointer:false});assert(first.frame(),'3d frame refused');
   const atEntry=snapshot;const route=v.planTo(...v.pose().plan.rooms.find(r=>r.door).door);
   if(route){walk(v,route.at(-1));assert(first.frame(),'moved frame refused');}
   const atDoor=snapshot;first.dispose();results.push({spec:spec.type,atEntry,atDoor});
   if(MODE==='mixed'){
    const old=await import('./city2d-rebuild-interior3d.js?v=old-mixed');
    const previous=old.createRebuildInterior3D(c,{renderer,pointer:false});
    assert(previous.frame(v.pose()),'old mixed frame refused');assert(JSON.stringify(snapshot)===JSON.stringify(atDoor),'old mixed scene changed');
    previous.dispose();
   }
  }
  window.result={specs:specs.length,floors,doors,floorChecks,results};
 }catch(e){window.error=String(e.stack??e)}
};
window.ready=true;
""".replace('SPEC_JSON',json.dumps(specs,ensure_ascii=False))
class H(BaseHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  u=urllib.parse.urlsplit(self.path);p=u.path;requests.append(self.path)
  if p=='/':
   b=(f'<!doctype html><html data-nation="63"><button>start</button><canvas style="width:640px;height:480px"></canvas><script type="module" src="{PREFIX}fixture.js"></script></html>').encode();typ='text/html'
  elif p==PREFIX+'fixture.js':
   b=JAVASCRIPT.replace("MODE===",json.dumps(MODE)+"===").encode();typ='text/javascript'
  elif p.startswith(PREFIX):
   name=p[len(PREFIX):];file=SITE/name
   if name==VIEW and MODE!='old' and u.query!='v=old-mixed':b=after.encode()
   else:
    if not file.is_file():self.send_error(404);return
    b=file.read_bytes()
   typ='text/javascript'
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(b)));self.send_header('Cache-Control','private, no-store');self.send_header('Vary','Cookie');self.send_header('X-Content-Type-Options','nosniff');self.end_headers();self.wfile.write(b)
server=ThreadingHTTPServer(('127.0.0.1',0),H);th=threading.Thread(target=server.serve_forever,daemon=True);th.start()
try:
 with sync_playwright() as playwright:
  br=playwright.chromium.launch(executable_path=os.environ.get('XILE_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  evidence=[];baseline=None
  for mode in ['old','new','mixed']:
   MODE=mode;requests.clear();context=br.new_context(viewport={'width':640,'height':480});page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(f'http://127.0.0.1:{server.server_port}',wait_until='load');page.wait_for_function('window.ready',timeout=45000)
   page.locator('button').click();page.wait_for_function('window.result || window.error',timeout=45000);assert not page.evaluate('window.error'),page.evaluate('window.error');r=page.evaluate('window.result');assert not errors,errors
   counts={k:[x for x in requests if urllib.parse.urlsplit(x).path==PREFIX+k] for k in [SVC,PHY]};assert all(len(v)==(1 if mode=='new' else 2) for v in counts.values()),counts
   if baseline is None:baseline=r
   else:assert baseline==r,'different real floor paths/Three scene'
   evidence.append({'mode':mode,'requests':counts,'decodedBytes':sum(len(paths)*(SITE/k).stat().st_size for k,paths in counts.items()),'serviceSpecs':r['specs'],'floors':r['floors'],'doors':r['doors'],'scenes':len(r['results']),'equivalent':True,'oldMixedSafe':mode=='mixed'})
   context.close()
  br.close()
 print(json.dumps({'status':'isolated actual public asset browser imports/floor paths/Three scene graph, not official website QA','signedManifestDigest':PIN['manifestDigest'],'districtDigest':sha(D),'results':evidence},indent=2,ensure_ascii=False))
finally:server.shutdown();server.server_close();th.join()
