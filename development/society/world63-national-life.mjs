// Nationwide game simulation, one bounded district at a time. No Node,
// SQLite, player data, official employment, money or clock binding. A
// service host supplies a dedicated immutable object namespace and a trusted
// source catalogue. Nothing in this module registers a fetch or cron route.
import {incomeBrackets,mergeBrackets,combinedBrackets,closeIncomeMonth} from './world63-national-life-income.mjs';
import {publicCounts,publicLifeHash,validLifeClosure} from './world63-national-life-closure.mjs';
import {visibleJourney,followsJourney} from './world63-national-life-traveller.mjs';
import {householdProjection} from './world63-national-life-family.mjs';
import {readLifeStreet} from './world63-national-life-street.mjs';
import {publicTrips} from './offline-district-cycle/national-public-trips.mjs';
import {populationIndexInfo} from './world63-pop-generated-index.mjs';
import {policy} from './offline-district-cycle/national-editions.mjs';
import {planSupply} from './offline-district-cycle/national-supply.mjs';
import {check,openingRoster,sum} from './offline-district-cycle/national-roster.mjs';
import {planWorksites} from './offline-district-cycle/national-worksites.mjs';
import {districtReader} from './offline-district-cycle/national-household.mjs';
import {initialSavings} from './offline-district-cycle/national-reserve.mjs';
import {simulateDistrict,placeCounts,districtCounts} from './offline-district-cycle/national-kernel.mjs';
import {summarizeAudits} from './offline-district-cycle/national-household-audit.mjs';
import {checkpointLimit,fingerprint,textBytes,parseBytes,packLifeDay,unpackLifeDay} from './world63-national-life-checkpoint.mjs';

export const nationalLifeAuthority=Symbol('national simulation host only');
const validDay=n=>Number.isSafeInteger(n)&&n>0&&Number.isSafeInteger(n*86400000);
const sha=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const size=8,groups=37;
const stats=[...placeCounts,...districtCounts];
const pick=(x,keys)=>Object.fromEntries(keys.map(k=>[k,x[k]]));
const digest=x=>fingerprint(textBytes(x));
const summary=r=>pick(r,['district','city','day','tasks',...stats]);

function verifyRow(r,expected){
 check(r?.district===expected.district&&r.city===expected.city&&r.population===expected.population&&
  r.employed===expected.baselineEmployed&&r.ordinalFirst===expected.ordinalFirst&&r.ordinalLast===expected.ordinalLast&&
  sha(r.digest)&&[r.units,r.jobs,r.households,r.settlements].every(n=>Number.isSafeInteger(n)&&n>0),'invalid-district-source');
}
function clearing(rows,transfers){
 const result=new Map(rows.map(r=>[r.district,{received:0,sent:0,freightPaid:0,freightEarned:0}]));
 for(const {from,to,meals,price} of transfers){
  result.get(from).sent+=meals;
  result.get(to).received+=meals;
  result.get(from).freightEarned+=price;
  result.get(to).freightPaid+=price;
 }
 return result;
}

