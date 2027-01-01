// Aggregate, anonymous C38 planning only. Match the measured dwelling
// profile at each door before weighting its route. Never multiply a per-unit
// mean by a district population and call it observed farebox demand.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {housingDemand} from '../housing-quotas.mjs';
import {pairSettlement} from '../housing-match.mjs';
import {inspectDwelling} from '../housing-spaces.mjs';
import {tally,countDoor} from '../review/stations/two-stops.mjs';
import {readIncomeAggregate} from '../../../society/world63-c38-income-read-runtime.mjs';
import {precision} from '../station-scan.mjs';

const sum=(a,fn)=>a.reduce((n,q)=>n+fn(q),0);
export async function projections(source){
  const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
  const aggregate=await readIncomeAggregate(read('../../../society/world63-c38-income-projection.json.gz.b64'));
  const income=new Map(aggregate.districts.map(q=>[q.district,q]));
  const regions=JSON.parse(read('../../../../design/world/regions.json'));
  const districts=new Map(regions.filter(q=>q.tier==='district').map(q=>[q.id,q]));
  const byDistrict=Map.groupBy([...source.places.values()],p=>p.districtId),models=new Map();
  return (area,rows)=>{
    const {shard}=area,d=shard.district;
    const quota=housingDemand({district:districts.get(d),settlements:byDistrict.get(d),income:income.get(d)});
    const profiles=new Map(quota.places.map(p=>[p.settlement.id,p]));
    const demand=new Set(rows.map(q=>q.source)),wanted=new Set();
    for(const {line,protect,district} of rows){
      assert(!protect.length&&district===d);
      for(const {id} of area.users.get(line)){
        assert(!wanted.has(id),'duplicate direct demand '+id);
        wanted.add(id);
      }
    }
    const proof=shard.specs.map(spec=>{
      if(spec.kind!=='housing')return null;
      const key=JSON.stringify(spec);
      if(!models.has(key))models.set(key,inspectDwelling(spec));
      return models.get(key);
    });
    const addresses=new Map(),counts=new Map();
    for(const p of shard.places)if(demand.has(p.id)){
      pairSettlement(shard,p,profiles.get(p.id),proof,(building,flat,unit,kind,grade,size)=>{
        const {door}=building;
        if(!wanted.has(door))return;
        if(!counts.has(door)){
          const t=tally();
          counts.set(door,countDoor([t],building.legacy));addresses.set(door,t);
        }
        counts.get(door)(flat.beds,kind,size);
      });
    }
    assert.equal(addresses.size,wanted.size);
    for(const row of rows){
      const homes=area.users.get(row.line).map(h=>addresses.get(h.id));
      for(const key of ['homes','units','capacity','households','people','projectedHomes','legacyHomes'])
        assert.equal(sum(homes,h=>h[key]),row[key],'unmatched '+key+' '+row.line);
    }
    return addresses;
  };
}

function distribution(values,weight,trips){
  const n=sum(values,r=>r[weight]);
  if(!n){assert.equal(trips,0);return {trips:0,meanMs:null,worstMs:null,netMinutes:0,delayMinutes:0}}
  const delta=sum(values,r=>r[weight]*r.ms)/n;
  const loss=sum(values,r=>r[weight]*Math.max(0,r.ms))/n;
  const positive=sum(values,r=>r.ms>0?r[weight]:0)/n;
  const active=values.filter(r=>r[weight]>0).sort((a,b)=>a.ms-b.ms);
  let count=0;
  const p95=active.find(r=>(count+=r[weight])>=.95*n);
  return {trips,meanMs:Math.ceil(delta),p95Ms:Math.ceil(p95.ms),worstMs:Math.ceil(active.at(-1).ms),
    slowerFraction:precision(positive),netMinutes:precision(delta*trips/60000),
    delayMinutes:precision(loss*trips/60000)};
}
export function ridership(row,address,pairs){
  const values=[],seen=new Set();
  for(const {id,before,after,weight} of pairs){
    assert(!seen.has(id));seen.add(id);
    const t=address.get(id);
    assert(t&&t.units===weight&&t.capacity>=t.people&&before.length===2&&after.length===2);
    for(let j=0;j<2;j++){
      const ms=after[j].expectedMs-before[j].expectedMs;
      assert(Number.isFinite(ms));
      values.push({units:t.units,people:t.people,beds:t.capacity,ms});
    }
  }
  assert.equal(seen.size,row.homes);
  assert.equal(sum(values,t=>t.people),2*row.people);
  assert.equal(sum(values,t=>t.units),2*row.units);
  assert.equal(sum(values,t=>t.beds),2*row.capacity);
  const trips=row.tripScenarios;
  const quota=distribution(values,'units',trips.quota),allBeds=distribution(values,'beds',trips.allBeds);
  const projected=distribution(values,'people',trips.projected);
  const exposure=[.25,.5,1].map(share=>({share,trips:precision(projected.trips*share),
    netMinutes:precision(projected.netMinutes*share),delayMinutes:precision(projected.delayMinutes*share)}));
  const slower=sum(pairs,p=>p.before.some((b,i)=>p.after[i].expectedMs>b.expectedMs)?address.get(p.id).people:0);
  return {projected,quota,allBeds,exposure,slowerEitherDirection:slower};
}
