import assert from 'node:assert/strict';
import test from 'node:test';

// Reference transaction fixture only; neither a relocation service nor a prod adapter.
// The authoritative adapter must make these steps one DB transaction.
const initial=()=>({worldVersion:4,lease:'A',revisions:{A:3,B:0},placement:{'fixture-chair':'A'},receipts:{},balance:100});
function move(state,r,failAfterClear=false){
 const proof=JSON.stringify([r.asset,r.from,r.to,r.worldVersion,r.sourceRev,r.targetRev]);
 if(Object.hasOwn(state.receipts,r.request)){
  if(state.receipts[r.request]!==proof)throw Error('request conflict');
  return state;
 }
 if(state.lease!==r.from||state.worldVersion!==r.worldVersion||state.revisions[r.from]!==r.sourceRev||
   state.revisions[r.to]!==r.targetRev||state.placement[r.asset]!==r.from||r.from===r.to)
  throw Error('lease or revision conflict');
 const tx=JSON.parse(JSON.stringify(state));
 delete tx.placement[r.asset];
 if(failAfterClear)throw Error('late failure');
 tx.placement[r.asset]=r.to;
 tx.lease=r.to;
 tx.revisions[r.from]++;
 tx.revisions[r.to]++;
 tx.worldVersion++;
 tx.receipts[r.request]=proof;
 return tx;
}
const r={request:'move-1',asset:'fixture-chair',from:'A',to:'B',worldVersion:4,sourceRev:3,targetRev:0};
test('late failure rolls back source clear, revisions, receipt and balance',()=>{
 const old=initial();assert.throws(()=>move(old,r,true),/late failure/);assert.deepEqual(old,initial());
});
test('successful transfer has one placement and replay is idempotent',()=>{
 const x=move(initial(),r);
 assert.deepEqual(x.placement,{'fixture-chair':'B'});assert.equal(x.balance,100);
 assert.deepEqual(x.revisions,{A:4,B:1});assert.equal(x.worldVersion,5);
 assert.equal(move(x,r),x);assert.equal(Object.keys(x.receipts).length,1);
 assert.throws(()=>move(x,{...r,to:'C'}),/request conflict/);
});
test('old lease and competing stale revision cannot write',()=>{
 const x=move(initial(),r);
 assert.throws(()=>move(x,{...r,request:'move-2',worldVersion:5,sourceRev:4,targetRev:1}),/lease or revision/);
 assert.throws(()=>move({...initial(),worldVersion:5},r),/lease or revision/);
 assert.throws(()=>move({...initial(),revisions:{A:3,B:1}},r),/lease or revision/);
});
