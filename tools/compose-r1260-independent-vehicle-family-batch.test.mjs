import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {composeR1260VehicleFamilyCandidateSet} from './compose-r1260-independent-vehicle-family-batch.mjs';
const {R1260_ROSTER,R1260_WORKER,R1260_HOUSEHOLD}=process.env;
const actual=!!(R1260_ROSTER&&R1260_WORKER&&R1260_HOUSEHOLD);
const input=()=>({rosterBytes:readFileSync(R1260_ROSTER),worker:readFileSync(R1260_WORKER,'utf8'),household:readFileSync(R1260_HOUSEHOLD,'utf8')});
test('actual independent source variants and combined original offsets', {skip:!actual},()=>{
 const {variants,evidence}=composeR1260VehicleFamilyCandidateSet(input());
 assert.deepEqual(variants.map(v=>[v.id,v.requiresOrdinaryScope,Object.keys(v.changes).length]),[
  ['drivingOnly',false,1],['familyOnly',false,1],['pickupOnly',true,1],['combined',true,2]]);
 assert.deepEqual(evidence.variants.map(v=>v.unchangedRosterEntries),[71,71,71,70]);
 assert.equal(evidence.originalModuleCount,72);assert.equal(evidence.ordinaryScopeObserved,false);
 assert.equal(evidence.mayDeploy,false);assert.equal(evidence.actualOfficialAcceptance,null);
 assert(evidence.variants.every(v=>v.fullCandidateArtifactPrepared===false));
});
test('wrong source module or roster is rejected before composition', {skip:!actual},()=>{
 const x=input(),wrong=Buffer.from(x.rosterBytes);wrong[17]^=1;
 for(const patch of [{rosterBytes:wrong},{worker:x.worker+' '},{household:x.household+' '},
  {worker:x.household,household:x.worker}])assert.throws(()=>composeR1260VehicleFamilyCandidateSet({...x,...patch}),/exact official source/);
});
