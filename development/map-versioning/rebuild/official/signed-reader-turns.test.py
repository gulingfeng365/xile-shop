"""Usage: python signed-reader-turns.test.py --modules <original retained JS directory> --map <signed 7-shard directory> --chromium <Chromium> [--runs 2] [--rate 1 4]
All reads are under the supplied static fixture directories; no account and no connection to a game server.
The cold-burst benchmark starts with verified immutable asset BYTES resident, but no constructed map reader/cache.
Do not use these timing numbers as a whole-game startup measurement or nationwide frame rate."""
import argparse, hashlib, json, statistics, threading
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
P = argparse.ArgumentParser()
for x in ['modules','map','chromium']: P.add_argument('--'+x, required=True, type=Path)
P.add_argument('--runs',type=int,default=2)
P.add_argument('--rate',type=int,nargs='+',default=[1,4])
a=P.parse_args()
HERE=Path(__file__).resolve().parent
meta=json.loads((HERE/'signed-reader-turns-r1069.json').read_text())
sha=lambda b:hashlib.sha256(b).hexdigest()
modules={n:(a.modules/n).read_bytes() for n in meta['retained']}
assert all(sha(b)==meta['retained'][n] for n,b in modules.items()), 'stale fixture'
assert sha((a.map/'manifest.json').read_bytes())==meta['manifest'], 'stale manifest'
ids=['YD-XL-XLC-'+i for i in ('YX','D05','SQ','DH','NW','D06')]+['YD-XL-03-D01']
files=['pin.json','manifest.json','directory.json']+['districts/'+i+'.json' for i in ids]
resources={n:(a.map/n).read_bytes() for n in files}
assert json.loads(resources['pin.json'])['revision']==meta['pin']
candidate=(HERE/'../../../../site/city2d-map-reader.js').read_text()
# The official entry currently appends this stamp to the original reader's five imports.
# Never run an unrecognized mixture, fall back to another map, or infer production equivalence.
import re
candidate=re.sub(r"(from '\./city2d-[a-z-]+\.js)'",r"\1?v=w63owner3-nation296'",candidate).encode()
assert sha(candidate)==meta['candidateSha256']
html=b'<!DOCTYPE html><html data-nation="63"><script type="module" src="/bench.js"></script></html>'
entry=r"""
import {openMapSnapshot} from '/city2d-map-reader.js';
const ids=IDS;
window.run=async function(checkOnly=false,parallel=false){
 const pin=await (await fetch('/map/pin.json')).json(), names=['manifest.json','directory.json',...ids.map(x=>'districts/'+x+'.json')];
 const inputs=new Map(await Promise.all(names.map(async n=>[n,await(await fetch('/map/'+n)).arrayBuffer()])));
 const counts=new Map();const read=async p=>{counts.set(p,(counts.get(p)||0)+1);return inputs.get(p)};
 const assert=(v,m)=>{if(!v)throw Error(m)}, rejects=async(f,regex)=>{try{await f()}catch(e){if(regex.test(String(e)))return;throw e}throw Error('expected rejection '+regex)};
 if(checkOnly){
  const set={pin,read,acceptCandidate:true,limit:12};
  const cloneCorrupt=p=>async path=>{const buf=await read(path);if(path!==p)return buf;const b=new Uint8Array(buf.slice(0));b[42]^=1;return b};
  for(const file of ['manifest.json','directory.json'])await rejects(()=>openMapSnapshot({...set,read:cloneCorrupt(file)}),/digest/);
  await rejects(()=>openMapSnapshot({...set,acceptCandidate:false}),/unapproved/);
  const view=await openMapSnapshot(set);const wrong={...pin,revision:'unrelated'};
  await rejects(()=>view.district(ids[0],wrong),/stale/);assert(view.loaded().length===0,'bad pin populated cache');
  const miss=await openMapSnapshot({...set,read:cloneCorrupt('districts/'+ids[0]+'.json')});
  await rejects(()=>miss.district(ids[0]),/digest/);assert(miss.cached(ids[0])===null,'bad digest populated cache');
  const before=counts.get('districts/'+ids[0]+'.json')||0;
  const inProgress=Promise.all([view.district(ids[0]),view.district(ids[0])]);
  assert(view.cached(ids[0])===null,'partial view published before complete');
  const [da,db]=await inProgress;
  assert(da===db&&counts.get('districts/'+ids[0]+'.json')===before+1,'duplicate reads/mixed instances');
  const all=await Promise.all(ids.map(id=>view.district(id)));
  const samples=all.map(d=>{
     const first=d.blocks().next().value, lot=first.lots[0];assert(d.locate(lot.id)===lot&&view.districtFor(lot.id)===d.district,'door lookup mismatch');
     assert(Object.isFrozen(d)&&Object.isFrozen(first)&&Object.isFrozen(lot.spec)&&Object.isFrozen(lot.point),'unsealed');
     return {district:d.district,door:lot.id,point:lot.point,buckets:d.info().buckets,legacy:d.info().legacy};
  });
  let frozen=0;const stack=[view.manifest];while(stack.length){const x=stack.pop();if(x===null||typeof x!=='object')continue;assert(Object.isFrozen(x),'manifest not completely frozen');frozen++;for(const k of Object.keys(x))stack.push(x[k])}
  assert(view.loaded().length===7&&frozen>50000,'invalid sample');
  return {frozen,samples};
 }
 const long=[];const obs=new PerformanceObserver(list=>long.push(...list.getEntries().map(e=>e.duration)));obs.observe({entryTypes:['longtask']});
 let done=false,frames=0;function frame(){if(!done){frames++;requestAnimationFrame(frame)}}requestAnimationFrame(frame);
 const start=performance.now(),view=await openMapSnapshot({pin,read,limit:12,acceptCandidate:true});
 const one=async id=>{if((await view.district(id)).district!==id)throw Error('incorrect map')};
 if(parallel)await Promise.all(ids.map(one));else for(const id of ids)await one(id);
 const wall=Math.round(performance.now()-start);done=true;
 await new Promise(resolve=>setTimeout(resolve,100));long.push(...obs.takeRecords().map(e=>e.duration));obs.disconnect();
 return {wall,frames,long,peak:Math.max(0,...long)};
};window.ready=true;
""".replace('IDS',json.dumps(ids))
class Handler(BaseHTTPRequestHandler):
 def log_message(self,*args): pass
 def do_GET(self):
  p=urlsplit(self.path).path
  if p=='/': b=html;typ='text/html'
  elif p=='/bench.js':b=entry.encode();typ='text/javascript'
  elif p.startswith('/map/') and p[5:] in resources:b=resources[p[5:]];typ='application/json'
  elif p[1:] in modules:b=candidate if p=='/city2d-map-reader.js' and mode=='new' else modules[p[1:]];typ='text/javascript'
  else:self.send_error(404);return
  self.send_response(200);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(b)));self.end_headers();self.wfile.write(b)
