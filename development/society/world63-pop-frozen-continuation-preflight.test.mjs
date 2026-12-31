import {test} from 'node:test';
import assert from 'node:assert/strict';
import {frozenContinuationPreflightAuthority as A,frozenContinuationSQL,planFrozenContinuationRows,readFrozenContinuationPreflight} from './world63-pop-frozen-continuation-preflight.mjs';
const H=n=>n.toString(16).padStart(1,'0').repeat(64);
const req={originDistrict:'fixture-district',afterOrdinal:0,limit:3,realMs:60000};
function row(n,override={}){return {epochId:'fixture-epoch',epochAt:1,manifestId:H(1),sourceIdentityRoot:H(2),allocationHash:H(3),baseRangePlanHash:H(4),appendTrancheId:H(5),
 originDistrict:req.originDistrict,firstOrdinal:(n-1)*512+1,lastOrdinal:n*512,receiptId:H(n),stateId:H(n+5),stateHash:H(11),approvalHash:H(12),
 initializationApprovalId:'fixture-init',priorActivityApprovalId:'fixture-prior',initializationWorldMs:1000,throughWorldMs:7201000,priorSequence:1,priorTickHash:H(13),
 initializedCount:512,reservedCount:0,activeCount:512,overlayCount:0,worldVersion:7,processedWorldMs:18000000,priorExpiresRealMs:50000,...override};}
test('preview uses exact three original scope entries, returns no rights and bounded next cursor',()=>{
 const v=planFrozenContinuationRows([1,2,3,4].map(n=>row(n)),req);
 assert.equal(v.ok,true);assert.equal(v.approvedCount,1536);assert.equal(v.initialized,1536);assert.equal(v.entries.length,3);assert.equal(v.nextAfterOrdinal,1536);
 assert.equal(v.endWorldMs-v.startWorldMs,7200000);assert.equal(v.minimumRemainingTicks,2);assert.equal(v.priorApprovalExpired,true);
 assert.equal(v.authorizesQueueRegistration,false);assert.equal(v.authorizesPayment,false);assert.equal(v.actualActivity,null);assert.equal(v.writes,0);
 assert.deepEqual(Object.keys(v.entries[0]),['receiptId','approvalHash','firstOrdinal','lastOrdinal']);
});
test('short tail never reports more candidates or skips a partial final window',()=>{
 const v=planFrozenContinuationRows([row(2,{processedWorldMs:7201100})],{...req,afterOrdinal:512});
 assert.equal(v.ok,true);assert.equal(v.nextAfterOrdinal,null);assert.equal(v.endWorldMs-v.startWorldMs,100);
});
test('mismatch state pins, malformed counts, overlap, duplicates and non-first heads fail closed',()=>{
 for(const rows of [[row(1),row(2,{allocationHash:H(7)})],[row(1),row(2,{priorSequence:2})],[row(1),row(2,{initializedCount:511})],[row(1),row(2,{firstOrdinal:512,lastOrdinal:1023})],[row(1),row(2,{receiptId:row(1).receiptId})],[row(1),row(2,{stateId:row(1).stateId})],[row(1),row(2,{worldVersion:8})]])assert.equal(planFrozenContinuationRows(rows,req).ok,false);
});
test('multiple head windows must not be widened',()=>{
 const r=planFrozenContinuationRows([row(1),row(2,{initializationWorldMs:7201000,throughWorldMs:14401000})],req);
 assert.equal(r.ok,false);assert.equal(r.code,'partition-heads-need-separate-window');
});
test('read-only adapter rejects wrong authority before any access and known active writer',async()=>{
 let reads=0;const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',XILE_DB:{prepare(){reads++;throw Error('unexpected')}}};
 assert.equal((await readFrozenContinuationPreflight(env,{originDistrict:req.originDistrict},Symbol())).ok,false);
 assert.equal((await readFrozenContinuationPreflight({...env,WORLD63_POP_FORMAL_ACTIVITY_CONTROL_SCOPE:'open'},{originDistrict:req.originDistrict},A)).ok,false);assert.equal(reads,0);
});
test('one bound SELECT, specific batch size, invalid read/late writer fail closed',async()=>{
 let reads=0;const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1'};
 env.XILE_DB={prepare(sql){assert.equal(sql,frozenContinuationSQL);reads++;return {bind(...params){assert.deepEqual(params,[req.originDistrict,0,4]);return {async all(){return {success:true,results:[row(1)]}}}}}}};
 const v=await readFrozenContinuationPreflight(env,{originDistrict:req.originDistrict},A,{now:()=>req.realMs});assert.equal(v.ok,true);assert.equal(reads,1);
 env.XILE_DB.prepare=()=>({bind:()=>({all:async()=>{env.WORLD63_POP_INITIAL_SIMULATION_SCOPE='open';return {success:true,results:[row(1)]}}})});
 assert.equal((await readFrozenContinuationPreflight(env,{originDistrict:req.originDistrict},A,{now:()=>req.realMs})).code,'writer-scope-changed');
});
