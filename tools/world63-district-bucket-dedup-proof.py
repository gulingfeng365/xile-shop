import json,hashlib,pathlib,threading,urllib.parse,statistics,os
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent
SITE=pathlib.Path(os.environ['XILE_PUBLIC_ASSET_ROOT']);MAP=pathlib.Path(os.environ['XILE_SIGNED_MAP_ROOT'])
proof=json.loads((ROOT/'fixtures/world63-district-bucket-dedup-r1034.json').read_text());sha=lambda b:hashlib.sha256(b).hexdigest()
before=(SITE/'city2d-rebuild-district.js').read_text();assert sha(before.encode())==proof['beforeSHA'];after=before
for a in proof['anchors']:
 assert after.count(a['before'])==a['count'];after=after.replace(a['before'],a['after'])
assert sha(after.encode())==proof['afterSHA'];rev=after
for a in reversed(proof['anchors']):
 assert rev.count(a['after'])==a['count'];rev=rev.replace(a['after'],a['before'])
assert rev==before
assert sha((SITE/'city2d-rebuild-ground.js').read_bytes())==proof['unchangedPublicGround']
assert sha((SITE/'city2d-rebuild-streets.js').read_bytes())==proof['unchangedPublicStreetNetwork']
assert sha((SITE/'city2d-map-reader.js').read_bytes()) in proof['readerSHA'].values()
pin=json.loads((MAP/'pin.json').read_text());assert hashlib.sha256((MAP/'manifest.json').read_bytes()).hexdigest()==pin['manifestDigest']
assert hashlib.sha256((MAP/'districts/YD-XL-XLC-YX.json').read_bytes()).hexdigest()=='8dde41e2dd3cb43bc5b4f79b6e83b59d868c0d6494909b0e780b9553920b70a4'
MODE='old'
JS="""
import {createNationalMap} from './city2d-map-reader.js';
import {streetGround} from './city2d-rebuild-ground.js';
import {nativeProjection} from './city2d-rebuild-native.js';
import {region,simulate} from './city2d-region.js';
import {expand} from './city2d-roam.js';
(async()=>{
const assert=(v,m)=>{if(!v)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),pin=PIN;
const map=await createNationalMap({pin,acceptCandidate:true,read:async path=>{const r=await fetch('/fixture/'+path,{cache:'no-store'});assert(r.ok,'public fixture read');return new Uint8Array(await r.arrayBuffer())}});
const dm=await map.district('YD-XL-XLC-YX'),A=dm.locate('xlb-yd-xl-xlc-main-0001-bs7'),B=dm.locate('xlb-yd-xl-xlc-main-0001-223v'),a=A.sidewalk,b=B.sidewalk;
assert(same(a,[7957896,8333550.5])&&same(b,[8026776,8348403]),'actual signed doorway endpoints');
const first=(rows,deep=false)=>{const out=[],seen=new Map();let duplicates=0;for(const row of rows){const id=[row.lots[0]?.settlementId,row.i,row.j,row.first].join('|');if(seen.has(id)){if(deep)assert(same(seen.get(id),row),'same raw geometry differ');duplicates++;}else{seen.set(id,row);out.push(row)}}return {out,duplicates}};
let visits=[];const view={...dm,districts:new Set([dm.district]),around(rect){const rows=dm.around(rect);visits.push({rect,rows:rows.length});return rows}};
const original=nativeProjection(map.view()).streets(expand(region(simulate(0)),0,()=>{})),ground=streetGround(view,original);
const legal=[ground.clear(a,a),ground.clear(b,b),ground.clear(a,A.point),ground.clear(b,B.point)];
assert(legal.every(Boolean),'real legal endpoints or short door walks');
visits=[];const timings=[];for(let i=0;i<12;i++){
 const t=performance.now(),ok=ground.clear(a,b);timings.push(performance.now()-t);assert(ok===false,'blocked long direct candidate changed');
}
const rect=visits[0].rect;assert(same(rect,[7957888,8333542.5,68896,14868.5]),'actual clear bbox changed');
const blocks=dm.around(rect),geometry=first(blocks,true);
const small=[];for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const r=[a[0]+i*480-480,a[1]+j*480-480,960,960],q=dm.around(r);const k=first(q,true);assert(k.duplicates===0,'small public viewport duplicate');small.push(q);}
let invalid=false;try{dm.around([a[0],a[1],840*101,0])}catch{invalid=true}assert(invalid,'original public around bound changed');
assert(dm.info().blocksCached<=128,'cache cap changed');
const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify({geometry:geometry.out,small,legal})))),x=>x.toString(16).padStart(2,'0')).join('');
window.result={timings,visits,rows:blocks.length,unique:geometry.out.length,duplicates:geometry.duplicates,digest,cache:dm.info().blocksCached,legal};
})().catch(e=>window.error=String(e.stack??e));
""".replace('PIN;',json.dumps(pin,ensure_ascii=False)+';')
class H(BaseHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  p=urllib.parse.urlsplit(self.path).path
  if p=='/':b=b'<!doctype html><html data-nation="63"><script type="module" src="/assets/fixture.js"></script></html>';typ='text/html'
  elif p=='/assets/fixture.js':b=JS.encode();typ='text/javascript'
  elif p.startswith('/fixture/'):
   f=MAP/p[len('/fixture/'):]
   if not f.is_file():self.send_error(404);return
   b=f.read_bytes();typ='application/json'
  elif p.startswith('/assets/'):
   name=p[len('/assets/'):];f=SITE/name
   if MODE=='new' and name=='city2d-rebuild-district.js':b=after.encode()
   else:
    if not f.is_file():self.send_error(404);return
    b=f.read_bytes()
   typ='text/javascript'
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
server=ThreadingHTTPServer(('127.0.0.1',0),H);th=threading.Thread(target=server.serve_forever,daemon=True);th.start()
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('XILE_CHROMIUM','/tmp/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  baseline=None
  for mode in os.environ.get('MODES','old,new,new,old').split(','):
   MODE=mode;ctx=browser.new_context();page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(f'http://127.0.0.1:{server.server_port}',wait_until='load');page.wait_for_function('window.result || window.error',timeout=60000);assert not page.evaluate('window.error'),page.evaluate('window.error');r=page.evaluate('window.result');assert not errors,errors
   assert r['unique']==325 and r['duplicates']==(71 if mode=='old' else 0),r
   assert all(v['rows']==(396 if mode=='old' else 325) for v in r['visits']),r['visits']
   if baseline is None:baseline=r['digest']
   else:assert baseline==r['digest'],'actual unique geometry order changed'
   print(json.dumps({'mode':mode,'rows':r['rows'],'unique':r['unique'],'dups':r['duplicates'],'cache':r['cache'],'actualLegal':r['legal'],'sameGeometryDigest':r['digest'],'medianClearMs':statistics.median(r['timings']),'totalClearMs':sum(r['timings']),'maxClearMs':max(r['timings']),'timings':r['timings']}),flush=True);ctx.close()
  browser.close()
finally:server.shutdown();server.server_close();th.join()
