// Civilian passenger only: actual original airport owner, actual signed
// national map, original ticket and seat transaction in isolated SQLite.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {linksFixture} from '../links/fixture.mjs';
import {airports,airAirport} from '../../../../site/city2d-rebuild-air-airport.js';
import {airJourney} from '../../../../site/city2d-rebuild-air-journey.js';
import {openRebuildSession} from '../../../../site/city2d-rebuild-session.js';
import {database} from './isolated.mjs';
import {fakeLedger} from '../mobility/offline.mjs';
import {liveActor} from './actor.mjs';
import {createOwnerScene} from '../owner-scene.mjs';
const {pin,view,original}=await linksFixture();
const folder=new URL('../rail-map/',import.meta.url),read=p=>readFileSync(new URL(p,folder));
const binding={pin,mode:'approved',reviewedManifestDigest:pin.manifestDigest},base='/world63-map/'+pin.revision+'/';
const releaseDigest='a'.repeat(64),bundleDigest='b'.repeat(64),origin='https://isolated-air-passenger.invalid',user='isolated-passenger';
async function setup(t,error,kind='passenger'){
 const airport=airports[0],start=kind==='terminal-near'?[airport.point[0]+24,airport.point[1]]:airport.point,district=airport.district;
 const anchor=(await view.district(district)).blocks().next().value.lots[0];
 const {db,set}=database(t);set(user);const env={XILE_DB:fakeLedger(db)};
 db.prepare('INSERT INTO bank_accounts VALUES(?,300,0)').run(user);
 const clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:1000,worldMs:12000,paused:false,rate:1.5};
 const open=liveActor({view,original,readClock:()=>clock,activeRelease:()=>releaseDigest,redirects:new Map([[district,[null,null,null,anchor.id,null,[]]]])});
 const openActor=async(e,c)=>{const a=await open(e,c);return a.record?a:{...a,initialDoor:anchor.id,migration:{ok:true,
   pose:{mode:'national-63',version:2,mapRevision:pin.revision,mapManifestDigest:pin.manifestDigest,scene:'street',x:start[0],y:start[1]}}}};
 const scene=createOwnerScene({view,original,openActor});
 function advance(ms){assert.ok(ms>=clock.motionMs);clock.worldMs+=Math.ceil((ms-clock.motionMs)*1.5);clock.motionMs=ms}
 let scope;
 async function call(action='pose',body=null,extra={}){
   const h=new Headers({'If-Match':'"'+pin.manifestDigest+'"','Content-Type':'application/json',Origin:origin,...(scope?{'X-Map-Actor':scope}:{})});
   for(const [k,v] of Object.entries(extra))h.set(k,v);
   return scene(new Request(origin+'/scene/'+action,{method:body?'POST':'GET',headers:h,...(body?{body:JSON.stringify(body)}:{})}),env,{user,action,pin,bundleDigest,releaseDigest});
 }
 const actual=async(action='pose')=>{const r=await call(action);assert.equal(r.status,200);return r.json()};
 let acks=0,reads=0,allPoseReads=0,movePosts=0,lastMove=null,lost=false,before=null,override=null,passiveHook=null,groundStatus=null;
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  assert.ok(path.startsWith(base));const part=path.slice(base.length);
  if(!part.startsWith('scene/'))return new Response(read(part));
  const action=part.slice(6),body=options.body?JSON.parse(options.body):null,ack=action==='air'&&body?.id==='ack';
  if(action==='pose'&&!body){allPoseReads++;if(groundStatus){const status=groundStatus;groundStatus=null;return new Response(null,{status})}}
  if(ack){acks++;if(error==='auth')return new Response(null,{status:403});
    if(error==='uncommitted'||error==='dual-read-uncommitted'){lost=true;return new Response(null,{status:503})}
    if(error==='other-tab'){const actual=await call(action,body,Object.fromEntries(new Headers(options.headers)));assert.ok((await actual.json()).settled);lost=true;return call(action,body,Object.fromEntries(new Headers(options.headers)))}}
  const r=await call(action,body,Object.fromEntries(new Headers(options.headers)));
  if(action==='air'&&!body&&passiveHook){const hook=passiveHook;passiveHook=null;await hook(await r.clone().json())}
  if(action==='pose'&&body?.action==='move'){movePosts++;lastMove=await r.clone().json()}
  if(ack){assert.equal(r.status,200);assert.ok((await r.clone().json()).settled);lost=true;if(!['normal','first-read-503','dual-read-ack-received','competing-passive','competing-restart','idle-roundtrip','outside-boundary-stale','outside-boundary-normal'].includes(error))return new Response(null,{status:503})}
  if(lost&&action==='pose'&&!body){reads++;
    if(error.startsWith('dual-read-')&&reads<=2)return new Response(null,{status:503});
    if(override)return override(r);
    if(error==='dual-read-auth')return new Response(null,{status:403});
    if(error==='dual-read-wrong-scope')return Response.json({...await r.json(),scope:'f'.repeat(64)});
    if(error==='dual-read-wrong-foot'){const q=await r.json();return Response.json({...q,pose:{...q.pose,point:start}})}
    if(error==='dual-read-partial-seq'){const q=await r.json();return Response.json({...q,air:{...q.air,seq:q.air.seq-1}})}
    if(error==='first-read-503'&&reads===1)return new Response(null,{status:503});
    if(error==='stale-first'&&reads===1)return Response.json(before);
    if(error==='wrong-foot'){const q=await r.json();return Response.json({...q,pose:{...q.pose,point:start}})}
    if(error==='partial-seq'){const q=await r.json();return Response.json({...q,air:{...q.air,seq:q.air.seq-1}})}
    if(error==='wrong-scope')return Response.json({...await r.json(),scope:'f'.repeat(64)});
  }
  return r;
 });
 let session=await openRebuildSession(binding),earlier=null;scope=session.scope;
 assert.deepEqual(session.street(),start);
 if(error==='idle-other-page')return {session,db,actual,clock,advance,counts:()=>({acks,reads}),allPoseReads:()=>allPoseReads,moveInfo:()=>({movePosts,lastMove})};
 if(error==='idle-roundtrip'){earlier=session;session=await openRebuildSession(binding)}
 let state=await session.travel('air');
 const choose=async(id,match=()=>true)=>{const q=state.actions.find(v=>v.id===id&&!v.disabled&&match(v.fields));
   assert.ok(q,id+' '+JSON.stringify(state.actions));state=await session.travel('air',{id,...q.fields});
   assert.ok(state?.ok,id+' '+JSON.stringify(state));return state};
 const at=async(ms)=>{advance(Math.max(clock.motionMs,ms));state=await session.travel('air');assert.ok(state?.ok);return state};
 await choose('enter-airport');await at(clock.motionMs+state.pose.remainingMs);assert.equal(state.pose.stage,'desk');
 let destination=airport;
 if(kind.startsWith('terminal')){
   if(['competing-restart','competing-same-visit'].includes(error)){earlier=session;session=await openRebuildSession(binding)}
   await choose('exit');if(error.startsWith('outside-boundary'))earlier=await openRebuildSession(binding);await at(clock.motionMs+state.pose.remainingMs);
 }else{
   await choose('flight-list');const run=state.departures.find(q=>q.run.to===airports[1].id)?.run;assert.ok(run,'real signed destination airport is on the original offered roster');
   await choose('select-flight',q=>q.runId===run.runId);
   const {transfer}=state.connection;await choose('to-apron');await at(Math.max(transfer.endMs,run.boardOpenMs));
   assert.equal(state.pose.phase,'gate-open');
   await choose('admit');assert.equal(state.itinerary.seat,1);
   if(['competing-passive','competing-restart'].includes(error)||error.startsWith('outside-boundary')){earlier=session;session=await openRebuildSession(binding)}
   const ticket=db.prepare('SELECT * FROM world63_transit_tickets_v1').get();assert.ok(ticket.paid>0);assert.equal(ticket.run,run.runId);
   destination=airAirport(run.to);
   const plan=airJourney(state.itinerary);await at(plan.returning.endMs+15000);
 }
 session=await openRebuildSession(binding);before=await actual();
 assert.equal(session.journey('air').pose.stage,'outside');assert.deepEqual(before.air.pose.point,destination.point);
 assert.deepEqual(session.saved().point,start);
 const receipts=db.prepare('SELECT count(*) n FROM society_receipts').get().n,balance=db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit;
 return {session,earlier,before,db,actual,receipts,balance,destination,advance,clock,setOverride:value=>override=value,setPassiveHook:value=>passiveHook=value,setGroundStatus:value=>groundStatus=value,counts:()=>({acks,reads}),allPoseReads:()=>allPoseReads};
}
for(const [kind,error] of [['terminal','lost'],['terminal-near','lost'],['passenger','normal'],['passenger','lost'],['passenger','stale-first'],['passenger','first-read-503'],['passenger','other-tab']])
test('original civilian '+kind+' airport exit '+error+' restores the authoritative door once',async t=>{
 const {session,before,db,actual,receipts,balance,destination,counts}=await setup(t,error,kind);
 const events=[];session.listen(type=>events.push(type));
 const result=await session.travel('air',{id:'ack'});assert.ok(result?.settled||result?.recoveredLanding===true);
 const after=await actual();assert.equal(after.air.pose,null);assert.equal(after.air.seq,before.air.seq+1);
 assert.equal(after.pose.seq,before.pose.seq+1);assert.deepEqual(session.saved().point,destination.point);assert.deepEqual(session.street(),destination.point);
 assert.equal(session.scene(),'street');assert.equal(session.fault(),null);assert.deepEqual(events,['scene']);
 assert.equal(counts().acks,1);assert.equal(counts().reads,['stale-first','first-read-503'].includes(error)?2:1);
 assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,receipts);assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit,balance);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_transit_tickets_v1').get().n,kind.startsWith('terminal')?0:1);
});
for(const error of ['auth','uncommitted','wrong-foot','wrong-scope','partial-seq'])
test('actual passenger owner refuses '+error+' without releasing the unverified street or replaying ack',async t=>{
 const {session,before,counts,actual}=await setup(t,error);
 assert.equal(await session.travel('air',{id:'ack'}),null);assert.ok(session.fault());assert.equal(session.locked(),true);
 assert.deepEqual(session.saved().point,before.pose.point);assert.equal(await session.travel('air',{id:'ack'}),null);
 assert.equal(counts().acks,1);assert.equal(counts().reads,error==='auth'?0:error==='uncommitted'?2:1);
 const end=await actual();assert.equal(end.air.pose===null,!['auth','uncommitted'].includes(error));
});


