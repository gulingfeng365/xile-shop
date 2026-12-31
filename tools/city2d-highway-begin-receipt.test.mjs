import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,guest} from '../development/society/preview.mjs';
import {processWorld} from '../development/society/worker.mjs';
import {existingWorld63} from '../development/society/world63-boundary.mjs';
import {world63VisualReturnScope} from '../development/society/world63-visual-return.mjs';
import {activeDepotTitle} from '../site/city2d-depot-title.js';
import {expressLinks,motorway,verifiedRoadMouth} from '../site/city2d-highway.js';
import {seats} from '../site/city2d-nation-data.js';
import {models} from '../site/city2d-vehicles.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {driveSurface,clearDriveHull} from '../site/city2d-drive-ground.js';
import {highwayBeginRequestId} from '../site/city2d-society.js';
const source=readFileSync(process.env.XILE_HIGHWAY_BEGIN_SOURCE??new URL('../site/city2d.js',import.meta.url),'utf8');
const begin=source.slice(source.indexOf('let nextRegisteredRoad=null'),source.indexOf('// A missing highway command reply'));
const roadSync=source.slice(source.indexOf('function highwayCommandClaim('),source.indexOf('function activateHighway('));
const ss=readFileSync(new URL('../site/city2d-society.js',import.meta.url),'utf8');
const rejectCode=ss.slice(ss.indexOf('const highwayRejectedReasons='),ss.indexOf('export function highwayBeginRequestId('));
const responseFormat=r=>r.format;
const classify=eval(rejectCode+';highwayCommandDefiniteRejection');
async function fixture(t){
 t.mock.timers.enable({apis:['Date'],now:1700000000000});
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 env.WORLD_CLOCK.fetch=()=>Response.json({worldMs:3600000,rate:50,paused:false});
 const {id}=await guest(env.db,2);
 await processWorld(env,id,{type:'introduce',resident:0,request:'intro-fixture'});
 const p=JSON.parse(env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(id).body);
 p.cid='original-role-recheck';p.generation=1;p.caravan={city:0,model:0,plate:'喜·00001',purchased:3600000,insuredUntil:3600000+365*86400000};
 env.db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id=?").run(JSON.stringify(p),id);
 env.db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('','national-initial-world.formal.v2','initial-national-world',0,2,10000);
 env[existingWorld63]=true;env.WORLD63_HIGHWAY_TOLL='authorized-v1';
 const scope=await world63VisualReturnScope(env.XILE_DB,id,p);assert.match(scope,/^[a-f0-9]{64}$/);
 const road=expressLinks()[0],route=motorway(...seats[road.from].center.map(n=>n*24000),road.to,{surveyOnly:true,expressId:road.id});
 const world=expand(region(simulate(0)),0,()=>{});
 const canEnter=p=>driveSurface(world.at(p.x,p.y),p.x,p.y)==='paved'&&clearDriveHull(world,models.sedan,p.x,p.y,p.heading);
 const mouth=verifiedRoadMouth(route,{x:0,y:0,heading:0},()=>true,{canEnter});assert.ok(mouth.target);
 const title=activeDepotTitle({me:p,now:3600000},()=>true);
 const expose=r=>({...r,visualReturnScope:scope});
 const snapshot=expose(await processWorld(env,id));
 assert.equal(snapshot.me.highwayJourney,undefined);
 const pose=(x,y,angle)=>{
  env.db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)').run(id,'road-alias','street',Math.round(x),Math.round(y),1,Date.now());
  env.db.prepare('INSERT OR REPLACE INTO society_outfits VALUES(?,?)').run(id,JSON.stringify({angle}));
 };
 const post=async(cmd,request=highwayBeginRequestId(cmd)??crypto.randomUUID())=>expose(await processWorld(env,id,{...cmd,request}));
 const read=async()=>expose(await processWorld(env,id));
 const count=op=>env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND json_extract(command,'$.type')='highwayJourney' AND json_extract(command,'$.op')=?").get(id,op).n;
 return {env,id,scope,road,route,world,mouth,title,snapshot,pose,post,read,count};
}
function harness(f,{lost=false,deny=false,preflight=false,other=false,wait=false,old=false,mixed=false}={}){
 let data=f.snapshot,scope=f.scope,roadTrip=null,roadPosting=false,car=true,drivingRegistered=f.title.key,
  x=f.mouth.target.x,y=f.mouth.target.y,bodyYaw=f.mouth.target.heading,heading=bodyYaw,throttle=50;
 const [startX,startY]=[x,y],world=f.world,world63OwnerPlay=true,national=true;
 const cycleRide=null,bridgeRide=null,cab=null,indoor=()=>false,garage={selected:0},cityNames=Array.from({length:63},(_,i)=>'เมือง'+i);
 const reviewedMapIdentityReady=()=>scope===f.scope,registeredTitle=()=>activeDepotTitle(data,()=>true),clearInput=()=>{},clearRoad=(a,b,h)=>clearDriveHull(world,models.sedan,a,b,h),
  drivenStreetModel=()=>models.sedan,tell=v=>log.push(v),setWaypoint=()=>{throw Error('actual mouth must be ready')},markRegisteredPickup=()=>{throw Error('already car')},
  refreshToll=()=>{},leaveRoad=()=>{throw Error('not terminal')};
 const log=[],calls=[],els=new Map(),document={hidden:false,createElement:()=>({style:{},append(){},remove(){els.delete(this.id)}})},$=k=>els.get(k)??null,
  worldViewport={append:v=>els.set(v.id,v)},button=()=>({});
 const activateHighway=route=>{roadTrip=route;calls.push('activate')};
 let readable=!wait,releaseOld;
 const stale=old?new Promise(r=>releaseOld=r):null;
 const society={tradeSnapshot:()=>data,sessionRejected:()=>false,visualReturnScope:()=>scope,highwayBeginRequestId:mixed?undefined:highwayBeginRequestId,
  compete:async c=>{
   calls.push(c.op);
   if(c.op!=='begin'){data=await f.post(c);return data}
   if(deny){f.env.WORLD63_HIGHWAY_TOLL=undefined;
    try{await f.post(c)}catch(e){return {error:e.message,commandOutcome:classify(c,{status:409,redirected:false,format:'JSON'},{error:e.message})?'rejected':'unconfirmed'}}}
   const response=await f.post(c,other?'isolated-other-request':highwayBeginRequestId(c)??crypto.randomUUID());
   if(old){await stale;return response}
   if(lost||other)return {error:'lost',commandOutcome:'unconfirmed'};
   data=response;return response
  },refreshResidents:async()=>{calls.push('read');if(!readable)return null;data=await f.read();return data}};
 const online={refresh:async()=>{calls.push('presence');if(preflight)return false;f.pose(x,y,bodyYaw);return true}};
 const api=eval(begin+'\n'+roadSync+';({begin:beginRoad,read:typeof readHighwayStart===\'function\'?readHighwayStart:async()=>false,held:typeof highwayStartHeld===\'function\'?highwayStartHeld:()=>false,current:()=>typeof highwayStartPending===\'undefined\'?null:highwayStartPending})');
 return {...api,calls,log,position:()=>[x,y],start:[startX,startY],road:()=>roadTrip,throttle:()=>throttle,
  makeReadable:()=>readable=true,releaseOld:()=>releaseOld?.(),setScope:v=>scope=v,setHidden:v=>document.hidden=v,
  settle:async()=>{for(let i=0;i<40;i++){await new Promise(r=>setTimeout(r,10));if(!roadPosting&&(!api.held()||calls.includes('read')))break}},
  drive:()=>api.held()?null:'could-drive'}
}
test('actual original formal begin: lost ACK holds street position, exact own request restored only after read, one original checkpoint', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const f=await fixture(t),h=harness(f,{lost:true,wait:true});
 await h.begin(f.road.to,null,f.road.id);await h.settle();
 assert.equal(h.held(),true);assert.equal(h.road(),null);assert.equal(h.throttle(),0);assert.deepEqual(h.position(),h.start);
 assert.equal(f.count('begin'),1);assert.equal(h.current().request,(await f.read()).me.highwayJourney.id);
 await h.begin(f.road.to,null,f.road.id);assert.equal(f.count('begin'),1);assert.equal(h.drive(),null);
 h.makeReadable();assert.equal(await h.read(),true);await h.settle();
 assert.equal(h.held(),false);assert.ok(h.road());assert.equal(f.count('begin'),1);assert.equal(f.count('checkpoint'),1);
 assert.equal(h.calls.filter(x=>x==='activate').length,1);assert.equal(f.env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND delta!=0").get(f.id).n,0);
 // Continue that very restored original journey through the original paid
 // gate in the same role/world; no fake charge was introduced by recovery.
 const j=(await f.read()).me.highwayJourney,gate=f.route.gates[0];
 let at=j.at;
 while(at<gate.at){t.mock.timers.tick(8000);at=Math.min(at+6000,gate.at);const p=f.route.point(at,j.side);f.pose(p.x,p.y,p.heading);await f.post({type:'highwayJourney',op:'checkpoint',vehicle:f.title.key,journey:j.id,at,side:j.side})}
 t.mock.timers.tick(1000);let p=f.route.point(at,j.side);f.pose(p.x,p.y,p.heading);
 await f.post({type:'highwayJourney',op:'checkpoint',vehicle:f.title.key,journey:j.id,at,side:j.side});
 t.mock.timers.tick(1000);f.pose(p.x,p.y,p.heading);
 await f.post({type:'highwayJourney',op:'toll',vehicle:f.title.key,journey:j.id,at,side:j.side,gate:gate.id,method:'人工'});
 assert.equal(f.env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND delta=-2").get(f.id).n,1);
 assert.equal(f.env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(f.id).deposit,0);assert.deepEqual((await f.read()).me.highwayJourney.paid,[gate.id]);
});
test('actual original denied and no new journey: release only the verified same street body, never starts route', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const f=await fixture(t),h=harness(f,{deny:true});await h.begin(f.road.to,null,f.road.id);await h.settle();
 assert.equal(f.count('begin'),0);assert.equal(h.road(),null);assert.equal(h.held(),false);assert.deepEqual(h.position(),h.start);assert.equal(h.drive(),'could-drive');
 assert.ok(h.calls.includes('read'));assert.equal((await f.read()).me.highwayJourney,undefined);
});
test('actual original begin direct success remains one request, no extra checkpoint or read', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const f=await fixture(t),h=harness(f);await h.begin(f.road.to,null,f.road.id);
 assert.equal(h.held(),false);assert.ok(h.road());assert.equal(f.count('begin'),1);assert.equal(f.count('checkpoint'),0);
 assert.deepEqual(h.calls,['presence','begin','activate']);
});
test('identical original route from a different actual request is not this tab’s receipt; no fake road or repeat', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const f=await fixture(t),h=harness(f,{other:true});await h.begin(f.road.to,null,f.road.id);await h.settle();
 const j=(await f.read()).me.highwayJourney;assert.equal(j.id,'isolated-other-request');assert.notEqual(h.current().request,j.id);
 assert.equal(h.held(),true);assert.equal(h.road(),null);assert.equal(await h.read(),false);assert.equal(f.count('begin'),1);
});
test('failed presence is before any original command, preserving ordinary body and no hidden retry', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const f=await fixture(t),h=harness(f,{preflight:true});await h.begin(f.road.to,null,f.road.id);
 assert.deepEqual(h.calls,['presence']);assert.equal(h.held(),false);assert.equal(h.road(),null);assert.equal(f.count('begin'),0);
});
test('old actual committed begin response after role scope changes cannot mount or read into new role', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const f=await fixture(t),h=harness(f,{old:true});const pending=h.begin(f.road.to,null,f.road.id);
 for(let i=0;i<40&&f.count('begin')===0;i++)await new Promise(r=>setTimeout(r,10));
 assert.equal(f.count('begin'),1);h.setScope('f'.repeat(64));h.releaseOld();await pending;await h.settle();
 assert.equal(h.road(),null);assert.equal(h.calls.includes('activate'),false);assert.equal(h.calls.includes('read'),false);assert.deepEqual(h.position(),h.start);
});
test('request serialization and actual frame/input entry points hold original pending start without changing water or normal traffic',()=>{
 const request='12345678-1234-4234-8234-123456789abc';
 assert.equal(highwayBeginRequestId({type:'highwayJourney',op:'begin',request}),request);
 assert.equal(highwayBeginRequestId({type:'highwayJourney',op:'finish',request}),null);
 assert.equal(highwayBeginRequestId({type:'other',op:'begin',request}),null);
 assert.equal(highwayBeginRequestId({type:'highwayJourney',op:'begin',request:'bogus'}),null);
 assert.match(ss,/request:command\.type==='stride'\?command\.request\?\?crypto\.randomUUID\(\):highwayBeginRequestId\(command\)\?\?crypto\.randomUUID\(\)/);
 assert.match(source,/city2d-society\.js\?v=[^'\n]+-highway-begin-receipt-v1'/);
 assert.match(source,/if\(highwayStartHeld\(\)\)\{throttle=0;if\(!document\.hidden&&!roadPosting\)highwayStartPanel\(highwayStartPending\);return\}/);
 assert.match(source,/if\(!on&&!revoked&&highwayStartHeld\(\)\)\{void readHighwayStart\(\);return\}/);
});
test('actual original response lost while hidden never auto-reads or adds a checkpoint before explicit foreground recheck', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const f=await fixture(t),h=harness(f,{old:true});const pending=h.begin(f.road.to,null,f.road.id);
 for(let i=0;i<40&&f.count('begin')===0;i++)await new Promise(r=>setTimeout(r,10));
 assert.equal(f.count('begin'),1);h.setHidden(true);h.releaseOld();await pending;
 assert.equal(h.road(),null);assert.equal(await h.read(),false);assert.equal(h.calls.includes('read'),false);assert.equal(f.count('checkpoint'),0);
 h.setHidden(false);assert.equal(await h.read(),true);await h.settle();assert.ok(h.road());assert.equal(f.count('begin'),1);assert.equal(f.count('checkpoint'),1);
});
test('mixed cache: new map host with old society capability refuses before actual POST; old map command with new helper still starts real original owner', {skip:process.env.CITY_NATIONAL!=='1'},async t=>{
 const f=await fixture(t),h=harness(f,{mixed:true});
 await h.begin(f.road.to,null,f.road.id);
 assert.deepEqual(h.calls,[]);assert.equal(h.held(),false);assert.equal(f.count('begin'),0);assert.match(h.log.at(-1),/连接版本尚未同步/);
 // Use the actual current serializer with the prior map command (no request
 // property). The new helper must keep generating the original normal UUID.
 const command={type:'highwayJourney',op:'begin',vehicle:f.title.key,to:f.road.to,expressId:f.road.id,at:f.mouth.at,etc:false};
 const a=ss.indexOf('const requestBody='),b=ss.indexOf(';',a)+1;
 const requestBody=eval(ss.slice(a,b)+';requestBody');
 const payload=JSON.parse(requestBody());
 assert.equal(highwayBeginRequestId(command),null);assert.match(payload.request,/^[0-9a-f-]{36}$/);
 f.pose(f.mouth.target.x,f.mouth.target.y,f.mouth.target.heading);
 const original=await f.post(payload,payload.request);
 assert.equal(original.me.highwayJourney.id,payload.request);assert.equal(f.count('begin'),1);
 assert.equal(f.env.db.prepare("SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND delta!=0").get(f.id).n,0);
});
