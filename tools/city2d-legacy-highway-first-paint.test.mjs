import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {existingWorld63} from '../development/society/world63-boundary.mjs';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';
import {activeDepotTitle} from '../site/city2d-depot-title.js';
import {expressLinks,motorway as serverMotorway,verifiedRoadMouth} from '../site/city2d-highway.js';
import {seats} from '../site/city2d-nation-data.js';
import {models} from '../site/city2d-vehicles.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {driveSurface,clearDriveHull} from '../site/city2d-drive-ground.js';
assert.equal(process.env.CITY_NATIONAL,'1','use original national geometry');
assert.ok(process.env.XILE_LEGACY_HIGHWAY_BOOT_PUBLIC_ROOT,'require captured actual old public native assets');
const root=resolve(process.env.XILE_LEGACY_HIGHWAY_BOOT_PUBLIC_ROOT),publicRoot=resolve(root,'site');
const manifest=JSON.parse(readFileSync(new URL('../development/world63-legacy-highway-first-paint-packed-patch.json',import.meta.url),'utf8'));
const sig=b=>createHash('sha256').update(b).digest('hex');
for(const [p,h]of Object.entries(manifest.originalOwnerSourceBlobs)){
 const bytes=readFileSync(new URL('../'+p,import.meta.url)),blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 assert.equal(blob,h,'exact unchanged original owner '+p);
}
for(const [p,h]of Object.entries(manifest.publicLegacyDependencies))assert.equal(sig(readFileSync(resolve(root,p))),h,'actual independent legacy public source '+p);
assert.ok(!readFileSync(new URL('../development/society/highway-authority.mjs',import.meta.url),'utf8').includes('verifiedHighwayEnd'),'no unapproved new private terminal proof');
function patch(before,pairs){
 let s=before;for(const [a,b]of pairs){assert.equal(s.split(a).length,2);s=s.replace(a,()=>b);}
 let reverse=s;for(const [a,b]of [...pairs].reverse()){assert.equal(reverse.split(b).length,2);reverse=reverse.replace(b,()=>a);}
 assert.equal(reverse,before);return s;
}
const alt=manifest.predecessorAlternate,variant=manifest.variants[0],captured=readFileSync(resolve(publicRoot,'city2d.js'),'utf8');
let preHost,before;
if(sig(captured)===alt.before){preHost=captured;before=patch(preHost,alt.predecessor2085);}
else{assert.equal(sig(captured),variant.before);before=captured;preHost=patch(before,alt.predecessor2085.map(([a,b])=>[b,a]).reverse());}
assert.equal(sig(preHost),alt.before);assert.equal(sig(before),variant.before);
const preCandidate=patch(preHost,manifest.legacyHost),after=patch(before,manifest.legacyHost);
assert.equal(sig(preCandidate),alt.after);assert.equal(sig(after),variant.after);
assert.equal(patch(preCandidate,alt.predecessor2085),after,'the two independent source patches commute exactly in both orders');

