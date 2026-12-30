// CITY_NATIONAL=1 node official/journey-revision.test.mjs
// No network or user data. The in-memory SQLite database, requests and
// service clock are isolated. Geometry comes from a pinned national reader.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {routeMetres} from '../../../../site/city2d-map-contract.js';
import {createOwnerScene} from '../owner-scene.mjs';
import {liveActor} from './actor.mjs';
import {database} from './isolated.mjs';
import {retirementInventory} from './journey-inventory.mjs';
import {streetRevision} from './journey-footing.mjs';
import {streetGround} from '../../../../site/city2d-rebuild-ground.js';
import {streetX,streetY,verge,contains} from '../../../../site/city2d-rebuild-block.js';
import {bridgeRails,channelHalf,crossesWater} from '../../../../site/city2d-rebuild-links.js';
import {clip} from '../../../../site/city2d-rebuild-physics.js';

const sha=s=>createHash('sha256').update(s).digest('hex');
const home=fileURLToPath(new URL('../candidate',import.meta.url));
function snapshot(root,expected){
 const read=key=>readFileSync(join(root,key));
 const pin=JSON.parse(readFileSync(expected));
 assert.deepEqual(JSON.parse(read('pin.json')),pin);
 return openMapSnapshot({pin,read,acceptCandidate:true});
}
const pinned=await snapshot(process.env.JOURNEY_PARENT??home,
 process.env.JOURNEY_PARENT_PIN??new URL('../review/evidence/pin.json',import.meta.url));
// After the checked-in map advances, the isolated test can still use its
// measured geometry to seed an original-version owner. Paired release tests
// below always require the independently pinned original reader.
const parent=pinned.manifest.stationReview&&!process.env.JOURNEY_PARENT?
 {...pinned,manifest:{...pinned.manifest,stationReview:undefined}}:pinned;
const ref=parent.manifest.districts.find(d=>d.summary.streets.passages&&d.lines.filter(id=>id.startsWith('xlr-')).length>=2);
const area=await parent.district(ref.id);
const [line,removed]=area.metro.lines.filter(l=>l.id.startsWith('xlr-'));
const passage=area.passages[0];

const replacementAssets=new WeakMap();
// Isolated child: drop one other line in the same district. Never write a
// map, approval, deployment receipt, signature or identity to the checkout.
async function replacement(noPassage=false){
 const root=process.env.JOURNEY_PARENT??home,read=key=>readFileSync(join(root,key));
 const manifest=structuredClone(parent.manifest),row=manifest.districts.find(d=>d.id===ref.id);
 const path='districts/'+ref.id+'.json',district=JSON.parse(read(path));
 if(noPassage)district.passages=district.passages.filter(p=>p.id!==passage.id);
 else {
  district.metro.lines=district.metro.lines.filter(l=>l.id!==removed.id);
  district.metro.regional=district.metro.regional.filter(r=>r.line!==removed.id);
  row.lines=row.lines.filter(id=>id!==removed.id);
 }
 const stops=new Set((noPassage?passage.ends:removed.stations).map(s=>s.id));
 for(const place of district.places)for(const block of place.blocks)if(block[9]){
  const list=(Array.isArray(block[9][0])?block[9]:[block[9]]).filter(s=>!stops.has(s[1]));
  if(!list.length)block.length=9;
  else block[9]=list.length===1?list[0]:list;
 }
 const raw=Buffer.from(JSON.stringify(district));
 row.bytes=raw.length;row.digest=sha(raw);
 manifest.revision=noPassage?'isolated-before-passage':'isolated-retirement-test';
 if(!noPassage)manifest.stationReview={parent:parent.pin,retired:[removed.id]};
 const meta=Buffer.from(JSON.stringify(manifest));
 const pin={...parent.pin,revision:manifest.revision,manifestDigest:sha(meta)};
 const childRead=k=>k===path?raw:k==='manifest.json'?meta:read(k);
 const child=await openMapSnapshot({pin,acceptCandidate:true,read:childRead});
 replacementAssets.set(child,childRead);return child;
}
const changed=await replacement();
const actor='isolated-rider',releaseDigest=sha('test-local-release'),bundleDigest=sha('test-local-bundle');
function setup(t,gate,view=changed,prior=parent){
 const {db,set,d1}=database(t);set(actor);
 const tick={motionMs:80000,worldMs:5000000,rate:50,paused:false,protocol:'world63-dual-phase-v1',revision:1};
 const advance=ms=>{assert(ms>=tick.motionMs);tick.worldMs+=50*(ms-tick.motionMs);tick.motionMs=ms};
 const notices=[],redirects=new Map();
 if(gate){
  redirects.set(prior.districtAt(...gate.point),[null,null,null,gate.plotId]);
  db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?)').run(actor,'street',...gate.point,0,1);
 }
 const rows=()=>db.prepare('SELECT * FROM world63_map_journeys_v1 ORDER BY revision').all();
 const row=v=>rows().find(r=>r.revision===v.pin.revision);
 const inventory=async(lines=[removed])=>{
  const {sql,params}=retirementInventory(prior.pin,lines);
  const r=await d1.prepare(sql).bind(...params).first();
  return {...r,blockedLines:JSON.parse(r.blockedLines)};
 };
 const active=()=>releaseDigest;
 function open(v){
  return liveActor({view:v,redirects,activeRelease:active,readClock:()=>({...tick}),
   onJourneyHold:code=>notices.push(code)});
 }
 const binding=(v,action,user)=>({user,action,pin:v.pin,releaseDigest,bundleDigest});
 const env={XILE_DB:d1};
 const call=v=>async(action,body=null,{status=200,user=actor,match=v.pin}={})=>{
  // A fresh instance for each request, including the post-swap restart.
  const handle=createOwnerScene({view:v,openActor:open(v)});
  const origin='https://isolated.invalid',headers={'If-Match':'"'+match.manifestDigest+'"',Origin:origin,
   'Content-Type':'application/json'};
  const request=new Request(origin+'/'+action,{headers,...(body?{method:'POST',body:JSON.stringify(body)}:{})});
  const response=await handle(request,env,binding(v,action,user));
  if(Array.isArray(status))assert(status.includes(response.status),action+' HTTP '+response.status);
  else assert.equal(response.status,status,action+' on '+v.pin.revision);
  return response.json();
 };
 async function pending(){
  const context=binding(view,'pose',actor),a=await open(view)(env,context);
  return ()=>a.finish({scope:a.scope,context,version:a.version,record:null,arrival:null});
 }
 return {db,set,rows,row,inventory,tick,advance,notices,old:call(prior),next:call(view),pending};
}

