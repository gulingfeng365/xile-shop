import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createRegionalBusEvidenceReader,regionalBusEvidenceAuthority} from './world63-regional-bus-evidence-bridge.mjs';
const fx=JSON.parse(readFileSync(new URL('./fixtures/world63-regional-r850-native-schema.json',import.meta.url),'utf8')),busDDL=readFileSync(new URL('./world63-bus-motion.sql',import.meta.url),'utf8');
const epochId='national-initial-world.formal.v1',epochAt=1000,uid='fixture-transfer',cid='fixture-transfer-cid',otherUid='fixture-other',otherCid='fixture-other-cid',top='a'.repeat(64),geom='b'.repeat(64),payload='c'.repeat(64),route='apricot-city-v2/1/0',station='fixture-stop',vehicle='apricot-city-v2/1';
const epoch=epochId+':'+epochAt;
const selection={route,station},baseScope={uid,cid,generation:1,epochId,epochAt,worldVersion:1,worldMs:2000,clockRevision:2,motionMs:1000,topologyHash:top,groundRevision:7,serverRealMs:2000};
const stop={route,station,footX:1040,footY:1000,doorX:1040,doorY:1020,geometryDigest:geom,groundRevision:7};
const pin={epoch,vehicleId:vehicle,route,cycle:4,captureId:'fixture-capture',surfaceToken:'fixture-surface',geometryDigest:geom,worldVersion:1,revision:2,groundRevision:7,surfaceVersion:1,motionMs:1000,worldMs:2000};
const frame={surfaceToken:pin.surfaceToken,source:'committed-vehicle-frame',route,vehicleId:vehicle,cycle:4,atStop:station,nextStop:'fixture-destination',arrivalPhase:2000,x:1040,y:1050,angle:0,doorX:1040,doorY:1020,epoch,version:1,revision:2,motionMs:1000,worldMs:2000,surfaceVersion:1,safe:true,speed:0,stillSince:950,doorOpen:true};
const surface={route,cycle:4,coverage:{vehicles:true,parked:true,pedestrians:true,closures:true},bodies:[],inventory:{model:'v-city',capacity:4,reserved:0,external:[],seats:['v-city:1','v-city:2','v-city:3','v-city:4']}};
function boardOther(db){
   db.prepare('INSERT INTO world63_bus_motion VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(otherUid,otherCid,1,epoch,geom,2,1,'fixture-existing-foot',1900,900,1040,1000,null);
   db.prepare('INSERT INTO world63_confirmed_bus_rides VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run('fixture-original-lease','fixture-boarding','fixture-existing-foot',2,otherUid,otherCid,1,epoch,'apricot-city-v2/verified-frame/1',geom,route,vehicle,'v-city:1',4,station,'fixture-destination',2000,1000,2000,1040,1000,null,null);
   assert.equal(db.prepare("SELECT lease FROM world63_bus_motion WHERE uid=?").get(otherUid).lease,'fixture-original-lease');assert.equal(db.prepare('SELECT frame FROM world63_bus_board_evidence').get().frame,pin.captureId);
}
function setup({installed=false,takeSeat=false}={}){
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
 for(const type of ['table','index','trigger'])for(const o of fx.rows.filter(x=>x.type===type))db.exec(o.sql);
 for(const [u,c] of [[uid,cid],[otherUid,otherCid]]){db.prepare('INSERT INTO users VALUES(?,?,?,?,?,?)').run(u,u,'fixture','fixture',0,'2000-01-01');db.prepare('INSERT INTO society_entities VALUES(?,?,?,?)').run('people',u,1,JSON.stringify({cid:c,generation:1}))}
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run('',epochId,'initial-national-world',0,1,epochAt);
 db.prepare('INSERT INTO society_world VALUES(?,?,?)').run(1,1,JSON.stringify({format:2,now:epochAt,tick:0}));
 db.prepare('INSERT INTO world63_formal_motion_static_revision_v1 VALUES(?,?,?,?,?,?,?,?,?,?)').run(epochId,epochAt,1,'d'.repeat(64),top,'e'.repeat(64),'f'.repeat(64),null,null,'[]');
 const add=(request,seq,kind,real,x0,x)=>db.prepare('INSERT INTO world63_formal_motion_receipts VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(epochId,epochAt,'player',uid,cid,1,request,seq,kind,1,real,real,top,x0,1000,x,1000,'fixture-original-walk',payload);
 add('fixture-anchor',-1,'approved-test-anchor',1000,1000,1000);add('fixture-formal-walk',0,'walk',1800,1000,1040);
 if(installed){
  db.exec(busDDL);
  db.prepare('INSERT INTO world63_bus_surfaces VALUES(?,?,?,?,?,?,?,?)').run(epoch,vehicle,2,1,1000,1,pin.surfaceToken,JSON.stringify(surface));
  db.prepare('INSERT INTO world63_bus_vehicle_frames VALUES(?,?,?,?,?,?,?,?,?,?)').run(epoch,vehicle,2,1,2000,1000,1,7,pin.captureId,JSON.stringify(frame));
  if(takeSeat)boardOther(db);
 }
 let reads=0,calls=0,scope={...baseScope};
 const wrap={prepare(q){assert.match(q.trim(),/^(SELECT|WITH)/i);reads++;const stm=db.prepare(q);return {first:async()=>stm.get()??null,all:async()=>({results:stm.all()}),bind(...a){return{first:async()=>stm.get(...a)??null,all:async()=>({results:stm.all(...a)})}}}}};
 const reader=(opts={})=>createRegionalBusEvidenceReader({db:wrap,readScope:async()=>({...scope}),surveyStop:async()=>({...stop}),clearPath:async()=>true,currentVehiclePin:async()=>{calls++;return {...pin}},projectBusHull:async(s,f)=>({x:f.x,y:f.y,c:Math.cos(f.angle),s:Math.sin(f.angle),halfLength:120,halfWidth:30}),...opts},regionalBusEvidenceAuthority);
 const snapshot=()=>JSON.stringify(Object.fromEntries(['society_world','society_entities','world63_formal_motion_heads','world63_formal_motion_receipts',...(installed?['world63_bus_motion','world63_bus_vehicle_frames','world63_bus_surfaces','world63_confirmed_bus_rides','world63_bus_board_evidence']:[])].map(t=>[t,db.prepare('SELECT * FROM '+t).all()])));
 return {db,wrap,reader,snapshot,scope,n:()=>reads,calls:()=>calls};
}
test('current exact motion owner foot observation is reusable for existing role without creating new origin; actual current missing bus schema denied',async()=>{
 const w=setup();try{const before=w.snapshot(),r=await w.reader()(selection);assert.equal(r.status,'formal-foot-observed-bus-owner-missing');assert.equal(r.formalFootObserved,true);assert.equal(r.busOwnerSchemaMissing.length,7);assert.equal(r.vehicleFrameObserved,false);assert.equal(r.mayBoard,false);assert.equal(r.publicTransitCoverage,false);assert.equal(w.calls(),0);assert.equal(w.snapshot(),before);assert.equal(w.n(),3);assert.ok(!JSON.stringify(r).includes(uid));
 }finally{w.db.close()}
});
test('original isolated bus motion/board triggers plus sealed frame and seat owner positive read; no new seat or motion cursor granted',async()=>{
 const w=setup({installed:true,takeSeat:true});try{const before=w.snapshot(),r=await w.reader()(selection);assert.equal(r.status,'paired-owner-observation-only');assert.equal(r.formalFootObserved,true);assert.equal(r.vehicleFrameObserved,true);assert.equal(r.seatStatus,'sealed-owner-inventory');assert.equal(r.confirmedSameRun,1);assert.equal(r.boardableSeatCount,3);assert.equal(r.publicTransitCoverage,false);assert.equal(r.sweptCoverage,false);assert.equal(r.mayBoard,false);assert.equal(r.mayWrite,false);assert.equal(w.snapshot(),before);
 }finally{w.db.close()}
});
test('no double citizen cursor: an existing bus foot stream blocks formal old-role bridge',async()=>{
 const w=setup({installed:true});try{w.db.prepare('INSERT INTO world63_bus_motion VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').run(uid,cid,1,epoch,geom,2,1,'fixture-owned-bus-foot',1900,900,1040,1000,null);const r=await w.reader()(selection);assert.equal(r.status,'existing-bus-motion-owner');assert.equal(w.calls(),0);assert.equal(r.mayBoard,false);
 }finally{w.db.close()}
});
test('wrong/stale role, stale actual motion, competing topology, and fake stop are rejected before bus owner',async()=>{
 const w=setup({installed:true});try{
 assert.equal((await w.reader({readScope:async()=>({...baseScope,cid:'wrong-role'})})(selection)).status,'formal-foot-unavailable');
 assert.equal((await w.reader({readScope:async()=>({...baseScope,serverRealMs:3801})})(selection)).status,'formal-foot-unavailable');
 assert.equal((await w.reader({surveyStop:async()=>({...stop,footX:1100})})(selection)).status,'formal-foot-not-at-stop');
 assert.equal((await w.reader({clearPath:async()=>false})(selection)).status,'formal-foot-not-at-stop');
 assert.equal((await w.reader()({...selection,vehicleId:vehicle})).status,'selection-invalid');
 w.db.prepare("UPDATE society_entities SET body=json_set(body,'$.railJourney',json('{}')) WHERE kind='people' AND entity_id=?").run(uid);
 assert.equal((await w.reader()(selection)).status,'formal-foot-unavailable');
 assert.equal(w.calls(),0);
 }finally{w.db.close()}
});
test('frame seal stopped/door/current scope must stay paired; no timer-only or synthesized bus observation',async()=>{
 const w=setup({installed:true});try{
 assert.equal((await w.reader({currentVehiclePin:async()=>({...pin,captureId:'fake-capture'})})(selection)).status,'formal-foot-observed-frame-unavailable');
 assert.equal((await w.reader({projectBusHull:async(s,f)=>({x:f.x,y:f.y,c:1,s:0,halfLength:132,halfWidth:30})})(selection)).status,'formal-foot-observed-hull-unavailable');
 assert.equal((await w.reader({currentVehiclePin:async()=>({...pin,motionMs:899})})(selection)).status,'formal-foot-observed-vehicle-unavailable');
 w.db.prepare("UPDATE world63_bus_vehicle_frames SET body=json_set(body,'$.speed',2) WHERE capture_id=?").run(pin.captureId);
 assert.equal((await w.reader()(selection)).status,'formal-foot-observed-frame-unavailable');
 w.db.prepare('UPDATE world63_bus_vehicle_frames SET body=? WHERE capture_id=?').run(JSON.stringify(frame),pin.captureId);
 assert.equal((await w.reader({readScope:async()=>({...baseScope,worldVersion:1}),currentVehiclePin:async()=>{w.db.prepare("UPDATE society_entities SET revision=2 WHERE kind='people' AND entity_id=?").run(uid);return {...pin}}})(selection)).status,'scope-changed');
 }finally{w.db.close()}
});
test('projected frame and surface bytes must survive until the final owner snapshot',async()=>{
 for(const change of [
  "UPDATE world63_bus_vehicle_frames SET body=json_set(body,'$.x',1041)",
  "UPDATE world63_bus_vehicle_frames SET body=json_set(body,'$.angle',0.2)",
  "UPDATE world63_bus_surfaces SET body=json_set(body,'$.inventory.reserved',1)"
 ]){
  const w=setup({installed:true});
  try{
   const r=await w.reader({projectBusHull:async(s,f)=>{
    w.db.prepare(change).run();
    return {x:f.x,y:f.y,c:1,s:0,halfLength:120,halfWidth:30};
   }})(selection);
   assert.equal(r.status,'scope-changed',change);
   assert.equal(r.ok,false);assert.equal(r.vehicleFrameObserved,false);
   assert.ok(!('boardableSeatCount' in r));
  }finally{w.db.close()}
 }
});
test('callbacks cannot rewrite earlier scope or pin through a shared reference',async()=>{
 const w=setup({installed:true});
 try{
  const scope={...baseScope},current={...pin};
  let calls=0;
  const changedPin=await w.reader({currentVehiclePin:async()=>{
   if(++calls===2)current.captureId='new-capture';
   return current;
  }})(selection);
  assert.equal(changedPin.status,'scope-changed');assert.equal(calls,2);
  const changedScope=await w.reader({readScope:async()=>scope,currentVehiclePin:async()=>{
   scope.serverRealMs+=251;return pin;
  }})(selection);
  assert.equal(changedScope.status,'scope-changed');
  for(const worldMs of [epochAt-1,baseScope.worldMs-1]){
   const r=await w.reader({readScope:async()=>({...baseScope,worldMs:worldMs===epochAt-1?2000:7050}),
    currentVehiclePin:async()=>({...pin,worldMs})})(selection);
   assert.equal(r.status,'formal-foot-observed-vehicle-unavailable');
  }
  const boundary=await w.reader({readScope:async()=>({...baseScope,worldMs:7050,motionMs:1100})})(selection);
  assert.equal(boundary.status,'paired-owner-observation-only');
  assert.equal(boundary.mayBoard,false);assert.equal(boundary.mayWrite,false);
 }finally{w.db.close()}
});

test('second vehicle read cannot outrun the clock or an intervening bus cursor',async()=>{
 for(const change of ['elapsed','foot-expired','cursor','other-boarded']){
  const w=setup({installed:true});
  try{
   let calls=0;
   if(change==='foot-expired')w.scope.serverRealMs=3800;
   const r=await w.reader({currentVehiclePin:async()=>{
    if(++calls===2){
     if(change==='elapsed')w.scope.motionMs+=101;
     if(change==='foot-expired')w.scope.serverRealMs++;
     if(change==='cursor')w.db.prepare('INSERT INTO world63_bus_motion VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(uid,cid,1,epoch,geom,2,1,'fixture-new-cursor',1900,900,1040,1000,null);
     if(change==='other-boarded')boardOther(w.db);
    }
    return pin;
   }})(selection);
   assert.equal(calls,2,change);
   if(change==='other-boarded'){
    assert.equal(r.status,'paired-owner-observation-only');
    assert.equal(r.boardableSeatCount,3);assert.equal(r.confirmedSameRun,1);
   }else{
    assert.equal(r.status,'scope-changed',change);assert.equal(r.formalFootObserved,false);
   }
   assert.equal(r.mayBoard,false);assert.equal(r.mayWrite,false);
  }finally{w.db.close()}
 }
});
test('do not report the original foot after a role change on a negative vehicle result',async()=>{
 const w=setup({installed:true});
 try{
  const r=await w.reader({currentVehiclePin:async()=>{w.scope.cid='replacement';return null}})(selection);
  assert.equal(r.status,'scope-changed');assert.equal(r.formalFootObserved,false);
 }finally{w.db.close()}
});
