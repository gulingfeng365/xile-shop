import os,re,json,base64,gzip,hashlib,subprocess,threading,http.server,urllib.parse,time
from playwright.sync_api import sync_playwright
worker_path=os.environ['WORLD63_ROUTE_WORKER']
composer_source=open(os.environ['WORLD63_ROUTE_COMPOSER'],'r').read()
engine_path=os.environ.get('WORLD63_ENGINE_COMPOSER')
engine_source=open(engine_path,'r').read() if engine_path else None
def dataurl(text):return 'data:text/javascript;base64,'+base64.b64encode(text.encode()).decode()
node_script=r"""import fs from 'node:fs';import {createHash} from 'node:crypto';
const [workerUrl,composerUrl,engineUrl]=process.argv.slice(1),hash=s=>createHash('sha256').update(s).digest('hex');
let old=fs.readFileSync(workerUrl,'utf8');
if(engineUrl){const e=await import(engineUrl);old=e.composeInitialCityCandidate(old,{expectedWorkerSHA:hash(old)}).worker;}
const p=await import(composerUrl),r=p.composeRouteLazyCandidate(old,{expectedWorkerSHA:hash(old)});
const selected=w=>Object.fromEntries([...w.matchAll(/"(\/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"/g)].filter(x=>['/city2d-engine.mjs','/city2d.js','/city2d-crosstown.js','/open-world.html'].includes(x[1])).map(x=>[x[1],x[2]]));
const {worker,rollback,...proof}=r;console.log(JSON.stringify({baseline:selected(old),candidate:selected(worker),proof}));"""
args=['node','--input-type=module','-e',node_script,worker_path,dataurl(composer_source),dataurl(engine_source) if engine_source else '']
proof=json.loads(subprocess.check_output(args,text=True))
raw=open(worker_path,'rb').read()
assets={k.decode():base64.b64decode(g+b'='*((4-len(g)%4)%4)) for k,g in re.findall(rb'"(/[^"\r\n]+)"\s*:\s*"([A-Za-z0-9+/=]+)"',raw)}
assets={k:v for k,v in assets.items() if v[:2]==b'\x1f\x8b'}
def apply(key):
 p=dict(assets)
 p.update({k:base64.b64decode(v) for k,v in proof[key].items()})
 return p
