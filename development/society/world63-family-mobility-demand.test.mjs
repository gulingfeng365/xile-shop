import test from 'node:test';
import assert from 'node:assert/strict';
import proof from './world63-c38-income-projection-proof.json' with {type:'json'};
import {initialIncomeForScore,actualIncomeReadAuthority} from './world63-c38-income-distribution.mjs';
import {calibrateDemand,familyDemand,passenger} from './world63-family-mobility-demand.mjs';

const {offset,scenarioExpected}=calibrateDemand(proof);
const member={age:30,licensed:true,lifeState:'active'};
const input={offset,householdId:'test-family',members:[{...member,cid:'a'},{...member,cid:'b'}],
 area:'urban',transit:.5,spaces:2,initial:initialIncomeForScore(1,new Map([[1,5000]]),528,1.5,2),
 model:1,now:1000,owned:0,savings:80000};
test('proof and six income bands, forecast only',()=>{
 assert.equal(Math.round(scenarioExpected),13240997);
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
 const q={...input,householdId:'test-family'};
 const {price,intent}=familyDemand(q);
 assert.equal(intent,'new');
 assert.equal(familyDemand({...q,savings:0}).intent,'save');
 assert.equal(familyDemand({...q,savings:10000,loan:{price,down:8000,monthly:1200}}).intent,'loan');
 assert.equal(familyDemand({...q,listing:{model:1,condition:70,deliveries:0,purchased:0,insuredUntil:2000,invoice:{retail:59800}}}).intent,'used');
});
test('separate GUS household and Eurostat person denominators, no stock assumption',()=>{
 for(const [area,share,multi] of [['urban',.694,.289],['rural',.863,.595]]){
  const x=offset[area].reference;
  assert.ok(Math.abs((x.one+x.twoOrMore)/x.households-share)<1e-9);
  assert.ok(Math.abs(x.peopleWithMultiple/x.people-multi)<1e-9);
  assert.ok(Math.abs(x.one+x.twoOrMore+x.zero-x.households)<1e-6);
  assert.ok(x.twoOrMore<=proof.validation[area].multiHouseholds);
 }
 for(const damage of [p=>p.validation.urban.groups.pop(),p=>p.calibration.gini=.35,
   p=>p.validation.rural.groups[1].households++,p=>p.validation.sha='other']){
  const p=structuredClone(proof);damage(p);
  assert.throws(()=>calibrateDemand(p),/C38/);
 }
});
test('type and provenance checks, no default car from missing evidence',()=>{
 for(const model of [0,1,2,3,4,6,16,26,55])assert.equal(passenger(model),true);
 for(const model of [5,15,21,22,45,56,64,75,120,130,133,-1,999])assert.equal(passenger(model),false);
 for(const q of [{members:[null]},{members:[input.members[0],input.members[0]]},{householdId:4},
  {initial:{...input.initial,group:'低收入'}},{initial:{...input.initial,source:'unverified'}},
  {area:null},{transit:-1},{spaces:null},{owned:null},{model:64}])assert.equal(familyDemand({...input,...q}),null);
});
test('do not treat missing funds, operating costs or essential spending as available savings',()=>{
 assert.equal(familyDemand({...input,savings:undefined}).intent,'budget-unknown');
 assert.equal(familyDemand({...input,cashReserve:50000}).intent,'save');
 assert.equal(familyDemand({...input,monthlyParking:7500}).intent,'save');
 const loan={price:familyDemand(input).price,down:2000,monthly:1000};
 assert.equal(familyDemand({...input,savings:3000,monthlyEssentials:6500,loan}).intent,'save');
 assert.equal(familyDemand({...input,savings:3000,monthlyEssentials:5000,loan}).intent,'loan');
 assert.equal(familyDemand({...input,householdId:'isolated-1'}).intent,'rent');
 assert.equal(familyDemand({...input,householdId:'isolated-1',spaces:0}).intent,null);
});
test('same household moves; less parking, more transit or cost cannot increase desired count',()=>{
 for(let i=0;i<500;i++){
  const q={...input,householdId:'move-'+i},a=familyDemand(q);
  assert.ok(familyDemand({...q,spaces:1}).desired<=a.desired);
  assert.ok(familyDemand({...q,transit:1}).desired<=a.desired);
  assert.ok(familyDemand({...q,model:2}).desired<=a.desired);
  assert.ok(familyDemand({...q,area:'rural'}).desired>=a.desired);
  assert.equal(familyDemand({...q,owned:4}).intent,null);
 }
});
