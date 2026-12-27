import test from 'node:test';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';
import {municipalNpcDutyCandidate} from './world63-municipal-pop-contract.mjs';
const epoch={epochId:'national-initial-world.formal.v2',epochAt:100},ref='world63-pop-index-v1:national-initial-world.formal.v2:100:00000001',city=1;
const worksite={city,sector:0,roleKey:'base:1',employerId:'owner-opaque-civic-unit',siteId:'owner-opaque-station',room:'district-1-0:1',position:[107,244]};
const cfg={populationReference:ref,epoch,worksite,worldMs:20000,realMs:100000};
const base={populationReference:ref,generatedBase:true,materialized:false,registeredCid:null,registeredGeneration:null,addedPopulation:0,initialOccupation:{sector:0,role:1,actualAssignment:false},current:{occupation:null,attendance:null,reason:'no-authoritative-person-overlay'}};
const identity={...base,...epoch,materialized:true,registeredCid:'formal-existing-cid-fixture',registeredGeneration:2,overlayRevision:4,current:{reason:'formal-materialized-event-overlay',occupation:{employerId:worksite.employerId,sector:0,roleKey:'base:1',assignmentId:'real-owner-assignment'},attendance:{assignmentId:'real-owner-assignment',siteId:worksite.siteId,duty:'on-duty',worldMs:15000,proofReceipt:'formal-duty-receipt',revision:4}}};
const arrival={...epoch,verified:true,populationReference:ref,cid:identity.registeredCid,generation:identity.registeredGeneration,assignmentId:'real-owner-assignment',siteId:worksite.siteId,room:worksite.room,x:107,y:244,worldMs:19999,seenRealMs:99999,proofReceipt:'formal-movement-receipt'};
async function proof(p=identity,m=arrival,c=cfg){return municipalNpcDutyCandidate(c,{readFormalPopulation:async()=>p,readVerifiedArrival:async()=>m})}
test('generated population reference and initial modeled role never prove NPC identity or work',async()=>{
 let motionReads=0;const result=await municipalNpcDutyCandidate(cfg,{readFormalPopulation:async()=>({...base,activity:'在岗',npcs:315}),readVerifiedArrival:async()=>{motionReads++;return arrival}});assert.equal(result.eligible,false);assert.equal(motionReads,0);
 assert.equal((await proof({...identity,registeredCid:'synthetic:fake'})).eligible,false);
});
test('registered identity and same exact unit attendance still require authoritative same-generation physical arrival',async()=>{
 for(const p of [
 {...identity,epochAt:101},
 {...identity,registeredGeneration:0},
 {...identity,current:{...identity.current,occupation:{...identity.current.occupation,employerId:'other-unit'}}},
 {...identity,current:{...identity.current,attendance:{...identity.current.attendance,duty:'off-duty'}}},
 {...identity,current:{...identity.current,attendance:{...identity.current.attendance,proofReceipt:null}}},
 {...identity,current:{...identity.current,attendance:{...identity.current.attendance,assignmentId:'other-assignment'}}}
 ])assert.equal((await proof(p)).eligible,false);
 for(const m of [null,{...arrival,verified:false},{...arrival,generation:1},{...arrival,siteId:'other-site'},{...arrival,seenRealMs:81000},{...arrival,x:420},{...arrival,worldMs:14999},{...arrival,epochAt:99}])assert.equal((await proof(identity,m)).eligible,false);
 const ready=await proof();assert.deepEqual(ready,{ok:true,eligible:true,authorizesAction:false,reason:'verified-duty-candidate',public:false});
});
test('actual national pure projector remains unadmitted before persisted receipt and physical motion owners are connected',async t=>{
 const path=process.env.FORMAL_POP_PROJECTION_PATH;
 if(!path){t.skip('optional core-owner integration path not available in this independent branch');return}
 const core=await import(pathToFileURL(path));const e={...epoch,populationReference:ref,cid:identity.registeredCid,generation:2,source:'formal-pop-verified-event-v1'};
 const registration={...e,source:'formal-pop-identity-registry-v1',ordinal:1,revision:1,uniqueVerified:true};
 const p=core.projectFormalGeneratedEvents({ordinal:1,...epoch,registration,expectedLastRevision:3,events:[
 {...e,type:'appointment',requestId:'appoint',revision:2,worldMs:12000,proofReceipt:'appointment-authority',employerId:worksite.employerId,sector:0,roleKey:'base:1',assignmentId:'real-owner-assignment'},
 {...e,type:'attendance',requestId:'attend',revision:3,worldMs:15000,proofReceipt:'formal-duty-receipt',assignmentId:'real-owner-assignment',siteId:worksite.siteId,duty:'on-duty'}
 ]},core.verifiedFormalPopulationEvents);
 assert.equal(p.materialized,true);
 assert.equal((await proof(p,null)).eligible,false);
 // The pure projection itself has no actual motion receipt; do not infer one.
 assert.equal((await proof(p,{...arrival,verified:false})).eligible,false);
});