baseline,candidate=apply('baseline'),apply('candidate')
packed=baseline
marker='if(world63OwnerPlay)registerRegionalStops(transportStops,[...regionalRoutes,campusFederalBus,xuelinBus]);'
probe="\nconst __fixtureBaseStations=new Map(transportStops);\nconst __fixtureStartupCities=cross?.materializedCount?.()??null;\nglobalThis.__routeCompatibility=async()=>{\n if(!cross?.forCity)throw Error('candidate adapter unavailable');\n const {crosstown:fullFactory}=await import('./city2d-crosstown.js?v=w63owner2-r345-compact-route-v1');\n const fullStations=new Map(__fixtureBaseStations),full=fullFactory(oldBusBook,fullStations);\n const canonical=full.book.list,fingerprint=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)))),v=>v.toString(16).padStart(2,'0')).join('');\n const normalized=canonical.map(e=>cross.number(e.city,e.number));\n const [oldSHA,newSHA]=await Promise.all([fingerprint(canonical),fingerprint(normalized)]);\n if(oldSHA!==newSHA)throw Error('national route digest differs');\n let keyChecks=0,stationChecks=0,hubChecks=0,nearbyChecks=0,boardingChecks=0,serviceChecks=0,fringeChecks=0,routeChecks=0,closureChecks=0,roadChecks=0,roadRevalidated=0;\n const byCity=new Map(),stationNames=[];\n for(const [name,stop] of fullStations){\n  if(JSON.stringify(routeStop(name))!==JSON.stringify(stop))throw Error('map station differs: '+name);\n  stationChecks++;\n  if(stop.crosstown){if(cross.lookup(name)?.id!==full.lookup(name)?.id)throw Error('finder failed: '+name);stationNames.push(name)}\n }\n if(transportStops.size!==fullStations.size)throw Error('map station count differs');\n for(const [key,entry] of full.book.byKey){\n  if(cityBusEntry(key)!==cross.number(entry.city,entry.number)||full.owns(key)!==cross.owns(key))throw Error('route key index differs');\n  keyChecks++;\n }\n for(const name of full.book.hubs){if(!cityBusHub(name))throw Error('hub index differs');hubChecks++}\n if(cityBusHub('never-generated-fixture-bus-hub'))throw Error('false hub');\n if(cross.lookup('never-generated-fixture-stop')!==undefined||cross.owns('ct329/999999|1/1/0'))throw Error('false city lookup');\n for(const e of canonical)if(e.id&&!byCity.has(e.city))byCity.set(e.city,e);\n const worldProbe=world&&typeof world.at==='function'?world:null;\n const motionTestWorld={busGroundRevision:()=>1,at:()=>null},changedMotionWorld={busGroundRevision:()=>2,at:()=>null};\n const check=(name,a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(name+' differs')};\n for(const [city,e] of byCity){\n  const p=full.point(e.stops[0]),q=full.point(e.stops[Math.min(5,e.stops.length/2-1)]);\n  const local=cross.lookup(e.stops[0].name),remote=canonical.find(z=>z.id&&z.city!==city);\n  for(const selected of [null,remote]){\n   check('local/remote services',full.services(p.x,p.y,selected),cross.services(p.x,p.y,selected?cross.number(selected.city,selected.number):null));serviceChecks++\n  }\n  for(const planning of [false,true]){check('boardingStops',full.boardingStops(p.x,p.y,planning),cross.boardingStops(p.x,p.y,planning));boardingChecks++}\n  check('nearby render rows',full.nearby(motionTestWorld,24e6,p.x,p.y),cross.nearby(motionTestWorld,24e6,p.x,p.y));nearbyChecks++;\n  for(let dj=-3;dj<=3;dj++)for(let di=-3;di<=3;di++){\n   const z=e.stops[0];check('fringe',full.fringe(z.i+di,z.j+dj),cross.fringe(z.i+di,z.j+dj));fringeChecks++\n  }\n  if([0,31,62].includes(city)){const nav1=throughCandidates(full,p,q,3000/metresFor(1)),nav2=throughCandidates(cross,p,q,3000/metresFor(1));check('route navigation shortlist',nav1,nav2);if(nav1.length)routeChecks++;}\n  const leg=e.legs[0],phase=full.next(24e6,leg.key,leg.from),bus=full.at(motionTestWorld,phase+1,leg.key);\n  if(!bus)continue;\n  const ride={key:leg.key,from:leg.from,to:leg.to,arrivalPhase:bus.arrivalPhase,vehicleId:bus.vehicleId,cycle:bus.cycle,serviceRevision:1};\n  check('same vehicle identity',full.rideIdentity(motionTestWorld,ride),cross.rideIdentity(motionTestWorld,ride));\n  if(full.rideIdentity(changedMotionWorld,ride)!==null||cross.rideIdentity(changedMotionWorld,ride)!==null)throw Error('stale ground accepted');\n  roadChecks++;\n  const from=full.point(fullStations.get(leg.from)),to=full.point(fullStations.get(leg.to));\n  const obstruction=[{l:(from.x+to.x)/2-20,r:(from.x+to.x)/2+20,t:(from.y+to.y)/2-20,b:(from.y+to.y)/2+20}];\n  if(full.rideIdentity(changedMotionWorld,ride,obstruction)!==null||cross.rideIdentity(changedMotionWorld,ride,obstruction)!==null)throw Error('closed route accepted');\n  closureChecks++;\n  if(worldProbe&&roadRevalidated===0&&city===0){\n   const groundWorld={at:(...a)=>worldProbe.at(...a),busGroundRevision:()=>2};\n   const a=full.rideIdentity(groundWorld,ride),b=cross.rideIdentity(groundWorld,ride);\n   check('current real static map ground',a,b);\n   if(a){roadRevalidated++;if(full.rideIdentity(groundWorld,ride,obstruction)!==null||cross.rideIdentity(groundWorld,ride,obstruction)!==null)throw Error('closure ignored after positive ground proof')}\n  }\n }\n return {startupCities:__fixtureStartupCities,afterCompleteProof:cross.materializedCount(),canonicalSHA:oldSHA,currentSHA:newSHA,nationalRoutes:canonical.length,stationChecks,generatedFinderNames:stationNames.length,keyChecks,hubChecks,nearbyChecks,boardingChecks,serviceChecks,fringeChecks,routeChecks,roadChecks,closureChecks,roadRevalidated};\n};\nglobalThis.__routeUIProof=()=>{\n if(!cross?.forCity)return null;\n return {cities:cross.cities,materialized:cross.materializedCount(),open:$('travel').open,firstOrigin:cityNames[cross.cities[0]],lastOrigin:cityNames[cross.cities.at(-1)]};\n};\n"
def instrument(pack):
 result=dict(pack);source=gzip.decompress(pack['/city2d.js']).decode()
 assert source.count(marker)==1
 result['/city2d.js']=gzip.compress(source.replace(marker,marker+'\n'+probe,1).encode(),mtime=0)
 return result
