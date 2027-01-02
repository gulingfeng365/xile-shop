import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import {stageRegisteredParkTransition,replacements} from "./stage-r1265-registered-park-transition.mjs";
const raw=await readFile(process.argv[2],"utf8"),candidate=stageRegisteredParkTransition(raw);
assert.equal(candidate.includes("const parkedTransitionProjectionEnabled=false,"),true);
assert.equal(candidate.includes("...F8(A,h,R,f.previous),..._xlRegisteredParkingCAS.parkedTransitionWrites"),true);
assert.throws(()=>stageRegisteredParkTransition(raw+"\n"));
for(const s of [raw,candidate]){const q=spawnSync(process.execPath,["--input-type=module","--check"],{input:s,encoding:"utf8"});assert.equal(q.status,0,q.stderr)}
function api(source){const a=source.indexOf("const _xlRegisteredParkingCAS="),b=source.indexOf("const _xlCareerPresenceV1=",a);assert(a>=0&&b>a);return new Function(source.slice(a,b)+"return _xlRegisteredParkingCAS;")()}
const old=api(raw),disabled=api(candidate),draft=api(candidate.replace("const parkedTransitionProjectionEnabled=false,","const parkedTransitionProjectionEnabled=true,"));
const person=()=>({cid:"role-fixture",generation:1,caravan:{vehicleInstanceId:"vehicle-fixture",plate:"fixture",purchased:10,model:1,city:0,vehicleParking:{status:"driving",revision:2,pose:{x:10000,y:10000,angle:0}}}});
const parked=(p,status="parked")=>({...p,caravan:{...p.caravan,vehicleParking:{status,revision:3,pose:{x:10200,y:10040,angle:0}}}});
const spot={room:"street",vehicle:1,x:10200,y:10040,angle:0,seen:10,parkingContext:{epochId:"national-initial-world.formal.v2",epochAt:2}};
const command={type:"vehicleParking",op:"park",request:"request-fixture"},actor="actor-fixture",version=19;
const a=old.parkingCommit(actor,spot,person(),command,null),b=disabled.parkingCommit(actor,spot,person(),command,null);
assert.deepEqual(b,a);
const forbidden={prepare(){throw Error("no DB prepare in disabled source")}};
assert.deepEqual(disabled.parkedTransitionWrites(forbidden,b.plan,actor,command,parked(person()),version,true),[]);
assert.deepEqual(disabled.parkedTransitionWrites(forbidden,null,actor,command,{},version,false),[]);
const prepared=[];const db={prepare(sql){return{bind(...args){assert.equal((sql.match(/\?/g)??[]).length,args.length);const q={sql,args};prepared.push(q);return q}}}};
const start=(p=person())=>draft.parkingCommit(actor,spot,p,command,null);
const c=start(),ok=draft.parkedTransitionWrites(db,c.plan,actor,command,parked(person()),version,true);
assert.deepEqual(c,a);assert.equal(ok.length,3);
assert.match(ok[0].sql,/THEN \? ELSE NULL END/);assert.match(ok[0].sql,/JOIN society_world w ON w.singleton=1 AND w.version=r.version/);
assert.match(ok[0].sql,/JOIN society_entities v ON v.kind='people' AND v.entity_id=r.actor AND v.revision=r.version/);
assert.equal(ok[0].args.at(-1),0);assert.equal(ok[1].args.length,6);
assert.match(ok[1].sql,/category='registered-parked'/);assert.deepEqual(ok[1].args.slice(-4),c.plan.bounds);
assert.deepEqual(ok[2].args,ok[1].args);
const d=start();assert.equal(draft.parkedTransitionWrites(db,d.plan,actor,command,parked(person(),"stopped"),version,true).length,3);
const legacy=person();delete legacy.caravan.vehicleInstanceId;const l=start(legacy);assert.equal(draft.parkedTransitionWrites(db,l.plan,actor,command,parked(legacy),version,true)[0].args.at(-1),1);
assert.deepEqual(draft.parkedTransitionWrites(forbidden,c.plan,actor,command,parked(person()),version,false),[]);
assert.deepEqual(draft.parkedTransitionWrites(forbidden,c.plan,actor,{...command,op:"returnCar"},parked(person()),version,true),[]);
const bad=[()=>draft.parkedTransitionWrites(forbidden,{...c.plan},actor,command,parked(person()),version,true),
 ()=>draft.parkedTransitionWrites(forbidden,c.plan,"other",command,parked(person()),version,true),
 ()=>draft.parkedTransitionWrites(forbidden,c.plan,actor,{...command,request:"other"},parked(person()),version,true),
 ()=>draft.parkedTransitionWrites(forbidden,c.plan,actor,command,parked({...person(),generation:2}),version,true),
 ()=>draft.parkedTransitionWrites(forbidden,c.plan,actor,command,parked(person(),"driving"),version,true),
 ()=>draft.parkedTransitionWrites(forbidden,c.plan,actor,command,{...parked(person()),caravan:{...parked(person()).caravan,vehicleParking:{...parked(person()).caravan.vehicleParking,revision:4}}},version,true),
 ()=>draft.parkedTransitionWrites(forbidden,c.plan,actor,command,person(),version,true),
 ()=>draft.parkedTransitionWrites(forbidden,c.plan,actor,command,parked(person()),0,true)];
