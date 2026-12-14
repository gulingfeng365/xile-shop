import {test} from 'node:test';import assert from 'node:assert/strict';import {createOriginalV3PublicationAdapter as adapter} from './original-v3-form-adapter.mjs';
const owner={id:'00000000-0000-4000-8000-000000000001',verified:true,role:'super-admin'};
const form={requestId:'00000000-0000-4000-8000-000000000002',rosterId:'c38-ref-00000000-0000-4000-8000-000000000003',title:'测试议题',options:['甲','乙'],opensAt:'2026-12-15T00:00:00.000Z',closesAt:'2026-12-15T00:05:00.000Z'};
function fixture(){
 const hash='a'.repeat(64);let receipt,writes=0;
 const config={verifyOwner:async()=>owner,verifiedProductionRoster:async()=>({id:form.rosterId,verified:true,official:true,revoked:false,manifest:hash}),
 readExactRelease:async(p)=>({...p,verified:true,official:true,manifest:hash,rosterBindingRoot:hash,independentStationProof:hash,turnoutScheduleProof:hash,countWorkflowProof:hash}),
 publishVerifiedRelease:async(p,owner,release)=>{writes++;receipt={...p,official:true,verified:true,published:true,rosterBindingRoot:release.rosterBindingRoot,
 countModel:'xile-national-station-policy-v3',publishedSeal:hash,countDispatchReceipt:hash};return {committed:true}},
 readProductionReceipt:async()=>receipt};return {config,writes:()=>writes};
}
test('exact new publication and idempotent retry with same uploaded roster',async()=>{
 const f=fixture(),h=adapter(f.config);assert.equal((await h(null,form)).status,201);
 assert.equal((await h(null,form)).status,200);assert.equal(f.writes(),1);
 assert.equal((await h(null,{...form,options:['甲','丙']})).status,409);assert.equal(f.writes(),1);
});
test('non-owner, preview roster, missing proofs never call publisher',async()=>{
 const f=fixture();
 for(const opts of [{verifyOwner:async()=>({...owner,role:'visitor'})},{verifiedProductionRoster:async()=>({verified:true,official:false})},{readExactRelease:async()=>null}]){
 const r=await adapter({...f.config,...opts})(null,form);assert.equal(r.body.ok,false);assert.notEqual(r.status,201);}
 assert.equal(f.writes(),0);
});
test('missing workflow receipt not reported as successful',async()=>{
 const f=fixture();const r=await adapter({...f.config,readProductionReceipt:async()=>null})(null,form);
 assert.equal(r.status,503);assert.equal(r.body.ok,false);
});