async function board(w,track){
 const gate=track.stations[0],p=await w.old('pose');
 assert.deepEqual(p.pose.point,gate.point);
 const entry=await w.old('metro',{id:'enter',seq:0,lineId:track.id,stationId:gate.id});
 assert(entry.ok,entry.reason);
 w.advance(entry.pose.proof.readyMs);
 const queue=await w.old('metro',{id:'wait',seq:entry.seq});
 assert(queue.ok,queue.reason);
 w.advance(Math.max(queue.pose.openMs,w.tick.motionMs));
 const riding=await w.old('metro',{id:'board',seq:queue.seq});
 assert(riding.ok,riding.reason);
 assert.equal(riding.pose.stage,'ride');
 return riding;
}
async function exit(w,call,riding){
 w.advance(riding.pose.trip.arriveMs+400);
 const left=await call('metro',{id:'alight',seq:riding.seq});
 assert(left.ok,left.reason);
 const out=await call('metro',{id:'exit',seq:left.seq});
 assert(out.ok,out.reason);
 w.advance(out.pose.proof.readyMs);
 return out;
}
test('parallel child preserves the parent snapshot, guide and indoor feet across overlapping reads',async t=>{
 const w=setup(t);
 w.db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?)').run(actor,'shop:1',420,420,0,1);
 const start=await w.old('pose');
 assert.equal(start.pose.scene,'indoor');
 assert((await w.old('guide',{door:'school'})).ok);
 const original=w.row(parent);
 const [p,m]=await Promise.all([w.next('pose'),w.next('metro')]);
 assert.deepEqual(p.journey,m);
 assert.deepEqual(p.pose,{...start.pose,pin:changed.pin,seq:start.pose.seq+1});
 assert.equal(p.guide,'school');
 assert.equal(p.scope,start.scope);
 assert.equal(w.rows().length,2);
 assert.deepEqual(w.row(parent),original);
 assert.notEqual(w.row(changed).scope,original.scope);
 assert.equal(w.row(changed).seq,original.seq+1);
 assert(!w.row(changed).state_json.includes(actor));
 assert.deepEqual((await w.old('pose')).pose,start.pose);
 assert.equal((await w.next('pose',{action:'exit',points:[],seq:start.pose.seq,pin:changed.pin})).reason,'stale-pose');
 assert((await w.next('guide',{door:'bank'})).ok);
 assert.equal((await w.next('pose')).guide,'bank');
 assert.equal((await w.old('pose')).guide,'school');
 const child=w.row(changed);
 assert((await w.old('guide',{door:'shop'})).ok);
 await w.next('pose',null,{status:503});
 assert.deepEqual(w.row(changed),child);
 assert.deepEqual(w.notices,['parent-progress-changed']);
});

test('unchanged operating train keeps run, boarding time and real exit, stale bodies never board or land',async t=>{
 const w=setup(t,line.stations[0]);
 const trip=await board(w,line),original=w.row(parent);
 await w.next('metro',null,{status:412,match:parent.pin});
 assert.equal(w.rows().length,1);
 const next=await w.next('metro');
 assert.equal(next.seq,trip.seq+1);
 assert.deepEqual(next.saved,{...trip.saved,proof:{...trip.saved.proof,
  revision:changed.pin.revision,manifestDigest:changed.pin.manifestDigest}});
 assert.deepEqual(next.pose.point,trip.pose.point);
 assert.deepEqual(next.clock,trip.clock);
 assert.equal((await w.next('metro',{id:'alight',seq:trip.seq})).reason,'out-of-date');
 assert.equal((await w.next('metro',{id:'board',seq:next.seq,proof:trip.saved.proof})).reason,'invalid-request');
 const leaving=await exit(w,w.next,next);
 const outside=await w.next('metro');
 assert.equal(outside.pose.stage,'outside');
 assert.deepEqual(outside.pose.point,line.stations[1].point);
 const ack={id:'ack',seq:leaving.seq};
 assert((await w.next('metro',ack)).settled);
 assert(!(await w.next('metro',ack)).ok);
 assert.deepEqual((await w.next('pose')).pose.point,line.stations[1].point);
 assert.deepEqual(w.row(parent),original);
});

test('retirement inventory holds riders and unacknowledged exits, then retains their exact settled foot',async t=>{
 const w=setup(t,removed.stations[0]);
 const empty={total:0,active:0,guides:0,inconsistent:0,affectedActive:0,affectedGuides:0,blockedLines:[]};
 assert.deepEqual(await w.inventory(),empty);
 const riding=await board(w,removed);
 const before=w.rows();
 const occupied={...empty,total:1,active:1,affectedActive:1,blockedLines:[removed.id]};
 assert.deepEqual(await w.inventory(),occupied);
 assert.deepEqual(await w.inventory([]),{...empty,total:1,active:1});
 assert.deepEqual(await w.inventory([line]),{...empty,total:1,active:1});
 assert.deepEqual(await w.next('pose',null,{status:503}),{ok:false});
 assert.deepEqual(w.rows(),before);
 const exitRequest=await exit(w,w.old,riding),pending=w.rows();
 assert.equal((await w.old('metro')).pose.stage,'outside');
 await w.next('metro',null,{status:503});
 assert.deepEqual(await w.inventory(),occupied);
 assert.deepEqual(w.rows(),pending);
 assert.deepEqual(w.notices,['retired-line-pending','retired-line-pending']);
 const landed=await w.old('metro',{id:'ack',seq:exitRequest.seq});
 assert(landed.settled);
 const oldFoot=(await w.old('pose')).pose;
 assert.deepEqual(await w.inventory(),{...empty,total:1});
 const after=await w.next('pose');
 assert.deepEqual(after.pose,{...oldFoot,pin:changed.pin,seq:oldFoot.seq+1});
 assert.deepEqual(after.pose.point,removed.stations[1].point);
 assert(after.journey.settled&&!after.journey.pose);
 assert.equal(after.journey.seq,landed.seq+1);
 const denied=await w.next('metro',{id:'enter',seq:after.journey.seq,lineId:removed.id,stationId:removed.stations[1].id});
 assert.equal(denied.reason,'invalid-entrance');
});

test('a waiting rider cannot implicitly board, and a confirmed unchanged exit still needs one handoff',async t=>{
 const gate=line.stations[0],w=setup(t,gate);
 const enter=await w.old('metro',{id:'enter',seq:0,lineId:line.id,stationId:gate.id});
 w.advance(enter.pose.proof.readyMs);
 const waiting=await w.old('metro',{id:'wait',seq:enter.seq});
 w.advance(Math.max(waiting.pose.openMs,w.tick.motionMs));
 const ready=await w.next('metro');
 assert.equal(ready.pose.stage,'platform');
 assert.equal(ready.pose.runId,waiting.pose.runId);
 assert.equal(ready.seq,waiting.seq+1);
 assert.equal((await w.next('metro',{id:'board',seq:waiting.seq})).reason,'out-of-date');
 const accepted=await w.next('metro',{id:'board',seq:ready.seq});
 assert.equal(accepted.pose.stage,'ride');

 const other=setup(t,gate);
 const trip=await board(other,line),out=await exit(other,other.old,trip);
 const pending=await other.next('metro');
 assert.equal(pending.pose.stage,'outside');
 assert.equal(pending.seq,out.seq+1);
 assert.equal((await other.next('metro',{id:'ack',seq:out.seq})).reason,'ground-unconfirmed');
 assert((await other.next('metro',{id:'ack',seq:pending.seq})).settled);
 assert.deepEqual((await other.next('pose')).pose.point,line.stations[1].point);
});

