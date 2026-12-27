import {runInNewContext} from 'node:vm';
import {test} from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {composeFormalInitialSimulationMain} from './compose-world63-formal-initial-simulation-main.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
test('exact known dispatch anchors, default OFF and immutable approval checks; synthetic anchor fixture only',()=>{
 const prior=['WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE'].map(x=>('if(true||!o.'+x+'||o.'+x+'==="disabled"){}').repeat(2)).join('');
 const factory='let XileFormalPopulationReviewInspectionPromise;const XileFormalPopulationReviewInspection=()=>XileFormalPopulationReviewInspectionPromise??=Promise.all([import("./pop-formal-population-review-inspection-runtime.mjs"),XileFormalC38()]).then(([M,C])=>M.createFormalPopulationReviewInspection({authorize:A2,readClock:m2,c38:C,populationIndexInfo:XileFormalPop657.populationIndexInfo}));';
 const get='if(s&&r.method==="GET"&&i.searchParams.get("feed")==="occupation-population-review-inspection"&&i.searchParams.get("view")==="control"&&i.searchParams.getAll("feed").length===1&&i.searchParams.getAll("view").length===1&&[...i.searchParams.keys()].length===2){}';
 const source=factory+'async function run(r,o,i,s){'+prior+get+'const _xileOccupationFeeds=s?i.searchParams.getAll("feed"):[];}';
 const off=composeFormalInitialSimulationMain(source,sha(source));assert.equal(off.split('if(true||!o.WORLD63_POP_INITIAL_SIMULATION_SCOPE').length,3);assert.match(off,/Object.freeze\(null\)/);assert.throws(()=>composeFormalInitialSimulationMain(source,'0'.repeat(64)));assert.throws(()=>composeFormalInitialSimulationMain(off,sha(off)));
 const pin=Object.freeze({verified:true,verifiedFormalDatabase:true,scopeDigest:'a'.repeat(64),jobId:'fixture',formalDatabaseHash:'b'.repeat(64),migrationApprovalReceipt:'fixture-schema',initializationApprovalReceipt:'fixture-init',issuedRealMs:100,expiresRealMs:1000});
 const on=composeFormalInitialSimulationMain(source,sha(source),pin);assert.equal(on.split('if(false||!o.WORLD63_POP_INITIAL_SIMULATION_SCOPE').length,3);assert.throws(()=>composeFormalInitialSimulationMain(source,sha(source),{...pin}));assert.throws(()=>composeFormalInitialSimulationMain(source,sha(source),Object.freeze({...pin,verified:false})));
 assert.throws(()=>composeFormalInitialSimulationMain(source+'const XileFormalNational600kPromise=1;',sha(source+'const XileFormalNational600kPromise=1;')));
});

import {recomposeFormalInitialSimulationRenewalMain} from './compose-world63-formal-initial-simulation-main.mjs';
test('renew only exact current initializer anchors with matching prior durable grant',async()=>{
 const prior=['WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE'].map(x=>('if(true||!o.'+x+'||o.'+x+'==="disabled"){}').repeat(2)).join('');
 const factory='let XileFormalPopulationReviewInspectionPromise;const XileFormalPopulationReviewInspection=()=>XileFormalPopulationReviewInspectionPromise??=Promise.all([import("./pop-formal-population-review-inspection-runtime.mjs"),XileFormalC38()]).then(([M,C])=>M.createFormalPopulationReviewInspection({authorize:A2,readClock:m2,c38:C,populationIndexInfo:XileFormalPop657.populationIndexInfo}));';
 const get='if(s&&r.method==="GET"&&i.searchParams.get("feed")==="occupation-population-review-inspection"&&i.searchParams.get("view")==="control"&&i.searchParams.getAll("feed").length===1&&i.searchParams.getAll("view").length===1&&[...i.searchParams.keys()].length===2){}';
 const source=factory+'async function run(r,o,i,s){'+prior+get+'const _xileOccupationFeeds=s?i.searchParams.getAll("feed"):[];}';
 const pin=Object.freeze({verified:true,verifiedFormalDatabase:true,scopeDigest:'a'.repeat(64),jobId:'fixture',formalDatabaseHash:'b'.repeat(64),migrationApprovalReceipt:'fixture-schema',initializationApprovalReceipt:'fixture-init',issuedRealMs:100,expiresRealMs:1000});
 const renewed=Object.freeze({...pin,scopeDigest:'c'.repeat(64),priorScopeDigest:pin.scopeDigest,renewalApprovalReceipt:'fixture-renew',issuedRealMs:1000,expiresRealMs:2000});
 const initial=composeFormalInitialSimulationMain(source,sha(source),null);
 for(const misleading of [{verified:false},{verifiedFormalDatabase:false},{expiresRealMs:undefined}]){
  const priorDurableApproval=Object.freeze({...pin,...misleading});
  assert.throws(()=>recomposeFormalInitialSimulationRenewalMain(initial,sha(initial),{priorDurableApproval,renewalApproval:renewed}));
 }
 const guarded=composeFormalInitialSimulationMain(source,sha(source),renewed);
 assert.equal(replaceFormalInitialSimulationControlMain(guarded,sha(guarded),{previousCompiledApproval:renewed}),initial);
 const run=runInNewContext(guarded+';run;', {Response});
 for(const method of ['GET','POST']){
  const url=new URL('https://fixture.invalid/?feed=occupation-population-formal-initial-simulation-control'+(method==='GET'?'&view=control':''));
  let scopeReads=0;
  const env={get WORLD63_POP_INITIAL_SIMULATION_SCOPE(){scopeReads++;return 'fixture'}};
  assert.equal((await run({method},env,url,true)).status,404);assert.equal(scopeReads,0);
 }
 for(const compiled of [null,pin]){const prior=composeFormalInitialSimulationMain(source,sha(source),compiled),actual=recomposeFormalInitialSimulationRenewalMain(prior,sha(prior),{previousCompiledApproval:compiled,priorDurableApproval:pin,renewalApproval:renewed});assert.equal(actual,composeFormalInitialSimulationMain(source,sha(source),renewed));assert.throws(()=>recomposeFormalInitialSimulationRenewalMain(prior,sha(prior),{previousCompiledApproval:compiled,priorDurableApproval:pin,renewalApproval:Object.freeze({...renewed,priorScopeDigest:'e'.repeat(64)})}));}
});