for(const attempt of bad)assert.throws(attempt,/parked transition original staged source changed/);
const mutated=start();mutated.plan.bounds[0]++;assert.throws(()=>draft.parkedTransitionWrites(forbidden,mutated.plan,actor,command,parked(person()),version,true),/parked transition original staged source changed/);
const epochChanged=start();epochChanged.plan.epoch={id:'national-initial-world.formal.v1',worldMs:2};assert.throws(()=>draft.parkedTransitionWrites(forbidden,epochChanged.plan,actor,command,parked(person()),version,true),/parked transition original staged source changed/);
assert.throws(()=>draft.parkedTransitionWrites(forbidden,null,actor,command,parked(person()),version,true),/parked transition original staged source changed/);
assert.equal(prepared.length,9);
const departure={...command,op:"depart",request:"depart-fixture",pickupId:"original-permit-fixture"};
const departurePerson=(status,angle=.4)=>{const p=person();p.caravan.vehicleParking={status,revision:2,pose:{x:10000,y:10000,angle},pickup:{id:departure.pickupId}};return p};
const departureSpot={...spot,x:10000,y:10000,angle:.4};
const driving=(p)=>({...p,caravan:{...p.caravan,vehicleParking:{status:"driving",revision:3,pose:{x:p.caravan.vehicleParking.pose.x,y:p.caravan.vehicleParking.pose.y,angle:Math.atan2(Math.sin(p.caravan.vehicleParking.pose.angle),Math.cos(p.caravan.vehicleParking.pose.angle))}}}});
for(const status of ["parked","stopped"]){
 const p=departurePerson(status),prior=old.parkingCommit(actor,departureSpot,p,departure,null),dormant=disabled.parkingCommit(actor,departureSpot,p,departure,null),future=draft.parkingCommit(actor,departureSpot,p,departure,null);
 assert.deepEqual(prior,dormant);assert.deepEqual(prior,future);
 assert.deepEqual(disabled.parkedTransitionWrites(forbidden,dormant.plan,actor,departure,driving(p),version,true),[]);
 const q=draft.parkedTransitionWrites(db,future.plan,actor,departure,driving(p),version,true);assert.equal(q.length,3);assert(q[0].args.includes("depart")&&q[0].args.includes(status)&&q[0].args.includes(departure.pickupId));
 const x=driving(p);x.caravan.vehicleParking.pose.x++;assert.throws(()=>draft.parkedTransitionWrites(forbidden,future.plan,actor,departure,x,version,true),/parked transition original staged source changed/);
 const y=driving(p);y.caravan.vehicleParking.pickup={id:departure.pickupId};assert.throws(()=>draft.parkedTransitionWrites(forbidden,future.plan,actor,departure,y,version,true),/parked transition original staged source changed/);
 assert.throws(()=>draft.parkedTransitionWrites(forbidden,future.plan,actor,{...departure,pickupId:"new"},driving(p),version,true),/parked transition original staged source changed/);
}
const resume=departurePerson("driving"),rp=draft.parkingCommit(actor,departureSpot,resume,departure,null);
assert.deepEqual(draft.parkedTransitionWrites(forbidden,rp.plan,actor,departure,driving(resume),version,true),[]);
assert.throws(()=>draft.parkingCommit(actor,departureSpot,departurePerson("parked"),{...departure,pickupId:"wrong"},null),/parked transition original scope unavailable/);
assert.equal(prepared.length,15);
const returned={type:"returnCar",request:"return-fixture",plate:"fixture"},returnP=person();
returnP.caravan.rentedUntil=1000;returnP.caravan.vehicleParking={status:"parked",revision:9,pose:{x:10000,y:10000,angle:0}};
const nextLife={cid:returnP.cid,generation:returnP.generation},priorRaw=JSON.stringify(returnP);
assert.equal(disabled.parkedTransitionProjectionEnabled,false);
assert.equal(await disabled.stageParkedTitleRetirement(forbidden,actor,returned,returnP,priorRaw,version),null);
assert.deepEqual(disabled.parkedTitleRetirementWrites(forbidden,null,actor,returned,nextLife,version+1,true),[]);
let epochReads=0;const captureDb={prepare(sql){assert.match(sql,/initial-national-world/);epochReads++;return{async first(){return {id:"national-initial-world.formal.v2",worldMs:2}}}}};
const retire=await draft.stageParkedTitleRetirement(captureDb,actor,returned,returnP,priorRaw,version);assert.equal(epochReads,1);assert(retire.fence.bind.includes(priorRaw)&&retire.fence.bind.includes(version));assert.match(retire.fence.sql,/p.body=\?/);assert.match(retire.fence.sql,/world63_region_lease_cell_v1/);assert(Object.isFrozen(retire)&&Object.isFrozen(retire.fence)&&Object.isFrozen(retire.fence.bind));
const q=draft.parkedTitleRetirementWrites(db,retire,actor,returned,nextLife,version+1,true);assert.equal(q.length,3);
assert.match(q[0].sql,/json_type\(p.body,'\$\.caravan'\) IS NULL/);
assert.match(q[0].sql,/'retired-title',\?,NULL,NULL,NULL,NULL,NULL,\?,1,\?/);assert.equal(q[0].args.at(-1),retire.digest);
assert.equal(q[1].args.length,2);assert.equal(q[2].args.length,2);assert(!q[1].sql.includes('min_x'));
assert.deepEqual(draft.parkedTitleRetirementWrites(forbidden,retire,actor,returned,nextLife,version+1,false),[]);
assert.deepEqual(draft.parkedTitleRetirementWrites(forbidden,retire,actor,{...returned,type:"sellCar"},nextLife,version+1,true),[]);
const unlocated=person();unlocated.caravan.rentedUntil=1000;delete unlocated.caravan.vehicleParking;delete unlocated.caravan.vehicleInstanceId;
const unknown=await draft.stageParkedTitleRetirement(captureDb,actor,returned,unlocated,JSON.stringify(unlocated),version);
const uq=draft.parkedTitleRetirementWrites(db,unknown,actor,returned,nextLife,version+1,true);assert.equal(unknown.status,"unknown");assert.equal(unknown.revision,null);assert.equal(unknown.identityUnknown,1);assert.equal(uq[0].args.at(-2),1);
const badRead=[
 ()=>draft.stageParkedTitleRetirement(forbidden,actor,returned,returnP,JSON.stringify({...returnP,generation:2}),version),
 ()=>draft.stageParkedTitleRetirement(forbidden,actor,{...returned,plate:"other"},returnP,priorRaw,version),
 ()=>draft.stageParkedTitleRetirement(forbidden,actor,returned,{...returnP,generation:0},priorRaw,version),
 ()=>draft.stageParkedTitleRetirement(forbidden,actor,returned,{...returnP,caravan:{...returnP.caravan,model:7}},priorRaw,version),
 ()=>draft.stageParkedTitleRetirement(forbidden,actor,returned,returnP,"{}",version)];