test('walking passage never becomes a train and keeps its own elapsed time and exit',async t=>{
 const [a,b]=passage.ends,w=setup(t,a);
 const enter=await w.old('metro',{id:'enter',seq:0,lineId:passage.id,stationId:a.id,exitId:a.id});
 assert(enter.ok,enter.reason);
 w.advance(enter.pose.proof.readyMs-1);
 const p=await w.next('metro');
 assert.equal(p.pose.proof.kind,'passage');
 assert.equal(p.pose.proof.readyMs,enter.pose.proof.readyMs);
 assert.equal(p.pose.remainingMs,1);
 assert.equal((await w.next('metro',{id:'board',seq:p.seq})).reason,'action-unavailable');
 w.advance(p.pose.proof.readyMs);
 assert((await w.next('metro',{id:'ack',seq:p.seq})).settled);
 assert.deepEqual((await w.next('pose')).pose.point,b.point);
});

test('parent mutation, changed life or expired authority before insert cannot commit a child',async t=>{
 for(const edit of [
  w=>w.old('guide',{door:'school'}),
  w=>w.db.prepare("UPDATE world63_map_journeys_v1 SET state_json=json_set(state_json,'$.guide','shop')").run(),
  w=>w.set(actor,{generation:2}),
  w=>w.set(actor,{cid:'another'}),
  w=>w.set(actor,{lifeStatus:'deceased'}),
  w=>w.db.prepare('UPDATE society_receipts SET world_ms=world_ms+1').run(),
  w=>w.db.prepare('UPDATE society_entities SET revision=revision+1').run()
 ]){
  const w=setup(t);
  await w.old('pose');
  const commit=await w.pending();
  await edit(w);
  assert.equal(await commit(),false);
  assert.equal(w.rows().length,1);
  assert.equal(w.row(changed),undefined);
 }
});

test('prior movement after rollback cannot be lost to a child write, even if a copy has already opened',async t=>{
 const w=setup(t);
 await w.old('pose');
 await w.next('pose');
 const child=w.row(changed);
 const confirm=await w.pending();
 assert((await w.old('guide',{door:'school'})).ok);
 assert.equal(await confirm(),false);
 await w.next('guide',{door:'shop'},{status:503});
 assert.deepEqual(w.row(changed),child);
 assert.deepEqual(w.notices,['parent-progress-changed']);
});

test('a fresh life can start on the child but never inherits an old trip or its private bookmark',async t=>{
 const w=setup(t,line.stations[0]);
 const trip=await board(w,line);
 await w.old('guide',{door:'school'});
 const first=w.row(parent);
 w.set(actor,{generation:2});
 const fresh=await w.next('pose');
 assert(fresh.ok&&fresh.guide===null&&!fresh.journey.pose&&!fresh.journey.saved);
 assert.equal(fresh.journey.seq,0);
 assert.equal((await w.next('metro',{id:'alight',seq:trip.seq})).reason,'out-of-date');
 assert.deepEqual(w.row(parent),first);
 assert.equal(w.row(changed).seq,1);
 w.set(actor,{generation:2,lifeStatus:'deceased'});
 await w.next('pose',null,{status:503});
 assert.equal(w.rows().length,2);
});

test('a removed station guide, stale proof, wrong pin or a rewind leaves the old snapshot intact',async t=>{
 const change=(w,path,value)=>w.db.prepare('UPDATE world63_map_journeys_v1 SET state_json=json_set(state_json,?,?)')
   .run(path,value);
 for(const mutate of [
  w=>change(w,'$.guide',removed.stations[0].id),
  w=>change(w,'$.transit.saved.proof.manifestDigest',sha('another live release')),
  w=>change(w,'$.transit.saved.proof.ticketId','unsupported'),
  w=>change(w,'$.transit.saved.proof.runId','another run'),
  w=>change(w,'$.ground.pose.pin.manifestDigest',sha('another map')),
  w=>change(w,'$.transit.saved.lineId','unknown'),
  w=>w.tick.motionMs=1
 ]){
  const w=setup(t,line.stations[0]);await board(w,line);
  mutate(w);
  const rows=w.rows(),original=JSON.parse(rows[0].state_json),stats=await w.inventory();
  if(original.guide){
   assert.equal(stats.affectedGuides,1);
   assert.deepEqual(stats.blockedLines,[removed.id]);
   assert(!JSON.stringify(stats).includes(original.guide));
  }
  if(original.transit.saved.proof.manifestDigest!==parent.pin.manifestDigest||
    original.ground.pose.pin.manifestDigest!==parent.pin.manifestDigest)assert.equal(stats.inconsistent,1);
  await w.next('pose',null,{status:503});
  assert.deepEqual(w.rows(),rows);
 }
});

test('a lease expiring during handoff grants no room and never changes the original tenancy',async t=>{
 const w=setup(t);
 let lot;
 for(const block of area.blocks()){
  lot=block.lots.find(q=>q.spec.type==='detached'&&!q.spec.unnumbered);
  if(lot)break;
 }
 const lease={until:6,door:lot.id,room:'101',home:lot.id+'#101',floor:1};
 w.set(actor,{lease});
 w.db.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?)').run(actor,lot.id+':1',420,420,0,1);
 const p=await w.old('pose');
 assert.equal(p.pose.scene,'indoor');
 assert.deepEqual(p.units,['101']);
 const original=w.rows(),commit=await w.pending();
 const assets=()=>w.db.prepare('SELECT * FROM society_entities').all(),before=assets();
 w.db.exec("UPDATE society_world SET body=json_set(body,'$.tick',6)");
 assert.equal(await commit(),false);
 assert.deepEqual(w.rows(),original);
 const next=await w.next('pose');
 assert.equal(next.pose.scene,'street');
 assert.deepEqual(next.pose.point,lot.point);
 assert.deepEqual(next.units,[]);
 assert.deepEqual(w.row(parent),original[0]);
 assert.deepEqual(assets(),before);
});

test('a malformed retirement list cannot shadow a retained line or silently grant a new journey',()=>{
 const forged=review=>({...changed,manifest:{...changed.manifest,stationReview:review}});
 for(const review of [
  null,{parent:parent.pin,retired:[line.id]}, {parent:changed.pin,retired:[]},
  {parent:parent.pin,retired:[passage.id]}, {parent:parent.pin,retired:[removed.id,removed.id]},
  {parent:{...parent.pin,unitsPerMetre:1},retired:[removed.id]}
 ])assert.throws(()=>liveActor({view:forged(review)}));
 assert.throws(()=>retirementInventory(parent.pin,[removed,removed]));
});

