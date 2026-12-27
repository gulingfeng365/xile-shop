// Internal, isolated projections only. Read the completed #535 census once
// per model year and the #562 employment envelope once per quote revision.
// Never equate a hypothetical annual model with the household's live clock.
import {apartment,wards} from '../../site/city2d-atlas.js';
import {homeMarketView,homeInventory,homeQuote,homeTerm} from './home-market.mjs';
import {readState} from './storage.mjs';
import {readClock} from './worker.mjs';
import {populationLifecycleScope,createPopulationLifecycle,approvedLifecycleEvidence} from './world63-occupation-lifecycle.mjs';
import {careerScope} from './world63-career-mobility.mjs';
import {key,natural,planHouseholdBaskets} from './world63-household-demand-plan.mjs';
import {approvedHouseholdOwner,requireHousehold as check,verifyHouseholdProof,signedRoster} from './world63-household-demand-family.mjs';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {compileHouseholdSupply} from './world63-household-demand-supply.mjs';
import {managedHouseholdTable} from './world63-household-demand-gateway.mjs';
import {compareHouseholdCities} from './world63-household-demand-city.mjs';

const nationalEpoch='synthetic.pop.national.v2',pilot='world63-national-pop-v1';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const clean=`NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type IN ('table','view')
 AND lower(name) NOT GLOB 'sqlite_*' AND NOT ${managedHouseholdTable}
 AND NOT (type='table' AND name IN ('nb_meta','nb_district','nb_event','_cf_metadata')))`;
const complete=`m.id=1 AND m.pilot=? AND m.epoch=? AND m.ready=1 AND m.cursor=296
 AND (SELECT count(*) FROM nb_meta)=1 AND (SELECT count(*) FROM nb_district)=296 AND ${clean}`;
async function head(db){
 const q=await db.prepare(`SELECT m.revision,m.year FROM nb_meta m WHERE ${complete}`).bind(pilot,nationalEpoch).first();
 check(q&&natural(q.revision)&&natural(q.year,0,20),'incomplete-national-year');
 return {revision:q.revision,year:q.year};
}
async function census(nationalDB,readNational){
 const h=await head(nationalDB),view=await readNational();
 check(view?.ok&&view.complete&&view.totalDistricts===296&&view.completedDistricts===296&&view.synthetic===true&&
  view.formal===false&&view.population===25000000&&view.revision===h.revision&&view.year===h.year&&
  view.formalWorkersChanged===0&&view.paid===0,'unconfirmed-national-census');
 // Read compact district counters, never fetch a nationwide set of people,
 // job applicants or cohorts into the scene. Check the counts actually used
 // against both the district summary and the national owner's aggregate.
 const {results}=await nationalDB.prepare(`SELECT d.idx,d.city,d.district,d.revision,d.summary,
  json_extract(d.state,'$.career.groups[0]') AS census
  FROM nb_meta m CROSS JOIN nb_district d WHERE ${complete}
  AND m.revision=? AND m.year=? AND d.year=m.year
  AND json_extract(d.state,'$.epoch')=m.epoch AND json_extract(d.state,'$.career.epoch')=m.epoch
  AND json_extract(d.state,'$.scope')=? AND json_extract(d.state,'$.career.scope')=?
  AND json_extract(d.state,'$.synthetic')=1 AND json_extract(d.state,'$.formal')=0
  AND json_extract(d.state,'$.career.formal')=0 AND json_array_length(d.state,'$.career.groups')=1
  AND json_extract(d.state,'$.revision')=d.revision AND json_extract(d.state,'$.career.revision')=d.revision
  ORDER BY d.idx`).bind(pilot,nationalEpoch,h.revision,h.year,populationLifecycleScope,careerScope).all();
 check(results.length===296,'incomplete-national-districts');
 const counts=Object.fromEntries(Object.keys(view.counts).map(k=>[k,0])),revisions=new Map();
 const groups=results.map((row,i)=>{
  const g=JSON.parse(row.census),summary=JSON.parse(row.summary);
  check(row.idx===i&&natural(row.revision)&&g.city===row.city&&g.districtId===row.district&&
   !revisions.has(row.district)&&g.population===summary.population&&natural(g.population,1)&&
   Object.keys(g.counts).length===Object.keys(counts).length&&Object.keys(counts).every(k=>
    natural(g.counts[k])&&g.counts[k]===summary.counts[k]),'conflicting-national-counts');
  revisions.set(row.district,row.revision);
  for(const k in counts)counts[k]+=g.counts[k];
  return g;
 });
 check(Object.keys(counts).every(k=>counts[k]===view.counts[k]),'national-total-mismatch');
 // Validate the existing group-only shape. Do not combine the 296 shards'
 // lifecycle metadata, mint membership or expose an actionable career.
 const life=createPopulationLifecycle({scope:careerScope,epoch:nationalEpoch,formal:false,revision:h.revision,
  workingAge:18,retirementAge:65,groups,employers:[],cohorts:[]},[],approvedLifecycleEvidence);
 check(life.ok,'invalid-regional-population');
 return {h,life:life.state,revisions};
}

