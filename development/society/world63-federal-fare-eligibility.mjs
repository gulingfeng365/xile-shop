import {readFederalBusFare} from './world63-federal-bus-fare.mjs';
const natural=v=>Number.isSafeInteger(v)&&v>=0;
const label=v=>typeof v==='string'&&/^[0-9A-Za-z:_-]{1,192}$/.test(v);
const deny=code=>({ok:false,state:'unavailable',code});
const trip=q=>label(q?.serviceId)&&natural(q.worldMs);
const dwell=q=>q.departWorldMs-q.openedWorldMs;

// Read-only sensitivity of a fixed, independently proven intent cohort.
// This measures fare-cap eligibility, not realized boardings, city-wide
// elasticity, protests, revenue, costs or profitability.
export async function compareFederalFareEligibility({before,after}={},
 {readOperatingService,readApprovedFares,readOfficialReceivable,readFareIntentCohort}={}){
 if(!trip(before)||!trip(after)||before.worldMs>=after.worldMs||before.serviceId===after.serviceId)
  return deny('comparison-scope-invalid');
 if([readOperatingService,readApprovedFares,readOfficialReceivable,readFareIntentCohort].some(fn=>typeof fn!=='function'))
  return deny('authority-unavailable');
 try{
  const pair=await Promise.all([before,after].map(async point=>{
   const observed=await readOperatingService(point.serviceId,point.worldMs);
   const quote=await readFederalBusFare(point,{readOperatingService:async()=>observed,readApprovedFares,readOfficialReceivable});
   return {observed,quote}
  }));
  const [{observed:a,quote:x},{observed:b,quote:y}]=pair;
  if(!x.ok||!y.ok)return deny('approved-fares-unavailable');
  const validTrip=s=>s.doors===true&&label(s.topologyVersion)&&label(s.vehicleId)&&
   typeof s.from==='string'&&s.from&&typeof s.to==='string'&&s.to&&s.from!==s.to&&natural(s.arrivalWorldMs)&&
   s.arrivalWorldMs>s.departWorldMs;
  if(!validTrip(a)||!validTrip(b)||a.from!==b.from||a.to!==b.to||a.topologyVersion!==b.topologyVersion||
     a.vehicleId!==b.vehicleId||dwell(a)!==dwell(b)||Math.abs((a.arrivalWorldMs-a.departWorldMs)-(b.arrivalWorldMs-b.departWorldMs))>1||
     x.routeKey!==y.routeKey||x.worldEpoch!==y.worldEpoch||x.operatorId!==y.operatorId||x.currency!==y.currency)
   return deny('services-not-comparable');
  if(x.fareVersion===y.fareVersion||x.approvalId===y.approvalId)return deny('rate-change-unconfirmed');
  const scope=Object.freeze({routeKey:x.routeKey,worldEpoch:x.worldEpoch,operatorId:x.operatorId,
   topologyVersion:a.topologyVersion,from:a.from,to:a.to,beforeServiceId:a.serviceId,afterServiceId:b.serviceId,
   beforeFareVersion:x.fareVersion,afterFareVersion:y.fareVersion});
  const cohort=await readFareIntentCohort(scope);
  if(cohort?.kind!=='verified-fixed-fare-intent-cohort'||!label(cohort.cohortVersion)||
     !Object.keys(scope).every(k=>cohort.scope?.[k]===scope[k])||
     !natural(cohort.asOfWorldMs)||cohort.asOfWorldMs>before.worldMs||
     !Array.isArray(cohort.rows)||!cohort.rows.length||cohort.rows.length>512)
   return deny('intent-cohort-unavailable');
  const caps=new Map();
  for(const r of cohort.rows){
   if(!label(r?.intentKey)||r.maxFare!==null&&!natural(r.maxFare))return deny('intent-cohort-invalid');
   if(caps.has(r.intentKey)&&caps.get(r.intentKey)!==r.maxFare)return deny('intent-cohort-conflict');
   caps.set(r.intentKey,r.maxFare);
  }
  let beforeEligible=0,afterEligible=0,unknown=0;
  for(const max of caps.values()){
   if(max===null){unknown++;continue}
   if(max>=x.amount)beforeEligible++;
   if(max>=y.amount)afterEligible++;
  }
  if(unknown===caps.size)return deny('intent-caps-unavailable');
  const eligibleDelta=afterEligible-beforeEligible;
  return {ok:true,state:'fixed-cohort-fare-eligibility',cohortVersion:cohort.cohortVersion,
   cohortSize:caps.size,unknown,before:{version:x.fareVersion,eligibleRange:[beforeEligible,beforeEligible+unknown]},
   after:{version:y.fareVersion,eligibleRange:[afterEligible,afterEligible+unknown]},
   changeRange:[eligibleDelta-(y.amount>x.amount?unknown:0),eligibleDelta+(y.amount<x.amount?unknown:0)]};
 }catch{return deny('authority-unavailable')}
}