if(process.env.JOURNEY_CHILD||process.env.JOURNEY_CHILD_PIN)
 test('two independent release pins preserve the actual retained train and hold the retired branch',async t=>{
  const child=await snapshot(process.env.JOURNEY_CHILD,process.env.JOURNEY_CHILD_PIN);
  assert.equal(parent,pinned);
  assert.deepEqual(child.manifest.stationReview.parent,parent.pin);
  const {retired:list,through=[]}=child.manifest.stationReview;
  const retired=new Set([...list,...through.flatMap(r=>r.members)]);
  assert(retired.size);
  let kept,old,merged;
  const plain=new Set(list);
  for(const id of retired){
   assert(!child.lineDistrict(id));
   const district=await parent.district(parent.lineDistrict(id));
   const l=district.metro.lines.find(l=>l.id===id);
   assert(l);
   if(plain.has(id))old??=l;
   else merged??=l;
   kept??=district.metro.lines.find(l=>l.id.startsWith('xlr-')&&child.lineDistrict(l.id));
  }
  kept??=[line,removed].find(l=>child.lineDistrict(l.id));
  assert(kept);
  const target=await child.district(kept.district);
  retainedService(kept,target.metro.lines.find(l=>l.id===kept.id));
  const w=setup(t,kept.stations[0],child);
  const trip=await board(w,kept),before=w.row(parent);
  const next=await w.next('metro');
  assert.equal(next.pose.trip.runId,trip.pose.trip.runId);
  assert.equal(next.pose.trip.boardedMs,trip.pose.trip.boardedMs);
  const leave=await exit(w,w.next,next);
  assert((await w.next('metro',{id:'ack',seq:leave.seq})).settled);
  assert.deepEqual((await w.next('pose')).pose.point,kept.stations[1].point);
  assert.deepEqual(w.row(parent),before);
  for(const route of [old,merged].filter(Boolean)){
   const retiredTrip=setup(t,route.stations[0],child);
   const ride=await board(retiredTrip,route),preserved=retiredTrip.rows();
   await retiredTrip.next('pose',null,{status:503});
   assert.deepEqual(retiredTrip.rows(),preserved);
   const outside=await exit(retiredTrip,retiredTrip.old,ride);
   assert((await retiredTrip.old('metro',{id:'ack',seq:outside.seq})).settled);
   assert.deepEqual((await retiredTrip.next('pose')).pose.point,route.stations[1].point);
  }
  t.diagnostic(JSON.stringify({parent:parent.pin.revision,child:child.pin.revision,retired:list.length,merged:retired.size-list.length,
   retainedTrip:kept.id,retiredTrip:old?.id??null,mergedTrip:merged?.id??null}));
 });

test('a secondary entrance restores the same physical station, without a second service or a new boarding',async t=>{
 let track,station;
 for(const d of parent.manifest.districts){
  if(!d.lines.some(id=>id.startsWith('xlm-')))continue;
  const district=await parent.district(d.id);
  track=district.metro.lines.find(l=>l.stations.some(s=>s.exits?.length));
  if(track){station=track.stations.find(s=>s.exits?.length);break}
 }
 assert(station);
 const gate=station.exits[0],w=setup(t,gate);
 assert.notEqual(gate.id,station.id);
 assert.deepEqual((await w.old('pose')).pose.point,gate.point);
 const entry=await w.old('metro',{id:'enter',seq:0,lineId:track.id,stationId:station.id,exitId:gate.id});
 assert(entry.ok,entry.reason);
 assert.equal(entry.saved.proof.exitId,gate.id);
 const report=await w.inventory([track]);
 assert.deepEqual(report.blockedLines,[track.id]);
 assert.equal(report.affectedActive,1);
 const resumed=await w.next('metro');
 assert.equal(resumed.pose.stage,'enter');
 assert.equal(resumed.pose.stationId,station.id);
 assert.equal(resumed.pose.exitId,gate.id);
 assert.equal(resumed.pose.trip,null);
 assert.equal(resumed.pose.proof.readyMs,entry.pose.proof.readyMs);
 w.advance(resumed.pose.proof.readyMs);
 const platform=await w.next('metro');
 assert.equal(platform.pose.stage,'platform');
 assert.equal(platform.pose.stationId,station.id);
 const leaving=await w.next('metro',{id:'exit:'+gate.id,seq:platform.seq});
 assert(leaving.ok,leaving.reason);
 w.advance(leaving.pose.proof.readyMs);
 assert((await w.next('metro',{id:'ack',seq:leaving.seq})).settled);
 assert.deepEqual((await w.next('pose')).pose.point,gate.point);
});

test('only a newly occupied shoulder moves pedestrian feet onto the same walk and leaves the source unchanged',async t=>{
 const prior=await replacement(true),review={parent:prior.pin,retired:[],addedPassages:[passage.id]};
 const next={...parent,manifest:{...parent.manifest,stationReview:review}};
 const complete=streetGround(area);
 for(const gate of passage.ends){
  const steps=[gate.point,gate.shaft];
  for(const point of steps){
   const w=setup(t,{...gate,point},next,prior);
   const previous=await w.old('pose');
   assert.deepEqual(previous.pose.point,point);
   const original=w.row(prior);
   const presence=()=>w.db.prepare('SELECT * FROM society_presence').all(),publicPosition=presence();
   const state=await w.next('pose');
   assert.equal(state.pose.seq,previous.pose.seq+1);
   assert.equal(state.pose.district,gate.district);
   const expected=point.map((v,k)=>v+Math.sign(gate.point[k]-v)*(point===gate.point?0:38));
   assert.deepEqual(state.pose.point,expected);
   assert(complete.clear(expected,gate.point,8));
   assert(area.at(...expected).walks.some(r=>contains(r,...expected,8)));
   assert.deepEqual((await w.next('pose')).pose,state.pose);
   assert.deepEqual((await w.old('pose')).pose,previous.pose);
   assert.deepEqual(w.row(prior),original);
   assert.deepEqual(presence(),publicPosition);
   assert.deepEqual(w.notices,[]);
  }
  const race=setup(t,{...gate,point:gate.shaft},next,prior);
  await race.old('pose');
  const commit=await race.pending(),before=race.rows();
  race.db.exec('UPDATE society_presence SET vehicle=1');
  assert.equal(await commit(),false);
  assert.deepEqual(race.rows(),before);

  const far=gate.shaft.map((v,k)=>v-Math.sign(gate.point[k]-v)*26);
  for(const [point,vehicle,version] of [[far,0,next],[gate.shaft,1,next],
   [gate.shaft,0,{...parent,manifest:{...parent.manifest,stationReview:{...review,addedPassages:[]}}}]]){
   const w=setup(t,{...gate,point},version,prior);
   assert.deepEqual((await w.old('pose')).pose.point,point);
   w.db.prepare('UPDATE society_presence SET vehicle=?').run(vehicle);
   const original=w.rows();
   await w.next('pose',null,{status:503});
   assert.deepEqual(w.rows(),original);
   assert.deepEqual(w.notices,['unverified-street-clearance']);
  }
 }
});

