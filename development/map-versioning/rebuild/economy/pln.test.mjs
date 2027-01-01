import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {airports,airAirport} from '../../../../site/city2d-rebuild-air-airport.js';
import {airRun,airSupply} from '../air/schedule.mjs';
import {dutyAffordable} from '../mobility/flight-desk.mjs';
import {baseQuote,holdFor} from '../mobility/crew-pay.mjs';
import {airLeg,normalize} from '../mobility/economy.mjs';
import {baseRoles,occupationList} from './catalog.mjs';
import {fieldGross} from './air-pln.mjs';
import {reference,verify,accruedShiftCents} from './pln.mjs';

test('twenty departure bases, three outlying airfields, no terminal-rate fallback',()=>{
 assert.equal(Object.keys(fieldGross).length,20);
 assert.equal(airports.filter(a=>a.fieldDistrict!==a.district).length,3);
 assert.equal(baseQuote(-1),null);assert.equal(baseQuote(63),null);
 assert.deepEqual(baseQuote(0).rates,{ground:162,cabin:211,'first-officer':309,captain:422});
 for(const a of airports){
  const q=baseQuote(a.city);
  assert.equal(q.district,a.fieldDistrict);
  assert.equal(q.monthlyCents,fieldGross[a.fieldDistrict]);
  assert.equal(q.source,'pln-air-v2/829fe9fd/'+a.fieldDistrict);
  const m=q.monthlyCents;
  for(const [i,k] of ['ground','cabin','first-officer','captain'].entries()){
   assert.equal(q.rates[k],Math.round(m*[10,13,19,26][i]/44000));
  }
  const pay={formal:false,grossMonthlyCents:m,shiftCount:44,hoursPerShift:4};
  assert.equal(Array.from({length:44},(_,i)=>accruedShiftCents(pay,i)).reduce((x,y)=>x+y),m);
 }
});
test('all 54 scheduled departures have a bounded reserve for each crew role',()=>{
 const runs=airSupply().runs;
 assert.equal(runs.length,54);
 for(const {service,direction} of runs){
  const r=airRun('air/'+service+'/0/'+direction),airport=airAirport(r.from);
  const leg=normalize(airLeg(r)),quote=baseQuote(airport.city);
  assert.equal(leg.firm,airport.city*12+8);
  for(const [role,wage] of Object.entries(quote.rates)){
   const {held}=holdFor(r,r.boardOpenMs,{role,wage});
   assert.ok(Number.isSafeInteger(held)&&held>0&&held<1000000);
   const prior={firm:leg.firm,mode:'air',service:leg.service,vehicle:leg.vehicleId};
   assert.equal(dutyAffordable(held,{held},leg,null),false);
   assert.equal(dutyAffordable(held,{held},leg,prior),true);
   assert.equal(dutyAffordable(held-1,{held},leg,prior),false);
   assert.equal(dutyAffordable(held,{held},leg,{...prior,vehicle:'other'}),false);
   assert.equal(dutyAffordable(held+leg.dispatch+leg.maintenance,{held},leg,null),true);
  }
 }
});
if(process.env.XL5_SNAPSHOT)test('all 17,760 sector rates reconcile exactly, no implied wage for added occupations',()=>{
 const m=verify(JSON.parse(readFileSync(process.env.XL5_SNAPSHOT)));
 assert.equal(m.receipt.shifts,492896104);
 assert.equal(m.statistics.medianActual,646213);
 assert.equal(m.statistics.medianEquivalent,756729);
 for(const d of m.districts){
  for(const role of baseRoles){
   const q=reference(m,d.id,role.sector,role.key);
   assert.ok(q&&!q.formal);
   let n=0;
   for(let i=0;i<44;i++)n+=accruedShiftCents(q,i);
   assert.equal(n,q.grossMonthlyCents);
  }
  for(const role of occupationList.slice(60))assert.equal(reference(m,d.id,role.sector,role.key),null);
 }
 for(const a of airports)assert.equal(reference(m,a.fieldDistrict,8,'base:0').grossMonthlyCents,baseQuote(a.city).monthlyCents);
 assert.equal(reference(m,'',8,'base:0'),null);
 assert.throws(()=>verify({...m,formal:true}));
 assert.throws(()=>verify({...m,unit:'legacy-model-unit'}));
});
