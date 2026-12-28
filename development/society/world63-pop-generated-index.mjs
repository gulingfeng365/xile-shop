// Formal-world deterministic POP INDEX v1; no generated account/CID, no
// population-sized allocations, no private data or simulated pilot imports.
import {markets,scaleOf,establishmentForWorker} from '../../site/city2d-employment.js';
import {industries,jobAt} from '../../site/city2d-jobs.js';
import {readWorld63Epoch} from './world63-visual-return.mjs';
import {validJourney} from './world63-national-life-traveller.mjs';
import {validModelPlace} from './world63-national-life-family.mjs';
import {populationBaselineV1} from './world63-pop-generated-baseline-v1.mjs';
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const validDistrict=x=>typeof x==='string'&&/^[A-Z0-9-]{3,40}$/.test(x);
const strictDecimal=x=>typeof x==='string'&&/^[1-9][0-9]{0,7}$/.test(x)&&nat(Number(x));
const epochs=['national-initial-world.formal.v1','national-initial-world.formal.v2'];
const sum=(a)=>a.reduce((x,y)=>x+y,0);
const familyPattern=[3,2,4,1,5],familyPrefix=[0,3,5,9,10,15];
// Pinned role distribution is a model design assumption, not appointments.
const roleWeights=[35,25,20,15,5];
function allocRole(count){let n=0,prior=0;return roleWeights.map(w=>{n+=w;const next=Math.round(count*n/100),v=next-prior;prior=next;return v})}
function gcd(a,b){while(b){const t=a%b;a=b;b=t}return a}
function makeIndex(raw){
 const districts=[],ids=new Set();let start=1;
 for(const [id,city,population,sectors] of raw){
  if(!validDistrict(id)||ids.has(id)||!nat(city)||city>=63||!nat(population)||!population||!Array.isArray(sectors)||sectors.length!==12||
   sectors.some((r,i)=>r.length!==4||!r.every(nat)||r[1]>r[2]||r[0]%12!==i))throw Error('invalid-frozen-population-baseline');
  const employed=sum(sectors.map(s=>s[1]));if(employed>population)throw Error('population-overflow');
  ids.add(id);let multiplier=37;while(gcd(multiplier,population)!==1)multiplier+=2;
  districts.push(Object.freeze({id,city,population,sectors,start,end:start+population-1,employed,multiplier}));start+=population;
 }
 if(ids.size!==296||start!==25000001||new Set(districts.map(d=>d.city)).size!==63)throw Error('baseline-census-size-invalid');
 return districts;
}
const index=makeIndex(populationBaselineV1),byDistrict=new Map(index.map(d=>[d.id,d]));
export const populationIndexVersion='world63-pop-index-v1';
function getDistrict(n){let lo=0,hi=index.length-1;while(lo<=hi){const m=(lo+hi)>>1,d=index[m];if(n<d.start)hi=m-1;else if(n>d.end)lo=m+1;else return d}return null}
const openingRank=(d,n)=>((n-d.start)*d.multiplier+17)%d.population;
// Zero-based district rank. Occupied ranks precede unclassified ranks.
// The closure exposes no mutable district records or identity information.
export function openingRankLookup(district){
 const d=byDistrict.get(district);
 if(!d)return null;
 return ordinal=>nat(ordinal)&&ordinal>=d.start&&ordinal<=d.end?openingRank(d,ordinal):null;
}
function validEpoch(epochId,epochAt){return epochs.includes(epochId)&&nat(epochAt)}
function modelRef(epochId,epochAt,n){return populationIndexVersion+':'+epochId+':'+epochAt+':'+String(n).padStart(8,'0')}
export function resolveGeneratedPopulation(n,{epochId,epochAt}={}){
 if(!nat(n)||n<1||n>25000000||!validEpoch(epochId,epochAt))return null;
 const d=getDistrict(n),offset=n-d.start,rank=openingRank(d,n);
 let current=rank,sector=null,role=null;
 for(let k=0;k<12;k++){
  const workers=d.sectors[k][1];if(current<workers){sector=k;for(const [r,weight] of allocRole(workers).entries()){if(current<weight){role=r;break}current-=weight;}break}current-=workers
 }
 const familyBlock=Math.floor(offset/15),within=offset%15;
 const slot=familyPattern.findIndex((_,i)=>within>=familyPrefix[i]&&within<familyPrefix[i+1]);
 const familyStart=familyBlock*15+familyPrefix[slot],familySize=Math.min(familyPattern[slot],d.population-familyStart);
 return {populationReference:modelRef(epochId,epochAt,n),ordinal:n,definition:populationIndexVersion,
  generatedBase:true,registeredCid:null,registeredGeneration:null,materialized:false,name:null,
  baselineDistrict:d.id,baselineCity:d.city,
  household:{reference:populationIndexVersion+':'+epochId+':'+epochAt+':household:'+d.id+':'+familyStart,
   modelSize:familySize,position:offset-familyStart,relationship:null,actualHome:null,actualHousehold:null,
   rule:'model-household-grouping-v1'},
  initialOccupation:{status:sector===null?'unclassified':'model-employed',sector,role,
   sectorLabel:sector===null?null:industries[sector].name,roleTitle:sector===null||role===null?null:industries[sector].jobs[role].title,
   employer:null,actualAssignment:false,roleRule:'initial-model-weights-v1'},
  current:{district:null,occupation:null,household:null,age:null,attendance:null,ownership:null,reason:'no-authoritative-person-overlay'},
  addedPopulation:0};
}
const describe=d=>({district:d.id,city:d.city,population:d.population,ordinalFirst:d.start,ordinalLast:d.end,baselineEmployed:d.employed,baselineUnclassified:d.population-d.employed});
export function populationIndexInfo(){return {definition:populationIndexVersion,population:25000000,districtCount:index.length,cityCount:63,
 nationalOrdinalFirst:1,nationalOrdinalLast:25000000,districts:index.map(describe),registeredPopulation:null,addedPopulation:0,generatedRowsMaterialized:0}}