started=time.monotonic()
requests=[];blocked=[];posts=[]
def authority():
 # Explicitly synthetic ordinary new-player read-only admission. No existing
 # identity, no funds, no persisted game state and no successful mutations.
 t=int((time.monotonic()-started)*1000)
 return {'admission':'new-player','paused':False,'now':1802480205842+int(t*1.5),
 'visualReturnScope':'a'*64,'account':None,'communications':False,
 'trafficClock':{'worldMs':1802480205842+int(t*1.5),'paused':False,'rate':1.5,'protocol':'world63-dual-phase-v1','revision':1,'motionMs':1000000+t}}
class Handler(http.server.BaseHTTPRequestHandler):
 protocol_version='HTTP/1.1'
 def log_message(self,*x):pass
 def do_GET(self):
  u=urllib.parse.urlparse(self.path);path=u.path
  requests.append(path)
  p='/open-world.html' if path=='/open-world' else path.replace('/world63-assets','',1) if path.startswith('/world63-assets/') else path
  is_asset=p in packed
  readmock=path in ('/api/world/world63/society','/api/world/society') and 'feed=' not in u.query
  data=packed[p] if is_asset else json.dumps(authority()).encode() if readmock else b'{"error":"isolated read unavailable"}'
  ct={'html':'text/html; charset=utf-8','js':'application/javascript; charset=utf-8','mjs':'application/javascript; charset=utf-8','css':'text/css; charset=utf-8','woff2':'font/woff2','svg':'image/svg+xml','png':'image/png','json':'application/json'}.get(p.split('.')[-1],'application/octet-stream') if is_asset else 'application/json'
  self.send_response(200 if is_asset or readmock else 503);self.send_header('Content-Type',ct);self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','private, no-store')
  if is_asset:self.send_header('Content-Encoding','gzip')
  self.end_headers()
  try:self.wfile.write(data)
  except (BrokenPipeError,ConnectionResetError):pass
 def do_POST(self):
  posts.append(urllib.parse.urlparse(self.path).path)
  self.send_response(405);self.send_header('Content-Length','0');self.end_headers()
class Server(http.server.ThreadingHTTPServer):
 request_queue_size=128
 daemon_threads=True
srv=Server(('127.0.0.1',0),Handler);threading.Thread(target=srv.serve_forever,daemon=True).start();origin='http://127.0.0.1:'+str(srv.server_port)
init=r"""window.__routeTiming={long:[],frames:[],seenLoading:false,reveal:null};
try{new PerformanceObserver(list=>{for(const e of list.getEntries())window.__routeTiming.long.push(e.duration)}).observe({type:'longtask',buffered:true})}catch{}
let prev=0;function frame(t){if(prev&&__routeTiming.frames.length<500)__routeTiming.frames.push(t-prev);prev=t;requestAnimationFrame(frame)}requestAnimationFrame(frame);
new MutationObserver(()=>{if(!document.body)return;if(document.body.hasAttribute('data-world63-map-loading'))__routeTiming.seenLoading=true;else if(__routeTiming.seenLoading&&__routeTiming.reveal===null)__routeTiming.reveal=performance.now()}).observe(document,{subtree:true,attributes:true,childList:true});"""
def view(browser,viewport):
 c=browser.new_context(viewport=viewport,service_workers='block')
 c.route(re.compile(r'^(?!'+re.escape(origin)+r'/)https?://'),lambda route:(blocked.append(urllib.parse.urlparse(route.request.url).path),route.abort()))
 page=c.new_page();page.add_init_script(init);errors=[];page.on('pageerror',lambda e:errors.append(str(e)[:220]))
 return c,page,errors
def full_home(browser,pack,viewport,tag):
 global packed
 packed=pack;context,page,errors=view(browser,viewport)
 t=time.monotonic()
 try:
  page.goto(origin+'/open-world',wait_until='domcontentloaded',timeout=70000)
  try:page.wait_for_function("()=>document.body&&!document.body.hasAttribute('data-world63-map-loading')",timeout=12000)
  except Exception:pass
  result=page.evaluate("""()=>({timing:__routeTiming,loading:document.body.hasAttribute('data-world63-map-loading'),painted:!!document.querySelector('#game')?.dataset.x,nav:performance.getEntriesByType('navigation').map(q=>({dom:q.domContentLoadedEventEnd,load:q.loadEventEnd})),status:document.querySelector('#world63LoadingText')?.textContent,canvasPos:document.querySelector('#game')?.dataset.x??null})""")
  perf=result.pop('timing');result.update({'maxLongMs':max(perf['long'] or [0]),'maxRAFGapMs':max(perf['frames'] or [0]),'mockRevealMs':perf['reveal'],'wallMs':round((time.monotonic()-t)*1000,1),'pageErrors':errors[:5]})
  print(json.dumps({'tag':tag,'viewport':viewport,'fullHomeSynthetic':result},ensure_ascii=False),flush=True)
  return result
 finally:context.close()
