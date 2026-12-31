import {test} from 'node:test';
import assert from 'node:assert/strict';
import {manifestJson,manifestDigest} from './world63-national-life-mobility-historical-series-data.mjs';
import {parseMobilityRange,validateMobilitySeries,readOwnerHistoricalMobilitySeries} from './world63-history-mobility-series-owner-read.mjs';
const m=JSON.parse(manifestJson),q={firstDay:1,lastDay:3,worldMs:1804993124059};
const x={schema:'xl5-historical-model-mobility-series-v1',modelOnly:true,counterfactual:true,historical:true,formal:false,readOnly:true,actualRegisteredVehicles:null,formalPurchases:null,formalSales:null,formalDebit:0,writes:0,authorizesMovement:false,sourceRoot:m.sourceRoot,manifestDigest,firstDay:1,lastDay:3,availableThrough:3,latestSealedDay:5,verifiedStableRosterPersons:25000000,stableRosterManifest:m.stableRosterManifest,stockStable:true,days:m.rows};
test('bounded range, verified days only and tampered data denied',()=>{
 assert.ok(validateMobilitySeries(x,q));
 for(const invalid of [null,{...q,worldMs:NaN},{...q,firstDay:4},{...q,lastDay:8}])assert.equal(validateMobilitySeries(x,invalid),null);
 for(const r of ['0-1','1-8','29-30','03-4','4-3','1-1a','1.0-2','1-30'])assert.equal(parseMobilityRange(r),null,r);
 for(const r of ['1-1','1-7','23-29'])assert.ok(parseMobilityRange(r),r);
 for(const mod of [r=>r.formal=true,r=>r.actualRegisteredVehicles=1,r=>r.days[1].scenarioVehicles++,r=>r.days[0].byIncome[0].households++,r=>r.days[0].scenarioCarLegs++,r=>r.availableThrough=2,r=>r.latestSealedDay=2,r=>r.days[1].seal='bad',r=>r.writes=1]){const t=structuredClone(x);mod(t);assert.equal(validateMobilitySeries(t,q),null)}
});
test('one available day cannot assert continuity across days',()=>{
 const day={...x,lastDay:1,availableThrough:1,days:[x.days[0]],stockStable:false,stableRosterManifest:null,verifiedStableRosterPersons:null};
 const one={...q,lastDay:1};
 assert.ok(validateMobilitySeries(day,one));
 for(const k of ['stockStable','stableRosterManifest','verifiedStableRosterPersons']){
  assert.equal(validateMobilitySeries({...day,[k]:x[k]},one),null);
 }
});
test('service requires original owner gate and stable formal head',async()=>{const h={worldMs:q.worldMs,tick:Math.floor(q.worldMs/14400000),epochId:m.epochId,epochAt:m.epochAt,worldVersion:6600};let reads=0,calls=0;const env={SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_NATIONAL_LIFE_ECONOMY:{readHistoricalMobilitySeries:async()=>{calls++;return x}}};const opts={readHead:async()=>{reads++;return h},validHead:(a,b)=>a.worldVersion===b.worldVersion};
 assert.ok(await readOwnerHistoricalMobilitySeries(env,'1-3',opts));assert.equal(reads,2);assert.equal(calls,1);
 assert.equal(await readOwnerHistoricalMobilitySeries({...env,SOCIETY:'disabled'},'1-3',opts),null);
 assert.equal(reads,2);
 for(const change of ['rollout','worldMs','tick','epochId']){
  const scope={...env};let reads=0;
  const readHead=async()=>{
   if(++reads===2){
    if(change==='rollout')scope.SOCIETY='disabled';
    else return {...h,[change]:h[change]+1};
   }
   return h;
  };
  assert.equal(await readOwnerHistoricalMobilitySeries(scope,'1-3',{...opts,readHead}),null,change);
 }
});