// Immutable game-start statistics. Keep them independent of the current
// labour deltas, historical C38 professions and recorded appointments.
export function openingEmployment(district=null){
 const groups=district===null?index:[byDistrict.get(district)];
 if(!groups[0])return null;
 const sectors=industries.map((industry,sector)=>{
  let employed=0,jobs=0,units=0;
  for(const d of groups){
   const [,staff,slots,count]=d.sectors[sector];
   employed+=staff;
   jobs+=slots;
   units+=count;
  }
  return {sector,name:industry.name,employed,jobs,units};
 });
 const total=k=>sum(sectors.map(r=>r[k])),employed=total('employed'),jobs=total('jobs');
 return {source:populationIndexVersion,modelOnly:true,actualAssignment:false,district,
  population:sum(groups.map(d=>d.population)),units:total('units'),employed,jobs,vacant:jobs-employed,sectors};
}

// Find the unique initial worker slot with the frozen index permutation.
// Do not propagate this annotation into the durable member record.
export function openingOccupationSlot(ordinal){
 const d=nat(ordinal)&&getDistrict(ordinal);
 if(!d)return null;
 let rank=openingRank(d,ordinal);
 for(const [sector,[key,workers,slots,units]] of d.sectors.entries()){
  if(rank>=workers){rank-=workers;continue}
  const row=markets[key];
  if(row?.id!==d.id||row.city!==d.city||row.sector!==sector||row.workers!==workers||
   row.slots!==slots||row.units!==units)return null;
  const site=establishmentForWorker(key,rank);
  if(!site)return null;
  let role=0;
  for(const n of allocRole(workers)){if(rank<n)break;rank-=n;role++}
  const {title:positionTitle,duty}=jobAt(site.firm,role);
  const {title}=industries[sector].jobs[role];
  return {source:populationIndexVersion,modelOnly:true,actualAssignment:false,ordinal,district:d.id,sector,role,
   title,positionTitle,duty,unit:site.firm.name,unitId:site.firm.id,post:site.seat+1};
 }
 return null;
}
export function populationIndexRequest(url){
 const resident=url.searchParams.getAll('resident'),district=url.searchParams.getAll('district');
 const detail=url.searchParams.getAll('opening');
 const keys=['modelPlace','modelDay','modelResident','modelGroup','modelMinute','modelAfter'];
 const model=keys.map(k=>url.searchParams.getAll(k));
 if(model.some(a=>a.length)){
  const [[place],[day],[local],[group],[minute],[after]]=model;
  if(district.length!==1||!byDistrict.has(district[0])||model.some(a=>a.length>1)||
   url.searchParams.getAll('feed').length>1||[...url.searchParams.keys()].some(k=>!['feed','district',...keys].includes(k))||
   !validModelPlace(place)||!strictDecimal(day))return {ok:false};
  const population=byDistrict.get(district[0]).population,modelFamily={place,day:Number(day)};
  if(local!==undefined){
   if(!strictDecimal(local)||Number(local)>population||model.slice(3).some(a=>a.length))return {ok:false};
   modelFamily.local=Number(local);
  }else{
   if(![minute,after].every(s=>s==='0'||strictDecimal(s)))return {ok:false};
   Object.assign(modelFamily,{group,minute:Number(minute),after:Number(after)});
   if(!validJourney(modelFamily)||modelFamily.after>=population)return {ok:false};
  }
  return {ok:true,district:district[0],modelFamily};
 }
 if(detail.length&&(!resident.length||detail.length!==1||detail[0]!=='1'))return {ok:false};
 if([...url.searchParams.keys()].some(k=>!['feed','resident','district','opening'].includes(k))||resident.length>1||district.length>1||resident.length&&district.length)return {ok:false};
 if(resident.length){let n=Number(resident[0]);return strictDecimal(resident[0])&&n<=25000000?{ok:true,resident:n,...(detail.length?{opening:true}:{})}:{ok:false}}
 if(district.length)return byDistrict.has(district[0])?{ok:true,district:district[0]}:{ok:false};
 return {ok:true};
}
// Current formal district labour uses the same saved ledger and official
// scaleOf algorithm. It is still an aggregate simulation, not a person's
// current occupation. Frozen index remains stable if a future census changes.
function currentPopulation(districts,labour,seeking){
 const wanted=new Map(districts.map(d=>[d.id,d])),actual=new Map();
 for(const row of markets){if(!wanted.has(row.id))continue;const rows=actual.get(row.id)||[];rows.push(row);actual.set(row.id,rows)}
 let total=0,seekingCount=0,unknown=0,employment=0,jobs=0;
 const data=[];
 for(const d of districts){
  const rows=actual.get(d.id)?.sort((a,b)=>a.sector-b.sector);
  if(!rows||rows.length!==12||rows.some((r,i)=>r.city!==d.city||r.population!==d.population||r.key!==d.sectors[i][0]||r.workers!==d.sectors[i][1]||r.slots!==d.sectors[i][2]||r.units!==d.sectors[i][3]))return null;
  const records=[];
  for(const r of rows){const delta=labour[r.key];if(delta!==undefined&&(!Array.isArray(delta)||delta.length!==2||!delta.every(Number.isSafeInteger)))return null;
   const v=scaleOf(r,labour);if(!nat(v.units)||!nat(v.slots)||!nat(v.workers)||v.workers>v.slots)return null;
   records.push({sector:r.sector,jobs:v.slots,employed:v.workers});
  }
  const employed=sum(records.map(r=>r.employed)),seek=seeking[d.id]??0,unclassified=d.population-employed-seek;
  if(!nat(seek)||!nat(unclassified)||employed+seek!==d.employed)return null;
  total+=d.population;employment+=employed;seekingCount+=seek;unknown+=unclassified;jobs+=sum(records.map(r=>r.jobs));
  data.push({...describe(d),savedSimulation:{employed,seeking:seek,unclassified,sectors:records}});
 }
 return {population:total,employed:employment,seeking:seekingCount,unclassified:unknown,jobs,districts:data,source:'formal-saved-aggregate-labour-ledger',registeredEmployment:null};
}
export async function readAuthorizedPopulationIndex(db,{uid,version,processedMs,query}={}){
 if(typeof uid!=='string'||!uid||!nat(version)||!version||!nat(processedMs)||!query?.ok)return null;
 try{
  const epoch=await readWorld63Epoch(db);if(!epoch||!validEpoch(epoch.request_id,epoch.world_ms))return null;
  const row=await db.prepare(`SELECT h.version,json_extract(h.body,'$.now') snapshot_now,json_type(h.body,'$.labour') lt,json_extract(h.body,'$.labour') labour,
   json_type(h.body,'$.seeking') st,json_extract(h.body,'$.seeking') seeking FROM society_world h WHERE singleton=1 AND version>=? AND json_extract(h.body,'$.now')>=? AND json_extract(h.body,'$.format')=2
   AND EXISTS(SELECT 1 FROM society_entities e JOIN users u ON u.id=e.entity_id WHERE e.kind='people' AND e.entity_id=? AND json_type(e.body)='object')
   AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
     AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) q WHERE q.request_id=? AND q.world_ms=?)`)
    .bind(version,processedMs,uid,epoch.request_id,epoch.world_ms).first();
  if(!row||!nat(row.version)||row.version<version||!nat(row.snapshot_now)||row.snapshot_now<processedMs)return null;
  const selected=query.resident?getDistrict(query.resident):query.district?byDistrict.get(query.district):null;
  if((query.resident||query.district)&&!selected)return null;
  let labour,seeking;
  try{if(row.lt==='object'&&row.st==='object'){labour=JSON.parse(row.labour);seeking=JSON.parse(row.seeking)}}catch{}
  const aggregate=labour&&seeking?currentPopulation(selected?[selected]:index,labour,seeking):null;
  const currentEpoch=await readWorld63Epoch(db);
  if(currentEpoch?.request_id!==epoch.request_id||currentEpoch?.world_ms!==epoch.world_ms)return null;
  const check=await db.prepare(`SELECT 1 ok FROM society_world h WHERE singleton=1 AND version>=? AND json_extract(body,'$.now')>=? AND json_extract(body,'$.format')=2 AND EXISTS(SELECT 1 FROM society_entities e JOIN users u ON u.id=e.entity_id WHERE e.kind='people' AND e.entity_id=? AND json_type(e.body)='object') AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0
  AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) q WHERE q.request_id=? AND q.world_ms=?)`).bind(row.version,row.snapshot_now,uid,epoch.request_id,epoch.world_ms).first();
  if(check?.ok!==1)return null;
  return {definition:populationIndexVersion,epochId:epoch.request_id,epochAt:epoch.world_ms,worldVersion:row.version,asOfWorldMs:row.snapshot_now,readOnly:true,
    identityBasis:'generated-frozen-baseline-not-registered-cid',currentAggregate:aggregate,
    // Older signed clients compare the complete resident result with the
    // admission ledger. The new panel explicitly requests the annotation.
    ...(query.resident?(query.opening===true?{openingOccupation:openingOccupationSlot(query.resident)}:{}):
     {openingEmployment:openingEmployment(query.district??null)}),
    ...(query.resident?{resident:resolveGeneratedPopulation(query.resident,{epochId:epoch.request_id,epochAt:epoch.world_ms})}:selected?{district:describe(selected)}:{index:populationIndexInfo()})};
 }catch{return null}
}

