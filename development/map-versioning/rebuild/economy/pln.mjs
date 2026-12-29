// Offline references only. No model value here authorizes a payment.
import assert from 'node:assert/strict';
import {roleRecord} from './catalog.mjs';
export function verify(model){
 assert.equal(model.formal,false);
 assert.equal(model.unit,'cent-v2');
 assert.equal(model.revision,'829fe9fdc6c264bdc4420e03abcdff18470307c0');
 assert.deepEqual([model.shifts,model.hoursPerShift,model.minimum,model.median],[44,4,480600,757476]);
 assert.equal(model.districts.length,296);
 assert.equal(model.cities.length,63);
 const cities=new Set(model.cities.map(c=>c.id));
 assert.equal(cities.size,63);
 assert.equal(new Set(model.districts.map(d=>d.id)).size,296);
 assert.deepEqual(model.groups,['agriculture','manufacturing','services','construction']);
 assert.equal(model.grouping.length,12);
 assert.ok(model.grouping.every(k=>model.groups.includes(k))&&model.grouping[8]==='services');
 for(const d of model.districts){
  assert.ok(cities.has(d.city));
  assert.equal(d.bands.length,4);
  for(const row of d.bands){
   assert.equal(row.length,5);
   assert.ok(row.every(v=>Number.isSafeInteger(v)&&v>=model.minimum));
  }
 }
 return model;
}
export function reference(model,district,sector,key){
 const role=roleRecord(sector,key);
 if(!role?.original)return null;
 const row=model.districts.find(r=>r.id===district);
 const group=model.groups.indexOf(model.grouping[sector]);
 if(!row||group<0||model.formal!==false||model.unit!=='cent-v2')return null;
 const amount=row.bands[group][Number(key.slice(5))];
 if(!Number.isSafeInteger(amount)||amount<model.minimum)return null;
 return {source:model.revision,district,sector,key,grossMonthlyCents:amount,
  shiftCount:model.shifts,hoursPerShift:model.hoursPerShift,formal:false};
}
// #1410 shiftSlice uses cumulative half-up rounding. The original 44th
// completed shift brings the total to the exact promised monthly cents.
export function accruedShiftCents(pay,prior=0){
 assert.ok(Number.isSafeInteger(prior)&&prior>=0&&prior<44);
 assert.ok(pay?.formal===false&&pay.shiftCount===44&&pay.hoursPerShift===4);
 const m=pay.grossMonthlyCents;
 assert.ok(Number.isSafeInteger(m)&&m>=480600&&m*44<=Number.MAX_SAFE_INTEGER-22);
 return Math.floor(((prior+1)*m+22)/44)-Math.floor((prior*m+22)/44);
}
