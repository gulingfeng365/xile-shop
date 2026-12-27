// Isolated approved budget evidence for native and browser acceptance.
// Only the test source supplies spending limits, a closed month and rights.
import assert from 'node:assert/strict';
import {coreX,coreY} from '../../site/city2d-grid.js';
import {expand} from '../../site/city2d-roam.js';
import {region,simulate} from '../../site/city2d-region.js';
import {familyLookupSchema} from './world63-family-mobility-lookup.mjs';
import {legalRegisteredPark} from './world63-vehicle-parking.mjs';
import {localFamily,localFoot,testMembers as members} from './world63-family-mobility-fixture.mjs';
import {createFamilyCheckout,familyCheckoutAuthority,familyCheckoutSchema} from './world63-family-mobility-checkout.mjs';

export const world=expand(region(simulate(0)),0,()=>{});
export const privateBay={x:50343+coreX,y:3246+coreY,angle:0};

export function approved(q){
 const {uid,members,worldMs,householdId,city}=q;
 const payer=members.find(m=>m.sourceKey===uid);
 const id={cid:payer.cid,generation:payer.generation};
 const until=worldMs+86400000;
 const bay=legalRegisteredPark(world,{model:1,city},privateBay);
 assert.equal(bay.kind,'marked-street');
 const income={...id,id:'settled-pay',kind:'payroll',amount:4200,verified:true,committed:true};
 return {...q,payer:id,driver:{...id,licensed:true,until},verified:true,until,fence:'world-head',
  period:{periodComplete:true,unit:'game-month',closedAt:worldMs-1,receipts:[income]},
  budget:{cashLimit:180000,basisRef:'approved-deposits',protectedReserve:20000,monthlyEssential:1800,
   monthlyFleetCost:200,revision:6},
  need:{slot:'work-shift-1',serviceRef:'service-1',requiredTrips:30,
   tripsCoveredByCurrentFleet:3,tripsCoveredByAlternatives:6,monthlyAlternativeCost:240},
  offers:[{model:1,stockRef:'new-'+city,stockVerified:true,monthlyFuel:200,serviceVisitsPerYear:1,
   operatingEstimateRef:'usage-1',right:{verified:true,ref:'parking-right-1',key:bay.key,pose:privateBay,
   householdId,until,monthlyCost:40}}]};
}

export async function checkoutFixture(env){
 assert.equal(env.SOCIETY,'sandbox');
 const base=await localFamily(env);
 for(const sql of [...familyLookupSchema,...familyCheckoutSchema])env.db.exec(sql);
 let update=()=>{};
 const service=createFamilyCheckout({readBasis:async(db,q)=>{
  const record=approved(q);update(record);return record;
 }},familyCheckoutAuthority);
 const context=async(i=0,request=crypto.randomUUID(),city=i===1?1:0)=>{
  const uid=base.ids[i],motion=await localFoot(env,uid,world,city);
  return {...base.head(),uid,request,owner:members[i],world,kind:'private',consent:true,city,peers:[],
   motion,clockRunning:motion.clockRunning,processedMs:motion.processedMs};
 };
 const balance=(i=0)=>env.db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(base.ids[i]).deposit;
 const title=(i=0)=>JSON.parse(env.db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?")
  .get(base.ids[i]).body).caravan;
 const count=()=>env.db.prepare('SELECT count(*) n FROM world63_family_vehicle_checkout_v1').get().n;
 const draft=async q=>{
  const result=await service.quote(env.XILE_DB,q);
  assert.ok(result.quote,result.reason);
  return {quoteRef:result.quote.ref};
 };
 return {...base,service,context,balance,title,count,draft,change:fn=>{update=fn}};
}
