import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {prepareR1260SharedOwnerLeafVariants} from './compose-r1260-shared-owner-leaf-batch.mjs';
const keys=[['worker.js','WORKER'],['world63-map296-entry.mjs','ENTRY'],['formal-household-economy.mjs','HOUSEHOLD'],['vehicle-parking-runtime.mjs','PARKING'],['world63-reviewed-park-handoff.mjs','PARK_OWNER'],['pop-service-pilot-runtime.mjs','SERVICE'],['pop-retail-pilot-runtime.mjs','RETAIL']];
const actual=!!process.env.R1260_ROSTER&&keys.every(([,k])=>process.env['R1260_'+k]);
const input=()=>({rosterBytes:readFileSync(process.env.R1260_ROSTER),sources:Object.fromEntries(keys.map(([name,k])=>[name,readFileSync(process.env['R1260_'+k],'utf8')]))});
function payRoute(s,name){const k='case"'+name+'"',i=s.indexOf(k),end=s.indexOf(name==='pay'?'case"takeover"':'case"homeMarket"',i+k.length);assert(i>=0&&s.lastIndexOf(k)===i&&end>i);return s.slice(i,end)}
test('actual independent original leaves and exact shared gzip variants, historical pay unchanged',{skip:!actual},()=>{
 const x=input(),r=prepareR1260SharedOwnerLeafVariants(x);
 assert.deepEqual(r.evidence.variants.map(v=>[v.id,v.changed.length,v.unchangedRosterEntries,v.requiresOrdinaryScope,v.requiresLedgerSpecialApproval]),[
  ['displayContinuity',3,69,false,false],['vehicleRecovery',4,68,false,false],['noUnbackedWage',4,68,false,true],
  ['combinedNoOrdinary',7,65,false,true],['combinedDormant',7,65,true,true]]);
 assert.equal(r.evidence.actualOfficialAcceptance,null);assert.equal(r.evidence.actualNewEmploymentQuoteGateMounted,false);
 assert.equal(r.evidence.mayDeploy,false);assert.equal(r.evidence.authorizesWrite,false);
 for(const v of r.variants){
  assert(v.evidence.fullCandidateArtifactPrepared===false);
  for(const n of ['pay','dutyPay'])assert.equal(payRoute(v.changes['worker.js'],n),payRoute(x.sources['worker.js'],n));
 }
});
test('wrong original roster or selected owner fails before staging',{skip:!actual},()=>{
 const x=input(),bad=Buffer.from(x.rosterBytes);bad[10]^=1;
 assert.throws(()=>prepareR1260SharedOwnerLeafVariants({...x,rosterBytes:bad}),/exact observed roster/);
 for(const name of ['worker.js','world63-map296-entry.mjs','vehicle-parking-runtime.mjs','pop-service-pilot-runtime.mjs']){
  assert.throws(()=>prepareR1260SharedOwnerLeafVariants({...x,sources:{...x.sources,[name]:x.sources[name]+' '}}),/exact original/);
 }
});