for(const [kind,error] of [['passenger','dual-read-503'],['terminal-near','dual-read-503'],['passenger','dual-read-ack-received']])
test('actual civilian '+kind+' '+error+' retains original dual-CAS landing for explicit verification',async t=>{
 const {session,before,db,actual,receipts,balance,destination,counts}=await setup(t,error,kind),events=[];
 session.listen(type=>events.push(type));assert.equal(await session.travel('air',{id:'ack'}),null);
 const landed=await actual();assert.deepEqual(landed.pose.point,destination.point);assert.equal(landed.pose.seq,before.pose.seq+1);assert.equal(landed.air.seq,before.air.seq+1);
 assert.deepEqual(session.saved().point,before.pose.point);assert.equal(session.scene(),'air');assert(session.locked());assert.equal(session.canRecoverAirLanding(),true);
 assert.deepEqual(counts(),{acks:1,reads:2});session.advance(performance.now()+10000);assert.deepEqual(counts(),{acks:1,reads:2});
 assert(await session.recoverAirLandingFault());assert.deepEqual(session.street(),destination.point);assert.equal(session.scene(),'street');assert.equal(session.fault(),null);assert.equal(session.locked(),false);
 assert.deepEqual(events,['scene']);assert.deepEqual(counts(),{acks:1,reads:3});
 assert.equal((await actual()).pose.seq,landed.pose.seq);assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,receipts);assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit,balance);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_transit_tickets_v1').get().n,kind==='passenger'?1:0);
});
for(const error of ['dual-read-auth','dual-read-wrong-scope','dual-read-wrong-foot','dual-read-partial-seq','dual-read-uncommitted'])
test('actual air held landing refuses '+error+' without replay or wrong local foot',async t=>{
 const {session,before,counts}=await setup(t,error);assert.equal(await session.travel('air',{id:'ack'}),null);assert(session.canRecoverAirLanding());
 assert.equal(await session.recoverAirLandingFault(),false);assert.equal(session.canRecoverAirLanding(),false);assert(session.locked());
 assert.deepEqual(session.saved().point,before.pose.point);assert.equal(session.scene(),'air');
 assert.deepEqual(counts(),{acks:1,reads:error==='dual-read-uncommitted'?4:3});
});
test('actual passenger repeat temporary read and background read retain the same owner and no automatic position change',async t=>{
 const {session,before,counts,actual,destination,setOverride}=await setup(t,'dual-read-repeat');assert.equal(await session.travel('air',{id:'ack'}),null);assert(session.canRecoverAirLanding());
 setOverride(()=>new Response(null,{status:503}));assert.equal(await session.recoverAirLandingFault(),false);assert(session.canRecoverAirLanding());assert.deepEqual(counts(),{acks:1,reads:4});
 let foreground=true;setOverride(r=>{foreground=false;return r});assert.equal(await session.recoverAirLandingFault(()=>foreground),false);
 assert.deepEqual(session.saved().point,before.pose.point);assert(session.canRecoverAirLanding());assert.equal(session.scene(),'air');
 foreground=true;setOverride(null);assert(await session.recoverAirLandingFault(()=>foreground));assert.deepEqual(session.street(),destination.point);assert.deepEqual(counts(),{acks:1,reads:6});
 assert.deepEqual((await actual()).pose.point,destination.point);
});