export async function createNationalLife(options,authority){
 if(authority!==nationalLifeAuthority||!options?.archive?.get||!options?.loadSource||
  !sha(options.root)||!options.catalogue||options.enabled!==true)return null;
 const {archive,root,loadSource}=options,catalogue=structuredClone(options.catalogue);
 const enabled=()=>options.enabled===true&&options.archive===archive&&options.root===root&&options.loadSource===loadSource;
 const {rows}=catalogue,index=populationIndexInfo().districts;
 check(await digest(catalogue)===root&&catalogue.policy===policy&&catalogue.format==='national-life-source-v2'&&sha(catalogue.kernelSha)&&
  rows?.length===groups*size&&index.length===rows.length,'different-life-source');
 if(typeof __NATIONAL_LIFE_KERNEL__!=='undefined')check(catalogue.kernelSha===__NATIONAL_LIFE_KERNEL__,'different-life-kernel');
 rows.forEach((r,i)=>verifyRow(r,index[i]));
 const byId=new Map(rows.map(r=>[r.district,r]));
 check(byId.size===296&&sum(rows,'population')===25000000&&sum(rows,'households')===13227834&&
  sum(rows,'employed')===11791445&&sum(rows,'settlements')===18138,'incomplete-national-source');
 const key=(day,part)=>'national-life/'+root+'/'+day+'/'+part;
 const ids=group=>{
  check(Number.isInteger(group)&&group>=0&&group<groups,'invalid-district-group');
  return rows.slice(group*size,(group+1)*size);
 };
 async function get(day,part,expected){
  check(enabled()&&validDay(day),'invalid-life-day');
  const file=await archive.get(key(day,part));
  check(file&&file.size>0&&file.size<=checkpointLimit(byId.get(part)),'missing-or-oversized-'+part);
  const bytes=new Uint8Array(await file.arrayBuffer());
  const hash=await fingerprint(bytes);
  check(bytes.length===file.size&&hash===file.customMetadata?.digest&&(!expected||hash===expected)&&enabled(),
   'invalid-life-object');
  return {bytes,hash};
 }
 // Compare-and-create only. An ambiguous response is never retried as a
 // write. It is successful only if an identical object is already durable.
 async function publish(day,part,bytes){
  check(bytes.length<=checkpointLimit(byId.get(part)),'oversized-checkpoint');
  const hash=await fingerprint(bytes);
  check(enabled()&&options.allowProgress===true&&validDay(day)&&typeof archive.put==='function','read-only-life');
  let written;
  try{written=await archive.put(key(day,part),bytes,{onlyIf:{etagDoesNotMatch:'*'},customMetadata:{digest:hash}})}catch{}
  if(!written)await get(day,part,hash);
  check(enabled(),'inactive-life');
  return {hash,replayed:!written};
 }
 async function source(row,resuming=false){
  check(enabled()&&row,'district-required');
  const data=await loadSource(row.district);
  check(data instanceof Uint8Array&&data.byteLength<=4*1024*1024&&await fingerprint(data)===row.digest,
   'invalid-source-checksum');
  check(enabled(),'inactive-life');
  const {d,income}=parseBytes(data);
  check(d.district===row.district&&d.city===row.city&&d.population===row.population&&
   d.places.length===row.settlements&&Array.isArray(d.roads)&&income.district===d.district,'source-mismatch');
  const book=openingRoster(d);
  check(book.families.length===row.households+1&&book.capacity===row.jobs&&book.units===row.units&&
   book.posts===row.employed,'opening-positions');
  Object.assign(book,planWorksites(d,book));
  if(resuming){
   // From day two, the persisted holder column is authoritative. Only
   // protected appointments need the full opening permutation to audit.
   // Release the other 2.34 million ranks before inflating the old day.
   const protectedRanks=Object.create(null);
   for(let i=0;i<book.assignment.length;i++){
    const rank=book.assignment[i];
    if(rank>=0&&book.fixed[rank])protectedRanks[i]=rank;
   }
   book.assignment=protectedRanks;
  }
  return {d,income,book};
 }
 async function complete(day){
  const {bytes,hash}=await get(day,'complete');
  const result=parseBytes(bytes);
  check(validLifeClosure(result,{root,day})&&result.entries?.length===rows.length&&
   rows.every((r,i)=>result.entries[i]?.district===r.district&&sha(result.entries[i].hash)),'incomplete-life-day');
  return {...result,hash};
 }
 async function prepare(day){
  check(validDay(day),'invalid-life-day');
  const prior=day===1?null:await complete(day-1);
  const transfers=prior?.nextTransfers??[];
  const scope={root,day,plan:await digest([root,day,prior?.hash??null,transfers])};
  return {prior,transfers,scope,moves:clearing(rows,transfers)};
 }
 async function read(row,closed){
  const item=closed.entries.find(e=>e.district===row.district);
  const file=await get(closed.day,row.district,item.hash);
  return unpackLifeDay(file.bytes,closed,row);
 }
 // Drop the opening book and superseded input before serializing the
 // checkpoint. An advance owns the decoded state exclusively.
 async function calculate(row,day,{prior,scope,moves}){
  const {d,income,book}=await source(row,!!prior);
  const old=prior?await read(row,prior):null;
  const state=simulateDistrict(d,book,day,old,income,row.ordinalFirst,{moves,digest:scope.plan},true,{recycle:true});
  if(day%30===0)state.report.brackets=incomeBrackets(book,state);
  return state;
 }
 async function advance(day,district){
  check(options.allowProgress===true,'read-only-life');
  const prepared=await prepare(day),row=byId.get(district),{scope}=prepared;
  const state=await calculate(row,day,prepared);
  const data=await packLifeDay(state,{...scope,district,source:row.digest});
  const receipt=await publish(day,district,data);
  return {formal:false,day,district,...receipt,report:summary(state.report),audit:state.audit};
 }
 function streetPlace(p,{day,retailSupport}){
  const {id,name,districtId,shopWalk,walkOnly,bought,flows}=p;
  const row={id,name,districtId,day,...publicCounts(p),retailSupport:retailSupport?p.temporary:0,
   bought,walkOnly,shopWalk,flows};
  publicTrips(p,row);
  return row;
 }
 // Redact the verified checkpoint before writing any street data.
 // Neither the public reader nor the client can access an individual
 // checkpoint. Rides here have five time boundaries per leg, no seats.
 async function streetOf(report,entry){
  const {day,district}=report;
  const places=report.places.map(p=>streetPlace(p,report));
  const payload={day,district,checkpoint:entry.hash,places};
  check(readLifeStreet(payload,report,entry),'invalid-settlement-groups-'+district);
  return (await publish(day,'street/'+district,textBytes(payload))).hash;
 }
 // Seal only after re-reading every member of the group. A missing district
 // can never be replaced by a sample, or by yesterday's balance.
 async function seal(day,group){
  const batch=ids(group),{scope}=await prepare(day),entries=[],month=day%30===0?new Map():null;
  let periodIncome=0;
  for(const row of batch){
   const {bytes,hash}=await get(day,row.district);
   const {report,audit}=await unpackLifeDay(bytes,scope,row);
   check(report.incomeDays===(day-1)%30+1,'incomplete-district-income');
   periodIncome+=report.periodIncome;
   if(month)mergeBrackets(month,report.brackets,report);
   const entry={district:row.district,hash,settlements:row.settlements};
   entries.push({...entry,streetHash:await streetOf(report,entry),report:summary(report),audit});
  }
  const receipt=await publish(day,'group-'+group,textBytes({...scope,group,entries,periodIncome,brackets:month?combinedBrackets(month):undefined}));
  return {formal:false,day,group,...receipt,districts:entries.length,people:sum(entries.map(r=>r.report),'population')};
 }
 async function close(day){
  const {scope,transfers,prior}=await prepare(day),entries=[];
  const pool=day%30===0?new Map():null;
  let periodIncome=0;
  for(let group=0;group<groups;group++){
   const item=parseBytes((await get(day,'group-'+group)).bytes);
   check(item.root===root&&item.day===day&&item.group===group&&item.plan===scope.plan&&item.entries.length===size&&
    ids(group).every((r,i)=>item.entries[i].district===r.district&&sha(item.entries[i].hash)&&
     item.entries[i].settlements===r.settlements&&sha(item.entries[i].streetHash)),
    'inconsistent-life-group');
   const groupReports=item.entries.map(e=>e.report);
   check(Number.isSafeInteger(item.periodIncome)&&item.periodIncome>=0,'invalid-group-income');
   periodIncome+=item.periodIncome;
   if(pool)mergeBrackets(pool,item.brackets,{households:sum(groupReports,'households'),
    population:sum(groupReports,'population'),periodIncome:item.periodIncome});
   entries.push(...item.entries);
  }
  const reports=entries.map(e=>e.report),audit=summarizeAudits(entries.map(e=>e.audit));
  const totals={formal:false,day,complete:true,cities:new Set(reports.map(r=>r.city)).size,districts:reports.length,
   settlements:audit.counts.settlements};
  for(const k of stats)totals[k]=sum(reports,k);
  check(audit.verifiedBefore&&audit.verifiedReturnOrder&&audit.counts.people===25000000&&
   totals.cities===63&&totals.settlements===18138&&totals.households===13227834&&totals.population===25000000&&
   totals.employedNow===audit.counts.employedNow&&totals.worked===audit.counts.worked&&
   totals.sent===totals.received&&totals.sent===sum(transfers,'meals')&&
   totals.freightPaid===totals.freightEarned&&totals.freightPaid===sum(transfers,'price')&&
   totals.businessCash+totals.cash===totals.openingBusiness+totals.openingCash,'failed-national-clearing');
  const nextTransfers=planSupply(reports);
  const districts=reports.map(r=>({district:r.district,...publicCounts(r)}));
  const publicHash=await publicLifeHash(totals,districts);
  const previous=(day-1)%30?prior.periodIncome:0;
  check(previous+totals.earned+totals.residentReturn===periodIncome,'national-income-balance');
  const lastMonth=pool?closeIncomeMonth(day,pool,totals,periodIncome):prior?.lastMonth??null;
  const closed={...scope,totals,audit,nextTransfers,publicHash,periodIncome,lastMonth,
   entries:entries.map(e=>pick(e,['district','hash','streetHash','settlements']))};
  check(validLifeClosure(closed,{root,day}),'invalid-national-closure');
  const receipt=await publish(day,'complete',textBytes(closed));
  return {formal:false,...receipt,totals,audit,districts,lastMonth};
 }
 async function readDay(day){
  const {hash,totals,audit,lastMonth}=await complete(day);
  return {formal:false,hash,totals,audit,lastMonth};
 }
 async function openDistrict(day,district,closedHash){
  check(day===0||validDay(day),'invalid-life-day');
  const closed=day?await complete(day):null;
  check(closedHash===undefined||closed?.hash===closedHash,'different-life-close');
  const row=byId.get(district),{d,book,income}=await source(row);
  const state=closed?await read(row,closed):null;
  check(enabled(),'inactive-life');
  const reader=districtReader(d,book,row.ordinalFirst,state,state?null:initialSavings(d,book,income));
  return Object.freeze({...reader,formal:false,day,district,summary:state?summary(state.report):structuredClone(row),
   streetGroups:()=>structuredClone(state?.report.places??[]),
   travellerAt(place,minute,group,after){
    const k=d.places.findIndex(p=>p.id===place),q={place,day,minute,group,after};
    if(!state||k<0||!visibleJourney(streetPlace(state.report.places[k],state.report),q))return null;
    const first=row.ordinalFirst+book.places[k].first,population=d.places[k].population;
    const slot=reader.onStreet(first,minute,group,after?first+after-1:0);
    if(!slot||slot<first+after||slot>=first+population)return null;
    const h=householdProjection(reader,first,{day,district,place,local:slot-first+1,population});
    return followsJourney(h,q)?h:null;
   },
   familyAt(place,local){
    const k=d.places.findIndex(p=>p.id===place);
    if(!state||k<0||!Number.isSafeInteger(local)||local<1||local>d.places[k].population)return null;
    return householdProjection(reader,row.ordinalFirst+book.places[k].first,
     {day,district,place,local,population:d.places[k].population});
   }});
 }
 const groupDistricts=group=>ids(group).map(r=>r.district);
 function districtOf(slot){
  check(Number.isSafeInteger(slot)&&slot>0&&slot<=25000000,'invalid-model-slot');
  return rows.find(r=>slot<=r.ordinalLast).district;
 }
 return Object.freeze({root,formal:false,groups,groupDistricts,districtOf,readDay,openDistrict,
  ...(options.allowProgress===true?{advance,seal,close}:{})});
}
