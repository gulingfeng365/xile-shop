// Offline / trusted operator bridge. Compile the existing candidate settlement
// layer once. The daily projection uses district rows and anonymous budget bands,
// never a wallet, relationship, scene object or path per resident.
import {cities} from '../../site/city2d-jobs.js';
import {localDay} from '../../site/city2d-leisure.js';
import {isWeekendAt} from '../../site/city2d-settlement-population.js';
import {occupationCapacityPlan,populationGroup} from './world63-occupation-roster.mjs';
import {planCareerTransition} from './world63-career-mobility.mjs';
import {populationLifecycleScope,createPopulationLifecycle,approvedLifecycleEvidence} from './world63-occupation-lifecycle.mjs';
import {categories,planHouseholdBaskets,householdDemandScope,natural,key} from './world63-household-demand-plan.mjs';

const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
const mark='candidate-settlement-household-model';
function profilesOf(settlements){
 const model=occupationCapacityPlan(),profiles=new Map(),seen=new Set();
 check(model.totalPopulation===25000000&&model.cities.length===63,'national POP required');
 for(const c of model.cities)for(const d of c.occupations[0].districts){
  const g=populationGroup(model,c.city,d.id);
  check(g&&!profiles.has(d.id),'ambiguous district');
  profiles.set(d.id,{g,population:0,households:0,housingUnits:0,capacity:0,medical:0,transport:0,education:0});
 }
 check(profiles.size===296,'national district coverage');
 for(const s of settlements){
  const p=profiles.get(s.districtId);
  check(p&&key(s.id)&&!seen.has(s.id)&&s.cityId===cities[p.g.city].id&&s.id.startsWith(s.cityId+'/')&&
   natural(s.population,1,25000000)&&Number.isFinite(s.household)&&s.household>=1&&s.household<=32&&
   [s.housingUnits,s.capacity,s.clinicDemand,s.passengerTrips,s.pupilDemand].every(n=>natural(n,0,100000000)),
   'invalid or duplicated settlement');
  seen.add(s.id);
  p.population+=s.population;
  p.households+=Math.max(1,Math.round(s.population/s.household));
  p.housingUnits+=s.housingUnits;p.capacity+=s.capacity;
  p.medical+=s.clinicDemand;p.transport+=s.passengerTrips;p.education+=s.pupilDemand;
 }
 for(const p of profiles.values())check(p.population===p.g.population,'incomplete settlement population');
 return profiles;
}
// Whole-unit rounding with exact residuals, including unequal household sizes.
// No two bands can use the same household or share unspent funds.
function groupedClaims(needs,n,bands){
 check(Array.isArray(bands)&&bands.length>0&&bands.length<=32&&
  bands.every(b=>natural(b?.shareBps,1,10000))&&bands.reduce((v,b)=>v+b.shareBps,0)===10000,
  'budget shares must cover exactly one district');
 const claims=[];
 let share=0,from=0;
 for(const [i,band] of bands.entries()){
  share+=band.shareBps;
  const to=Math.round(share*n/10000),size=to-from;
  if(!size)continue;
  const counts=categories.map(k=>Math.round(needs[k]*to/n)-Math.round(needs[k]*from/n));
  const boundaries=[...new Set([0,size,...counts.map(v=>v%size)])].sort((a,b)=>a-b);
  for(let j=1;j<boundaries.length;j++){
   const start=boundaries[j-1],count=boundaries[j]-start;
   claims.push({key:'band-'+i+'-'+j,count,wallet:band.wallet,needs:Object.fromEntries(categories.map((k,index)=>
    [k,Math.floor(counts[index]/size)+Number(start<counts[index]%size)]))});
  }
  from=to;
 }
 return claims;
}
function groupsOf(lifecycle,expectedRevision,profiles){
 if(lifecycle===null){
  check(expectedRevision===null,'missing lifecycle revision');
  return [...profiles.values()].map(p=>p.g);
 }
 check(lifecycle?.scope===populationLifecycleScope&&lifecycle.formal===false&&lifecycle.synthetic===true&&
  expectedRevision===lifecycle.revision&&lifecycle.revision===lifecycle.career?.revision&&
  lifecycle.epoch===lifecycle.career?.epoch,'stale or foreign population snapshot');
 const adopted=createPopulationLifecycle(lifecycle.career,lifecycle.metadata,approvedLifecycleEvidence);
 check(adopted.ok,'unverified lifecycle snapshot');
 const groups=adopted.state.career.groups,ids=new Set();
 for(const g of groups){
  check(profiles.get(g.districtId)?.g.city===g.city&&!ids.has(g.districtId)&&natural(g.population,1,25000000),'district binding mismatch');
  ids.add(g.districtId);
 }
 check(ids.size===profiles.size&&groups.reduce((n,g)=>n+g.population,0)===25000000,'population not conserved');
 return groups;
}