test('actual other-page passenger arrival and lawful subsequent walk cannot replace the old active aircraft via passive GET',async t=>{
 const {session,earlier,before,db,actual,receipts,balance,destination,advance,clock,counts}=await setup(t,'competing-passive');
 const old=earlier.journey('air'),events=[];earlier.listen((...e)=>events.push(e));assert.ok(old.pose);
 assert.ok((await session.travel('air',{id:'ack'}))?.settled);const arrival=(await actual()).pose;
 assert.deepEqual(arrival.point,destination.point);assert.equal(arrival.seq,before.pose.seq+1);
 const ground=session.world.ground(),next=[[8,0],[-8,0],[0,8],[0,-8]].map(d=>arrival.point.map((n,i)=>n+d[i])).find(p=>ground.clear(arrival.point,p));
 assert.ok(next);advance(clock.motionMs+1000);session.mark(next);assert.ok(await session.flush());
 const after=await actual();assert.equal(after.pose.seq,arrival.seq+1);assert.deepEqual(after.pose.point,next);
 assert.notDeepEqual(after.pose.point,before.pose.point);assert.equal(after.air.pose,null);
 const result=await earlier.travel('air');assert.equal(earlier.scene(),'air');assert.equal(result,null);
 assert.deepEqual(earlier.journey('air'),old);assert.deepEqual(earlier.saved(),before.pose);assert.ok(earlier.fault());assert.ok(earlier.locked());
 assert.deepEqual(events,[]);assert.equal(await earlier.travel('air'),null);assert.equal(await earlier.travel('air',{id:'ack'}),null);
 assert.deepEqual(counts(),{acks:1,reads:1});assert.equal(db.prepare('SELECT count(*) n FROM society_receipts').get().n,receipts);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit,balance);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_transit_tickets_v1').get().n,1);
 const rebound=await openRebuildSession(binding);assert.equal(rebound.scene(),'street');assert.deepEqual(rebound.street(),after.pose.point);
 assert.equal((await actual()).pose.seq,after.pose.seq);
});


