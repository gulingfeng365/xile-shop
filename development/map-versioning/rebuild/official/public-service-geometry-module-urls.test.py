import json,hashlib,pathlib,threading,urllib.parse,os
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent
META=json.loads((ROOT/'public-service-geometry-module-urls-r1018.json').read_text())
SOURCE=pathlib.Path(os.environ.get('XILE_SERVICE_URL_SOURCE_ROOT',ROOT.parents[3]))/'site'
MAP=pathlib.Path(os.environ['XILE_SERVICE_URL_FIXTURE']);CHROMIUM=os.environ['XILE_SERVICE_URL_CHROMIUM']
PREFIX=META['prefix'];CANON='?v=w63owner3-nation296';TARGET='city2d-rebuild-services.js'
pin=json.loads((MAP/'pin.json').read_text());manifest_bytes=(MAP/'manifest.json').read_bytes();assert hashlib.sha256(manifest_bytes).hexdigest()==pin['manifestDigest']
manifest=json.loads(manifest_bytes);ref=manifest['districts'][0];district_bytes=(MAP/'districts'/f'{ref["id"]}.json').read_bytes();assert hashlib.sha256(district_bytes).hexdigest()==ref['digest'] and len(district_bytes)==ref['bytes'];district=json.loads(district_bytes)
FIXTURE={'specs':district['specs'],'pin':pin};service_specs=[s for s in district['specs'] if s['kind']=='service'];assert service_specs
parents=META['targets'][1:];assert len(parents)==7 and all(len(p['lines'])==1 for p in parents)
assets={}
# Exact signed public source transformed in the same already deployed manner.
for p in [META['targets'][0],*META['dependencies']]:
 key=p['path'][1:];s=(SOURCE/key).read_text()
 for line in p['lines']:
  old=line.replace(CANON,'');assert s.count(old)==1;s=s.replace(old,line)
 b=s.encode();assert hashlib.sha256(b).hexdigest()==p['sha'];assets[key]=b
for key,expected in [('city2d-grid.js','cddbf6363768f7f649f90759a3458a46eca63b5e'),('city2d-nation-data.js','c8292050da844932c2e6f6f5bbfe2bc1872494f2')]:
 b=(SOURCE/key).read_bytes();assert hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()==expected;assets[key]=b
for p in parents:
 line=p['lines'][0]
 if CANON not in line:
  candidate=line.replace('./'+TARGET,'./'+TARGET+CANON);s=(SOURCE/p['path'][1:]).read_text();assert s.count(candidate)==1 and line not in s
