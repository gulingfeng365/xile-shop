const assert=require('node:assert/strict'),vm=require('node:vm');
(async()=>{
const scope={uid:'fixture-player',cid:'fixture-cid',generation:1,ordinal:3,memberRevision:3,memberStateHash:'a'.repeat(64),epochId:'fixture-epoch',epochAt:1000,householdId:'fixture-household',manifestId:'fixture-manifest',worldVersion:10,worldMs:3000,topologyHash:'b'.repeat(64)};
const person={sourceKind:'player',sourceKey:scope.uid,cid:scope.cid,generation:1,ordinal:3,revision:3,stateHash:scope.memberStateHash,lifeState:'active'};
let roster={members:[person]},exclusive=false,at=1500,e={source:'registered-vehicle-observation',complete:false,displayAuthority:false,authorizesMovement:false,authorizesAttendance:false,authorizesPayment:false,authorizesDriver:false,epochId:scope.epochId,epochAt:scope.epochAt,topologyHash:scope.topologyHash,parkingRevision:3,kind:'registered-vehicle-paired-observation',vehiclePose:{x:12,y:34,angle:0},footPosition:null,realMs:1000,until:3000,pickupReceipt:'fixture-real-owner',pickupRevision:2,pickupSource:'server-owned-motion-receipt'};
let calls=0,change=false;const readFamily=()=>roster,sameFamilySnapshot=(db,a,b)=>a===b,cap=Symbol('fixture-original-parking-cap');
const imports=new Map([['./world63-family-mobility-roster.mjs',new vm.SyntheticModule(['readFamily','sameFamilySnapshot'],function(){this.setExport('readFamily',readFamily);this.setExport('sameFamilySnapshot',sameFamilySnapshot)})],['./world63-registered-commute-evidence.mjs',new vm.SyntheticModule(['registeredCommuteAuthority'],function(){this.setExport('registeredCommuteAuthority',cap)})]]);
const m=new vm.SourceTextModule(require('node:fs').readFileSync(require('node:path').join(__dirname,'world63-household-carrier-observation.mjs'),'utf8'));await m.link(s=>imports.get(s));await m.evaluate();
const auth=m.namespace.householdCarrierObservationAuthority,owner={async read(env,uid,q,k){assert.equal(k,cap);calls++;return change&&calls%2===0?{...e,parkingRevision:4}:e}};
const a=m.namespace.createHouseholdCarrierObservation({registeredOwner:owner,readExclusiveCarrier:async()=>exclusive,wall:()=>at},auth),env={XILE_DB:{prepare(){throw Error('fixture does not exercise original SQL')}}};
let cases=0;const see=q=>a.observe(env,q,auth),deny=async q=>{assert.equal(await see(q),null);cases++};
let result=await see(scope);assert.equal(result.kind,'registered-vehicle-paired-observation');assert.deepEqual(result.carrierPose,e.vehiclePose);assert.equal(result.footPosition,null);assert.equal(result.mayTransition,false);assert.equal(result.displayAuthority,false);assert.equal(result.householdId,undefined);assert.equal(result.uid,undefined);cases++;
await deny({...scope,cid:'other'});await deny({...scope,generation:2});await deny({...scope,ordinal:4});await deny({...scope,memberRevision:4});await deny({...scope,memberStateHash:'c'.repeat(64)});exclusive=true;await deny(scope);exclusive=null;await deny(scope);exclusive=false;
e={...e,until:3001};await deny(scope);e={...e,until:3000};at=3000;await deny(scope);at=1500;
calls=0;change=true;await deny(scope);change=false;assert.equal(await a.observe(env,scope,Symbol()),null);cases++;
roster={members:[{...person,lifeState:'deceased'}]};await deny(scope);roster={members:[person]};
e={...e,kind:'parking-foot-receipt',vehiclePose:null,parkedPose:{x:12,y:34,angle:0},footPosition:[1,2],footSeq:1,receiptId:'foot-receipt',receiptVersion:10};result=await see(scope);assert.deepEqual(result.footPosition,[1,2]);assert.equal(result.kind,'parking-foot-receipt');cases++;
console.log(JSON.stringify({cases,contractFixture:true,originalOwnerAndRosterDependenciesMocked:true,actualProduction:false,originalSQLNotTestedHere:true}));
})().catch(e=>{console.error(e);process.exitCode=1});