for(const kind of ['passenger','terminal-near'])test('actual other-page '+kind+' new airport visit cannot replace the old civilian scene, even at the same airport',async t=>{
 const {session,earlier,before,db,actual,balance,destination,counts}=await setup(t,'competing-restart',kind);
 const old=earlier.journey('air');assert.ok(old.pose);assert.ok((await session.travel('air',{id:'ack'}))?.settled);
 const landed=(await actual()).pose;assert.deepEqual(landed.point,destination.point);
 const menu=await session.travel('air'),enter=menu.actions.find(a=>a.id==='enter-airport'&&!a.disabled);
 assert.ok(enter);const admitted=await session.travel('air',{id:'enter-airport',...enter.fields});assert.ok(admitted?.ok);assert.equal(admitted.pose.stage,'entry');
 const real=await actual();assert.equal(real.air.seq,admitted.seq);assert.equal(real.pose.seq,before.pose.seq+1);
 const result=await earlier.travel('air');assert.deepEqual(earlier.journey('air'),old);assert.equal(result,null);assert.ok(earlier.fault());assert.ok(earlier.locked());
 assert.deepEqual(earlier.saved(),before.pose);assert.equal(earlier.scene(),'air');assert.equal(await earlier.travel('air'),null);
 assert.deepEqual(counts(),{acks:1,reads:kind==='terminal-near'?2:1});
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit,balance);
 assert.equal(db.prepare('SELECT count(*) n FROM world63_transit_tickets_v1').get().n,kind==='passenger'?1:0);
 const rebound=await openRebuildSession(binding);assert.deepEqual(rebound.street(),landed.point);assert.equal(rebound.journey('air').seq,admitted.seq);
});
test('actual passive same airport visit may advance its legitimate original stage while verified ground has not changed',async t=>{
 const {earlier,before,actual,counts,allPoseReads}=await setup(t,'competing-same-visit','terminal-near');
 const old=earlier.journey('air');assert.equal(old.pose.stage,'desk');const count=allPoseReads(),out=await earlier.travel('air');
 assert.ok(out?.ok);assert.equal(allPoseReads(),count+1);assert.equal(out.pose.stage,'outside');assert.equal(earlier.scene(),'air');assert.equal(earlier.fault(),null);
 assert.ok((await earlier.travel('air'))?.ok);assert.equal(allPoseReads(),count+1);
 assert.deepEqual(earlier.saved(),before.pose);assert.deepEqual((await actual()).pose,before.pose);assert.deepEqual(counts(),{acks:0,reads:0});
});


