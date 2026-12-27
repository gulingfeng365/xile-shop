import re,gzip,base64,urllib.parse,json,collections,os,threading,http.server,statistics,hashlib
from playwright.sync_api import sync_playwright
raw=open(os.environ['WORLD63_PLAN_WORKER'],'rb').read()
packed={k.decode():base64.b64decode(g+b'='*((4-len(g)%4)%4)) for k,g in re.findall(rb'"(/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"',raw)}
assert len(packed)==262

original=dict(packed)
def instrument(src_pack):
 result=dict(src_pack)
 source=gzip.decompress(result['/city2d.js']).decode()
 marker='const cross=world63OwnerPlay&&national?crosstown(oldBusBook,transportStops):null;'
 assert source.count(marker)==1
 probe=r"""
const __baseStops=new Set(transportStops.keys());
const __originalStart=performance.now();
const cross=world63OwnerPlay&&national?crosstown(oldBusBook,transportStops):null;
const __originalMs=performance.now()-__originalStart;
globalThis.__lazyProof=async compact=>{
 if(!cross)throw Error('no canonical route plan in fixture');
 const {survey}=await import('./city2d-crosstown-survey.js?v=w63owner2-r329');
 const start=performance.now(),index=compact({oldBook,survey,materialize:crosstown,stations:__baseStops}),indexMs=performance.now()-start;
 const cities=index.cities;
 const run=()=>new Promise(requestAnimationFrame);
 const t0=await run(),before=performance.now(),first=index.forCity(cities[0]),firstMs=performance.now()-before,firstGap=(await run())-t0;
 if(!first||index.materializedCount()!==1)throw Error('not lazy');
 const t1=await run(),otherStart=performance.now(),second=index.forCity(cities.at(-1)),switchMs=performance.now()-otherStart,switchGap=(await run())-t1;
 if(!second||index.materializedCount()!==2)throw Error('not isolated city switch');
 const canonical=cross.book.list;
 // All national entries reconstructed in original global list order. Verify
 // names, stops and legs before relying on the compact city wrapper.
 const newEntries=canonical.map(e=>index.numbered(e.city,e.number));
 const a=JSON.stringify(canonical),b=JSON.stringify(newEntries);
 if(a!==b)throw Error('national book mismatch');
 let added=0,finders=0,fringes=0,roads=0;
 for(const city of cities){
   const group=index.forCity(city);
   for(const [name,point] of group.added){
    added++;if(JSON.stringify(point)!==JSON.stringify(transportStops.get(name)))throw Error('station mismatch '+name);
   }
   const entry=group.adapter.book.list.find(e=>e.id);
   if(entry){
    const p=entry.stops[0];
    if(index.lookup(p.name)?.id!==cross.lookup(p.name)?.id)throw Error('finder mismatch');
    finders++;
    const leg=entry.legs[0],r=index.route(leg.key);
    if(!r||JSON.stringify(r.service(leg.key))!==JSON.stringify(cross.service(leg.key)))throw Error('route mismatch');
    for(let dj=-3;dj<=3;dj++)for(let di=-3;di<=3;di++){
      if(JSON.stringify(index.fringe(p.i+di,p.j+dj))!==JSON.stringify(cross.fringe(p.i+di,p.j+dj)))throw Error('fringe mismatch');
      fringes++;
    }
    const phase=cross.next(24e6,leg.key,leg.from);
    const world={busGroundRevision:()=>1,at:()=>null},freshWorld={busGroundRevision:()=>2,at:()=>null};
    const bus=cross.at(world,phase+1,leg.key);
    if(bus){
     const ride={key:leg.key,from:leg.from,to:leg.to,serviceRevision:1,arrivalPhase:bus.arrivalPhase,vehicleId:bus.vehicleId,cycle:bus.cycle};
     if(JSON.stringify(r.rideIdentity(world,ride))!==JSON.stringify(cross.rideIdentity(world,ride)))throw Error('identity mismatch');
     if(r.rideIdentity(freshWorld,ride)!==null||cross.rideIdentity(freshWorld,ride)!==null)throw Error('stale road accepted');
     roads++;
    }
   }
 }
 if(index.lookup('unmapped-compact-plan-negative')!==undefined||index.route('ct329/999999|1/1/0')!==null)throw Error('false lookup');
 const canonicalAdds=canonical.flatMap(e=>e.id?e.stops:[]).length;
 if(added!==canonicalAdds)throw Error('added station count changed');
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(a))),v=>v.toString(16).padStart(2,'0')).join('');
 return {canonicalColdTaskMs:__originalMs,indexMs,firstMs,firstGap,switchMs,switchGap,nationalRoutes:canonical.length,nationalSHA:sha,cities:cities.length,added,finders,fringes,roads,bytes:new TextEncoder().encode(a).length,proof:'equal national book and checked routes, station entries, finder, fringe, stale-road negatives; isolated facade only'};
};
"""
 source=source.replace(marker,probe,1)
 result['/city2d.js']=gzip.compress(source.encode(),mtime=0)
 return result
