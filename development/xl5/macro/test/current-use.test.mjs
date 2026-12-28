import test from 'node:test';
import assert from 'node:assert/strict';
import {useSample} from '../src/current-use.mjs';
import {currentUse} from '../fixtures/current-use.mjs';
import report from '../evidence/current-use.json' with {type:'json'};

test('settled legacy capital contributions, pending allocations, disbursements and works balance without owner inference',()=>{
 assert.equal(report.ownerFunding,33000);assert.equal(report.ownerWithdrawal,3000);
 assert.equal(report.memberReceived,500);assert.equal(report.memberAllocation,500);
 assert.equal(report.inputPurchase,4800);assert.equal(report.constructionPaid,24000);
 assert.equal(report.cashChange+report.businessChange+report.supplierChange+report.pendingChange,0);
 assert.equal(report.proprietorIncome,null);assert.equal(report.fixedFormation,null);
 assert.equal(report.nationalEstimates,null);
 assert.equal(report.formal,false);assert.equal(report.receipts,11);
 assert.doesNotMatch(JSON.stringify(report),/actor|name|account|group|door|request|version/);
});
test('original owner endpoint and SQLite receipts agree on both sides of eleven replayed operations',async()=>{
 process.env.CITY_NATIONAL='1';
 const sample=useSample();
 await currentUse(pair=>{
  const {receipt:r,before,after}=pair;
  const command=JSON.parse(r.command);
  assert.equal(sample.read(pair),'observed');
  const q=sample.totals();
  assert.equal(sample.read(pair),'replay');
  assert.deepEqual(sample.totals(),q);
  assert.throws(()=>sample.read({...pair,receipt:{...r,actor:'different'}}),/bank/);
  assert.throws(()=>sample.read({...pair,before:{...before,balance:before.balance+1}}),/bank/);
  assert.throws(()=>sample.read({...pair,receipt:{...r,request_id:'mismatch'}}),/receipt/);
  assert.throws(()=>sample.read({...pair,receipt:{...r,command:JSON.stringify({...command,extra:1})}}),/conflicting/);
  assert.throws(()=>sample.read({...pair,receipt:{...r,command:JSON.stringify({...command,type:'other'})}}));
  if(command.op==='withdraw'){
   assert.equal(q.ownerWithdrawal,3000);assert.equal(q.memberReceived,0);
   assert.equal(after.state.enterprises[command.id].pnl.netProfit,0);
  }
  if(command.op==='dividend'){
   assert.equal(q.pendingChange,500);assert.equal(q.memberReceived,0);
  }
  if(command.op==='claim'){
   assert.equal(q.pendingChange,0);assert.equal(q.memberReceived,500);
   const wrong=structuredClone(pair);
   wrong.after.state.associations[0].dividends[0].amount=5;
   assert.throws(()=>sample.read(wrong),/claim/);
  }
  if(command.type==='develop'){
   const wrong=structuredClone(pair);
   wrong.after.state.development[command.id].phase='open';
   assert.throws(()=>sample.read(wrong),/project/);
  }
  assert.deepEqual(sample.totals(),q);
 });
 assert.deepEqual(sample.totals(),report);
});