test('actual new airport visit in a different page cannot interrupt an idle street browser just opening the air menu',async t=>{
 const {session,actual,allPoseReads,counts}=await setup(t,'idle-other-page'),before=await actual(),events=[];
 const other=await openRebuildSession(binding),menu=await other.travel('air');
 const enter=menu.actions.find(a=>a.id==='enter-airport'&&!a.disabled);assert.ok(enter);
 const ok=await other.travel('air',{id:'enter-airport',...enter.fields});assert.ok(ok?.ok);assert.ok(ok.pose);
 const current=await actual();assert.ok(current.air.pose);assert.equal(current.air.seq,before.air.seq+1);assert.deepEqual(current.pose,before.pose);
 const old=session.journey('air'),reads=allPoseReads();session.listen((...e)=>events.push(e));const result=await session.travel('air');
 assert.equal(session.scene(),'street');assert.equal(result,null);assert.deepEqual(session.journey('air'),old);
 assert.deepEqual(session.saved(),before.pose);assert.ok(session.fault());assert.ok(session.locked());assert.deepEqual(events,[]);assert.equal(allPoseReads(),reads);
 assert.equal(await session.travel('air',{id:'enter-airport',...enter.fields}),null);assert.deepEqual(counts(),{acks:0,reads:0});
});
test('actual same airport terminal roundtrip in another page changes ground CAS even for old idle air mirror',async t=>{
 const {session,earlier,before,actual,counts,allPoseReads}=await setup(t,'idle-roundtrip','terminal');
 assert.ok((await session.travel('air',{id:'ack'}))?.settled);const after=await actual();assert.equal(after.air.pose,null);
 assert.deepEqual(after.pose.point,before.pose.point);assert.equal(after.pose.seq,before.pose.seq+1);
 const old=earlier.journey('air'),reads=allPoseReads();assert.equal(await earlier.travel('air'),null);
 assert.deepEqual(earlier.journey('air'),old);assert.deepEqual(earlier.saved(),before.pose);assert.equal(earlier.scene(),'street');assert.ok(earlier.fault());assert.ok(earlier.locked());
 assert.equal(allPoseReads(),reads+1);assert.deepEqual(counts(),{acks:1,reads:2});
});


test('unchanged original idle air menu remains an ordinary one-read lookup without a ground GET',async t=>{
 const {session,actual,allPoseReads,counts}=await setup(t,'idle-other-page'),before=await actual(),reads=allPoseReads();
 assert.ok((await session.travel('air'))?.ok);assert.ok((await session.travel('air'))?.ok);
 assert.equal(allPoseReads(),reads);assert.equal(session.scene(),'street');assert.equal(session.fault(),null);
 assert.deepEqual(session.saved(),before.pose);assert.deepEqual((await actual()).pose,before.pose);assert.deepEqual(counts(),{acks:0,reads:0});
});


test('actual direct walking owner journey-active civilian airport rejection must not repeatedly rewind and re-enable the old street',async t=>{
 const {session,actual,clock,advance,moveInfo}=await setup(t,'idle-other-page'),before=await actual(),events=[];
 const other=await openRebuildSession(binding),menu=await other.travel('air'),enter=menu.actions.find(a=>a.id==='enter-airport'&&!a.disabled);
 assert.ok(enter);assert.ok((await other.travel('air',{id:'enter-airport',...enter.fields}))?.ok);
 const ground=session.world.ground(),next=[[8,0],[-8,0],[0,8],[0,-8]].map(d=>before.pose.point.map((n,i)=>n+d[i])).find(p=>ground.clear(before.pose.point,p));assert.ok(next);
 advance(clock.motionMs+1000);session.listen((...e)=>events.push(e));session.mark(next);assert.equal(await session.flush(),false);
 const {movePosts,lastMove}=moveInfo();assert.equal(movePosts,1);assert.equal(lastMove.reason,'journey-active');
 assert.equal(lastMove.pose.seq,before.pose.seq);assert.deepEqual(lastMove.pose.point,before.pose.point);
 assert.deepEqual(session.saved(),before.pose);assert.deepEqual(session.street(),before.pose.point);
 assert.ok(session.fault());assert.ok(session.locked());assert.deepEqual(events,[]);
 session.mark(before.pose.point);assert.equal(await session.flush(),false);assert.equal(moveInfo().movePosts,1);
 const actualOwner=await actual();assert.deepEqual(actualOwner.pose,before.pose);assert.ok(actualOwner.air.pose);
});

