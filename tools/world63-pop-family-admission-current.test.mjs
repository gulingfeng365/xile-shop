import test from 'node:test';
import assert from 'node:assert/strict';
import {planGeneratedAdmission} from '../development/society/world63-pop-formal-generated-admission.mjs';
import {modelFamilySelectionAuditPlan,auditModelFamilyAdmission} from './world63-pop-family-admission-audit.mjs';

const stamp={epochId:'national-initial-world.formal.v2',epochAt:1800000000000};
test('the current 600k planner reproduces the independent audit and excludes occupied players',()=>{
 for(const [linked,players] of [[0,0],[4095,0],[127,13]]){
  const rows=Array.from({length:linked+players},(_,i)=>({
   ordinal:i+1,cid:'synthetic-'+i,generation:1,
   sourceKind:i<linked?'legacy-npc':'player',verifiedLegacy:Number(i<linked)
  }));
  const occupied=rows.map(row=>row.ordinal);
  const plan=planGeneratedAdmission(stamp,rows);
  assert.equal(plan.verifiedLinkedOld,linked);
  assert.equal(plan.generated,600000-linked);
  const reference=modelFamilySelectionAuditPlan({linked,occupied});
  assert.equal(plan.districts.length,296);
  for(const [i,district] of plan.districts.entries())assert.deepEqual(district,reference.districts[i]);
  // The original audit tests already enumerate both full reference plans.
  if(players){
   const check=auditModelFamilyAdmission({districts:plan.districts,stamp,linked,occupied});
   assert.equal(check.generatedSelected,599873);
   assert.equal(check.partialModelHouseholds,0);
   assert.equal(check.modelEmployed+check.modelUnclassified,check.generatedSelected);
   assert.equal(check.cities,63);
   assert.equal(check.addedPopulation,0);
   assert.equal(check.modelNotActualAppointments,true);
   assert.throws(()=>planGeneratedAdmission(stamp,[...rows,rows[0]]),/invalid-occupied-snapshot/);
   const player={...rows.at(-1),verifiedLegacy:1};
   assert.throws(()=>planGeneratedAdmission(stamp,[player]),/invalid-occupied-snapshot/);
  }
 }
});