import {replaceFormalInitialSimulationControlMain} from './compose-world63-formal-initial-simulation-main.mjs';
test('exact in-place combined OFF→ON→OFF, preserves intervening unrelated activity/clock bytes',()=>{
 const prior=['WORLD63_POP_FORMAL_SIMULATION_ADMISSION_PILOT_SCOPE','WORLD63_POP_FORMAL_BULK_SCHEDULER_PILOT_SCOPE'].map(x=>('if(true||!o.'+x+'||o.'+x+'==="disabled"){}').repeat(2)).join('');
 const factory='let XileFormalPopulationReviewInspectionPromise;const XileFormalPopulationReviewInspection=()=>XileFormalPopulationReviewInspectionPromise??=Promise.all([import("./pop-formal-population-review-inspection-runtime.mjs"),XileFormalC38()]).then(([M,C])=>M.createFormalPopulationReviewInspection({authorize:A2,readClock:m2,c38:C,populationIndexInfo:XileFormalPop657.populationIndexInfo}));';
 const get='if(s&&r.method==="GET"&&i.searchParams.get("feed")==="occupation-population-review-inspection"&&i.searchParams.get("view")==="control"&&i.searchParams.getAll("feed").length===1&&i.searchParams.getAll("view").length===1&&[...i.searchParams.keys()].length===2){}';
 const source=factory+'async function run(r,o,i,s){'+prior+get+'const _xileOccupationFeeds=s?i.searchParams.getAll("feed"):[];}';
 const pin=Object.freeze({verified:true,verifiedFormalDatabase:true,scopeDigest:'a'.repeat(64),jobId:'fixture',formalDatabaseHash:'b'.repeat(64),migrationApprovalReceipt:'fixture-schema',initializationApprovalReceipt:'fixture-init',issuedRealMs:100,expiresRealMs:1000});
 const closed=composeFormalInitialSimulationMain(source,sha(source)),activity='let XileFormalNationalActivityPromise;'+('if(true||!o.WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE||o.WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE==="disabled"){}').repeat(2),combined=closed.replace(factory,activity+factory);
 const on=replaceFormalInitialSimulationControlMain(combined,sha(combined),{nextCompiledApproval:pin});assert.equal(on.split('if(false||!o.WORLD63_POP_INITIAL_SIMULATION_SCOPE').length,3);assert.ok(on.includes(activity+factory));assert.equal(replaceFormalInitialSimulationControlMain(on,sha(on),{previousCompiledApproval:pin}),combined);
 assert.throws(()=>replaceFormalInitialSimulationControlMain(combined.replace('if(true||!o.WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE','if(false||!o.WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE'),sha(combined.replace('if(true||!o.WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE','if(false||!o.WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE')),{nextCompiledApproval:pin}));
});
