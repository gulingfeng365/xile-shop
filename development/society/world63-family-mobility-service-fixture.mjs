// Private, disposable owner documents. The service receives no direct
// market terms, vehicle, actor, balance or position from its caller.
import assert from 'node:assert/strict';
import bank from '../../site/_worker.js';
import {bindFamilySource} from './world63-family-mobility-service.mjs';
import {familyTitleOffice,familyLicenceOffice,familyParkingOffice,familyPeriodOffice} from './world63-family-mobility-rights.mjs';
import {familyMarketOffice} from './world63-family-mobility-market.mjs';
import {familyDealerOffice,familyDebitOffice} from './world63-family-mobility-credit.mjs';
import {familyParkingPaymentOffice} from './world63-family-mobility-parking.mjs';
import {createFamilyVehicleRuntime,familyRuntimeAuthority} from './world63-family-mobility-runtime.mjs';

export function serviceFixture(f,s){
 const files=new Map();
 for(const row of f.rows){
  const {proof,rights,funding}=s.documents(row);
  const {consent,approval,city,model,stockRef,bayKey,operatingEstimateRef,monthlyFuel,serviceVisitsPerYear,finance,...input}=proof;
  const offers=[{city,model,stockRef,bayKey,operatingEstimateRef,monthlyFuel,serviceVisitsPerYear,finance}];
  files.set(row.ordinal,{row,...Object.fromEntries(Object.entries(rights).map(([k,v])=>[k,{...v,receipt:v.evidence}])),
   opportunity:{...input,offers,automaticPurchaseApproved:true,receipt:approval},
   underwriting:funding&&{...funding,receipt:funding.contract}});
 }
 const bind=(kind,office)=>bindFamilySource(kind,async(env,scope,id)=>{
  assert.equal(env,s.env);
  const file=files.get(scope.ordinal),source=file?.[kind],row=file?.row;
  if(!source||id!==null&&source.receipt!==id)return null;
  assert.equal(scope.cid,row.m.cid);assert.equal(scope.householdId,row.householdId);
  assert.equal(scope.generation,row.m.generation);
  const pin=await s.pin();
  assert.equal(pin.epochId,scope.epochId);assert.equal(pin.worldVersion,scope.worldVersion);
  assert.equal(pin.worldMs,scope.worldMs);assert.ok(Object.isFrozen(scope));
  return {...scope,...source};
 },office);
 const channels=[bind('licence',familyLicenceOffice),bind('vacancy',familyTitleOffice),
  bind('parking',familyParkingOffice),bind('opportunity',familyMarketOffice),
  bind('underwriting',familyDealerOffice),bind('debit',familyDebitOffice),bind('parkingPayment',familyParkingPaymentOffice),
  bind('nonEarner',familyPeriodOffice),bind('withdrawal',familyMarketOffice)];
 const mount=(readers=channels)=>createFamilyVehicleRuntime({site:bank,manifestId:f.manifestId,channels:readers},familyRuntimeAuthority);
 const {service,worker}=mount();
 const apply=(row,kind,receipt=files.get(row.ordinal)[kind].receipt)=>
  service.apply(s.env,{kind,receipt,ordinal:row.ordinal});
 async function prepare(row){
  for(const kind of ['vacancy','licence','parking'])assert.equal((await apply(row,kind)).status,'recorded');
 }
 const page=opts=>service.consider(s.env,opts);
 const advance=opts=>service.advance(s.env,opts);
 return {files,service,worker,channels,apply,prepare,page,mount,advance};
}
