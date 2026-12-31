"""Isolated actual Chromium, actual checkpoint helper + UI; no production network or credentials.
Run: python tools/verify-unsigned-cabin-browser.py [path-to-Chromium]"""
from pathlib import Path
from urllib.parse import urlsplit,unquote
import json,sys
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
full=(root/'site/city2d.js').read_text()
start=full.index('const unsignedCabin=unsignedCabinJournal(')
body=full[start:full.index('function reviewedNativeDriveBoot(scope){',start)]
origin='https://unsigned-cabin.invalid'
# The normal game world is left at its own authoritative pose; the local recovery
# functions below are taken verbatim, not independent reimplementations.
script="""import {unsignedCabinIdentity,unsignedCabinJournal,verifiedOrdinaryDrive,ordinaryDrivePending,atOrdinaryDrive} from '/site/city2d-rebuild-vehicle-resume.js';
import {fleet} from '/site/city2d-fleet.js';
const scope='a'.repeat(64),pin={manifestDigest:'b'.repeat(64)},ground={pin,point:[17,23],seq:1,scene:'street'};
const model=fleet.findIndex(r=>r[4]==='v-bean');
const initial={now:1050,visualReturnScope:scope,life:{generation:1},me:{cid:'only-a',generation:1,caravan:{city:0,model,purchased:900,insuredUntil:100000,plate:'喜A·10001'}}};
let snap=structuredClone(initial),seen=scope,offline=false,revoked=false;
const society={sessionRejected:()=>revoked,visualReturnScope:()=>offline?null:seen,tradeSnapshot:()=>offline?null:snap,canDrive:()=>true,refreshResidents:async()=>{await fetch('/own-car-read');return snap}};
const rebuilt={session:{scope,pin,saved:()=>ground}},world={at:()=>({area:'棠湖街'})};
let car=false,x=17,y=23,bodyYaw=0,mapEntryPainted=false,drivingRegistered=null,registeredParkingReady=null,reviewedDriveResumeWaiting=false;
const world63OwnerPlay=true,reviewedMapIdentityReady=()=>!revoked,tell=()=>{},queueMainFrame=()=>{};
"""+body+"""
const title=()=>unsignedBinding(scope).title.key;
globalThis.fixture={
 drive:(u,v,ang)=>{drivingRegistered=title();car=true;mapEntryPainted=true;x=u;y=v;bodyYaw=ang;rememberUnsignedCabin(true)},
 disconnect:(u,v)=>{offline=true;x=u;y=v;rememberUnsignedCabin(true);offline=false},
 preview:()=>pendingCabinBoot(seen), underlying:()=>({x,y,car}),
 switchRole:()=>{snap.me.cid='other';snap.me.generation=2;seen='c'.repeat(64);return pendingCabinBoot(seen)},
 revoke:()=>{revoked=true;return pendingCabinBoot(seen)},
 corrupt:()=>{const k='xile.unsigned-drive.view.v1:'+scope,w=localStorage.getItem(k),row=JSON.parse(localStorage.getItem(k+':'+w));row.pose={x:999999999999,y:888888888888,angle:.7};localStorage.setItem(k+':'+w,JSON.stringify(row));},
 rows:()=>unsignedCabin.read(unsignedBinding(scope))
};"""
with sync_playwright() as pl:
 browser=pl.chromium.launch(executable_path=sys.argv[1] if len(sys.argv)>1 else None,headless=True,args=['--disable-dev-shm-usage'])
 ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,service_workers='block')
 traffic=[]
 def route(r):
  u=urlsplit(r.request.url);p=unquote(u.path)
  if u.hostname!='unsigned-cabin.invalid':return r.abort()
  if r.request.method!='GET':traffic.append([r.request.method,p]);return r.fulfill(status=409,body='unexpected')
  if p=='/':return r.fulfill(content_type='text/html',body='<meta name="viewport" content="width=device-width"><script type="module" src="/fixture.js"></script>')
  if p=='/fixture.js':return r.fulfill(content_type='text/javascript',body=script)
  if p=='/own-car-read':traffic.append(['GET',p]);return r.fulfill(content_type='application/json',body='{}')
  if p.startswith('/site/'):
   f=(root/p.lstrip('/')).resolve()
   if f.is_relative_to(root/'site') and f.suffix=='.js' and f.is_file():return r.fulfill(content_type='text/javascript',body=f.read_bytes())
  return r.abort()
 ctx.route('**/*',route)
 def fresh(): 
  page=ctx.new_page();page.goto(origin);page.wait_for_function('globalThis.fixture != null');return page
 old=fresh();old.evaluate('fixture.drive(35640,76338,1.2)');old.evaluate('fixture.disconnect(35646,76340)');assert old.evaluate('fixture.rows().pose.x')==35646
 one=fresh();assert one.evaluate('fixture.preview()');d=one.get_by_role('dialog');assert d.is_visible() and '35646，76340' in d.inner_text()
 assert one.evaluate('fixture.underlying()')=={'x':17,'y':23,'car':False}
 d.get_by_role('button',name='放大/缩小').click();d.get_by_role('button',name='核对本人车辆').click();one.wait_for_function("document.querySelector('dialog')?.textContent.includes('还没有这辆车')")
 d.get_by_role('button',name='继续操作已确认的角色（保留本机记录）').click();assert not d.count();assert one.evaluate('fixture.rows().pose.x')==35646 
 assert not one.evaluate('fixture.preview()')
 # Only an actual, newly observed native drive after choosing to continue may
 # become the next local writer. A still-open old tab may not replace it.
 one.evaluate('fixture.drive(45680,76400,.6)');assert one.evaluate('fixture.rows().pose.x')==45680
 old.evaluate('fixture.drive(12,14,0)');assert old.evaluate('fixture.rows().pose.x')==45680
 two=fresh();assert two.evaluate('fixture.preview()');assert two.get_by_role('dialog').is_visible() and '45680，76400' in two.get_by_role('dialog').inner_text()
 assert not two.evaluate('fixture.switchRole()') and not two.get_by_role('dialog').count()
 three=fresh();three.evaluate('fixture.corrupt()');assert three.evaluate('fixture.preview()');assert '999999999999' in three.get_by_role('dialog').inner_text()
 assert three.evaluate('fixture.underlying()')=={'x':17,'y':23,'car':False}
 assert not three.evaluate('fixture.revoke()') and not three.get_by_role('dialog').count()
 assert traffic==[['GET','/own-car-read']],traffic
 print('PASS: isolated Chromium390x844; online + later offline driving observation kept across cold open; explicit original-role choice does not erase; changed identity/revocation removes view; simulated bad local record never mounted as authoritative coordinates; no POST.',traffic)
 browser.close()