async function employment(nationalDB,c,catalog){
 const {city,districtId,epoch}=catalog.compiled.approval;
 const r=await catalog.project({nationalDB,compiled:catalog.compiled,economy:catalog.economy});
 check(r?.ok&&r.synthetic===true&&r.formal===false&&r.scope==='read-only-cross-pilot-projection'&&
  r.projectionOnly===true&&r.commitAllowed===false&&r.paid===0&&r.formalWorkersChanged===0&&
  r.modelPopulationDelta===0&&r.nationalEpoch===nationalEpoch&&r.nationalRevision===c.h.revision&&
  r.modelYear===c.h.year&&r.sourceRevision===c.revisions.get(districtId)&&r.quoteEpoch===epoch&&
  natural(r.quoteRevision,1)&&c.life.career.groups.some(g=>g.city===city&&g.districtId===districtId)&&
  Array.isArray(r.roles)&&r.roles.length>0&&new Set(r.roles.map(x=>x.sector+':'+x.roleKey)).size===r.roles.length&&
  r.roles.every(x=>natural(x.sector,0,11)&&key(x.roleKey)&&(x.approvedModelDemand===null?x.projectedPlacements===0:natural(x.approvedModelDemand)&&
    natural(x.projectedPlacements,0,x.approvedModelDemand))&&x.confirmedFormalWorkers===null),
  'employment-not-confirmed');
 const sum=k=>r.roles.reduce((n,x)=>n+(x[k]??0),0);
 const known=r.roles.filter(x=>x.approvedModelDemand!==null).length;
 check(known>0,'no-approved-employment-quotes');
 check(natural(sum('approvedModelDemand'))&&sum('projectedPlacements')===r.projectedPlacements,
  'employment-aggregate-conflict');
 return {city,districtId,quoteRevision:r.quoteRevision,quoteEpoch:epoch,approvedModelDemand:sum('approvedModelDemand'),approvedQuotedRoles:known,unknownDemandRoles:r.roles.length-known,
  projectedPlacements:r.projectedPlacements,limitReached:r.eventsLimitReached===true,paid:0,confirmedFormalWorkers:null};
}

// The food signal is a district envelope, never 28,000 individual orders.
// Only an actual empty shelf prompts one review. The owner decides whether
// to place an order through the existing supplier, carrier and cash gates.
function replenishment(d,coverage,state){
 const merchants=coverage.doors.map(id=>state.enterprises?.[id]).filter(Boolean);
 const inbound=merchants.filter(q=>q.delivery).length;
 const action=!d.open?'no-open-store':!d.restock?d.overBudget?'review-price':'no-confirmed-shortage':
  d.stock?'stock-available':inbound?'await-delivery':'review-replenishment';
 return {action,inbound};
}

