import hashlib, json, os, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

# Supply the decoded retained PUBLIC /world63-assets/national/<pin> files.
# No identity, live owner request, production browser, writable service or external origin.
HERE=Path(__file__).resolve().parent
META=json.loads((HERE/'nation-data-single-load-r1069.json').read_text())
ASSETS=Path(os.environ['XILE_PUBLIC_MODULES'])
PREFIX='/world63-assets/national/'+META['base']['map']+'/'
def sha(b): return hashlib.sha256(b).hexdigest()
def require(ok,why):
    if not ok: raise AssertionError(why)
assets={n:(ASSETS/n).read_bytes() for n in META['browserFixtureHashes']}
for n,b in assets.items():require(sha(b)==META['browserFixtureHashes'][n],'retained module changed '+n)
table=META['table']['path'][1:]
require(sha(assets[table])==META['table']['sha256'] and len(assets[table])==META['table']['bytes'],'wrong national data')
control=META['control'];require(sha(assets[control['path'][1:]])==control['sha256'],'wrong grid owner')
rows=META['entries'];candidate={}
for row in rows:
    n=row['path'][1:];s=assets[n];a,b=row['old'].encode(),row['new'].encode()
    require(sha(s)==row['fromSha256'] and s.count(a)==1 and b not in s,'unexpected official consumer '+n)
    s=s.replace(a,b);candidate[n]=s
    require(sha(s)==row['toSha256'] and s.replace(b,a)==assets[n],'candidate or reverse mismatch '+n)
mode='old'; hits=[]
HTML=b'<!doctype html><html data-nation="63"><canvas width="360" height="300"></canvas><script type="module" src="fixture-entry.js"></script></html>'
ENTRY="""
import {drawAirChart} from 'PREFIXcity2d-rebuild-air-chart.js?v=w63owner3-nation296';
import {simFloor} from 'PREFIXcity2d-rebuild-air-guidance.js?v=w63owner3-nation296';
import {metre,pixelsPerKm,anchors} from 'PREFIXcity2d-grid.js?v=w63owner2-r149-pr71';
import {seats,land,roads,routes,flights} from 'PREFIXcity2d-nation-data.js?v=w63owner2-r149-pr71';
const h=async bytes=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
const digestData=()=>h(new TextEncoder().encode(JSON.stringify({seats,land,roads,routes,flights})));
try{
 const original=await digestData(),can=document.querySelector('canvas'),c=can.getContext('2d',{willReadFrequently:true}),pixels=[],floors=[];
 const airports=seats.map((seat,i)=>seat.air?i:-1).filter(i=>i>=0);
 for(const slot of [0,4,9,14,19]){
  const i=airports[slot],next=airports[(slot+1)%airports.length];
  const route=[seats[i].air,seats[next].air].map(p=>p.map(v=>v*pixelsPerKm));
  drawAirChart(c,{w:360,h:300,p:route[0],route,fromName:seats[i].id,toName:seats[next].id,focusM:22000});
  const bitmap=c.getImageData(0,0,360,300).data;
  if(new Set(bitmap).size<10)throw Error('empty map');
  pixels.push(await h(bitmap));
 }
 for(const [slot,city] of airports.entries()){
  const seat=seats[city];
  const ground=seat.air.map(v=>v*pixelsPerKm),site={city},plan={from:site,to:{city:airports[(slot+1)%airports.length]}};
  const straight=[ground[0]+metre*30,ground[1]],outside=[ground[0]+metre*3500,ground[1]+metre*120];
  const reserved=simFloor(plan,ground,straight),overland=simFloor(plan,ground,outside);
  if(!Number.isFinite(reserved)||!Number.isFinite(overland)||overland<=reserved)throw Error('invalid corridor comparison '+city);
  floors.push([reserved,overland]);
 }
 if((await digestData())!==original)throw Error('static data mutated');
 window.out={original,pixels,floors,anchors};
}catch(e){window.fail=String(e.stack||e)}
""".replace('PREFIX',PREFIX)
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        p=urlsplit(self.path).path
        if p=='/': body=HTML;typ='text/html'
        elif p=='/fixture-entry.js': body=ENTRY.encode();typ='text/javascript'
        elif p.startswith(PREFIX) and (n:=p[len(PREFIX):]) in assets:
            body=candidate[n] if n in candidate and (mode=='new' or mode=='mixed' and n==rows[0]['path'][1:]) else assets[n]
            typ='text/javascript';hits.append((self.path,len(body)))
        elif p=='/favicon.ico': self.send_response(204);self.end_headers();return
        else:self.send_error(404);return
        self.send_response(200);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(body)));self.send_header('Cache-Control','private, no-store');self.end_headers();self.wfile.write(body)
class Server(ThreadingHTTPServer):request_queue_size=128
server=Server(('127.0.0.1',0),Handler);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('XILE_CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
        base=None;proof=[]
        for mode in ('old','new','mixed'):
            ctx=b.new_context();page=ctx.new_page();hits.clear();errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('response',lambda r:errors.append(f'{r.status} {r.url}') if r.status>=400 else None)
            page.on('requestfailed',lambda r:errors.append(f'{r.failure} {r.url}'))
            page.goto('http://127.0.0.1:'+str(server.server_port));require(not errors, str(errors))
            try:page.wait_for_function('window.out||window.fail',timeout=20000)
            except Exception as exc:raise AssertionError(str(errors)+repr(hits[-5:])) from exc
            require(not errors and not page.evaluate('window.fail'),str(errors)+str(page.evaluate('window.fail')))
            result=page.evaluate('window.out');ctx.close()
            require(len(result['floors'])==20 and len(result['anchors'])==63 and len(set(result['pixels']))==5,'incomplete civilian coverage')
            if base is None:base=result
            require(base==result,'civilian map pixels, runway heights, city anchors or static table changed')
            tableGets=[(u.split('?')[-1],n) for u,n in hits if urlsplit(u).path==PREFIX+table]
            require(len(tableGets)==(1 if mode=='new' else 2),'unexpected root URL GET count '+str(tableGets))
            proof.append({'mode':mode,'tableRequests':sorted(tableGets),'decodedTableBytes':sum(n for _,n in tableGets),'airportCorridors':len(result['floors']),'cityAnchors':len(result['anchors']),'rasterSha256':result['pixels']})
        print(json.dumps({'browser':b.version,'results':proof,'scope':'isolated real Chromium cold ES modules; not QA5 or end-to-end load timing'},indent=2))
        b.close()
finally:
    server.shutdown();server.server_close();thread.join()
