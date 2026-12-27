import re,gzip,base64,urllib.parse,json,collections,os,threading,http.server,statistics,hashlib
from playwright.sync_api import sync_playwright
raw=open(os.environ['WORLD63_PLAN_WORKER'],'rb').read()
packed={k.decode():base64.b64decode(g+b'='*((4-len(g)%4)%4)) for k,g in re.findall(rb'"(/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"',raw)}
packed={k:v for k,v in packed.items() if v[:2]==b'\x1f\x8b'}
assert len(packed)==261
expected_sources={
 '/city2d.js':'87cd9f61e454921f0b628b728e390dd870db51a58bf553b6a66bea9fc55346b7',
 '/city2d-crosstown.js':'de2a05abc5e0362a05bd812af75e515e05f58e2612e6287bde37eb047129b3c8',
 '/city2d-crosstown-survey.js':'068132a0a1f302b4496e713985d4150cb5403a2bdb7cc1e90b19e3b82c5b1714',
 '/city2d-grid.js':'cc1eebfd4ebaca7d15c3ebbd04a38a06b34a64eb911b73dadcef1a40b734dd0e'
}
for path,digest in expected_sources.items():
 assert hashlib.sha256(gzip.decompress(packed[path])).hexdigest()==digest,('wrong source',path)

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
globalThis.__planSeed=()=>({list:oldBusBook.list,stationNames:[...__baseStops]});
globalThis.__lazyProof=async compact=>{
 if(!cross)throw Error('no canonical route plan in fixture');
 const {survey}=await import('./city2d-crosstown-survey.js?v=w63owner2-r329');
 const start=performance.now(),index=compact({oldBook:oldBusBook,survey,materialize:crosstown,stations:__baseStops}),indexMs=performance.now()-start;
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
 let added=0,finders=0,fringes=0,roads=0,ownedKeys=0;
 for(const city of cities){
   const group=index.forCity(city);
   for(const [name,point] of group.added){
    added++;if(JSON.stringify(point)!==JSON.stringify(transportStops.get(name)))throw Error('station mismatch '+name);
    if(index.lookup(name)?.id!==cross.lookup(name)?.id)throw Error('national finder mismatch '+name);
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
 for(const [key,entry] of cross.book.byKey){
   const c=index.route(key);
   if(cross.owns(key)){if(!c||c.book.byKey.get(key)?.id!==entry.id)throw Error('national route index mismatch '+key);ownedKeys++;}
   else if(c!==null)throw Error('legacy route became owned '+key);
 }
 const canonicalAdds=canonical.reduce((total,e)=>total+(e.id?e.stops.length:0),0);
 if(added!==canonicalAdds)throw Error('added station count changed');
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(a))),v=>v.toString(16).padStart(2,'0')).join('');
 return {canonicalColdTaskMs:__originalMs,indexMs,firstMs,firstGap,switchMs,switchGap,nationalRoutes:canonical.length,nationalSHA:sha,cities:cities.length,added,finders,fringes,roads,exactFinderNames:added,ownedKeys,bytes:new TextEncoder().encode(a).length,proof:'equal national book and checked routes, station entries, finder, fringe, stale-road negatives; isolated facade only'};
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
  if path=='/__routeFixture':
   data=b'<!doctype html><meta charset="utf-8"><main>isolated static planning test</main>'
   self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(data);return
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
timing_js=r"""async({seed,pilot,variant})=>{
 const parseStart=performance.now(),input=JSON.parse(seed),oldBook={list:input.list},base=new Set(input.stationNames),parseMs=performance.now()-parseStart;
 const importStart=performance.now();
 const [{crosstown},{survey}]=await Promise.all([
  import('/world63-assets/city2d-crosstown.js?v=w63owner2-r329'),
  import('/world63-assets/city2d-crosstown-survey.js?v=w63owner2-r329')]);
 const importsMs=performance.now()-importStart;
 let compact=null,pilotImportMs=0;
 if(variant==='lazy'){
  const t=performance.now(),url=URL.createObjectURL(new Blob([pilot],{type:'application/javascript'}));
  compact=(await import(url)).compactCrosstownCities;URL.revokeObjectURL(url);pilotImportMs=performance.now()-t;
 }
 const cities=Array.from(new Set(input.list.map(e=>e.city))),first=cities[0],next=cities.at(-1),raf=()=>new Promise(requestAnimationFrame);
 const r0=await raf(),t0=performance.now();
 let planner;
 if(variant==='full'){
  const added=new Map(),stations={has:name=>base.has(name)||added.has(name),set:(name,p)=>{added.set(name,p);return stations}};
  const c=crosstown(oldBook,stations);
  planner={first:()=>c.book.list.filter(e=>e.city===first),next:()=>c.book.list.filter(e=>e.city===next),size:()=>cities.length};
 }else{
  const c=compact({oldBook,survey,materialize:crosstown,stations:base});
  planner={first:()=>c.forCity(first).adapter.book.list,next:()=>c.forCity(next).adapter.book.list,size:()=>c.materializedCount()};
 }
 const indexEnd=performance.now(),initial=planner.first(),done=performance.now(),firstGap=(await raf())-r0;
 const size1=planner.size();
 const r1=await raf(),t1=performance.now(),switched=planner.next(),switchMs=performance.now()-t1,switchGap=(await raf())-r1;
 const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)))),v=>v.toString(16).padStart(2,'0')).join('');
 return {parseMs,importsMs,pilotImportMs,indexMs:indexEnd-t0,firstCityMs:done-indexEnd,coldStageMs:done-t0,firstGap,switchMs,switchGap,cityCountAfterFirst:size1,cityCountAfterSwitch:planner.size(),firstCity:first,switchCity:next,firstSHA:await hash(initial),switchSHA:await hash(switched)};
}"""
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ['WORLD63_CHROMIUM'],headless=True,args=['--disable-background-networking','--disable-dev-shm-usage'])
  def newctx(viewport):
   c=b.new_context(viewport=viewport,service_workers='block')
   c.route(re.compile(r'^(?!'+re.escape(origin)+r'/)https?://'),lambda route:(guard.append(route.request.url.split('?')[0]),route.abort()))
   page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)[:200]))
   return c,page,errors
  context,page,errors=newctx({'width':390,'height':844})
  page.goto(origin+'/open-world',wait_until='domcontentloaded',timeout=70000)
  result=page.evaluate("""async(source)=>{const url=URL.createObjectURL(new Blob([source],{type:'application/javascript'}));const m=await import(url);URL.revokeObjectURL(url);return await __lazyProof(m.compactCrosstownCities)}""",pilot)
  assert not errors,errors
  assert result['nationalSHA']=='d0eeee9435da5c8fa1cd6aa5bf0c581ec5166689759062adf52f70ed82f22967'
  assert (result['nationalRoutes'],result['cities'],result['added'],result['ownedKeys'],result['exactFinderNames'],result['roads'])==(1821,63,90686,87060,90686,63)
  seed=page.evaluate("""()=>{const x=JSON.stringify(__planSeed());if(x.length>4e6)throw Error('compact seed unexpectedly large');return x}""")
  print(json.dumps({'chromium':b.version,'viewport':[390,844],'localOnly':True,'proof':result,'pilotGzip':len(gzip.compress(pilot.encode(),mtime=0)),'realSeedBytes':len(seed.encode()),'realSeedGzip':len(gzip.compress(seed.encode(),compresslevel=9,mtime=0)),'externalBlocked':guard},ensure_ascii=False),flush=True)
  context.close()
  viewports=[{'width':390,'height':844},{'width':320,'height':568},{'width':844,'height':390},{'width':1280,'height':800}]
  for i,view in enumerate(viewports):
   pair={}
   for variant in (['full','lazy'] if i%2==0 else ['lazy','full']):
    context,page,errors=newctx(view)
    page.goto(origin+'/__routeFixture',wait_until='domcontentloaded',timeout=15000)
    result=page.evaluate(timing_js,{'seed':seed,'pilot':pilot,'variant':variant})
    assert not errors,errors
    pair[variant]=result;context.close()
   assert pair['full']['firstSHA']==pair['lazy']['firstSHA'] and pair['full']['switchSHA']==pair['lazy']['switchSHA'], pair
   assert pair['lazy']['cityCountAfterFirst']==1 and pair['lazy']['cityCountAfterSwitch']==2,pair
   # Performance is observational, not an asserted production speed claim. All exact hashes remain assertions.
   print(json.dumps({'viewport':view,'pairedColdStage':pair},ensure_ascii=False),flush=True)
  print(json.dumps({'complete':True,'externalBlocked':guard,'representativeNetwork':False,'wholePageTiming':False}),flush=True)
  b.close()
finally:srv.shutdown();srv.server_close()