test('both bridge axes preserve clear feet and reject wet ground, old walls, unknown tiles or crossing a rail',async()=>{
 const district=ref.id,i=120,j=137;
 for(const axis of [0,1]){
  const edge=[i,j,axis],n=1-axis;
  const added=[[district,...edge]],review={addedRoads:added,addedBridges:added};
  const origin=[streetX(i),streetY(j)];
  const channel=offset=>[-500,500].map(delta=>origin.map((v,k)=>v+(k===axis?offset:delta)));
  const pose=point=>({district,point});
  const fixture=({wet=400,known=true,wall=[],districtAt=()=>district}={})=>{
   const area={passages:[],at:()=>null,around:()=>known?[{lots:wall}]:[],
    footways:{roads:[edge],bridges:[{edge,water:'isolated',channel:channel(wet)}]}};
   return {districtAt,district:()=>area};
  };
  for(const rail of bridgeRails(edge)){
   const sign=Math.sign(rail[n]-origin[n]);
   const p=origin.map((v,k)=>k===axis?v+220:v+sign*(verge-3));
   const q=origin.map((v,k)=>k===axis?v+220:v+sign*(verge-14-1/1024));
   const project=streetRevision(fixture(),review);
   assert.deepEqual(await project(pose(p)),q);
   assert.deepEqual(await project(pose(q)),q);
   const beyond=p.map((v,k)=>v+(k===n?5*sign:0));
   await assert.rejects(project(pose(beyond)));
   for(const options of [{known:false},{wet:220},{wall:[{rect:[...q,1,1]}]},
    {districtAt:(x,y)=>[x,y][n]===q[n]?null:district}]){
    await assert.rejects(streetRevision(fixture(options),review)(pose(p)));
   }
   await assert.rejects(streetRevision(fixture(),{addedRoads:added})(pose(p)));
  }
  assert.throws(()=>streetRevision(fixture(),{addedBridges:added}));
  assert.throws(()=>streetRevision(fixture(),{addedRoads:[...added,...added]}));
 }
});

if(process.env.JOURNEY_CHILD||process.env.JOURNEY_CHILD_PIN)
 test('each new shoulder and bridge can only project from real, independently measured prior ground',async t=>{
  const child=await snapshot(process.env.JOURNEY_CHILD,process.env.JOURNEY_CHILD_PIN);
  const review=child.manifest.stationReview;
  assert.deepEqual(review.parent,pinned.pin);
  const {nativeProjection}=await import('../../../../site/city2d-rebuild-native.js');
  const {expand}=await import('../../../../site/city2d-roam.js');
  const {region,simulate}=await import('../../../../site/city2d-region.js');
  const original=nativeProjection(pinned).streets(expand(region(simulate(0)),0,()=>{}));
  const project=streetRevision(child,review,original);
  const ids=new Set(review.addedPassages),bridges=new Set(review.addedBridges.map(row=>row.join('/')));
  const merged=new Map((review.through??[]).flatMap(q=>q.members.map(id=>[id,q])));
  const retired=new Set([...review.retired,...merged.keys()]);
  const urban=new Set((review.crossTown??[]).map(q=>q.id));
  const summary={formerStations:0,retainedLines:0,entrances:0,reusedEntrances:0,urbanGates:0,gates:0,recovered:0,occupiedBefore:0,
    rails:0,railRecovered:0,railWet:0,railBlocked:0};
  for(const row of child.manifest.districts){
   const district=row.id;
   if(row.digest===pinned.ref(district).digest)continue;
   const area=await child.district(district),previous=await pinned.district(district);
   const before=streetGround(previous,original),now=streetGround(area,original);
   // A station may have multiple public doors. Every old settled landing
   // keeps its exact coordinate, including those on a retired branch.
   const lines=new Map(area.metro?.lines.map(l=>[l.id,l]));
   for(const track of previous.metro?.lines??[]){
    if(retired.delete(track.id)){
     assert(!lines.has(track.id));
     const corridor=merged.get(track.id);
     if(corridor){
      const newLine=lines.get(corridor.id);
      assert.equal(corridor.district,district);
      const doors=newLine.stations.flatMap(s=>[s,...(s.exits??[])]);
      for(const old of track.stations.flatMap(s=>[s,...(s.exits??[])])){
       const gate=doors.find(g=>g.id===old.id);
       assert(gate,'missing through entrance '+old.id);
       for(const k of ['point','shaft','rect','plotId','district'])assert.deepEqual(gate[k],old[k]);
       summary.reusedEntrances++;
      }
     }else summary.formerStations+=track.stations.length;
    }else{
     retainedService(track,lines.get(track.id));
     summary.retainedLines++;
    }
    for(const station of track.stations)for(const gate of [station,...(station.exits??[])]){
     assert(before.clear(gate.point,gate.point,8),gate.id);
     assert(now.clear(gate.point,gate.point,8),gate.id);
     summary.entrances++;
    }
   }
   for(const id of area.metro?.crossTown??[]){
    assert(urban.delete(id));
    assert(!pinned.lineDistrict(id));
    for(const gate of lines.get(id).stations.flatMap(s=>[s,...(s.exits??[])])){
     summary.urbanGates++;
     assert.deepEqual(await project({district,point:gate.point}),gate.point);
     assert(!now.clear(gate.shaft,gate.shaft,8));
     assert(before.clear(gate.shaft,gate.shaft,8));
     const next=await project({district,point:gate.shaft});
     assert(before.clear(gate.shaft,next,8));
     assert(now.clear(next,gate.point,8));
     assert(area.at(...next).walks.some(r=>contains(r,...next,8)));
     assert.equal(Math.hypot(next[0]-gate.shaft[0],next[1]-gate.shaft[1]),38);
    }
   }
   for(const p of area.passages)if(ids.delete(p.id)){
    assert(!previous.passages.some(old=>old.id===p.id));
    for(const gate of p.ends){
     summary.gates++;
     assert.deepEqual(await project({district,point:gate.point}),gate.point);
     assert(!now.clear(gate.shaft,gate.shaft,8));
     if(!before.clear(gate.shaft,gate.shaft,8)){summary.occupiedBefore++;continue}
     const next=await project({district,point:gate.shaft});
     assert(before.clear(gate.shaft,next,8));
     assert(now.clear(next,gate.point,8));
     assert(area.at(...next).walks.some(r=>contains(r,...next,8)));
     assert.equal(Math.hypot(next[0]-gate.shaft[0],next[1]-gate.shaft[1]),38);
     summary.recovered++;
    }
   }
   for(const {edge} of area.footways?.bridges??[])if(bridges.delete([district,...edge].join('/'))){
    assert(!previous.footways?.bridges?.some(b=>b.edge.join('/')===edge.join('/')));
    for(const [side,[x,y,w,h]] of bridgeRails(edge).entries())for(const part of [.2,.5,.8]){
     summary.rails++;
     const point=[x+w*(edge[2] ? .5 : part),y+h*(edge[2]?part:.5)];
     assert(!now.clear(point,point,8));
     // The centre of a six-unit rail is three units from the nearest
     // edge. Compare the minimum safe separation against the actual parent.
     const target=[...point];
     target[1-edge[2]]+=(side?-1:1)*(3+8+1/1024);
     const [a,b]=point,[c,d]=target;
     const path=[Math.min(a,c),Math.min(b,d),Math.abs(c-a),Math.abs(d-b)];
     const wet=crossesWater(point,target)||area.footways.bridges.some(r=>clip(path,...r.channel,channelHalf+8));
     if(wet||!before.clear(point,target,8)||!now.clear(target,target,8)){
      await assert.rejects(project({district,point}),/ground change not proven/);
      if(wet)summary.railWet++;else summary.railBlocked++;
      continue;
     }
     const next=await project({district,point});
     assert.deepEqual(next,target);
     assert(before.clear(point,next,8));
     assert(now.clear(next,next,8));
     assert.equal(point[edge[2]],next[edge[2]]);
     summary.railRecovered++;
    }
   }
  }
  assert.equal(ids.size,0);
  assert.equal(bridges.size,0);
  assert.equal(retired.size,0);
  assert.equal(urban.size,0);

  t.diagnostic(JSON.stringify(summary));
 });

