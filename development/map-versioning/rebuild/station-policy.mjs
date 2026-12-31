// Screening is deliberately separate from the immutable geometry patch.
// A candidate is discarded if *any* origin has no checked round trip.
// Times use the train motion clock throughout. Demand is a planning proxy
// allocated to dwellings, never observed ridership or a financial ledger.
import assert from 'node:assert/strict';
import {radiusM,precision} from './station-scan.mjs';

export const policy=Object.freeze({version:1,radiusM,maxLegM:800,maxMeanDelayMs:90000,
  maxDelayMs:180000,maxPassengerMinutes:60,walkMps:1.4});
const finite=n=>Number.isFinite(n)&&n>=0;
const textCompare=(a,b)=>a<b?-1:a>b?1:0;
export function demand(row){
  assert(Number.isSafeInteger(row.units)&&row.units>0&&row.localUnits>0&&finite(row.localTrips));
  return row.localTrips*Math.min(1,row.units/row.localUnits);
}

// Weights are housing units per door. A high-rise must never count the
// same as a detached house. Count the time losses as well as the net
// effect, so quicker trips cannot conceal an isolated block's long detour.
export function compare(row,pairs){
  assert.equal(pairs.length,row.homes,'partial origin census');
  assert.equal(new Set(pairs.map(r=>r.id)).size,row.homes,'duplicate origin');
  let prior=0,next=0,loss=0,units=0,maxDelay=-Infinity,maxEntry=0,maxExit=0;
  for(const {id,weight,before,after} of pairs){
    assert(id&&Number.isSafeInteger(weight)&&weight>0&&before.length===2&&after.length===2);
    units+=weight;
    for(let i=0;i<2;i++){
      const a=before[i],b=after[i];
      assert([a.expectedMs,b.expectedMs,a.entryM,a.exitM,b.entryM,b.exitM].every(finite));
      assert([a.entryM,a.exitM,b.entryM,b.exitM].every(m=>m<=policy.maxLegM),'unserved direction');
      const dt=b.expectedMs-a.expectedMs;
      prior+=a.expectedMs*weight;next+=b.expectedMs*weight;
      maxDelay=Math.max(maxDelay,dt);
      loss+=Math.max(0,dt)*weight;
      maxEntry=Math.max(maxEntry,b.entryM);maxExit=Math.max(maxExit,b.exitM);
    }
  }
  assert.equal(units,row.units);
  const proxy=demand(row);
  return {trips:precision(proxy),beforeMs:Math.round(prior/units/2),afterMs:Math.round(next/units/2),
    meanDelayMs:Math.ceil((next-prior)/units/2),maxDelayMs:Math.ceil(maxDelay),
    passengerMinutes:Math.ceil(loss/units/2*proxy/60)/1000,
    maxEntryM:precision(maxEntry),maxExitM:precision(maxExit)};
}
export function rejection(row,c){
  if(row.reason)return row.reason;
  if(!c)return 'no-verified-substitute';
  if(![c.meanDelayMs,c.maxDelayMs,c.maxEntryM,c.maxExitM,c.passengerMinutes].every(Number.isFinite)||
    ![c.maxEntryM,c.maxExitM,c.passengerMinutes].every(finite))return 'insufficient-evidence';
  if(Math.max(c.maxEntryM,c.maxExitM)>policy.maxLegM)return 'access';
  if(c.maxDelayMs>Math.min(policy.maxDelayMs,row.headwayMs))return 'isolated-delay';
  if(c.meanDelayMs>Math.min(policy.maxMeanDelayMs,row.headwayMs/2))return 'mean-delay';
  // Spend at most one extra passenger-hour per saved train, even when
  // charging all estimated trips to the branch, including non-shopping.
  if(c.passengerMinutes>policy.maxPassengerMinutes*row.vehicles)return 'demand';
  return null;
}
export function dependencies(option){
  const services=[option.service,...Object.values(option.overrides??{})];
  return [...new Set(services.flatMap(q=>q?.line?[q.line]:[]))].sort();
}
export function rank(a,b){
  // Prefer keeping the same destination. Within the same class choose the
  // faster service, short surface work and the fewest new dependencies.
  return Number(b.originalShop)-Number(a.originalShop)||
    a.cost.afterMs-b.cost.afterMs||a.cost.maxDelayMs-b.cost.maxDelayMs||
    (a.lengthM??0)-(b.lengthM??0)||textCompare(JSON.stringify(a.service),JSON.stringify(b.service));
}
export function select(rows,options,{accept=()=>true}={}){
  const eligible=new Map(),refused=new Map(),locked=new Set(),selected=new Map();
  const index=new Map(rows.map(r=>[r.line,r]));
  assert.equal(index.size,rows.length);
  for(const r of rows){
    const choices=options.get(r.line)??[];
    if(r.reason){refused.set(r.line,r.reason);continue}
    const available=choices.filter(q=>{
      const d=dependencies(q);
      assert(!d.includes(r.line)&&d.every(id=>index.get(id)?.district===r.district),'invalid dependency');
      return !rejection(r,q.cost);
    }).sort(rank);
    if(available.length)eligible.set(r.line,available);
    else refused.set(r.line,rejection(r,choices.toSorted(rank)[0]?.cost));
  }
  // First retire services with no rail dependency. Then prefer eliminating
  // very short lines and lighter demand. A line chosen as a replacement is
  // locked for this revision, including in A -> B -> C and A <-> B pairs.
  const priority=r=>Number(!eligible.get(r.line).some(q=>!dependencies(q).length));
  const order=rows.filter(r=>eligible.has(r.line)).sort((a,b)=>priority(a)-priority(b)||
    a.separationM-b.separationM||demand(a)-demand(b)||textCompare(a.line,b.line));
  for(const r of order){
    if(locked.has(r.line)){refused.set(r.line,'replacement-service');continue}
    const list=eligible.get(r.line).filter(q=>!dependencies(q).some(id=>selected.has(id)));
    if(!list.length){refused.set(r.line,'replacement-retired');continue}
    const next=list.find(q=>accept(r,q));
    if(!next){refused.set(r.line,'combined-clearance');continue}
    selected.set(r.line,next);
    for(const id of dependencies(next))locked.add(id);
  }
  assert.equal(selected.size+refused.size,rows.length);
  for(const id of locked)assert(!selected.has(id));
  return {selected,refused,locked};
}