for(const fail of badRead)await assert.rejects(fail,/retired title original pre-state unavailable/);
const badRet=[
 ()=>draft.parkedTitleRetirementWrites(forbidden,{...retire},actor,returned,nextLife,version+1,true),
 ()=>draft.parkedTitleRetirementWrites(forbidden,retire,"other",returned,nextLife,version+1,true),
 ()=>draft.parkedTitleRetirementWrites(forbidden,retire,actor,{...returned,request:"other"},nextLife,version+1,true),
 ()=>draft.parkedTitleRetirementWrites(forbidden,retire,actor,returned,{...nextLife,generation:2},version+1,true),
 ()=>draft.parkedTitleRetirementWrites(forbidden,retire,actor,returned,returnP,version+1,true),
 ()=>draft.parkedTitleRetirementWrites(forbidden,retire,actor,returned,nextLife,version+2,true)];
for(const fail of badRet)assert.throws(fail,/retired title original staged source changed/);
assert.equal(prepared.length,21);
console.log(JSON.stringify({wholeSyntax:2,disabledOriginalFenceExact:true,disabledNoPrepare:true,ordinaryNonParkNoPrepare:true,draftKnownParkAndStopped:2,draftUnknownIdentity:1,draftStationaryDepart:2,drivingResumeNoMarker:true,rejectedDraft:29,draftTitleRetirement:2,titlePhysicalLocationUnknownAlways:true,retirementNoBounds:true,sqlBindArity:true,actualSqlExecuted:false,gameRun:false}));
