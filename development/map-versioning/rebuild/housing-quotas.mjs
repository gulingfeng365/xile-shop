import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {urbanQuotaPlanSha} from '../../society/world63-residential-urban-quota.mjs';
import {summarizeIncomeRows} from '../../society/world63-c38-income-distribution.mjs';

const sum=xs=>xs.reduce((a,b)=>a+b,0);
const count=x=>Number.isSafeInteger(x) && x>=0;
const ascending=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const sizes=[1,2,3,4];
const kinds=['main','satellite','town','village','hamlet','dispersed'];

// Aggregate household counts only. Retain neither individual records nor
// housing assignment identifiers from the registration evidence.
let quotas;
function quotaFor(id) {
  if (!quotas) {
    const file=new URL('../../society/residential-registration/evidence/urban-quota-plan.json.gz.b64',import.meta.url);
    const bytes=gunzipSync(Buffer.from(readFileSync(file,'utf8'),'base64'));
    if (createHash('sha256').update(bytes).digest('hex')!==urbanQuotaPlanSha)
      throw Error('C38 household quota source changed');
    quotas=new Map(JSON.parse(bytes).districts.map(q=>[q.district,q]));
  }
  return quotas.get(id);
}

// Largest remainders with deterministic tie-breaking. Caps are needed when
// allocating whole families to small population budgets, never to split them.
export function distribute(total,weights,caps=weights) {
  if (!count(total) || total>sum(caps)) throw Error('infeasible whole-household allocation');
  if (!total) return weights.map(()=>0);
  const denominator=sum(weights);
  const out=weights.map((w,i)=>Math.min(caps[i],Math.floor(total*w/denominator)));
  let left=total-sum(out);
  const order=weights.map((w,i)=>({i,r:total*w%denominator})).sort((a,b)=>b.r-a.r || a.i-b.i);
  while (left>0) for (const {i} of order) {
    if (out[i]<caps[i]) { out[i]++; if (--left===0) break; }
  }
  return out;
}

// C38 publishes exact numbers of singles, multi-person households and people
// by income band, and an exact 1–4 person histogram by settlement class. The
// joint table is a planning estimate. For M multi-person households and E
// people above the two-person baseline: n3+2*n4=E, n2=M-E+n4. Distribute
// the known number of fours inside those bounds, preserving both margins.
function incomeBySize(area,classes) {
  const normalized=summarizeIncomeRows(area);
  if (!normalized) throw Error('missing household income distribution');
  const bounds=normalized.groups.map(({singleHouseholds:s,multiHouseholds:m,people})=>{
    const e=people-s-2*m;
    if (e<0 || e>2*m) throw Error('inconsistent household size');
    return {s,m,e,min:Math.max(0,e-m),max:Math.floor(e/2)};
  });
  const wanted=sizes.map(k=>sum(classes.map(c=>c.bySize[k-1])));
  const extra=distribute(wanted[3]-sum(bounds.map(b=>b.min)),bounds.map(b=>b.max-b.min));
  const groups=bounds.map(({s,m,e,min},i)=>{
    const f=min+extra[i];
    return [s,m-e+f,e-2*f,f];
  });
  if (wanted.some((want,j)=>sum(groups.map(g=>g[j]))!==want))
    throw Error('income and household-size totals disagree');
  return groups;
}

function splitSizes(places,quota) {
  const remaining=places.map(p=>p.settlement.population);
  if (sum(remaining)!==quota.people) throw Error('incorrect settlement population');
  for (const k of [4,3,2,1]) {
    const allocation=distribute(quota.bySize[k-1],remaining,remaining.map(n=>Math.floor(n/k)));
    for (const [i,n] of allocation.entries()) {
      places[i].bySize[k-1]=n;
      remaining[i]-=n*k;
    }
  }
  if (sum(remaining)!==0) throw Error('unallocated settlement population');
}

function splitIncome(places,groups) {
  for (const k of sizes) {
    const remaining=places.map(p=>p.bySize[k-1]);
    const bands=groups.map((g,grade)=>({grade,n:g[k-1]})).sort((a,b)=>a.n-b.n || a.grade-b.grade);
    for (const {grade,n} of bands) {
      const allocation=distribute(n,remaining);
      for (const [i,households] of allocation.entries()) {
        if (!households) continue;
        places[i].mix.push({householdSize:k,grade,households});
        remaining[i]-=households;
      }
    }
    if (sum(remaining)!==0) throw Error('unallocated income cohort');
  }
  for (const p of places) {
    const occupancy=Math.round(100*p.settlement.occupancy);
    if (!count(occupancy) || occupancy<50 || occupancy>100 || occupancy/100!==p.settlement.occupancy)
      throw Error('invalid planning occupancy');
    p.households=sum(p.bySize);
    p.targetUnits=Math.ceil(p.households*100/occupancy);
    p.remaining=p.targetUnits;
    const reserve=distribute(p.targetUnits-p.households,p.mix.map(g=>g.households));
    p.mix.forEach((g,i)=>{g.remaining=g.households+reserve[i];});
  }
}

export function housingDemand({district,settlements,income}) {
  const q=quotaFor(district.id);
  if (!q || q.city!==district.cityId || income?.district!==q.district ||
      q.population!==district.population || sum(q.classes.map(c=>c.households))!==income.all?.households ||
      q.population!==income.all?.people || district.settlementCount!==settlements.length)
    throw Error('C38 housing district mismatch');
  const places=settlements.slice().sort(ascending).map(settlement=>{
    const {kind,id,districtId,cityId,population}=settlement;
    if (districtId!==district.id || cityId!==q.city || !id || !kinds.includes(kind) || !count(population))
      throw Error('invalid settlement for district');
    return {settlement,rural:kinds.indexOf(kind)>=3,bySize:[],mix:[]};
  });
  if (new Set(places.map(p=>p.settlement.id)).size!==places.length)
    throw Error('duplicate settlement');
  for (const c of q.classes) splitSizes(places.filter(p=>p.settlement.kind===c.kind),c);
  const urban=incomeBySize(income.urban,q.classes.slice(0,3));
  const rural=incomeBySize(income.rural,q.classes.slice(3));
  splitIncome(places.filter(p=>!p.rural),urban);
  splitIncome(places.filter(p=>p.rural),rural);
  const total=summarizeIncomeRows(income.all);
  if (!total || total.groups.some((g,i)=>{
    const merged=urban[i].map((n,k)=>n+rural[i][k]);
    return merged[0]!==g.singleHouseholds || sum(merged)!==g.households ||
      sum(merged.map((n,k)=>n*(k+1)))!==g.people;
  })) throw Error('income cohorts inconsistent with district');
  return {places,urban,rural};
}
