// Offline C38 demographic projection. Preserve each whole household and every
// settlement total. Counts do not confer addresses, jobs or registered CIDs.
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import settlements from '../../../design/world/settlements.json' with {type:'json'};
import {populationIndexInfo} from '../world63-pop-generated-index.mjs';
import {readIncomeAggregate} from '../world63-c38-income-read-runtime.mjs';
import {openVerifiedUrbanQuotaCatalogue,urbanQuotaAuthority} from '../world63-residential-urban-quota.mjs';

const sum=values=>values.reduce((a,b)=>a+b,0);
const natural=n=>Number.isSafeInteger(n)&&n>=0;
function check(ok,reason){if(!ok)throw new RangeError('national layout: '+reason)}

// Largest remainders with a hard capacity at every destination. Stable
// settlement order breaks ties, so pagination never changes anyone's group.
function allocate(total,capacity,label){
 const available=sum(capacity);
 check(natural(total)&&capacity.every(natural)&&total<=available,label);
 if(!total)return capacity.map(()=>0);
 const parts=capacity.map(n=>Math.floor(n*total/available));
 const order=capacity.map((n,i)=>({i,residue:n*total%available})).sort((a,b)=>b.residue-a.residue);
 const left=total-sum(parts);
 for(let i=0;i<left;i++)parts[order[i].i]++;
 return parts;
}

function assignHomes(places,quota,district){
 const remaining=places.map(p=>p.population);
 const label=district+' '+quota.kind;
 check(sum(remaining)===quota.people,label+' residents');
 // Allocate largest households first, from slots that fit them. Singles
 // consume the exact residue, including small settlements' odd populations.
 for(let size=4;size>0;size--){
  const count=quota.firstBySize[size-1]+quota.appendBySize[size-1];
  check(count===quota.bySize[size-1],label+' household quota');
  const parts=allocate(count,remaining.map(n=>Math.floor(n/size)),label+' size '+size);
  places.forEach((p,i)=>{
   p.sizes[size-1]=parts[i];
   remaining[i]-=size*parts[i];
  });
 }
 check(remaining.every(n=>n===0),label+' household partition');
}

function assignAges(places,age,label){
 check(sum(places.map(p=>p.population))===age.people&&age.workingAge+age.minor+age.retired===age.people,
  label+' age source');
 // Reserve a working-age slot for each existing modeled employee. Only
 // distribute the remainder amongst other residents of this urban/rural pool.
 const extra=allocate(age.workingAge-sum(places.map(p=>p.employed)),
  places.map(p=>p.population-p.employed),label+' insufficient working-age residents');
 const other=places.map((p,i)=>p.population-p.employed-extra[i]);
 const minor=allocate(age.minor,other,label+' minors');
 places.forEach((p,i)=>{
  p.adults=p.employed+extra[i];
  p.minor=minor[i];
  p.retired=other[i]-minor[i];
 });
}

export async function nationalLayout(){
 const [quota64,income64]=await Promise.all([
  readFile(new URL('../residential-registration/evidence/urban-quota-plan.json.gz.b64',import.meta.url),'utf8'),
  readFile(new URL('../world63-c38-income-projection.json.gz.b64',import.meta.url),'utf8')
 ]);
 const raw=gunzipSync(Buffer.from(quota64,'base64')).toString('utf8');
 const verified=await openVerifiedUrbanQuotaCatalogue(raw,urbanQuotaAuthority);
 const income=await readIncomeAggregate(income64);
 check(verified&&income,'unverified source');
 const quotas=new Map(JSON.parse(raw).districts.map(d=>[d.district,d]));
 const ages=new Map(income.districts.map(d=>[d.district,d]));
 const index=populationIndexInfo().districts;
 const grouped=new Map(index.map(d=>[d.district,[]])),seen=new Set();
 for(const p of settlements){
  const rows=grouped.get(p.districtId);
  check(rows&&!seen.has(p.id)&&natural(p.population)&&natural(p.employed)&&p.employed<=p.population,p.id);
  seen.add(p.id);
  rows.push({...p,sizes:[0,0,0,0]});
 }
 return index.map(({district,city,population})=>{
  const q=quotas.get(district),age=ages.get(district),places=grouped.get(district);
  check(q?.population===population&&age?.city===city&&sum(places.map(p=>p.population))===population,district);
  const pools={urban:[],rural:[]};
  for(const [i,c] of q.classes.entries()){
   const rows=places.filter(p=>p.kind===c.kind);
   assignHomes(rows,c,district);
   pools[i<3?'urban':'rural'].push(...rows);
  }
  for(const key of ['urban','rural'])assignAges(pools[key],age[key],district+' '+key);
  return {district,city,population,places};
 });
}