for(const kind of ['passenger','terminal-near'])test('actual civilian '+kind+' delayed first same-seq outside boundary cannot revive another page completed journey',async t=>{
 const {session,earlier,before,db,actual,balance,destination,advance,clock,counts,allPoseReads,setPassiveHook}=await setup(t,'outside-boundary-stale',kind);
 const old=earlier.journey('air'),events=[];earlier.listen((...e)=>events.push(e));
 assert.notEqual(old.pose.stage,'outside');assert.equal(old.seq,before.air.seq);
 setPassiveHook(async stale=>{
  assert.equal(stale.pose.stage,'outside');assert.equal(stale.seq,old.seq);
  assert.ok((await session.travel('air',{id:'ack'}))?.settled);
  const arrival=(await actual()).pose;assert.deepEqual(arrival.point,destination.point);assert.equal(arrival.seq,before.pose.seq+1);
  const ground=session.world.ground(),next=[[8,0],[-8,0],[0,8],[0,-8]].map(d=>arrival.point.map((n,i)=>n+d[i])).find(p=>ground.clear(arrival.point,p));
  assert.ok(next);advance(clock.motionMs+1000);session.mark(next);assert.ok(await session.flush());
 });
 assert.equal(await earlier.travel('air'),null);
 assert.deepEqual(earlier.journey('air'),old);assert.deepEqual(earlier.saved(),before.pose);
 assert.equal(earlier.scene(),'air');assert.ok(earlier.fault());assert.ok(earlier.locked());assert.deepEqual(events,[]);
 assert.equal(await earlier.travel('air',{id:'ack'}),null);assert.equal(counts().acks,1);
 const after=await actual();assert.equal(after.air.pose,null);assert.equal(after.pose.seq,before.pose.seq+2);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(user).deposit,balance);
 const rebound=await openRebuildSession(binding);assert.equal(rebound.scene(),'street');assert.deepEqual(rebound.street(),after.pose.point);
});
for(const kind of ['passenger','terminal-near'])test('actual civilian '+kind+' first same-seq outside checks the legal current ground once',async t=>{
 const {earlier,before,actual,allPoseReads,counts}=await setup(t,'outside-boundary-normal',kind);
 const old=earlier.journey('air'),reads=allPoseReads();assert.notEqual(old.pose.stage,'outside');assert.equal(old.seq,before.air.seq);
 assert.ok((await earlier.travel('air'))?.ok);assert.equal(earlier.journey('air').pose.stage,'outside');assert.equal(earlier.fault(),null);
 assert.equal(allPoseReads(),reads+1);assert.ok((await earlier.travel('air'))?.ok);assert.equal(allPoseReads(),reads+1);
 assert.deepEqual(earlier.saved(),before.pose);assert.deepEqual((await actual()).pose,before.pose);assert.equal(counts().acks,0);
});

for(const status of [503,403])test('actual civilian first outside ground read '+status+' cannot enable a stale ACK',async t=>{
 const {earlier,before,actual,allPoseReads,counts,setGroundStatus}=await setup(t,'outside-boundary-normal','terminal-near');
 const old=earlier.journey('air'),reads=allPoseReads();
 setGroundStatus(status);assert.equal(await earlier.travel('air'),null);
 assert.deepEqual(earlier.journey('air'),old);assert.deepEqual(earlier.saved(),before.pose);assert.equal(earlier.scene(),'air');
 assert.equal(!!earlier.fault(),status===403);assert.equal(!!earlier.locked(),status===403);
 assert.equal(allPoseReads(),reads+1);
 const retry=await earlier.travel('air');
 if(status===503){assert.ok(retry?.ok);assert.equal(retry.pose.stage,'outside');assert.equal(allPoseReads(),reads+2)}
 else{assert.equal(retry,null);assert.equal(allPoseReads(),reads+1)}
 assert.deepEqual((await actual()).pose,before.pose);assert.equal(counts().acks,0);
});
