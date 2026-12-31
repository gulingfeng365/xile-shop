import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {existingWorld63} from '../development/society/world63-boundary.mjs';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';
import {activeDepotTitle} from '../site/city2d-depot-title.js';
import {ordinaryDrivePending,verifiedOrdinaryDrive} from '../site/city2d-rebuild-vehicle-resume.js';
import {expressLinks,motorway,verifiedRoadMouth} from '../site/city2d-highway.js';
import {seats} from '../site/city2d-nation-data.js';
import {models} from '../site/city2d-vehicles.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {driveSurface,clearDriveHull} from '../site/city2d-drive-ground.js';
import {openMapSnapshot} from '../site/city2d-map-reader.js';
import {nativeProjection} from '../site/city2d-rebuild-native.js';
import {prepareRebuildGame} from '../site/city2d-rebuild-game.js';
import {liveActor} from '../development/map-versioning/rebuild/official/actor.mjs';
import {createOwnerScene} from '../development/map-versioning/rebuild/owner-scene.mjs';
const source=readFileSync(process.env.XILE_HIGHWAY_RESUME_SOURCE??new URL('../site/city2d.js',import.meta.url),'utf8');
const boot=source.slice(source.indexOf('let reviewedDriveBoot=null'),source.indexOf('function resumeStreetView(){'));
const restore=source.slice(source.includes('function reviewedActiveHighway(')?source.indexOf('function reviewedActiveHighway('):source.indexOf('function restoreHighwayJourney('),source.indexOf('function leaveRoad(){'));
const sync=source.slice(source.indexOf('function highwayCommandClaim('),source.indexOf('function activateHighway('));
const base=new URL('../development/map-versioning/rebuild/rail-map/',import.meta.url),read=p=>readFileSync(new URL(p,base));
const pin=JSON.parse(read('pin.json'));
const view=await openMapSnapshot({pin,read,acceptCandidate:true});
const legacy=expand(region(simulate(0)),0,()=>{}),original=nativeProjection(view).streets(legacy);
function d1(db){return {prepare(sql){
 const order=[],q=sql.replace(/\?(\d+)/g,(_,n)=>{order.push(Number(n)-1);return '?'}),st=db.prepare(q);
 return {bind(...args){const a=order.length?order.map(i=>args[i]):args;return {async first(){return st.get(...a)??null},async all(){return {results:st.all(...a)}},async run(){return st.run(...a)}}}}
}}}
async function fixture(t){
 t.mock.timers.enable({apis:['Date'],now:1700000000000});
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const db=env.db,{id}=await guest(db,2);
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:50,paused:false});
 await processWorld(env,id,{type:'introduce',resident:0,request:'intro-fixture'});
 const p=JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(id).body);
 const road=expressLinks()[0],route=motorway(...seats[road.from].center.map(n=>n*24000),road.to,{surveyOnly:true,expressId:road.id});
 const canEnter=p=>driveSurface(legacy.at(p.x,p.y),p.x,p.y)==='paved'&&clearDriveHull(legacy,models.sedan,p.x,p.y,p.heading);
 const mouth=verifiedRoadMouth(route,{x:0,y:0,heading:0},()=>true,{canEnter});assert.ok(mouth.target);
 const district=view.districtAt(mouth.target.x,mouth.target.y);
 const block=(await view.district(district)).blocks().next().value,anchor=block.lots[0];
 p.cid='isolated-real-highway-role';p.generation=1;
 p.birthHome={door:anchor.id,x:anchor.point[0],y:anchor.point[1],floor:1};
 p.caravan={city:0,model:0,plate:'喜·00001',purchased:3600000,insuredUntil:3600000+365*86400000};
 db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(p),id);
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','national-initial-world.formal.v2','initial-national-world',0,2,10000);
 db.exec(readFileSync(new URL('../development/map-versioning/rebuild/official/journeys.sql',import.meta.url),'utf8'));
 db.exec('CREATE TABLE IF NOT EXISTS world63_formal_motion_heads(epoch_id TEXT,epoch_at INTEGER,cid TEXT,generation INTEGER,subject_kind TEXT,x REAL,y REAL,real_ms INTEGER)');
 env[existingWorld63]=true;env.WORLD63_HIGHWAY_TOLL='authorized-v1';
 const scope=await world63VisualReturnScope(env.XILE_DB,id,p);assert.match(scope,/^[a-f0-9]{64}$/);
 const mapEnv={XILE_DB:d1(db)},releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64);
 const clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:1000,worldMs:3600000,paused:false,rate:1.5};
 const open=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects:new Map([[district,[null,null,null,anchor.id,null,[]]]])});
 const h=createOwnerScene({view,original,openActor:open}),prefix='/world63-map/'+pin.revision+'/';
 const od=globalThis.document,ol=globalThis.location;
 globalThis.document={createElement:()=>({}),head:{append(){}}};globalThis.location={hostname:'127.0.0.1'};
 t.after(()=>{if(od===undefined)delete globalThis.document;else globalThis.document=od;if(ol===undefined)delete globalThis.location;else globalThis.location=ol});
 t.mock.method(globalThis,'fetch',async(path,opts={})=>{
  assert.ok(path.startsWith(prefix));const part=path.slice(prefix.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),origin='https://highway-reload-fixture.invalid';const intent=opts.body?JSON.parse(opts.body):null;
  return h(new Request(origin+'/scene/'+action,{method:intent?'POST':'GET',headers:{'If-Match':'"'+pin.manifestDigest+'"','X-Map-Actor':scope,Origin:origin,'Content-Type':'application/json'},...(intent?{body:JSON.stringify(intent)}:{})}),mapEnv,{user:id,pin,action,bundleDigest,releaseDigest});
 });
 const binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest};
 const initial=await prepareRebuildGame(binding);assert.equal(initial.managed,false);assert.equal(initial.session.scope,scope);
 const oldPoint=initial.session.street().slice(),oldSeq=initial.session.saved().seq;
 const title=activeDepotTitle({me:p,now:3600000},()=>true);let serial=0;
 function pose(at,side=route.side){
  const point=route.point(at,side);
  db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(id,'road-alias','street',Math.round(point.x),Math.round(point.y),1,Date.now());
  db.prepare('INSERT OR REPLACE INTO society_outfits VALUES(?,?)').run(id,JSON.stringify({angle:point.heading}));
 }
 const raw=(op,more)=>processWorld(env,id,{type:'highwayJourney',op,vehicle:title.key,request:'highway-resume-'+(++serial),...more});
 pose(mouth.at);
 const begin=await raw('begin',{to:road.to,expressId:road.id,at:mouth.at});const j=begin.me.highwayJourney;
 assert.equal(j.scope,scope);
 const gate=route.gates[0];let at=j.at;
 while(at<gate.at){t.mock.timers.tick(8000);at=Math.min(at+6000,gate.at);pose(at);await raw('checkpoint',{journey:j.id,at,side:j.side})}
 t.mock.timers.tick(1000);pose(at);await raw('checkpoint',{journey:j.id,at,side:j.side});
 db.prepare('UPDATE bank_accounts SET deposit=2 WHERE user_id=?').run(id);
 t.mock.timers.tick(1000);pose(at);await raw('toll',{journey:j.id,at,side:j.side,gate:gate.id,method:'人工'});
 t.mock.timers.tick(1000);at+=100;pose(at);
 await raw('checkpoint',{journey:j.id,at,side:j.side});
 const approved=await prepareRebuildGame(binding);assert.equal(approved.managed,false);assert.equal(approved.session.scope,scope);
 assert.deepEqual(approved.session.street(),oldPoint);assert.equal(approved.session.saved().seq,oldSeq);
 const snapshot={...await processWorld(env,id),visualReturnScope:scope};
 assert.equal(snapshot.me.highwayJourney.at,at);assert.deepEqual(snapshot.me.highwayJourney.paid,[gate.id]);
 assert.ok(Math.hypot(oldPoint[0]-route.point(at,j.side).x,oldPoint[1]-route.point(at,j.side).y)>1);
 return {approved,snapshot,scope,oldPoint,oldSeq,title,raw,pose,route,gate,env,id};
}
function harness(f,{snapshot=f.snapshot,managed=false,localOther=false,scope=f.scope,allowed=true,wait=true,painted=false}={}){
 let mapEntryPainted=painted,car=false,roadTrip=null,roadPosting=false,drivingRegistered=null,throttle=0,bodyYaw=0,heading=0;
 let [x,y]=f.oldPoint,reviewedDriveResumeWaiting=false,registeredParkingReady=null;
 const world63OwnerPlay=true,world={},document={hidden:false},canvas={dataset:{}},garage={},drivingDashboard={driving(){}},paintFor=()=>0;
 const calls=[],queue=[],els=new Map(),$=k=>{if(!els.has(k))els.set(k,{});return els.get(k)};
 const indoor=()=>false,inDetention=()=>false,cab=null,cycleRide=null,passage=null,silverRide=localOther?{}:null,streetTramRide=null,coastRide=null,bridgeRide=null,trainRide=null;
 const rebuilt={...f.approved,managed,session:{...f.approved.session,ready:(u,v)=>{calls.push(['geometry',u,v]);return wait?false:f.approved.session.ready(u,v)}}};
 const society={tradeSnapshot:()=>snapshot,visualReturnScope:()=>scope,canDrive:()=>allowed,sessionRejected:()=>false,live:()=>true,
  compete:async c=>{calls.push(['checkpoint',c.at,c.side]);const r=await f.raw(c.op,{journey:c.journey,at:c.at,side:c.side});return {...r,visualReturnScope:scope}}};
 const registeredTitle=()=>allowed?activeDepotTitle(snapshot,()=>true):null;
 const reviewedMapIdentityReady=()=>scope===f.scope&&snapshot.visualReturnScope===scope;
 const holdRebuildFrame=m=>calls.push(m),tell=m=>calls.push(m),clearInput=()=>{},refreshToll=()=>{},leaveRoad=()=>{throw Error('not a terminal')};
 const activateHighway=route=>{roadTrip=route;calls.push(['mount',x,y,route.gates.map(g=>g.paid)])};
 const online={refresh:async()=>{assert.equal(api.presence(),true);const j=snapshot.me.highwayJourney;assert.ok(car&&roadTrip);f.pose(j.at,j.side);calls.push(['presence',x,y]);return true}};
 const api=eval(boot+'\n'+sync+'\n'+restore+';({boot:reviewedNativeDriveBoot,presence:reviewedVehiclePresenceAllowed,recover:restoreHighwayJourney,waiting:()=>reviewedDriveResumeWaiting})');
 return {...api,calls,unblock:()=>wait=false,current:()=>({x,y,car,roadTrip,roadPosting,reviewedDriveResumeWaiting:api.waiting()}),settle:async()=>{for(let k=0;k<30&&roadPosting;k++)await new Promise(r=>setTimeout(r,10))}}
}
test('approved same original formal world reload mounts true paid highway owner before first paint; old foot never sent', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const f=await fixture(t);
 const a=harness(f);assert.equal(a.presence(),false,'old ground must not be advertised as vehicle arrival');
 assert.equal(a.boot(f.scope),false,'first paint waits for actual signed road district');
 assert.equal(a.current().car,false);assert.equal(a.current().reviewedDriveResumeWaiting,true);
 const j=f.snapshot.me.highwayJourney,p=f.route.point(j.at,j.side);
 await f.approved.session.world.ensure(p.x,p.y);assert.equal(f.approved.session.ready(p.x,p.y),true);
 a.unblock();assert.equal(a.boot(f.scope),true);assert.equal(a.current().car,true);
 assert.deepEqual([a.current().x,a.current().y],[p.x,p.y]);
 await a.settle();assert.equal(a.calls.filter(c=>Array.isArray(c)&&c[0]==='presence').length,1,JSON.stringify(a.calls));
 assert.equal(a.calls.filter(c=>Array.isArray(c)&&c[0]==='checkpoint').length,1);
 assert.deepEqual(a.current().roadTrip.gates.map(g=>g.paid),[true]);
 assert.deepEqual(f.approved.session.street(),f.oldPoint);assert.equal(f.approved.session.saved().seq,f.oldSeq);
 assert.equal(f.env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND delta=-2").get(f.id).n,1);
 for(const opts of [{managed:true},{allowed:false},{scope:'f'.repeat(64)},{localOther:true},
  {snapshot:{...f.snapshot,me:{...f.snapshot.me,generation:undefined}}},{snapshot:{...f.snapshot,me:{...f.snapshot.me,railJourney:{id:'actual-other'}}}},
  {snapshot:{...f.snapshot,me:{...f.snapshot.me,highwayJourney:{...j,paid:[]}}}},{snapshot:{...f.snapshot,me:{...f.snapshot.me,highwayJourney:undefined}}}]){
  const n=harness(f,{...opts,wait:false});n.boot(f.scope);assert.equal(n.current().car,false);assert.equal(n.calls.some(c=>Array.isArray(c)&&c[0]==='checkpoint'),false)
 }
});
