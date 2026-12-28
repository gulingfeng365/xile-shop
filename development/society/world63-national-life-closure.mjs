// Small shared verifier for the trusted, access-controlled archive. Hashes
// bind independently saved objects. They do not authenticate the writer.
import {populationIndexInfo} from './world63-pop-generated-index.mjs';

const nat=x=>Number.isSafeInteger(x)&&x>=0;
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
export const lifeMetrics=Object.freeze(['population','households','employed','employedNow','temporary','worked',
 'resting','underfunded','unreachable','jobseekers','students','inactive','minor','retired',
 'commuteLegs','busRiders','shoppers','earned','spent','hungry']);
export const publicCounts=row=>Object.fromEntries(lifeMetrics.map(k=>[k,row[k]]));

export async function lifeDigest(bytes){
 const hash=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
export function publicLifeHash(totals,rows){
 const data={totals:publicCounts(totals),rows:rows.map(r=>({district:r.district,...publicCounts(r)}))};
 return lifeDigest(new TextEncoder().encode(JSON.stringify(data)));
}

export function validLifeCounts(r){
 return !!r&&lifeMetrics.every(k=>nat(r[k]))&&r.population>0&&r.population<=25000000&&
  r.employedNow+r.temporary===r.worked+r.resting+r.underfunded+r.unreachable&&
  r.employedNow+r.temporary+r.jobseekers+r.students+r.inactive+r.minor+r.retired===r.population&&
  r.commuteLegs===r.worked*2&&r.busRiders<=r.worked&&r.shoppers<=r.households&&
  r.households<=r.population&&r.households*4>=r.population&&r.hungry<=r.population&&
  r.employed<=r.population-r.minor-r.retired&&(r.worked>0)===(r.earned>0)&&(r.shoppers>0)===(r.spent>0);
}
export function validNationalCounts(r){
 return validLifeCounts(r)&&r.population===25000000&&r.households===13227834&&r.employed===11791445&&
  r.minor===5823567&&r.retired===2761857;
}

export function validLifeClosure(result,{root,day}){
 const t=result?.totals,a=result?.audit,c=a?.counts;
 if(!sha(root)||!nat(day)||!day||result?.root!==root||result.day!==day||!sha(result.plan)||!sha(result.publicHash)||
  t?.day!==day||t.formal!==false||t.complete!==true||!validNationalCounts(t)||t.cities!==63||
  t.districts!==296||t.settlements!==18138||t.units!==768678||t.jobs!==12678963||t.workingAge!==16414576||
  a?.day!==day||a.verifiedBefore!==true||a.verifiedReturnOrder!==true||c?.people!==t.population||c.employed!==t.employedNow||
  !['districts','settlements','population','households','units','employedNow','worked','temporary','retailSupport','workingAge',
   'minor','retired','resting','underfunded','unreachable','jobseekers','students','inactive','earned','spent',
   'shoppers','hungry','paidShifts','fedPeople','portions','bought','cash','businessCash','inventory','unmet',
   'stockGap','unaffordable','pantry','productionTax','residentReturn'].every(k=>nat(t[k])&&c[k]===t[k])||
  !['sent','received','freightPaid','freightEarned','openingCash','openingBusiness','walkOnly','busLegs'].every(k=>nat(t[k]))||
  t.retailSupport>t.temporary||t.retailSupport>t.worked||t.sent!==t.received||t.freightPaid!==t.freightEarned||t.freightPaid!==8*t.sent||
  !nat(t.cash+t.businessCash)||t.cash+t.businessCash!==t.openingCash+t.openingBusiness||
  t.openingCash+t.earned+t.residentReturn!==t.cash+t.spent||
  t.openingBusiness+t.spent!==t.businessCash+t.earned+t.productionTax||
  t.earned%2!==0||t.earned<12*t.paidShifts||t.earned>20*t.paidShifts||
  t.spent%3!==0||t.spent<15*t.bought||t.spent>24*t.bought||
  t.fedPeople+t.hungry!==t.population||t.portions+t.unmet!==2*t.population-t.minor||t.unmet!==t.stockGap+t.unaffordable||
  t.walkOnly+t.busRiders!==t.worked||t.busLegs!==2*t.busRiders||t.worked>t.paidShifts||t.paidShifts>2*t.worked||
  t.productionTax!==t.residentReturn||!Array.isArray(result.entries)||result.entries.length!==296||
  !Array.isArray(result.nextTransfers))return false;
 const index=populationIndexInfo().districts;
 if(!index.every((d,i)=>result.entries[i]?.district===d.district&&sha(result.entries[i].hash)&&
   sha(result.entries[i].streetHash)&&nat(result.entries[i].settlements)&&result.entries[i].settlements>0)||
  result.entries.reduce((n,e)=>n+e.settlements,0)!==t.settlements||
  new Set(result.entries.map(e=>e.hash)).size!==296||new Set(result.entries.map(e=>e.streetHash)).size!==296)return false;
 const districts=new Set(index.map(d=>d.district)),lanes=new Set();
 let shipped=0,paid=0;
 for(const x of result.nextTransfers){
  if(!districts.has(x?.from)||!districts.has(x.to)||x.from===x.to||!nat(x.meals)||!x.meals||x.meals%6||
   !nat(x.price)||x.price!==8*x.meals||!Number.isFinite(x.km)||x.km<0)return false;
  const lane=x.from+'/'+x.to;
  if(lanes.has(lane))return false;
  lanes.add(lane);
  shipped+=x.meals;paid+=x.price;
 }
 return shipped<=t.inventory&&paid<=t.businessCash;
}

// At offset 0 the previous day has been sealed. Any later offset also
// requires a committed clock that already covers the next full day.
export function validLifeProgress(p,scope){
 return !!p&&p.root===scope.root&&p.epochId===scope.epochId&&p.epochAt===scope.epochAt&&
  nat(p.day)&&p.day>0&&nat(p.offset)&&p.offset<=296&&nat(p.worldVersion)&&p.worldVersion>0&&
  nat(p.clockRevision)&&nat(p.processedWorldMs)&&p.processedWorldMs>=scope.epochAt&&
  (p.day===1?p.offset>0&&p.closedHash===null&&p.reportHash===null:sha(p.closedHash)&&sha(p.reportHash));
}