packed=instrument(original)

metrics=[];guard=[]
class MockSite(http.server.BaseHTTPRequestHandler):
 protocol_version='HTTP/1.1'
 def log_message(self,*x):pass
 def do_GET(self):
  path=urllib.parse.urlparse(self.path).path
  p='/open-world.html' if path=='/open-world' else (path.replace('/world63-assets','',1) if path.startswith('/world63-assets/') else path)
  is_asset=p in packed
  data=packed[p] if is_asset else b'{"error":"synthetic read unavailable"}'
  ct={'js':'application/javascript; charset=utf-8','mjs':'application/javascript; charset=utf-8','css':'text/css; charset=utf-8','html':'text/html; charset=utf-8','json':'application/json','png':'image/png','woff2':'font/woff2','svg':'image/svg+xml'}.get(p.split('.')[-1],'application/octet-stream') if is_asset else 'application/json'
  self.send_response(200 if is_asset else 503)
  self.send_header('Content-Type',ct);self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','private, no-store')
  if is_asset:self.send_header('Content-Encoding','gzip')
  self.end_headers()
  try:self.wfile.write(data)
  except (BrokenPipeError,ConnectionResetError):pass
 def do_POST(self):
  self.send_response(503);self.send_header('Content-Length','0');self.end_headers()
class BenchServer(http.server.ThreadingHTTPServer):
 request_queue_size=128
 daemon_threads=True
srv=BenchServer(('127.0.0.1',0),MockSite);threading.Thread(target=srv.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(srv.server_port)
pilot=open(os.environ['WORLD63_COMPACT_PILOT'],'r').read()
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ['WORLD63_CHROMIUM'],headless=True,args=['--disable-background-networking','--disable-dev-shm-usage'])
  context=b.new_context(viewport={'width':390,'height':844},service_workers='block')
  guard=[]
  context.route(re.compile(r'^(?!'+re.escape(origin)+r'/)https?://'),lambda route:(guard.append(route.request.url.split('?')[0]),route.abort()))
  page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)[:200]))
  page.goto(origin+'/open-world',wait_until='domcontentloaded',timeout=70000)
  result=page.evaluate("""async(source)=>{const url=URL.createObjectURL(new Blob([source],{type:'application/javascript'}));const m=await import(url);URL.revokeObjectURL(url);return await __lazyProof(m.compactCrosstownCities)}""",pilot)
  assert not errors,errors
  print(json.dumps({'chromium':b.version,'viewport':[390,844],'localOnly':True,'result':result,'pilotGzip':len(gzip.compress(pilot.encode(),mtime=0)),'externalBlocked':guard},ensure_ascii=False),flush=True)
  context.close();b.close()
finally:srv.shutdown();srv.server_close()
