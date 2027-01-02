import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {composeR1260WageVehicleReleaseVariants} from './compose-r1260-wage-vehicle-release-variants.mjs';
const env=process.env,actual=['R1260_ROSTER','R1260_WORKER','R1260_HOUSEHOLD','R1260_ENTRY','R1260_PARKING'].every(k=>env[k]);
const input=()=>({rosterBytes:readFileSync(env.R1260_ROSTER),worker:readFileSync(env.R1260_WORKER,'utf8'),
 household:readFileSync(env.R1260_HOUSEHOLD,'utf8'),entry:readFileSync(env.R1260_ENTRY,'utf8'),parking:readFileSync(env.R1260_PARKING,'utf8')});
test('actual exact wage, independent expiry and optional candidate variants', {skip:!actual},()=>{
 const x=composeR1260WageVehicleReleaseVariants(input());
 assert.deepEqual(x.evidence.variants.map(v=>[v.id,v.requiresOrdinaryScope,v.requiresExistingPickupOwner,v.changed.length,v.unchangedRosterEntries]),
  [['wageOnly',false,false,2,70],['expiryOnly',false,true,1,71],['drivingWage',false,false,2,70],
   ['activeBatch',false,false,3,69],['dormantBatch',true,true,4,68]]);
 assert.equal(x.evidence.actualOfficialAcceptance,null);assert.equal(x.evidence.approvedWageQuoteCreated,false);
 assert.equal(x.evidence.authorizesWrite,false);assert.equal(x.evidence.mayDeploy,false);
 assert(x.evidence.variants.every(v=>v.fullCandidateArtifactPrepared===false));
});
test('wrong actual parent entry, parking, worker or roster fail before producing a variant', {skip:!actual},()=>{
 const x=input(),wrong=Buffer.from(x.rosterBytes);wrong[20]^=1;
 for(const p of [{entry:x.entry+' '},{parking:x.parking+' '},{worker:x.worker+' '},{rosterBytes:wrong},{entry:x.parking,parking:x.entry}]){
  assert.throws(()=>composeR1260WageVehicleReleaseVariants({...x,...p}),/exact original|exact official/);
 }
});