class S(ThreadingHTTPServer):request_queue_size=128
srv=S(('127.0.0.1',0),Handler);thread=threading.Thread(target=srv.serve_forever,daemon=True);thread.start()
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=str(a.chromium),args=['--no-sandbox','--disable-dev-shm-usage'])
  def run(rate,mode_name,js):
   global mode
   mode=mode_name; c=browser.new_context()
   try:
    page=c.new_page();sess=c.new_cdp_session(page);sess.send('Emulation.setCPUThrottlingRate',{'rate':rate})
    page.goto('http://127.0.0.1:'+str(srv.server_port));page.wait_for_function('window.ready');return page.evaluate(js)
   finally:c.close()
  old=run(1,'old','run(true)');new=run(1,'new','run(true)');assert old==new,'different signed result'
  print(json.dumps({'browser':browser.version,'signedOutput':new},ensure_ascii=False),flush=True)
  for rate in a.rate:
   for parallel in [False,True]:
    rows=[]
    for i in range(a.runs):
     for mode in (['old','new'] if i%2==0 else ['new','old']):
      row=run(rate,mode,'run(false,'+str(parallel).lower()+')'); rows.append((mode,row))
      print(json.dumps({'rate':rate,'parallel':parallel,'variant':mode,**row}),flush=True)
    for mode in ['old','new']:
     subset=[x for k,x in rows if k==mode]
     print(json.dumps({'rate':rate,'parallel':parallel,'variant':mode,'median':{k:statistics.median(x[k] for x in subset) for k in ['wall','peak','frames']}}),flush=True)
  browser.close()
finally:srv.shutdown();srv.server_close();thread.join()
