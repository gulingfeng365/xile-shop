import test from 'node:test';
import assert from 'node:assert/strict';
import proof from './world63-c38-income-projection-proof.json' with {type:'json'};
import {initialIncomeForScore,actualIncomeReadAuthority} from './world63-c38-income-distribution.mjs';
import {calibrateDemand as calibrateReference} from '../../tools/world63-family-mobility-reference-calibrate.mjs';
import {readFileSync} from 'node:fs';
import {fleetPlate} from '../../site/city2d-fleet.js';
import {guest,sandbox} from './preview.mjs';
import bank from '../../site/_worker.js';
import {calibrateDemand,familyDemand,passenger,listingQuote,familyVehicleTarget,readVehicleLoanQuote} from './world63-family-mobility-demand.mjs';

const {offset,scenarioExpected}=calibrateDemand(proof);
const member={age:30,licensed:true,lifeState:'active'};
const input={offset,householdId:'test-family',members:[{...member,cid:'a'},{...member,cid:'b'}],
 area:'urban',transit:.5,spaces:2,initial:initialIncomeForScore(1,new Map([[1,5000]]),528,1.5,2),
 model:1,now:1000,owned:0,savings:80000,monthlyEssentials:1000,monthlyParking:0,cashReserve:0};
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
 assert.equal(familyDemand({...q,savings:10000,loan:{price,down:8000,monthly:1200}}).intent,'save');
 const listing={model:1,condition:70,deliveries:0,purchased:0,insuredUntil:2000,invoice:{retail:59800},
  vehicleInstanceId:crypto.randomUUID(),listing:1,plate:fleetPlate(0,1),
  vehicleParking:{status:'parked',kind:'depot',key:'depot:0:freight-apron'}};
 assert.equal(familyDemand({...q,listing}).intent,'used');
 const street={...listing,vehicleParking:{...listing.vehicleParking,key:'street:-720:0:12.5:42'}};
 assert.ok(listingQuote(street,1,q.now,0)>0);
 assert.equal(listingQuote(street,1,q.now,1),null);
 assert.equal(listingQuote({...street,plate:fleetPlate(1,1)},1,q.now,0),null);
 const plan=key=>familyDemand({...q,listing:{...listing,vehicleParking:{...listing.vehicleParking,key}}});
 for(const key of ['depot:1:freight-apron','depot:00:id','depot:0:','depot:0:a:b','street:1:2:3','street:0:0:NaN:1','any'])
  assert.equal(plan(key).intent,'new',key);
 assert.equal(plan('street:-720:0:12.5:42').intent,'used');
 assert.equal(plan('depot:0:pickup_2').intent,'used');
 for(const patch of [{vehicleInstanceId:null},{listing:null},{plate:null},{stolen:true},
  {vehicleParking:undefined},{impounded:true},{loan:{}},{rentedUntil:1500}])
  assert.equal(familyDemand({...q,listing:{...listing,...patch}}).intent,'new');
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
   p=>p.validation.rural.groups[1].households++,p=>p.validation.sha='other',
   p=>{delete p.validation.sha;delete p.sourceScan.rawSha},
   p=>{p.validation.sha=p.sourceScan.rawSha=''},
   p=>{const g=p.validation.rural.groups[0];g.householdTotal=String(g.householdTotal)},
   p=>{const g=p.validation.urban.groups[1];g.householdTotal+=100;g.meanHousehold=g.householdTotal/g.households},
   p=>{for(const [i,delta] of [[0,100],[1,-100]]){
    const g=p.validation.urban.groups[i];g.householdTotal+=delta;g.meanHousehold=g.householdTotal/g.households;
   }},
   p=>p.sourceScan.exit=1,p=>p.validation.cityCount--,p=>p.validation.districtCount--,
   p=>p.validation.urban.singleHouseholds++,p=>p.validation.urban.groups[0].meanHousehold++,
   p=>{p.validation.national.groups[0].people++;p.validation.national.groups[1].people--}]){
  const p=structuredClone(proof);damage(p);
  for(const fn of [calibrateDemand,calibrateReference])assert.throws(()=>fn(p),/C38/);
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
 for(const field of ['savings','cashReserve','monthlyEssentials','monthlyParking']){
  const q={...input,[field]:undefined};
  assert.equal(familyDemand(q).intent,'budget-unknown');
  assert.equal(familyDemand({...q,householdId:'isolated-1'}).intent,null);
  assert.equal(familyDemand(q).desired,familyDemand(input).desired);
 }
 assert.equal(familyDemand({...input,cashReserve:50000}).intent,'save');
 assert.equal(familyDemand({...input,monthlyParking:7500}).intent,'save');
 const loan={price:familyDemand(input).price,down:2000,monthly:1000};
 assert.equal(familyDemand({...input,savings:3000,monthlyEssentials:6500,loan}).intent,'save');
 assert.equal(familyDemand({...input,savings:3000,monthlyEssentials:5000,loan}).intent,'save');
 assert.equal(familyDemand({...input,householdId:'isolated-1'}).intent,'rent');
 assert.equal(familyDemand({...input,householdId:'isolated-1',spaces:0}).intent,null);
});
test('a second-car decision preserves existing running costs and never requires a sale',()=>{
 const q={...input,owned:1};
 for(let i=0;i<1000;i++){
  q.householdId='second-'+i;
  if(familyDemand(q).desired===2)break;
 }
 assert.equal(familyDemand(q).gap,1);
 assert.equal(familyDemand(q).intent,'budget-unknown');
 assert.equal(familyDemand({...q,monthlyFleetCost:7300}).intent,'save');
 assert.equal(familyDemand({...q,monthlyFleetCost:400}).intent,'new');
 assert.equal(familyDemand({...q,spaces:0}).intent,null);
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

test('forecast keeps ownership, financial intent and opening balance unknown',()=>{
 const without={...input,owned:undefined,savings:undefined};
 const target=familyVehicleTarget(without);
 assert.equal(target.desired,familyDemand(input).desired);
 assert.equal(target.intent,null);assert.equal(target.gap,null);
 assert.equal(familyDemand(without),null);
 assert.equal(familyVehicleTarget({...without,members:[{cid:'a',age:22}]}),null);
});

test('original bank GET quote only, native limits, no loan, no debit or invented balance',async t=>{
 const env=sandbox();t.after(()=>env.db.close());
 const {db}=env;
 db.exec(readFileSync(new URL('../../database/migrations/youdan-loans.sql',import.meta.url),'utf8'));
 const price=familyDemand(input).price,savings=price-600;
 const {token,id}=await guest(db,savings);
 let reads=0;
 const readLoan=async({principal,weeks})=>{
  reads++;
  const response=await bank.fetch(new Request('https://xn--fjqs1p.shop/api/loan?principal='+principal+'&weeks='+weeks,
   {headers:{cookie:'__Host-xile_session='+token}}),env,{waitUntil(){},passThroughOnException(){}});
  return response.ok?response.json():null;
 };
 const q={...input,price,savings,readLoan};
 const loan=await readVehicleLoanQuote(q);
 assert.deepEqual([loan.down,loan.principal,loan.peak,loan.totalDue],[savings,600,255,609]);
 assert.equal(familyDemand({...q,loan}).intent,'loan');
 assert.equal(familyDemand({...q,savings:savings+100,cashReserve:100,loan}).intent,'save');
 assert.equal(await readVehicleLoanQuote({...q,savings:savings+100,cashReserve:100}),null);
 assert.equal(familyDemand({...q,loan,monthlyEssentials:7200}).intent,'save');
 assert.equal(familyDemand({...q,loan:{...loan}}).intent,'save');
 assert.equal(familyDemand({...q,loan,now:1001}).intent,'save');
 assert.equal(await readVehicleLoanQuote({...q,savings:1}),null);
 assert.equal(await readVehicleLoanQuote({...q,weeks:16}),null);
 assert.equal(reads,2);
 assert.equal(db.prepare('SELECT count(*) n FROM bank_loans').get().n,0);
 assert.equal(db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(id).deposit,savings);
 assert.equal(db.prepare('SELECT balance FROM users WHERE id=?').get(id).balance,0);
 db.prepare('UPDATE bank_accounts SET frozen=1 WHERE user_id=?').run(id);
 assert.equal(await readVehicleLoanQuote(q),null);
});