if(process.env.JOURNEY_CHILD||process.env.JOURNEY_CHILD_PIN)
 test('a retained street entrance opens a reviewed detour with one commit and reloads every bend',async t=>{
  const child=await snapshot(process.env.JOURNEY_CHILD,process.env.JOURNEY_CHILD_PIN);
  assert.deepEqual(child.manifest.stationReview.parent,pinned.pin);
  let match;
  for(const row of child.manifest.districts){
   if(row.digest===pinned.ref(row.id).digest||!row.lines.some(id=>id.startsWith('xlr-')))continue;
   const area=await child.district(row.id);
   for(const line of area.metro.lines){
    if(!line.id.startsWith('xlr-'))continue;
    for(const s of line.stations){
     const link=s.transfers?.find(q=>q.via?.length&&!q.lineId.startsWith('xlt-'));
     if(!link)continue;
     const old=await pinned.district(row.id);
     const gate=old.metro?.lines.flatMap(q=>q.stations).find(q=>q.id===s.id);
     if(!gate)continue;
     const target=area.metro.lines.find(l=>l.id===link.lineId).stations.find(q=>q.id===link.stationId);
     match={line,s,link,gate,target};
     break;
    }
    if(match)break;
   }
   if(match)break;
  }
  if(!match)return t.skip('this pair of pins has no measured bend at a retained regional gate');
  const {line,s,link,gate,target}=match;
  assert.deepEqual(gate.point,s.point);
  const w=setup(t,gate,child),before=await w.old('pose');
  assert.deepEqual(before.pose.point,gate.point);
  const preserved=w.row(parent),initial=await w.next('pose');
  assert.deepEqual(initial.pose.point,gate.point);
  const enter=await w.next('metro',{id:'enter',seq:initial.journey.seq,lineId:line.id,stationId:s.id});
  assert(enter.ok,enter.reason);
  w.advance(enter.pose.proof.readyMs);
  const request={id:'transfer:'+link.lineId+':'+link.stationId,seq:enter.seq};
  const start=await w.next('metro',request);
  assert(start.ok,start.reason);
  const active=w.row(child),proof=start.pose.proof;
  assert.equal((await w.next('metro',request)).reason,'out-of-date');
  assert.equal((await w.next('metro',{...request,seq:start.seq,via:[]})).reason,'invalid-request');
  const first=s.access.findIndex(([x,y])=>x===s.shaft[0]&&y===s.shaft[1]);
  assert(first>=0);
  const walk=(a,b)=>Math.ceil(routeMetres([a,b])/1.4*1000);
  const lift=dz=>4000+Math.ceil(dz/2*1000);
  let at=proof.startedMs+(s.galleryDepthM?lift(s.depthM-s.galleryDepthM)+lift(s.galleryDepthM-12):lift(s.depthM-12));
  for(let i=first+1;i<s.access.length;i++)at+=walk(s.access[i-1],s.access[i]);
  let p=s.shaft;
  for(const turn of link.via){
   at+=walk(p,turn);p=turn;w.advance(at);
   const {journey,pose}=await w.next('pose');
   assert.deepEqual(pose.point,gate.point);
   assert.equal(journey.pose.stage,'transfer');
   assert.equal(journey.pose.depthM,12);
   assert.deepEqual(journey.pose.point,turn);
   assert.equal(journey.pose.remainingMs,proof.readyMs-at);
   assert.deepEqual(w.row(child),active);
  }
  w.advance(proof.readyMs);
  const arrived=await w.next('metro');
  assert.equal(arrived.pose.stage,'platform');
  assert.deepEqual(arrived.pose.point,target.platform);
  const out=await w.next('metro',{id:'exit',seq:start.seq});
  assert(out.ok,out.reason);
  w.advance(out.pose.proof.readyMs);
  assert((await w.next('metro',{id:'ack',seq:out.seq})).settled);
  assert.deepEqual((await w.next('pose')).pose.point,target.point);
  assert.deepEqual(w.row(parent),preserved);
  assert.deepEqual((await w.old('pose')).pose,before.pose);
  t.diagnostic(JSON.stringify({line:line.id,station:s.id,to:target.id,turns:link.via.length}));
 });


// Compare every prior track, timetable, station, primary/secondary entrance
// and access segment. Opening a new passage cannot change an old passage.
function retainedService(before,after){
 const plain=line=>({...line,stations:line.stations.map(({transfers,...s})=>s)});
 assert.deepEqual(plain(after),plain(before));
 for(const [k,station] of before.stations.entries())for(const old of station.transfers??[]){
  const found=after.stations[k].transfers?.find(q=>q.lineId===old.lineId&&q.stationId===old.stationId);
  assert.deepEqual(found,old);
 }
}

