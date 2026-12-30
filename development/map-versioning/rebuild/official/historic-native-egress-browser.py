import argparse,json,sys
from pathlib import Path
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
args=argparse.ArgumentParser();args.add_argument('--source',required=True);args.add_argument('--chromium',required=True);args.add_argument('--site')
o=args.parse_args();ROOT=Path(o.source).resolve();SITE=Path(o.site).resolve() if o.site else ROOT/'site';MAP=ROOT/'development/map-versioning/rebuild/rail-map';pin=json.loads((MAP/'pin.json').read_text());base='/world63-map/'+pin['revision']+'/'
def ipc(x):
 print(json.dumps(x),flush=True)
 return json.loads(sys.stdin.readline())
source=(SITE/'city2d.js').read_text()
start=source.index('function steer(a,b,manual=false){')
end=source.index('// A planned outdoor segment',start)
steer=source[start:end]
assert 'world?.historicExit?.([x,y],[u,v])===true' in steer
html="""<!doctype html><html data-nation="63"><meta name="viewport" content="width=device-width,initial-scale=1">
<div id="status"></div><button id="forward">向原门</button><button id="back">向墙</button><button id="save">保存</button><canvas id="screen"></canvas><script type="module">
import {openRebuildSession} from '/site/city2d-rebuild-session.js';
import {createRebuildWorld,historicNativeWorldPreflightAuthority} from '/site/city2d-rebuild-world.js';
import {expand} from '/site/city2d-roam.js';import {region,simulate} from '/site/city2d-region.js';
import {blocker} from '/site/city2d-geometry.js';
try{
 const pin=await(await fetch('/pin.json')).json();
 const s=await openRebuildSession({pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest});
 // The real production session remains default-closed. Explicitly mount
 // a second isolated physical-evidence world for the same original actor.
 const layer=createRebuildWorld(s.map,{historicNativePreflight:historicNativeWorldPreflightAuthority});
 const world=layer.install(expand(region(simulate(0)),0,()=>{}),()=>{});
 await layer.ensure(...s.street());
 let [x,y]=s.street(),dir=0;const angle=()=>0,rotate=(a,b)=>[a,b],canvas=document.getElementById('screen');
 const rebuilt={session:s},world63OwnerPlay=true,world63ScopedPlay=true,indoor=()=>false,inDetention=()=>false,
 car=false,cycleRide=false,cab=false,passage=false,bridgeRide=false,trainRide=false,silverRide=false,streetTramRide=false,coastRide=false,
 coastService=false,roadBodies=[],nearCoastFerry=()=>false,currentWetVehicle=()=>null,pedestrianVehicleBlocked=()=>false;
 const walkable=(u,v)=>!blocker('street',u,v,world,true);
 """+steer+"""
 document.getElementById('forward').onclick=()=>steer(0,4,true);
 document.getElementById('back').onclick=()=>steer(0,-4,true);
 document.getElementById('save').onclick=()=>s.flush();
 globalThis.fixture={s,visible:()=>[x,y],step:(a,b,manual=true)=>steer(a,b,manual),flush:()=>s.flush(),door:()=>layer.door('road-989373584')};
 document.getElementById('status').textContent='ready';
}catch(e){document.getElementById('status').textContent=String(e)} </script>"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=o.chromium,args=['--no-sandbox','--disable-dev-shm-usage'],headless=True)
 c=b.new_context(viewport={'width':412,'height':915},is_mobile=True,has_touch=True,service_workers='block')
 posts=[]
 def deliver(r):
  u=urlsplit(r.request.url);path=unquote(u.path)
  if u.hostname!='historic-native-review.invalid':return r.abort()
  if path=='/':return r.fulfill(status=200,content_type='text/html',body=html)
  if path=='/pin.json':return r.fulfill(status=200,content_type='application/json',body=json.dumps(pin))
  if path==base+'scene/pose':
   body=r.request.post_data_json if r.request.method=='POST' else None
   if body is not None:posts.append([body['action'],body['seq'],body.get('points')])
   res=ipc({'op':'pose','body':body,'life':r.request.headers.get('x-map-local-life')});return r.fulfill(status=res['status'],content_type='application/json',body=json.dumps(res['body']))
  if path.startswith('/site/'):
   q=(SITE/path[len('/site/'):]).resolve()
   if q.is_relative_to(SITE) and q.suffix in ['.js','.mjs'] and q.is_file():return r.fulfill(status=200,content_type='text/javascript',body=q.read_bytes())
  if path.count('/')==1 and path.endswith(('.js','.mjs')):
   q=(SITE/path[1:]).resolve()
   if q.is_relative_to(SITE) and q.is_file():return r.fulfill(status=200,content_type='text/javascript',body=q.read_bytes())
  if path.startswith(base):
   q=(MAP/path[len(base):]).resolve()
   if q.is_relative_to(MAP) and q.suffix=='.json' and q.is_file():return r.fulfill(status=200,content_type='application/json',body=q.read_bytes())
  return r.abort()
 c.route('**/*',deliver)
 def open_page():
  pg=c.new_page();pg.on('pageerror',lambda e:print('browser module error: '+str(e),file=sys.stderr));pg.on('requestfailed',lambda r:print('browser request failed: '+r.url,file=sys.stderr));pg.goto('https://historic-native-review.invalid/');pg.wait_for_function("document.getElementById('status')?.textContent.length>0",timeout=30000)
  assert pg.locator('#status').inner_text()=='ready',pg.locator('#status').inner_text()
  return pg
 def pose(pg):return pg.evaluate('()=>({seq:fixture.s.saved().seq,p:fixture.s.street(),visible:fixture.visible(),fault:fixture.s.fault()})')
 one=open_page();initial=pose(one);assert initial['p']==[8274124,8549272],initial
 assert one.evaluate('fixture.door()') is None
 one.locator('#back').tap();assert pose(one)==initial
 for n in range(8):one.locator('#forward').tap()
 assert one.evaluate('fixture.flush()') is True
 mid=pose(one);assert mid['p']==[8274124,8549304] and mid['seq']==initial['seq']+1,mid
 one.close();two=open_page();assert pose(two)==mid,(pose(two),mid)
 for n in range(21):two.locator('#forward').tap()
 assert two.evaluate('fixture.flush()') is True
 landed=pose(two);assert landed['p']==[8274124,8549388] and landed['seq']==mid['seq']+1,landed
 # Existing ordinary collision still refuses movement inside from outside.
 two.evaluate('fixture.step(0,-40,true)');assert pose(two)==landed
 two.close();three=open_page();assert pose(three)==landed;assert three.evaluate('fixture.door()') is None
 assert len(posts)==2 and all(x[0]=='move' for x in posts),posts
 print(json.dumps({'op':'result','result':{'browser':b.version,'initial':initial,'middle':mid,'door':landed,'cold':pose(three),'posts':len(posts)}}),flush=True);b.close()
