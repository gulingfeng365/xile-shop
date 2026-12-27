// Independent read-only sampling/distribution audit. No enrollment, D1 mutation,
// account/CID creation, current household verification, employment or payroll.
import {populationBaselineV1} from '../development/society/world63-pop-generated-baseline-v1.mjs';
import {resolveGeneratedPopulation,populationIndexInfo} from '../development/society/world63-pop-generated-index.mjs';
const total=25000000,sizes=[3,2,4,1,5],prefix=[0,3,5,9,10,15];
const sum=a=>a.reduce((x,y)=>x+y,0);
function fnv(id){let h=2166136261;for(const c of id)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h||1}
function tailMask(n){let best=null;for(let mask=0;mask<32;mask++){let count=0,runs=0,last=false;for(let i=0;i<5;i++){const chosen=!!(mask&(1<<i));if(chosen){count+=sizes[i];if(!last)runs++}last=chosen}if(count===n&&(!best||runs<best.runs||runs===best.runs&&mask<best.mask))best={mask,runs}}if(!best)throw Error('no-whole-family-tail');return best.mask}
function rangesMerge(a){a.sort((x,y)=>x[0]-y[0]);const out=[];for(const [lo,hi] of a){const last=out.at(-1);if(last&&last[1]+1===lo)last[1]=hi;else out.push([lo,hi])}return out}
function valid(n,min,max){return Number.isSafeInteger(n)&&n>=min&&n<=max}
export function modelFamilySelectionAuditPlan({target=600000,linked=0,occupied=[]}={}){
 if(!valid(target,1,total)||!valid(linked,0,target)||!Array.isArray(occupied)||occupied.some(n=>!valid(n,1,total)))throw Error('invalid-audit-input');
 const usedOrdinals=new Set(occupied),G=target-linked,info=populationIndexInfo();if(info.population!==total)throw Error('frozen-baseline-changed');
 let cum=0,selected=0;
 const districts=info.districts.map(d=>{
  const quota=Math.floor(G*(cum+d.population)/total)-Math.floor(G*cum/total);cum+=d.population;
  const blocks=Math.floor(d.population/15),full=Math.floor(quota/15),tail=quota%15,blocked=new Set(),used=new Set(),range=[];
  for(const n of usedOrdinals)if(n>=d.ordinalFirst&&n<=d.ordinalLast){const b=Math.floor((n-d.ordinalFirst)/15);if(b<blocks)blocked.add(b)}
  if(full+(tail?1:0)>blocks-blocked.size)throw Error('insufficient-whole-households:'+d.district);
  let seed=fnv(d.district);
  const next=()=>{let v,attempts=0;do{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;seed>>>=0;v=Math.floor(seed*blocks/4294967296);if(++attempts>Math.max(1000,blocks*4))throw Error('sampling-bound')}while(used.has(v)||blocked.has(v));used.add(v);return v};
  for(let i=0;i<full;i++){const lo=d.ordinalFirst+next()*15;range.push([lo,lo+14])}
  if(tail){const lo=d.ordinalFirst+next()*15,mask=tailMask(tail);for(let i=0;i<5;i++)if(mask&(1<<i))range.push([lo+prefix[i],lo+prefix[i+1]-1])}
  const merged=rangesMerge(range);const count=sum(merged.map(([a,b])=>b-a+1));if(count!==quota)throw Error('quota-mismatch');selected+=count;
  return {originDistrict:d.district,ordinalFirst:d.ordinalFirst,ordinalLast:d.ordinalLast,ranges:merged};
 });
 if(selected!==G||cum!==total)throw Error('population-conservation');
 return {districts};
}
export function auditModelFamilyAdmission({districts,target=600000,linked=0,occupied=[],stamp}={}){
 if(!Array.isArray(districts)||districts.length!==296||!valid(linked,0,target)||!valid(target,1,total)||!stamp)throw Error('audit-manifest');
 const G=target-linked,info=populationIndexInfo(),baseline=populationBaselineV1,occupiedSet=new Set(occupied),sectors=Array(12).fill(0),roles=Array.from({length:12},()=>Array(5).fill(0)),national=Array(12).fill(0),city=Array(63).fill(0),rangesPerDistrict=[];
 let selected=0,unknown=0,wholeHouseholds=0,partialHouseholds=0,partialMembers=0,cum=0,maxQuotaError=0;
 for(const d of baseline)for(let k=0;k<12;k++)national[k]+=d[3][k][1];
 for(let i=0;i<districts.length;i++){
  const g=districts[i],d=info.districts[i],expectedQuota=Math.floor(G*(cum+d.population)/total)-Math.floor(G*cum/total);cum+=d.population;
  if(g.originDistrict!==d.district||g.ordinalFirst!==d.ordinalFirst||g.ordinalLast!==d.ordinalLast||!Array.isArray(g.ranges))throw Error('district-manifest-mismatch');
  maxQuotaError=Math.max(maxQuotaError,Math.abs(expectedQuota-G*d.population/total));rangesPerDistrict.push(g.ranges.length);
  let previous=d.ordinalFirst-1,count=0;const families=new Map();
  for(const r of g.ranges){if(!Array.isArray(r)||r.length!==2||!valid(r[0],d.ordinalFirst,d.ordinalLast)||!valid(r[1],r[0],d.ordinalLast)||r[0]<=previous)throw Error('overlap-or-out-of-range');previous=r[1];
   for(let n=r[0];n<=r[1];n++){if(occupiedSet.has(n))throw Error('occupied-ordinal-reselected');
    const p=resolveGeneratedPopulation(n,stamp);if(!p||p.ordinal!==n||p.baselineDistrict!==d.district||p.baselineCity!==d.city||
     p.addedPopulation!==0||p.materialized!==false||p.registeredCid!==null||p.registeredGeneration!==null||p.current.occupation!==null||p.current.household!==null||
     p.current.attendance!==null||p.initialOccupation.actualAssignment!==false||p.household.actualHome!==null||p.household.relationship!==null)throw Error('model-state-mislabel-or-frozen-drift');
    const q=p.initialOccupation;if(q.status==='unclassified'){if(q.sector!==null||q.role!==null)throw Error('unclassified-mislabel');unknown++}else{if(q.status!=='model-employed'||!valid(q.sector,0,11)||!valid(q.role,0,4))throw Error('invalid-model-job');sectors[q.sector]++;roles[q.sector][q.role]++}
    const h=p.household,old=families.get(h.reference)||{size:h.modelSize,count:0,mask:0};
    if(old.size!==h.modelSize||!valid(h.position,0,h.modelSize-1)||old.mask&(1<<h.position))throw Error('household-duplicate-or-drift');
    old.count++;old.mask|=1<<h.position;families.set(h.reference,old);count++
   }
  }
  for(const h of families.values())if(h.count===h.size&&h.mask===(1<<h.size)-1)wholeHouseholds++;else{partialHouseholds++;partialMembers+=h.count}
  if(count!==expectedQuota)throw Error('district-quota-drift');selected+=count;city[d.city]+=count;
 }
 if(selected!==G||sum(sectors)+unknown!==G||sum(city)!==G||cum!==total)throw Error('national-conservation');
 const compactBytes=new TextEncoder().encode(JSON.stringify({districts})).length,maxDistrictBytes=Math.max(...districts.map(g=>new TextEncoder().encode(JSON.stringify(g)).length)),maxRanges=Math.max(...rangesPerDistrict);
 const sorted=[...rangesPerDistrict].sort((a,b)=>a-b);
 return {generatedSelected:selected,linkedExistingCountReportedSeparately:linked,addedPopulation:0,modelEmployed:sum(sectors),modelUnclassified:unknown,modelSectorCounts:sectors,modelRoleCounts:roles,
  nationalFrozenWorkers:sum(national),expectedModelEmployment:sum(national)*G/total,maxSectorRelativeDeviation:Math.max(...sectors.map((n,k)=>Math.abs(n/(national[k]*G/total)-1))),wholeModelHouseholds:wholeHouseholds,partialModelHouseholds:partialHouseholds,partialModelMembers:partialMembers,
  districts:296,cities:city.filter(x=>x>0).length,maxDistrictQuotaError:maxQuotaError,compactBytes,maxDistrictBytes,ranges:sum(rangesPerDistrict),maxRanges,medianRanges:sorted[Math.floor(sorted.length/2)],maxOrdinalLookupComparisons:Math.ceil(Math.log2(districts.length+1))+Math.ceil(Math.log2(maxRanges+1)),modelNotActualAppointments:true};
}