const link=async(s,name)=>import('data:text/javascript;base64,'+Buffer.from(s.replace(/from '(\.\/[^']+)'/g,(_m,p)=>"from '"+new URL(p,pathToFileURL(resolve(publicRoot,name))).href+"'")).toString('base64'));
const {motorway}=await link(readFileSync(resolve(publicRoot,'city2d-highway.js'),'utf8'),'city2d-highway.js');
const {visualReturnMemory,streetReentryStatus,preferLocalPose,originPose}=await link(readFileSync(resolve(publicRoot,'city2d-visual-return.js'),'utf8'),'city2d-visual-return.js');
const {neighborhood}=await link(readFileSync(resolve(publicRoot,'city2d-online.js'),'utf8'),'city2d-online.js');
const {coreX,coreY}=await import(pathToFileURL(resolve(publicRoot,'city2d-grid.js')).href);
const {blocker:oldBlocker}=await import(pathToFileURL(resolve(publicRoot,'city2d-geometry.js')).href);
const {region:oldRegion,simulate:oldSimulate}=await import(pathToFileURL(resolve(publicRoot,'city2d-region.js')).href);
const {expand:oldExpand}=await import(pathToFileURL(resolve(publicRoot,'city2d-roam.js')).href);
const oldWorld=oldExpand(oldRegion(oldSimulate(0)),0,()=>{}),serverWorld=expand(region(simulate(0)),0,()=>{});
const safeFoot=(x,y)=>!!oldWorld.at(x,y)&&!oldBlocker('street',x,y,oldWorld,true);
const oldPos=(()=>{for(let d=24;d<480;d+=12)for(const [a,b]of [[1,0],[-1,0],[0,1],[0,-1]]){const q=[coreX+160+a*d,coreY+200+b*d];if(safeFoot(...q))return q;}throw Error('actual old native stale walkable position unavailable')})();

async function fixture(t){
 t.mock.timers.enable({apis:['Date'],now:1700000000000});
 const env=sandbox(':memory:'),db=env.db,{id}=await guest(db,2);t.after(()=>db.close());
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:50,paused:false});
 await processWorld(env,id,{type:'introduce',resident:0,request:'intro-fixture'});
 const p=JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(id).body);
 p.cid='isolated-current-legacy-highway-role';p.generation=1;
 p.caravan={city:0,model:0,plate:'喜·00001',purchased:3600000,insuredUntil:3600000+365*86400000};
 db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(p),id);
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','national-initial-world.formal.v2','initial-national-world',0,2,10000);
 db.exec(readFileSync(new URL('../development/map-versioning/rebuild/official/journeys.sql',import.meta.url),'utf8'));
 db.exec('CREATE TABLE IF NOT EXISTS world63_formal_motion_heads(epoch_id TEXT,epoch_at INTEGER,cid TEXT,generation INTEGER,subject_kind TEXT,x REAL,y REAL,real_ms INTEGER)');
 env[existingWorld63]=true;env.WORLD63_HIGHWAY_TOLL='authorized-v1';
 const scope=await world63VisualReturnScope(env.XILE_DB,id,p);assert.match(scope,/^[a-f0-9]{64}$/);
 const road=expressLinks()[0],route=serverMotorway(...seats[road.from].center.map(n=>n*24000),road.to,{surveyOnly:true,expressId:road.id});
 const canEnter=p=>driveSurface(serverWorld.at(p.x,p.y),p.x,p.y)==='paved'&&clearDriveHull(serverWorld,models.sedan,p.x,p.y,p.heading);
 const mouth=verifiedRoadMouth(route,{x:0,y:0,heading:0},()=>true,{canEnter});assert.ok(mouth.target);
 const title=activeDepotTitle({me:p,now:3600000},()=>true);let serial=0;
 function pose(at,side=route.side){const point=route.point(at,side);
  db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(id,'road-alias','street',Math.round(point.x),Math.round(point.y),1,Date.now());
  db.prepare('INSERT OR REPLACE INTO society_outfits VALUES(?,?)').run(id,JSON.stringify({angle:point.heading}));
 }
 const raw=(op,more)=>processWorld(env,id,{type:'highwayJourney',op,vehicle:title.key,request:'legacy-boot-'+(++serial),...more});
 pose(mouth.at);const begin=await raw('begin',{to:road.to,expressId:road.id,at:mouth.at}),j=begin.me.highwayJourney;assert.equal(j.scope,scope);
 const gate=route.gates[0];let at=j.at;
 while(at<gate.at){t.mock.timers.tick(8000);at=Math.min(at+6000,gate.at);pose(at);await raw('checkpoint',{journey:j.id,at,side:j.side})}
 t.mock.timers.tick(1000);pose(at);await raw('checkpoint',{journey:j.id,at,side:j.side});
 db.prepare('UPDATE bank_accounts SET deposit=2 WHERE user_id=?').run(id);
 t.mock.timers.tick(1000);pose(at);await raw('toll',{journey:j.id,at,side:j.side,gate:gate.id,method:'人工'});
 t.mock.timers.tick(1000);at+=100;pose(at);await raw('checkpoint',{journey:j.id,at,side:j.side});
 const snapshot={...await processWorld(env,id),visualReturnScope:scope};assert.equal(snapshot.me.highwayJourney.at,at);assert.deepEqual(snapshot.me.highwayJourney.paid,[gate.id]);
 const actual=route.point(at,j.side),legacyRoute=motorway(j.x,j.y,j.to,{surveyOnly:true,expressId:j.expressId||undefined});
 assert.deepEqual(legacyRoute.point(at,j.side),actual);assert.ok(Math.hypot(oldPos[0]-actual.x,oldPos[1]-actual.y)>100);
 const count=()=>db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND json_extract(command,'$.type')='highwayJourney'").get(id).n;
 return {env,id,scope,title,snapshot,route,gate,actual,raw,pose,count};
}
function pureStorage(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};}
function harness(source,f,{snapshot=f.snapshot,scope=f.scope,allowed=true,wait=false,other=false,modal=false,farm=false}={}){
 let mapEntryPainted=false,car=false,roadTrip=null,roadPosting=false,drivingRegistered=null,throttle=0,bodyYaw=0,heading=0;
 let [x,y]=oldPos,visualScope=null,ruralResumeWaiting=false,lastSafeStreet=null,ruralViewKey='',ruralRestoreCandidate=null,lastPaint='',visualChanged=false;
 const world63OwnerPlay=true,world=oldWorld,canvas={dataset:{},parentElement:{removeAttribute(){}}},garage={},drivingDashboard={driving(){}},paintFor=()=>0;
 const calls=[],els=new Map(),$=k=>{if(!els.has(k))els.set(k,{setAttribute(){}});return els.get(k)};
 const indoor=()=>false,inDetention=()=>false,cab=null,cycleRide=null,passage=null,silverRide=other?{}:null,streetTramRide=null,coastRide=null,bridgeRide=null,trainRide=null;
 const document=globalThis.document,localStorage=pureStorage(),sessionStorage=pureStorage();const readBoardedRide=()=>null,railVisualArrival=()=>null,transportLines=[];
 localStorage.setItem('xile.world63.visual-return.v1:'+scope,JSON.stringify({version:2,mode:'national-63',scene:'street',x:oldPos[0],y:oldPos[1],at:Date.now()-20}));
 const visualReturn=visualReturnMemory({storage:()=>localStorage,walkable:safeFoot});
 const ruralTerrain=wait?{setScope(){}}:null,ruralRegionReady=(u,v)=>{calls.push(['geometry',u,v]);return !wait};
 let current=snapshot;
 const society={tradeSnapshot:()=>current,visualReturnScope:()=>scope,sessionRejected:()=>false,live:()=>true,
  compete:async c=>{calls.push(['checkpoint',c.at,c.side]);const r=await f.raw(c.op,{journey:c.journey,at:c.at,side:c.side});current={...r,visualReturnScope:f.scope};return current},
  refreshResidents:async()=>current};
 const registeredTitle=()=>allowed?activeDepotTitle(current,()=>true):null;
 const motionModalActive=()=>modal,farmPresenceSite=()=>farm;
 const tell=m=>calls.push(m),clearInput=()=>{},refreshToll=()=>{},leaveRoad=()=>{throw Error('not a terminal')},destinations=()=>{},refresh=()=>{};
 const activateHighway=route=>{roadTrip=route;calls.push(['mount',x,y,route.gates.filter(g=>g.paid).map(g=>g.id)])};
 const inCustody=()=>false;
 const s=source,stable=s.slice(s.indexOf('function stableStreetView('),s.indexOf('// Public district venues')),
 boot=s.slice(s.indexOf('function resumeStreetView(){'),s.indexOf('// Capture the latest physics position'));
 const restore=s.slice(s.includes('function verifiedLegacyActiveHighway(')?s.indexOf('function verifiedLegacyActiveHighway('):s.indexOf('function restoreHighwayJourney('),s.indexOf('function leaveRoad(){'));
 const sync=s.slice(s.indexOf('function highwayCommandClaim('),s.indexOf('function activateHighway('));
 const apply=s.slice(s.indexOf('function applySavedPose('),s.indexOf('const coordStreet='));
 const revealStart=s.indexOf('function revealStreetView(){'),revealEnd=s.indexOf('restoreHighwayJourney();',revealStart)+'restoreHighwayJourney();'.length;
 const reveal=s.slice(revealStart,revealEnd)+'\n}';
 const onlineStart=s.indexOf('const online=neighborhood'),enableStart=s.indexOf('}),()=>!motionModalActive()',onlineStart),enableEnd=s.indexOf(',invitation=>{',enableStart),cropStart=s.indexOf('},sample=>',enableEnd),cropEnd=s.indexOf(',()=>society?.visualReturnScope());',cropStart);
 assert.ok(enableStart>0&&enableEnd>enableStart&&cropStart>enableEnd&&cropEnd>cropStart);
 const enabled=s.slice(enableStart+3,enableEnd),crop=s.slice(cropStart+2,cropEnd);
 let online;
 const api=eval(stable+'\n'+boot+'\n'+restore+'\n'+sync+'\n'+apply+'\n'+reveal+';({boot:resumeStreetView,recover:restoreHighwayJourney,reveal:revealStreetView,enabled:('+enabled+'),crop:('+crop+')})');
 online=neighborhood(()=>({room:'street',x:Math.round(x),y:Math.round(y),vehicle:car,driving:car&&!roadTrip}),api.enabled,()=>{},()=>{},api.crop,()=>scope);
 return {...api,online,calls,unblock:()=>wait=false,camera:()=>({x,y,car,roadTrip,roadPosting,wait:ruralResumeWaiting,mapEntryPainted}),settle:async()=>{for(let k=0;k<100&&roadPosting;k++)await new Promise(r=>setTimeout(r,10));}};
}
function browserEnv(t){
 const previous={document:globalThis.document,addEventListener:globalThis.addEventListener};globalThis.document={hidden:false,addEventListener(){},getElementById(){return null},body:{hasAttribute(){return false},removeAttribute(){}}};globalThis.addEventListener=()=>{};
 t.after(()=>{if(previous.document===undefined)delete globalThis.document;else globalThis.document=previous.document;if(previous.addEventListener===undefined)delete globalThis.addEventListener;else globalThis.addEventListener=previous.addEventListener;});
 t.mock.method(globalThis,'setInterval',()=>0);const packets=[];let tag='unset';
 t.mock.method(globalThis,'fetch',async(url,opts={})=>{assert.equal(url,'/api/world/world63/society/presence');const payload=JSON.parse(opts.body);packets.push({tag,...payload});return Response.json({alias:'isolated-actor',nearby:[],paused:false})});
 return {packets,tag:v=>tag=v};
}
test('actual old first frame and presence leak contrasted with restored current paid highway owner',async t=>{
 const f=await fixture(t),b=browserEnv(t),start=f.count();
 assert.match(before,/draw\(t\);lastPaint=paint;lastTick[^\n]*\n   revealStreetView\(\);/);
 const old=harness(before,f);b.tag('old');
 assert.equal(old.enabled(),true);await old.online.refresh();
 assert.equal(old.boot(),true);assert.equal(old.camera().car,false);assert.deepEqual([old.camera().x,old.camera().y],oldPos);
 assert.equal(old.recover(),undefined,'old recover waits for painted state');
 assert.ok(b.packets.some(p=>p.tag==='old'&&!p.vehicle&&p.x===Math.round(oldPos[0])&&p.y===Math.round(oldPos[1])));
 const h=harness(after,f,{wait:true});b.tag('new');assert.equal(h.enabled(),false);await h.online.refresh();
 assert.equal(h.boot(),false);assert.ok(h.camera().wait&&!h.camera().car);
 assert.ok(h.calls.some(q=>Array.isArray(q)&&q[0]==='geometry'&&q[1]===f.actual.x&&q[2]===f.actual.y));assert.ok(!h.calls.some(q=>Array.isArray(q)&&q[0]==='geometry'&&q[1]===oldPos[0]&&q[2]===oldPos[1]));
 assert.equal(b.packets.filter(p=>p.tag==='new').length,0);
 h.unblock();assert.equal(h.boot(),true);assert.equal(h.camera().car,true);assert.deepEqual([h.camera().x,h.camera().y],[f.actual.x,f.actual.y]);
 assert.equal(h.camera().mapEntryPainted,false);assert.equal(h.enabled(),true);
 assert.equal(h.boot(),true);assert.deepEqual([h.camera().x,h.camera().y],[f.actual.x,f.actual.y]);
 await h.online.refresh();h.reveal();assert.equal(h.camera().mapEntryPainted,true);await h.settle();
 const packets=b.packets.filter(p=>p.tag==='new');assert.equal(packets.length,1);assert.ok(packets[0].vehicle&&packets[0].x===Math.round(f.actual.x)&&packets[0].y===Math.round(f.actual.y));
 assert.equal(h.calls.filter(q=>Array.isArray(q)&&q[0]==='checkpoint').length,1);
 assert.equal(f.count(),start+1);assert.equal(f.env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND delta=-2").get(f.id).n,1);
 t.diagnostic(JSON.stringify({old:oldPos,actual:[f.actual.x,f.actual.y],packets,call:h.calls.filter(Array.isArray)}));
});
test('wrong original scope, active other movement, missing title or paid history cannot trigger stale old presence or mount; ordinary no-route unchanged',async t=>{
 const f=await fixture(t),b=browserEnv(t),j=f.snapshot.me.highwayJourney;
 for(const opts of [{scope:'f'.repeat(64)},{allowed:false},{other:true},{snapshot:{...f.snapshot,me:{...f.snapshot.me,generation:undefined}}},{snapshot:{...f.snapshot,me:{...f.snapshot.me,railJourney:{id:'other'}}}},{snapshot:{...f.snapshot,me:{...f.snapshot.me,highwayJourney:{...j,paid:[]}}}}]){
  const h=harness(after,f,opts);b.tag('invalid');assert.equal(h.boot(),false);assert.equal(h.camera().car,false);assert.equal(h.enabled(),false);await h.online.refresh();assert.ok(!h.calls.some(c=>Array.isArray(c)&&c[0]==='checkpoint'));
 }
 assert.equal(b.packets.filter(p=>p.tag==='invalid').length,0);
 const snapshot={...f.snapshot,me:{...f.snapshot.me,highwayJourney:null}};
 for(const [tag,s]of [['ordinary-old',before],['ordinary-new',after]]){const h=harness(s,f,{snapshot});b.tag(tag);assert.equal(h.boot(),true);assert.deepEqual([h.camera().x,h.camera().y],oldPos);await h.online.refresh();}
 const a=b.packets.find(p=>p.tag==='ordinary-old'),n=b.packets.find(p=>p.tag==='ordinary-new');assert.ok(a&&n);assert.deepEqual({...a,tag:'same'},{...n,tag:'same'});
});
test('existing older farm observation exception cannot bypass authentic current road hold before first paint',async t=>{
 const f=await fixture(t),b=browserEnv(t),snapshot={...f.snapshot,farmTrial:{id:'isolated-stale-farm-observe'}};
 const old=harness(before,f,{snapshot,modal:true,farm:true});b.tag('oldfarm');assert.equal(old.enabled(),false);assert.equal(old.crop({}),true);await old.online.refresh();
 const h=harness(after,f,{snapshot,modal:true,farm:true});b.tag('newfarm');assert.equal(h.enabled(),false);assert.equal(h.crop({}),false);await h.online.refresh();
 assert.equal(b.packets.filter(p=>p.tag==='oldfarm').length,1);assert.equal(b.packets.filter(p=>p.tag==='newfarm').length,0);
 assert.match(after,/if\(state==='ready'&&!changed&&!roadTrip\?\.official\)restorePersistedBusRide\(\)/);
});

test('all original existing express links share exact legacy and current authority geometry',()=>{
 const links=expressLinks();assert.equal(links.length,22);
 for(const e of links){
  const [x,y]=seats[e.from].center.map(n=>n*24000),a=serverMotorway(x,y,e.to,{surveyOnly:true,expressId:e.id}),b=motorway(x,y,e.to,{surveyOnly:true,expressId:e.id});
  assert.ok(a&&b);assert.equal(a.length,b.length,e.id);
  assert.deepEqual(a.gates.map(g=>[g.id,g.at]),b.gates.map(g=>[g.id,g.at]),e.id);
  for(const at of [0,a.length/2,a.length])assert.deepEqual(a.point(at,a.side),b.point(at,b.side),e.id);
 }
});