// An optional incremental notification from the mobility owner. Reproduce
// the approved move against its *previous* snapshot, then consume only a
// matching, already adopted full lifecycle revision. Never book a unit,
// rewrite membership, or move a map resident from the demand side.
function relocationReport(profiles,current,event,worldMs){
 const {before,intent,receipt}=event;
 check(intent?.action==='relocate'&&key(intent.eventId)&&current&&before&&before.epoch===current.epoch&&
  current.revision===before.revision+1,'stale relocation');
 groupsOf(before,intent.expectedRevision,profiles);
 const prior=before.metadata.find(m=>m.cohortId===intent.cohortId);
 check(prior?.memberKeys===null&&before.metadata.every(m=>m.lastWorldMs<=worldMs),'anonymous relocation required');
 const transition=planCareerTransition(before.career,intent);
 const same=(a,b)=>a===b||!!a&&!!b&&typeof a==='object'&&typeof b==='object'&&Array.isArray(a)===Array.isArray(b)&&
  Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
 check(transition.ok&&transition.receipt.reason==='relocation'&&same(receipt,transition.receipt)&&
  same(transition.next,current.career),'unconfirmed relocation');
 const next=current.metadata.find(m=>m.cohortId===intent.cohortId);
 check(next&&next.membershipRevision===prior.membershipRevision+1&&next.lastWorldMs>=prior.lastWorldMs&&
  next.clockRevision>=prior.clockRevision&&same(next,{...prior,cohortRevision:receipt.cohortRevision,
   membershipRevision:next.membershipRevision,lastWorldMs:next.lastWorldMs,clockRevision:next.clockRevision})&&
  same(before.metadata.filter(m=>m!==prior),current.metadata.filter(m=>m!==next)),'changed relocation membership');
 const from=before.career.cohorts.find(c=>c.id===intent.cohortId);
 return {fromDistrict:from.districtId,toDistrict:receipt.districtId,people:receipt.count,revision:current.revision};
}

export function compileHouseholdDemand(settlements){
 const profiles=profilesOf(settlements);
 return function project({worldMs,lifecycle=null,expectedRevision=null,markets=[],relocation=null}={}){
  check(natural(worldMs,0,8640000000000000-86400000),'invalid world time');
  const groups=groupsOf(lifecycle,expectedRevision,profiles),byDistrict=new Map(),supply=new Set();
  check(!lifecycle||lifecycle.metadata.every(m=>m.lastWorldMs<=worldMs),'future cohort observation');
  const moved=relocation&&relocationReport(profiles,lifecycle,relocation,worldMs);
  // Each physical stock pool is observed at only one district. The caller
  // has to partition mobile or shared capacity before using this projection.
  for(const m of markets){
   check(!byDistrict.has(m.districtId)&&profiles.has(m.districtId)&&profiles.get(m.districtId).g.city===m.city&&
    m.epoch===(lifecycle?.epoch??null)&&
    m.worldMs===worldMs&&m.revision===expectedRevision&&Array.isArray(m.offers),'stale or duplicate district market');
   for(const o of m.offers){
    check(key(o.key)&&!supply.has(o.key),'duplicate supply pool');supply.add(o.key);
   }
   byDistrict.set(m.districtId,m);
  }
  const weekend=isWeekendAt(worldMs),totals={},districts=[],cityIds=new Set();
  let budgetedHouseholds=0,households=0,bands=0,employed=0,unclassified=0,spend=0;
  for(const g of groups){
   const {city,districtId,population,counts}=g,p=profiles.get(districtId),market=byDistrict.get(districtId);
   // Existing regional rates, adjusted to the latest conserved home population.
   // One daily meal per resident is a minimum shopping scenario. One shared
   // outing per household on a weekend is optional. These are model requests.
   const scale=v=>Math.round(v*population/p.population),n=Math.max(1,scale(p.households));
   const needs={food:population,housing:n,medical:scale(p.medical),transport:scale(p.transport),
    education:scale(p.education),leisure:weekend?n:0};
   const claims=groupedClaims(needs,n,market?.bands??[{shareBps:10000,wallet:null}]);
   const result=planHouseholdBaskets({claims,offers:market?.offers??[]});
   const workers=Object.keys(counts).filter(k=>k.startsWith('employed:')).reduce((a,k)=>a+counts[k],0);
   const budgeted=claims.filter(c=>c.wallet!==null).reduce((a,c)=>a+c.count,0);
   budgetedHouseholds+=budgeted;households+=n;bands+=claims.length;cityIds.add(city);
   employed+=workers;unclassified+=counts.unclassified;spend+=result.spend;
   check(natural(spend),'unsafe national spend');
   for(const k of categories){
    check(needs[k]===result.totals[k].needed,'lost household units');
    const total=totals[k]??={};
    for(const [field,value] of Object.entries(result.totals[k])){
     total[field]=(total[field]??0)+value;check(natural(total[field]),'unsafe country total');
    }
   }
   districts.push({city,districtId,population,employed:workers,unclassified:counts.unclassified,
    modeledHouseholds:n,budgetedHouseholds:budgeted,modeledHousingUnits:p.housingUnits,
    modeledResidentCapacity:p.capacity,capacityGap:Math.max(0,population-p.capacity),
    spend:result.spend,totals:result.totals,supply:result.supply});
  }
  return {scope:householdDemandScope,source:mark,projectionOnly:true,formal:false,
   ...(moved?{relocation:moved}:{}),revision:expectedRevision,epoch:lifecycle?.epoch??null,worldMs,day:localDay(worldMs),weekend,
   population:groups.reduce((n,g)=>n+g.population,0),cities:cityIds.size,districts,
   employed,unclassified,modeledHouseholds:households,budgetedHouseholds,
   basketGroups:bands,totals,spend,createdIdentities:0,bookings:0,sceneEntities:0};
 };
}
