import test from 'node:test';
import assert from 'node:assert/strict';
import proof from './world63-c38-income-projection-proof.json' with {type:'json'};
import {initialIncomeForScore,actualIncomeReadAuthority} from './world63-c38-income-distribution.mjs';
import {calibrateDemand,familyDemand} from './world63-family-mobility-demand.mjs';

const {offset,scenarioExpected}=calibrateDemand(proof);
const member={age:30,licensed:true,lifeState:'active'};
const input={offset,householdId:'test-family',members:[{...member,cid:'a'},{...member,cid:'b'}],
 area:'rural',transit:.1,spaces:2,initial:initialIncomeForScore(1,new Map([[1,5000]]),528,1.5,2),
 model:1,now:1000,owned:0,savings:80000};
test('proof and six income bands, forecast only',()=>{
 assert.equal(Math.round(scenarioExpected),11900000);
 const counts=[0,0,0];
 for(let i=0;i<1000;i++){
  const q={...input,householdId:'isolated-'+i};
  const d=familyDemand(q);
  assert.deepEqual(d,familyDemand(q));
  counts[d.desired]++;
  assert.equal(d.writes,0);
 }
 assert.ok(counts.every(Boolean));
});
test('no parking, unlicensed children, verified income, holdings protected',()=>{
 assert.equal(familyDemand({...input,spaces:0,owned:2}).gap,0);
 assert.equal(familyDemand({...input,members:input.members.map(m=>({...m,age:15}))}).desired,0);
 const period={periodComplete:true,receipts:[{id:'a',verified:true,committed:true,kind:'payroll',amount:100}]};
 assert.equal(familyDemand({...input,period}).basis,'initial');
 assert.equal(familyDemand({...input,period,authority:actualIncomeReadAuthority}).group,'低收入');
});
test('market choices use dealer quote and matching loan only',()=>{
 const q={...input,householdId:'isolated-1'};
 const {price,intent}=familyDemand(q);
 assert.equal(intent,'new');
 assert.equal(familyDemand({...q,savings:0}).intent,'save');
 assert.equal(familyDemand({...q,savings:10000,loan:{price,down:8000,monthly:1200}}).intent,'loan');
 assert.equal(familyDemand({...q,listing:{model:1,condition:70,deliveries:0,purchased:0,insuredUntil:2000,invoice:{retail:59800}}}).intent,'used');
});