// Only explicitly modeled housing seekers enter the queue. Their rent
// funds come exclusively from the protected part of their own budget,
// never from the grocery amount, their neighbours or an offered wage.
function housing(d,state,inventory,quotes,seen,households){
 check(Array.isArray(d.units)&&d.units.length<=30,'invalid-housing-catchment');
 let occupied=0;
 const offers=[];
 for(const unit of d.units){
  check(natural(unit,0,wards.length-1)&&!seen.has(unit)&&apartment(unit).city===d.city,'duplicate-or-foreign-home');
  seen.add(unit);
  if(inventory.occupied.has(unit)){occupied++;continue}
  if(!quotes.has(unit))continue; // Closed office, birth residence or another exclusion.
  const price=quotes.get(unit);
  check(natural(price,1)&&homeQuote(unit,inventory.demand).rent===price,'unverified-housing-price');
  offers.push({key:'unit:'+unit,category:'housing',currency:'联邦币',stock:1,open:true,price});
 }
 const claims=[];
 let share=0,assigned=0;
 for(const [i,b] of d.bands.entries()){
  share+=b.shareBps;
  const end=Math.round(households*share/10000);
  check(natural(b.seekers,0,end-assigned),'unconfirmed-housing-demand');
  assigned=end;
  if(!b.seekers)continue;
  const w=b.wallet;
  check(w===null?b.rentReserve===null:natural(b.rentReserve,0,Math.min(w.available,w.protected)),
   'unprotected-rent-budget');
  claims.push({key:'seekers-'+i,count:b.seekers,needs:{housing:1},wallet:w===null?null:
   {currency:w.currency,protected:0,available:b.rentReserve,limit:b.rentReserve,paidIncome:0}});
 }
 const result=planHouseholdBaskets({claims,offers}),r=result.totals.housing;
 const cheapest=offers.length?Math.min(...offers.map(o=>o.price)):null;
 const possible=claims.reduce((n,x)=>n+(cheapest!==null&&x.wallet&&x.wallet.available>=cheapest?x.count:0),0);
 const unknown=claims.reduce((n,x)=>n+(x.wallet===null||!d.units.length?x.count:0),0);
 const unavailable=cheapest===null?r.needed-unknown:0;
 const overBudget=cheapest===null?0:r.needed-unknown-possible;
 const waitlisted=possible-r.allocated;
 check(natural(waitlisted)&&natural(overBudget)&&r.allocated<=offers.length&&
  r.needed===unknown+unavailable+overBudget+waitlisted+r.allocated,'invalid-housing-signal');
 return {observed:d.units.length,occupied,vacantOffers:offers.length,cheapest,term:homeTerm,
  applicants:r.needed,affordableOffers:r.allocated,unknown,unavailable,overBudget,waitlisted};
}

// A lease is evidence for housing stock and a consenting member's exit
// from the original home. It is never a national POP migration receipt.
async function departure(db,state,h,proof,grant,inventory){
 const t=grant.departure;
 if(!t)return null;
 const dest=grant.districts.find(d=>d.districtId===t.districtId);
 const person=state.people[t.actor],lease=person?.lease;
 const record=proof.lifecycle.metadata.find(m=>m.memberKeys?.includes(t.actor));
 const prior={...h,revision:h.revision-1,members:[...h.members,t]};
 check(t.source==='approved-synthetic-rental-departure'&&t.approved===true&&t.confirmedByTenant===true&&
  t.epoch===proof.epoch&&t.household===h.id&&t.fromRevision===h.revision-1&&t.fromDistrict===h.districtId&&
  natural(prior.revision,1)&&key(t.localId)&&record?.membershipRevision===t.membershipRevision&&
  natural(t.membershipRevision,1)&&prior.members.length<=h.capacity&&t.previousRoster===signedRoster(prior)&&
  natural(t.until,state.now+1)&&t.nextRoster===signedRoster(h)&&t.actor!==h.holder&&key(t.actor)&&
  !h.members.some(m=>m.actor===t.actor)&&key(t.cid)&&person?.cid===t.cid&&person.generation===t.generation&&
  t.generation===1&&key(t.request)&&dest&&dest.districtId!==h.districtId&&dest.units.includes(t.unit)&&
  lease?.unit===t.unit&&lease.city===dest.city&&lease.until>state.tick&&inventory.occupied.has(t.unit)&&
  !person.homeTitle&&person.homeRevision===t.homeRevision,'unverified-departure');
 const r=await db.prepare(`SELECT command,version,world_ms,delta FROM society_receipts WHERE actor=? AND request_id=?`)
  .bind(t.actor,t.request).first();
 const cmd=r&&JSON.parse(r.command);
 check(cmd?.type==='homeMarket'&&cmd.op==='rent'&&cmd.request===t.request&&cmd.unit===t.unit&&
  cmd.revision+1===t.homeRevision&&natural(r.version,1,proof.version)&&natural(r.world_ms,0,state.now)&&
  natural(cmd.price,1)&&r.delta===-cmd.price,'unconfirmed-rental-receipt');
 return {fromDistrict:h.districtId,toDistrict:t.districtId,membersLeaving:1,rentedUnits:1,nationalMoves:0};
}

