import json, hashlib, pathlib, threading, urllib.parse, os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent
PROOF=json.loads((ROOT/'public-map-contract-module-urls-r1016.json').read_text())
META=PROOF['originalTargetMeta']
SOURCE=pathlib.Path(os.environ.get('XILE_MAP_CONTRACT_SOURCE_ROOT',ROOT.parents[3]))/'site'
PREFIX=META['prefix']; CANON='?v=w63owner3-nation296'; TARGET='city2d-map-contract.js'
MAP=pathlib.Path(os.environ['XILE_MAP_CONTRACT_FIXTURE'])
CHROMIUM=os.environ['XILE_MAP_CONTRACT_CHROMIUM']
pin=json.loads((MAP/'pin.json').read_text()); manifest_bytes=(MAP/'manifest.json').read_bytes(); assert hashlib.sha256(manifest_bytes).hexdigest()==pin['manifestDigest']
manifest=json.loads(manifest_bytes);ref=manifest['districts'][0];district_bytes=(MAP/'districts'/f'{ref["id"]}.json').read_bytes();assert hashlib.sha256(district_bytes).hexdigest()==ref['digest'] and len(district_bytes)==ref['bytes'];district=json.loads(district_bytes)
FIXTURE={'pin':pin,'specs':district['specs'],'places':[p['id'] for p in district['places']], 'route':district['footways']['bridges'][0]['channel']}
# Original caller import clauses (not synthetic module implementations). The
# fixture entry imports the same exported function(s), and compares namespaces
# to prove Browser module registry identity for the exact resource URL.
parents=[p for p in META['targets'] if p['path'] not in ['/'+TARGET,'/city2d-rebuild-block.js']]
assert len(parents)==5 and all(len(p['lines'])==1 for p in parents)
ASSETS={p:(SOURCE/p).read_bytes() for p in [TARGET,'city2d-rebuild-block.js','city2d-grid.js','city2d-nation-data.js']}
# Recreate the original packed module references from the exact public Git source.
for p in META['targets'][:2]:
 key=p['path'][1:];s=ASSETS[key].decode()
 for line in p['lines']:
  raw=line.replace(CANON,'');assert s.count(raw)==1;s=s.replace(raw,line)
 ASSETS[key]=s.encode();assert hashlib.sha256(ASSETS[key]).hexdigest()==p['sha']
# The four original import parents are the only source modifications. Verify every
# changed import before generating the original / current / mixed browser cases.
for p in parents:
 line=p['lines'][0]
 if CANON not in line:
  candidate=line.replace('./'+TARGET,'./'+TARGET+CANON)
  source=(SOURCE/p['path'][1:]).read_text();assert source.count(candidate)==1 and line not in source
for path,expected in [('city2d-grid.js','cddbf6363768f7f649f90759a3458a46eca63b5e'),('city2d-nation-data.js','c8292050da844932c2e6f6f5bbfe2bc1872494f2')]:
 b=ASSETS[path]; assert hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()==expected
MODE='old'; requests=[]
class Handler(BaseHTTPRequestHandler):
 def log_message(self,*args): pass
 def do_GET(self):
  u=urllib.parse.urlsplit(self.path);path=u.path
  requests.append(self.path)
  if path=='/':
   content=(f'<!doctype html><html data-nation="63"><script type="module" src="{PREFIX}fixture-entry.js"></script></html>').encode();ctype='text/html'
  elif path.startswith(PREFIX):
   name=path[len(PREFIX):];ctype='text/javascript; charset=utf-8'
   if name in ASSETS: content=ASSETS[name]
   elif name=='fixture-entry.js':
    clauses='\n'.join(f'import * as p{i} from "./caller-{i}.js";' for i in range(len(parents)))
    content=(clauses+f'\nconst fixture={json.dumps(FIXTURE,ensure_ascii=False)};\n'+'''
      const callers=[p0,p1,p2,p3,p4], contracts=callers.map(x=>x.contract);
      const checked=contracts.map(c=>{
       const p=fixture.pin, stale={...p,manifestDigest:'0'.repeat(64)};
       const rejects=[];for(const test of [()=>c.requirePin({...p,unitsPerMetre:1}),()=>c.expectRevision(p,stale),()=>c.mapKey('not-a-kind','bad'),()=>c.requireId(' bad')]){try{test();rejects.push(false)}catch{rejects.push(true)}}
       const specs=fixture.specs.map(s=>c.verifySpec(s).grossM2);
       return {pin:c.requirePin(p),valid:c.sameRevision(p,{...p}),stale:c.sameRevision(p,stale),rejects,specs,route:c.routeMetres(fixture.route),places:fixture.places.map(c.buildingPrefix),kinds:[...c.mapKinds],frozen:Object.isFrozen(c.mapFormat)&&Object.isFrozen(c.mapKinds)};
      });
      window.result={instanceCount:new Set(contracts).size,callersEquivalent:checked.every(v=>JSON.stringify(v)===JSON.stringify(checked[0])),result:checked[0]};
    ''').encode()
   elif name.startswith('caller-') and name.endswith('.js'):
    i=int(name[7:-3]);original=parents[i]['lines'][0];q=CANON if CANON in original or MODE=='new' or MODE=='mixed' and i%2==0 else ''
    line=original.replace("./"+TARGET,"./"+TARGET+CANON) if CANON not in original and q else original
    content=(line+f'\nimport * as contract from "./{TARGET}{q}"; export {{contract}};\n').encode()
   else:self.send_error(404);return
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',ctype);self.send_header('Content-Length',str(len(content)));self.send_header('Cache-Control','private, no-store');self.send_header('Vary','Cookie');self.send_header('X-Content-Type-Options','nosniff');self.end_headers();self.wfile.write(content)
server=ThreadingHTTPServer(('127.0.0.1',0),Handler);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();origin=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as playwright:
  br=playwright.chromium.launch(executable_path=CHROMIUM,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  base=None; evidence=[]
  for mode in ['old','new','mixed']:
   MODE=mode;requests.clear();context=br.new_context();page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(origin,wait_until='load');page.wait_for_function('window.result');res=page.evaluate('window.result'); assert not errors,errors
   contract_requests=[r for r in requests if urllib.parse.urlsplit(r).path==PREFIX+TARGET];assert len(contract_requests)==(1 if mode=='new' else 2);assert res['instanceCount']==(1 if mode=='new' else 2);assert res['callersEquivalent'] and res['result']['frozen'] and all(res['result']['rejects']) and res['result']['valid'] and not res['result']['stale']
   if base is None:base=res['result']
   else:assert base==res['result']
   evidence.append({'mode':mode,'contractGetCount':len(contract_requests),'contractRequests':contract_requests,'decodedContractBytes':len(ASSETS[TARGET])*len(contract_requests),'moduleInstances':res['instanceCount'],'signedSpecs':len(res['result']['specs']),'signedPlaces':len(res['result']['places']),'allExactSignedOutputs':True,'invalidPinAndTypeRejected':all(res['result']['rejects'])});context.close()
  br.close()
 print(json.dumps({'status':'isolated browser fixture; not game-wide or production speed measurement','browser':'Chromium','sourceEntrySha':META['base'],'samePublicContractSha':META['targets'][0]['sha'],'signedManifestDigest':pin['manifestDigest'],'signedDistrictDigest':ref['digest'],'districtId':ref['id'],'results':evidence},ensure_ascii=False,indent=2))
finally:
 server.shutdown();server.server_close();thread.join()