def actual_ui(page):
 result={'clickedTrip':False,'directory':False,'remoteCity':False,'routeQuery':None,'matchCount':0,'navigation':None}
 try:
  if page.evaluate("()=>document.body.hasAttribute('data-world63-map-loading')"):
   result['block']='synthetic read-only admission did not clear original loading gate';return result
  result['tripButton']=page.evaluate("""()=>{const e=document.querySelector('#trip'),r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y);return {rect:[r.x,r.y,r.width,r.height],x,y,hit:hit?.id??null,hitInside:!!hit&&e.contains(hit),disabled:e.disabled,display:getComputedStyle(e).display,visibility:getComputedStyle(e).visibility,parentHidden:e.parentElement.hidden,parentClass:e.parentElement.className,bodyClass:document.body.className,loading:document.body.hasAttribute('data-world63-map-loading')}}""")
  start=time.monotonic()
  btn=result['tripButton']
  if(btn['hitInside'] and not btn['disabled']):
   page.mouse.click(btn['x'],btn['y'])
  else:
   page.locator('#trip').click(timeout=15000)
  page.locator('#travel').wait_for(state='visible',timeout=15000);result['clickedTrip']=True;result['clickToDialogMs']=round((time.monotonic()-start)*1000,1)
  page.locator('#travel').wait_for(state='visible',timeout=3500)
  d=page.locator('#travel details').filter(has=page.get_by_text('区域公交站网',exact=True))
  d.locator('summary').click(timeout=3500);result['directory']=True
  city=d.locator('select[aria-label="公交所在城市"]')
  opts=city.locator('option').count();result['cities']=opts
  city.select_option(index=opts-1,timeout=3500);result['remoteCity']=True
  rows=d.locator('.destinationMatches button');result['routeCountThisPage']=rows.count()
  result['remoteFirstRoute']=rows.first.inner_text(timeout=3500)
  rows.first.click(timeout=3500)
  result['routeQuery']=page.locator('#findMapDestination').input_value(timeout=3500)
  page.wait_for_timeout(250)
  result['matchCount']=page.locator('#destinationSearchResults button').count()
  result['resultPreview']=page.locator('#destinationSearchResults').inner_text(timeout=3500)[:220]
  if result['matchCount']:
   page.locator('#destinationSearchResults button').first.click(timeout=3500)
   result['navigation']={'pendingDialog':page.locator('#autoTripApproval').is_visible(),'notice':page.locator('#status').inner_text(timeout=3500)[:160]}
 except Exception as e:result['block']=str(e)[:1150]
 return result
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ['WORLD63_CHROMIUM'],headless=True,args=['--disable-background-networking','--disable-dev-shm-usage'])
  viewport={'width':390,'height':844}
  ui_only=os.environ.get('WORLD63_ROUTE_UI_ONLY')=='1'
  if not ui_only:
   before=full_home(browser,baseline,viewport,'before')
   after=full_home(browser,candidate,viewport,'after')
  packed=instrument(candidate);context,page,errors=view(browser,viewport)
  page.goto(origin+'/open-world',wait_until='domcontentloaded',timeout=70000)
  try:page.wait_for_function("()=>!document.body.hasAttribute('data-world63-map-loading')",timeout=12000)
  except Exception:pass
  start=page.evaluate('()=>__routeUIProof()');ui=actual_ui(page);end=page.evaluate('()=>__routeUIProof()')
  print(json.dumps({'actualFinderUI':ui,'materializeBefore':start,'materializeAfter':end,'errors':errors[:5]},ensure_ascii=False),flush=True)
  if not ui_only:
   result=page.evaluate('()=>__routeCompatibility()')
   assert result['canonicalSHA']==result['currentSHA']=='d0eeee9435da5c8fa1cd6aa5bf0c581ec5166689759062adf52f70ed82f22967',result
   print(json.dumps({'actualIntegratedParity':result,'allPostsRejected':posts,'externalBlocked':blocked,'manifest':proof['proof'],'errors':errors[:5]},ensure_ascii=False),flush=True)
  else:print(json.dumps({'uiOnly':True,'postsRejected':posts,'externalBlocked':blocked,'errors':errors[:5]},ensure_ascii=False),flush=True)
  context.close();browser.close()
finally:srv.shutdown();srv.server_close()