// Public-only final signed-user/epoch checkpoint. A later game tick is safe.
export async function confirmPublicPopulationIndex(db,uid,result){
 if(typeof uid!=='string'||!uid||!result?.readOnly||!nat(result.worldVersion)||!nat(result.epochAt))return false;
 const v=Math.max(result.worldVersion,result.unifiedGeneratedAdmission?.asOfWorldVersion??result.worldVersion);
 if(!nat(v))return false;
 try{const r=await db.prepare(`SELECT 1 ok FROM society_world h WHERE singleton=1 AND version>=? AND json_extract(h.body,'$.format')=2 AND EXISTS(SELECT 1 FROM society_entities e JOIN users u ON u.id=e.entity_id WHERE e.kind='people' AND e.entity_id=? AND json_type(e.body)='object') AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) q WHERE q.request_id=? AND q.world_ms=?)`).bind(v,uid,result.epochId,result.epochAt).first();
 return r?.ok===1;}catch{return false}
}
export function attachPublicAdultGate(result){
 if(!result?.resident)return result;
 // Never infer a current job. Once a durable state exists, or a disclosed
 // age conflicts, keep its actual record and suppress the model workplace.
 const p=result.resident,extra=result.unifiedGeneratedAdmission?.resident;
 const historical=extra?.historicalC38Identity??p.historicalC38Identity;
 if(result.openingOccupation&&(p.materialized||extra?.materialized||p.current?.occupation||
   historical?.qualification?.adultAgeGateSatisfied===false||historical?.ageConflict||
   nat(p.current?.age)&&p.current.age<18))result={...result,openingOccupation:null};
 if(!result.unifiedGeneratedAdmission)return result;
 const old=result.resident,newer=result.unifiedGeneratedAdmission?.resident,view=newer?.historicalC38Identity??old.historicalC38Identity,v=view?.source==='verified-signed-C38-archive-identity-allocation'?view.qualification?.adultAgeGateSatisfied:null;
 return {...result,adultQualification:{adult:typeof v==='boolean'?v:null,basis:typeof v==='boolean'?'verified-c38-age-gate':'unverified',threshold:18}};
}