test('official shared lobby uses verified floor geometry, a single CAS and an origin that survives cold workers',async t=>{
 let district,hub;
 for(const d of parent.manifest.districts){
  if(!d.lines.some(id=>id.startsWith('xlu-')))continue;
  district=await parent.district(d.id);
  hub=district.metro.city.stations.find(h=>h.lines.length===2);
  if(hub)break;
 }
 assert(hub);
 const lines=structuredClone(district.metro.lines);
 const [[a,s],[b,u]]=hub.lines.map(id=>{
  const l=lines.find(l=>l.id===id);
  return [l,l.stations.find(s=>s.hub===hub.id)];
 });
 for(const [gate,line,other] of [[s,b,u],[u,a,s]]){
  gate.transfers=[{lineId:line.id,stationId:other.id,lineName:line.name,stationName:other.name,
   viaM:12,shaft:[...other.shaft]}];
 }
 const action='transfer:'+b.id+':'+u.id;
 function service(v,blocked=false){
  // Only the in-memory test double receives the proposed public links.
  // Deliberately disrupt one floor aisle to test the physical attestation.
  const metro=structuredClone({...district.metro,lines});
  if(blocked)metro.lines.find(l=>l.id===b.id).stations.find(q=>q.id===u.id).access[1][0]++;
  const live={...district,metro};
  return {...v,cached:id=>id===district.district?live:v.cached(id),
    district:(id,pin)=>id===district.district?Promise.resolve(live):v.district(id,pin)};
 }
 const prior=service(parent),next=service(changed),w=setup(t,s,next,prior);
 const hold=w.db.prepare('SELECT * FROM society_presence').all();
 const enter=await w.old('metro',{id:'enter',seq:0,lineId:a.id,stationId:s.id});
 assert(enter.ok,enter.reason);
 w.advance(enter.pose.proof.readyMs);
 const ready=await w.old('metro');
 assert(ready.actions.some(r=>r.id===action));
 const change={id:action,seq:ready.seq};
 const replies=await Promise.all([w.old('metro',change,{status:[200,409]}),w.old('metro',change,{status:[200,409]})]);
 assert.equal(replies.filter(q=>q.ok).length,1);
 const started=replies.find(q=>q.ok);
 assert.equal(started.pose.stage,'transfer');
 assert.equal(started.pose.proof.viaM,12);
 assert.equal(started.pose.proof.fromLineId,a.id);
 const previous=w.row(prior),oldPose=await w.old('pose');
 assert.deepEqual(oldPose.pose.point,s.point);
 const inventory=await w.inventory([a,b]);
 assert.equal(inventory.affectedActive,1);
 assert.equal(inventory.inconsistent,0);
 assert.deepEqual(inventory.blockedLines,[a.id,b.id].sort());
 w.advance(started.pose.proof.readyMs-1);
 const restored=await w.next('metro');
 assert.equal(restored.pose.stage,'transfer');
 assert.equal(restored.pose.remainingMs,1);
 assert.equal(restored.seq,started.seq+1);
 assert.equal((await w.next('metro',{id:'wait',seq:restored.seq})).reason,'action-unavailable');
 w.advance(started.pose.proof.readyMs);
 const reached=await w.next('metro');
 assert.equal(reached.pose.stage,'platform');
 assert.equal(reached.pose.lineId,b.id);
 assert.deepEqual(reached.pose.point,u.platform);
 const exit=await w.next('metro',{id:'exit',seq:reached.seq});
 assert(exit.ok,exit.reason);
 w.advance(exit.pose.proof.readyMs);
 assert((await w.next('metro',{id:'ack',seq:exit.seq})).settled);
 assert.deepEqual((await w.next('pose')).pose.point,u.point);
 assert.deepEqual(w.row(prior),previous);
 assert.deepEqual(w.db.prepare('SELECT * FROM society_presence').all(),hold);

 const blocked=setup(t,s,service(changed,true),prior);
 const e=await blocked.old('metro',{id:'enter',seq:0,lineId:a.id,stationId:s.id});
 blocked.advance(e.pose.proof.readyMs);
 const before=await blocked.next('metro');
 assert(!before.actions.some(q=>q.id===action));
 assert.equal((await blocked.next('metro',{id:action,seq:before.seq})).reason,'action-unavailable');
});


test('an absorbed train cannot grant admission on its successor, even at the identical old door',async t=>{
 const id='xlr-through-isolated',district=removed.district;
 const review={parent:parent.pin,retired:[],through:[{id,district,members:[removed.id]}]};
 const child={...changed,lineDistrict:key=>key===id?district:changed.lineDistrict(key),
   manifest:{...changed.manifest,stationReview:review}};
 const w=setup(t,removed.stations[0],child);
 await board(w,removed);
 const preserved=w.rows();
 await w.next('pose',null,{status:503});
 assert.deepEqual(w.rows(),preserved);
 assert.deepEqual(w.notices,['retired-line-pending']);
});

test('only declared urban station and exit plots can resolve a new primary or secondary shaft overlap',async()=>{
 const district=area.district,id='xlr-through-isolated';
 const [main,secondary]=passage.ends.map((s,i)=>({...s,id:'xlr-urban-isolated-'+i}));
 const replace=b=>b&&({...b,stations:b.stations?.map(s=>s.id===passage.ends[0].id?main:
   s.id===passage.ends[1].id?secondary:s)});
 const last={...removed.stations[0],id:'xlr-urban-isolated-2'};
 const line={id,district,stations:[{...main,exits:[secondary]},last]};
 const plots=[[main.plotId,main.name,secondary.plotId],[removed.stations[0].plotId,removed.stations[0].name]];
 const data={...area,at:(x,y)=>replace(area.at(x,y)),around:r=>area.around(r).map(replace),
   metro:{...area.metro,crossTown:[id],lines:[line]}};
 const view={districtAt:parent.districtAt,district:()=>data};
 const project=streetRevision(view,{crossTown:[{id,district,plots}]});
 for(const end of [main,secondary]){
  const pose={district,point:end.shaft};
  const q=await project(pose);
  assert.equal(Math.hypot(q[0]-end.shaft[0],q[1]-end.shaft[1]),38);
  assert.deepEqual(await project({district,point:end.point}),end.point);
  const wrong=structuredClone(plots);
  wrong[0][end===main?0:2]='wrong-plot';
  await assert.rejects(streetRevision(view,{crossTown:[{id,district,plots:wrong}]})(pose));
  await assert.rejects(streetRevision(view,{})(pose));
 }
});