MODE='old';requests=[]
class Handler(BaseHTTPRequestHandler):
 def log_message(self,*args): pass
 def do_GET(self):
  path=urllib.parse.urlsplit(self.path).path;requests.append(self.path)
  if path=='/':
   content=(f'<!doctype html><html data-nation="63"><script type="module" src="{PREFIX}fixture-entry.js"></script></html>').encode();ctype='text/html'
  elif path.startswith(PREFIX):
   name=path[len(PREFIX):];ctype='text/javascript; charset=utf-8'
   if name in assets:content=assets[name]
   elif name=='fixture-entry.js':
    clauses='\n'.join(f'import * as p{i} from "./caller-{i}.js";' for i in range(len(parents)))
    content=(clauses+f'\nimport {{floorClear}} from "./city2d-rebuild-physics.js{CANON}";\nconst fixture={json.dumps(FIXTURE,ensure_ascii=False)};\n'+'''
     const callers=[p0,p1,p2,p3,p4,p5,p6], modules=callers.map(x=>x.service);
     const digest=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),x=>x.toString(16).padStart(2,'0')).join('');
     const result=[];
     for(const service of new Set(modules)){
      const classifications=fixture.specs.map(s=>service.isRetailStore(s));const plans=[],paths=[];let signedFloors=0,retailFirstFloor=0,clearRetailApproaches=0;
      for(const spec of fixture.specs.filter(s=>s.kind==='service'))for(let level=1;level<=spec.levels;level++){
       const plan=service.serviceFloor(spec,level);plans.push(plan);signedFloors++;
       paths.push([floorClear(spec,plan,plan.entry,plan.corridor),...plan.rooms.map(r=>floorClear(spec,plan,r.door,r.point))]);
       if(level===1&&service.isRetailStore(spec)){retailFirstFloor++;if(floorClear(spec,plan,plan.entry,plan.corridor))clearRetailApproaches++}
      }
      const shop=fixture.specs.find(s=>service.isRetailStore(s)),floor=service.serviceFloor(shop,1),shell=service.serviceShell(shop.type),floorBefore=await digest(floor),shellBefore=await digest(shell);
      floor.rooms[0].rect[0]=-999;floor.walls.push([1,2,3,4]);shell.capacity.amount=987;
      const mutationIsolation=await digest(service.serviceFloor(shop,1))===floorBefore&&await digest(service.serviceShell(shop.type))===shellBefore;
      const rejects=[];for(const fn of [()=>service.serviceFloor(shop,0),()=>service.serviceFloor(shop,shop.levels+1),()=>service.serviceFloor({...shop,frontage:shop.frontage+1},1),()=>service.serviceShell('__unknown__'),()=>service.serviceFloor({...shop,kind:'housing'},1)]){try{fn();rejects.push(false)}catch{rejects.push(true)}}
      result.push({plansSha:await digest(plans),pathsSha:await digest(paths),classificationsSha:await digest(classifications),signedFloors,retailFirstFloor,clearRetailApproaches,negativeClassifications:[service.isRetailStore(null),service.isRetailStore({...shop,kind:'housing'}),service.isRetailStore({...shop,use:'office'}),service.isRetailStore({...shop,type:'lodging'})],rejects,mutationIsolation,serviceTypes:[...service.serviceTypes],frozen:Object.isFrozen(service.serviceTypes)});
     }
     window.result={instances:new Set(modules).size,allModuleOutputEqual:result.every(v=>JSON.stringify(v)===JSON.stringify(result[0])),result:result[0]};
    ''').encode()
   elif name.startswith('caller-') and name.endswith('.js'):
    i=int(name[7:-3]);original=parents[i]['lines'][0];query=CANON if CANON in original or MODE=='new' or MODE=='mixed' and i%2==0 else ''
    line=original.replace('./'+TARGET,'./'+TARGET+CANON) if CANON not in original and query else original
    content=(line+f'\nimport * as service from "./{TARGET}{query}"; export {{service}};\n').encode()
   else:self.send_error(404);return
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',ctype);self.send_header('Content-Length',str(len(content)));self.send_header('Cache-Control','private, no-store');self.send_header('Vary','Cookie');self.send_header('X-Content-Type-Options','nosniff');self.end_headers();self.wfile.write(content)
server=ThreadingHTTPServer(('127.0.0.1',0),Handler);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as playwright:
  br=playwright.chromium.launch(executable_path=CHROMIUM,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  base=None;evidence=[]
  for mode in ['old','new','mixed']:
   MODE=mode;requests.clear();context=br.new_context();page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(origin,wait_until='load');page.wait_for_function('window.result',timeout=60000);res=page.evaluate('window.result');assert not errors,errors
   gets=[r for r in requests if urllib.parse.urlsplit(r).path==PREFIX+TARGET];assert len(gets)==(1 if mode=='new' else 2);assert res['instances']==(1 if mode=='new' else 2);assert res['allModuleOutputEqual'] and res['result']['mutationIsolation'] and res['result']['frozen'] and all(res['result']['rejects']) and not any(res['result']['negativeClassifications'])
   assert res['result']['signedFloors']==sum(s['levels'] for s in service_specs);assert res['result']['retailFirstFloor']>0 and res['result']['clearRetailApproaches']>0
   if base is None:base=res['result']
   else:assert base==res['result']
   evidence.append({'mode':mode,'gets':len(gets),'urls':gets,'bytes':len(assets[TARGET])*len(gets),'instances':res['instances'],'sameAllSignedOutputs':True,'signedPlans':res['result']['signedFloors'],'retailFirstFloor':res['result']['retailFirstFloor'],'clearRetailApproaches':res['result']['clearRetailApproaches'],'mutationIsolation':True,'invalidFloorAndClassificationRejected':True});context.close()
  browser_version=br.version;br.close()
 print(json.dumps({'status':'Local signed service geometry Chromium fixture; not production player or whole-game timing','browser':browser_version,'entrySha':META['entrySha'],'serviceSha':META['targets'][0]['sha'],'signedManifestDigest':pin['manifestDigest'],'signedDistrictDigest':ref['digest'],'signedDistrict':ref['id'],'signedServiceSpecs':len(service_specs),'fullGeometryAndPathDigest':{k:base[k] for k in ('plansSha','pathsSha','classificationsSha')},'results':evidence},indent=2))
finally:
 server.shutdown();server.server_close();thread.join()