// The injected services are the owners' existing read-only interfaces.
// No public request can choose a connection, permit, clock, grant, district,
// inventory, balance or quote. Reopen when an annual or catalog revision changes.
export async function openRegionalHouseholdDemand({settlements,nationalDB,readNational,catalog,context,readGrant}={},authority){
 check(authority===approvedHouseholdOwner&&nationalDB?.prepare&&typeof readNational==='function'&&
  catalog?.compiled?.approval&&catalog.economy?.careerSnapshot&&typeof catalog.project==='function'&&
  typeof readGrant==='function'&&context?.env?.XILE_DB&&nationalDB!==context.env.XILE_DB,'regional-owner-required');
 const db=context.env.XILE_DB,owner=openHouseholdDemand(context,authority);
 const c=await census(nationalDB,readNational),jobs=await employment(nationalDB,c,catalog);
 const compare=compileHouseholdSupply(settlements);
 async function stable(){
  const market=await catalog.economy.careerSnapshot();
  check(market?.formal===false&&market.revision===jobs.quoteRevision&&market.marketEpoch===jobs.quoteEpoch&&
   same(await head(nationalDB),c.h),'regional-sources-changed');
 }
 await stable();
 async function observe(){
  await stable();
  const v=await owner.view();
  check(v.ok,v.code);
  const {version,worldMs}=v,at={version,worldMs};
  const proof=structuredClone(await context.readProof(at));
  const {h,members}=verifyHouseholdProof(proof,context.actor,version,worldMs,authority);
  const grant=structuredClone(await readGrant(at));
  const reader=members.find(x=>x.m.actor===grant?.observer);
  check(grant?.source==='approved-synthetic-regional-scenario'&&grant.synthetic===true&&grant.formal===false&&
   grant.epoch===proof.epoch&&grant.version===version&&grant.worldMs===worldMs&&grant.roster===signedRoster(h)&&
   grant.nationalEpoch===nationalEpoch&&grant.nationalRevision===c.h.revision&&grant.modelYear===c.h.year&&
   grant.quoteRevision===jobs.quoteRevision&&grant.quoteEpoch===jobs.quoteEpoch&&key(grant.scenario)&&
   /^[a-z0-9][a-z0-9.-]{0,48}$/.test(grant.scenario)&&
   reader?.m.consent.allowRentalSurvey===true&&reader.c.age>=18&&Array.isArray(grant.districts)&&
   grant.districts.some(d=>d.districtId===h.districtId)&&grant.districts.some(d=>d.districtId===jobs.districtId),
   'unapproved-regional-scenario');
  const {state,version:observed}=await readState(db);
  const applicant=state.people[reader.m.actor];
  check(version===observed&&state.now===worldMs&&h.revision===v.householdRevision&&
   proof.lifecycleRevision===v.lifecycleRevision&&applicant?.cid===reader.m.cid&&
   applicant.generation===reader.m.generation&&!applicant.homeTitle&&!(applicant.lease?.until>state.tick),
   'stale-regional-household');
  const market=homeMarketView(state,reader.m.actor),inventory=homeInventory(state);
  const quotes=new Map(market.quotes.map(([unit,price])=>[unit,price]));
  const {totals,districts,day}=compare({current:{state,version,lifecycle:c.life,
   workplaceDoorApproach:context.workplaceDoorApproach,grant:{source:'approved-synthetic-household-catchments',
    synthetic:true,formal:false,epoch:nationalEpoch,revision:c.h.revision,worldVersion:version,
    worldMs,districts:grant.districts}}},authority);
  const seen=new Set(),scope=new Map(grant.districts.map(d=>[d.districtId,d]));
  const observedDistricts=districts.filter(d=>scope.has(d.districtId)).map(d=>{
   const rent=housing(scope.get(d.districtId),state,inventory,quotes,seen,d.modeledHouseholds);
   return {...d,housing:rent,replenishment:replenishment(d,scope.get(d.districtId),state),
    jobs:d.districtId===jobs.districtId?{...jobs}:null};
  });
  const exit=await departure(db,state,h,proof,grant,inventory);
  const cityComparison=grant.cityComparison?compareHouseholdCities({
   state,version,grant,districts,inventory,quotes,reader,workplaceDoorApproach:context.workplaceDoorApproach},authority):null;
  // Detect revisions, consent revocation, server grant replacement and
  // clock drift. These independent read-only services have no shared CAS.
  await stable();
  const clock=await readClock(context.env);
  openHouseholdDemand(context,authority);
  check(context.env.XILE_DB===db&&same(proof,await context.readProof(at))&&same(grant,await readGrant(at))&&
   clock.worldMs===worldMs&&!clock.paused&&(await db.prepare('SELECT version FROM society_world').first())?.version===version,
   'regional-authority-changed');
  return {formal:false,synthetic:true,projectionOnly:true,charges:0,orders:0,populationWrites:0,expectedWagesIncluded:0,
   nationalEpoch,modelYear:c.h.year,nationalRevision:c.h.revision,cities:63,districtCount:districts.length,
   ...(cityComparison?{cityComparison}:{}),
   worldVersion:version,day,scenario:grant.scenario,totals,districts:observedDistricts,
   sample:{people:v.housing.people,mealsNeeded:v.needs.food.needed,paidIncomeToday:v.paidIncomeToday,departure:exit}};
 }
 return {observe};
}