test('signed child with changed administrative lookup keeps original ordinary coordinate and source pin through true SQLite cold reads',async t=>{
 const {savedLocationNotice}=await import('../../../../site/city2d-rebuild-session.js');
 const gate=passage.ends[0],point=gate.point,oldDistrict=parent.districtAt(...point),lookup=changed.districtAt;
 for(const classification of [null,'YD-OTHER-DISTRICT']){
  const revised={...changed,districtAt:(x,y)=>x===point[0]&&y===point[1]?classification:lookup(x,y)};
  const w=setup(t,gate,revised,parent);
  const before=await w.old('pose'),old=w.row(parent);
  assert.deepEqual(before.pose.point,point);
  const after=await w.next('pose');
  assert.deepEqual(after.pose.point,point);assert.equal(after.pose.seq,before.pose.seq+1);
  assert.deepEqual(after.locationPending,{pin:parent.pin,district:oldDistrict,point,currentDistrict:classification});
  const notice=savedLocationNotice(after,after.pose);
  assert.equal(notice.unresolved,classification===null);assert(notice.text.includes(parent.pin.revision));
  assert(notice.text.includes(point.join(', ')));
  assert.throws(()=>savedLocationNotice({...after,locationPending:{...after.locationPending,point:[1,2]}},after.pose),/invalid historical/);
  const stored=JSON.parse(w.row(revised).state_json);
  assert.deepEqual(stored.ground.sourceLocation,{pin:parent.pin,district:oldDistrict,point});
  assert.deepEqual((await w.next('pose')).locationPending,after.locationPending);
  assert.deepEqual(w.row(parent),old);assert.deepEqual((await w.old('pose')).pose,before.pose);
  assert.deepEqual(w.notices,[]);
  if(classification===null){
   w.advance(w.tick.motionMs+1000);
   const refused=await w.next('pose',{pin:revised.pin,action:'move',seq:after.pose.seq,points:[[point[0]+2,point[1]]]});
   assert.equal(refused.ok,false);assert.equal(refused.reason,'unknown-district');
   assert.deepEqual((await w.next('pose')).pose,after.pose);
  }
 }
});

test('same exact authenticated life tag spans pinned map revisions, while same public scope changed CID cannot inherit old local pending journal',async t=>{
 const {ordinaryOutbox,openRebuildSession}=await import('../../../../site/city2d-rebuild-session.js');
 const vals=new Map(),descriptors=['window','sessionStorage'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]);
 Object.defineProperty(globalThis,'window',{value:globalThis,configurable:true});
 Object.defineProperty(globalThis,'sessionStorage',{value:{getItem:k=>vals.get(k)??null,setItem:(k,v)=>vals.set(k,v),removeItem:k=>vals.delete(k)},configurable:true});
 t.after(()=>{for(const [k,d] of descriptors){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]}});
 const gate=passage.ends[0],w=setup(t,gate),before=await w.old('pose');
 assert.match(before.ordinaryLocalLife,/^[a-f0-9]{64}$/);
 const old=ordinaryOutbox(before.scope,parent.pin,before.ordinaryLocalLife);
 const pavement=streetGround(area),pending=[[2,0],[-2,0],[0,2],[0,-2]]
  .map(([x,y])=>[gate.point[0]+x,gate.point[1]+y]).find(q=>pavement.clear(gate.point,q,8));
 assert(pending,'real physically legal signed walkway stride');
 const base='/world63-map/'+changed.pin.revision+'/',read=replacementAssets.get(changed);
 const oldBase='/world63-map/'+parent.pin.revision+'/',oldRead=p=>readFileSync(join(process.env.JOURNEY_PARENT??home,p));
 let posts=0,oldAttempts=0;
 t.mock.method(globalThis,'fetch',async(path,options={})=>{
  if(path.startsWith(oldBase)){
   const part=path.slice(oldBase.length);
   if(part==='scene/pose'){
    // The local avatar made a legal actual stride, but its original
    // transport was interrupted before an owner receipt existed.
    if(options.body){oldAttempts++;return new Response(null,{status:504})}
    return Response.json(await w.old('pose'));
   }
   return new Response(oldRead(part));
  }
  assert(path.startsWith(base));if(options.body)posts++;
  const part=path.slice(base.length);
  if(part==='scene/pose')return Response.json(await w.next('pose'));
  return new Response(read(part));
 });
 const oldSession=await openRebuildSession({pin:parent.pin,mode:'approved',reviewedManifestDigest:parent.pin.manifestDigest});
 oldSession.mark(pending);assert.equal(await oldSession.flush(true),false);
 assert.deepEqual(oldSession.street(),pending);assert.deepEqual(oldSession.saved().point,before.pose.point);
 assert.equal(oldAttempts,1);assert.deepEqual(old.read().request.points.at(-1),pending);
 const oldRow=w.row(parent),newer=await w.next('pose');
 assert.equal(newer.ordinaryLocalLife,before.ordinaryLocalLife);
 assert.equal(newer.scope,before.scope);
 assert.deepEqual(newer.pose.point,before.pose.point);
 const current=ordinaryOutbox(newer.scope,changed.pin,newer.ordinaryLocalLife);
 assert.equal(current.read(),null);
 assert.deepEqual(current.historical(),{pin:parent.pin,scene:'street',point:pending});
 const [oldKey,raw]=[...vals].find(([k])=>k.startsWith('xl-ordinary-movement-v2:')),bad=JSON.parse(raw);
 bad.tail=[[1e308,1e308]];vals.set(oldKey,JSON.stringify(bad));
 assert.equal(current.historical(),null);assert.equal(old.read(),null);
 vals.set(oldKey,raw);
 const binding={pin:changed.pin,mode:'approved',reviewedManifestDigest:changed.pin.manifestDigest};
 const cold=await openRebuildSession(binding);
 assert.deepEqual(cold.street(),newer.pose.point);assert.equal(cold.fault(),null);
 assert(cold.historicPendingNotice().includes(pending.join(', ')));
 assert(cold.historicPendingNotice().includes(parent.pin.revision));assert.equal(posts,0);
 assert.deepEqual(w.row(parent),oldRow);
 // Real original identity row changed CID alone; public visual scope uses
 // UID/generation/epoch and remains the same, so it is not sufficient.
 w.db.prepare("UPDATE society_entities SET revision=revision+1,body=json_set(body,'$.cid',?) WHERE kind='people' AND entity_id=?")
  .run('new-isolated-cid',actor);
 const replacement=await w.next('pose');
 assert.equal(replacement.scope,newer.scope);
 assert.notEqual(replacement.ordinaryLocalLife,newer.ordinaryLocalLife);
 const stranger=ordinaryOutbox(replacement.scope,changed.pin,replacement.ordinaryLocalLife);
 assert.equal(stranger.historical(),null);assert.equal(stranger.read(),null);
 assert.equal(ordinaryOutbox(newer.scope,changed.pin,null).historical(),null);
 assert.equal(ordinaryOutbox('9'.repeat(64),changed.pin,newer.ordinaryLocalLife).historical(),null);
 // Forging an index pointer to another CID or another map record still
 // cannot manufacture a same-life read; neither key is a server authority.
 const indexKey='xl-ordinary-movement-life-v1:'+replacement.ordinaryLocalLife;
 const previousIndex=JSON.parse(vals.get('xl-ordinary-movement-life-v1:'+newer.ordinaryLocalLife));
 vals.set(indexKey,JSON.stringify({...previousIndex,life:replacement.ordinaryLocalLife}));
 assert.equal(stranger.historical(),null);
 const fresh=await openRebuildSession(binding);
 assert.equal(fresh.historicPendingNotice(),null);assert.equal(posts,0);
 assert.deepEqual(w.row(parent),oldRow);assert.equal(oldAttempts,1);
});
