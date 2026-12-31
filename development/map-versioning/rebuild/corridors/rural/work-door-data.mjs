// A sensitivity study, not a job allocation. A nominal model grid point
// is not a street address. Where no exact receipt exists, keep competing
// public doors within the same settlement separate. Never replace the
// nominal endpoint in a save, payroll, lease, roster or route record.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readArtifact,put} from '../../artifact.mjs';
import {checkedGround} from '../../station-reuse.mjs';
import {retainedWorld,hydrography} from '../../settlement-audit.mjs';
import {openDistrict,readBlock} from '../../../../../site/city2d-rebuild-district.js';
import {serviceFloor} from '../../../../../site/city2d-rebuild-services.js';
import {approved,checked} from '../evidence.mjs';
import {phaseDigest,sum} from './weekly.mjs';
import {readSectors} from './work-sectors.mjs';
import {chooseSettlements} from './work-commute.mjs';
import {distance,stationAccess} from './work-geometry.mjs';

export const discrepancyM=[100,400,800];
const radius=discrepancyM.at(-1);
const physicalSector=new Map([
  'civic municipal-service public-reception institutional-assembly institutional-government institutional-president',
  'community-police-service fire-rescue-public-service',
  'judicial-public-service',
  'finance-service',
  'pharmacy clinical-lab clinic hospital-outpatient-and-ward',
  'kindergarten school primary-school lower-secondary-school upper-secondary-school university masters-institute doctoral-research-institute vocational-school learning-centre research-centre',
  'shop supermarket multi-tenant-shopping-centre food-retail-production cafe bookshop',
  'manufacturing-workshop industrial-support',
  'freight-logistics-terminal freight-dispatch postal-service bus-terminal terminal airport',
  'construction-service',
  'produce-market-agricultural-service',
  'lodging culture media-cultural-service public-library'
].flatMap((types,sector)=>types.split(' ').map(type=>[type,sector])));
const round=n=>Math.round(n*1000)/1000;
const base=q=>q.capacity??0;

// Use only a specifically typed workplace. An unspecified office cannot
// become a financial institution or a property company on the basis of
// its name. A single fixture may be counted only once. Lecture desks,
// shelves, visitors, beds and clients are never counted as employees.
const caches=new WeakMap();
export function positions(spec){
  if(caches.has(spec))return caches.get(spec);
  assert(spec.kind==='service');
  const sector=physicalSector.get(spec.type);
  if(sector===undefined)return null;
  let desks=0,extra=0;
  for(let level=1;level<=spec.levels;level++){
    const {rooms,fixtures}=serviceFloor(spec,level),use=new Map(rooms.map(r=>[r.id,r.kind]));
    desks+=sum(rooms,q=>['production','handling','counter'].includes(q.kind)?base(q):0);
    for(const f of fixtures){
      const kind=use.get(f.room);
      if(f.kind==='workstation')desks++;
      else if(f.kind==='medical-desk'||f.kind==='lectern')extra++;
      else if(f.kind==='counter'&&['till','checkout','ticketing','reception','registration'].includes(kind))extra++;
    }
  }
  assert.equal(desks,spec.workstations??0);
  const result={sector,desks,extra,capacity:desks+extra};
  caches.set(spec,result);return result;
}

export function inventory(shard,ids){
  const places=new Map();
  for(const place of shard.places)if(ids.has(place.id)){
    const households=[],bySector=new Map(),other=[];
    for(const block of place.blocks)for(const l of readBlock(shard,place,block).lots){
      const {id,point,spec}=l;
      assert.equal(l.settlementId,place.id);
      if(spec.kind==='housing'){
        assert.equal(spec.people,spec.units*spec.bedsPerUnit);
        if(spec.people)households.push({id,point,type:spec.type,capacity:spec.people});
      }else{
        const capacity=positions(spec);
        if(!capacity){other.push(id);continue}
        const {sector}=capacity;
        if(!bySector.has(sector))bySector.set(sector,[]);
        bySector.get(sector).push({id,point,type:spec.type,...capacity});
      }
    }
    places.set(place.id,{households,bySector,other});
  }
  assert.equal(places.size,ids.size);
  return places;
}

export function projectedDoors(candidates,end){
  const pinned=end.basis==='housing-landing'&&end.door;
  return candidates.flatMap(door=>{
    if(pinned&&door.id!==pinned)return [];
    const m=pinned?0:distance(end.raw,door.point);
    if(m>radius)return [];
    return [{...door,offsetM:round(m),receipt:!!pinned}];
  });
}
function measuredDoors({cache,g},candidates,end,stop){
  const readings=projectedDoors(candidates,end);
  const rows=readings.map(d=>{
    const access=stationAccess(g,d,stop,cache);
    if(access.reason)return {id:d.id,reason:access.reason};
    return {id:d.id,type:d.type,capacity:d.capacity,desks:d.desks,extra:d.extra,
      receipt:d.receipt,offsetM:d.offsetM,walkM:round(access.maxM),outMs:access.out.ms,backMs:access.back.ms};
  });
  return {available:candidates.length,within:rows.length,doors:rows.filter(q=>!q.reason),
    misses:rows.filter(q=>q.reason)};
}
const profileKey=(a,b)=>a+'>'+b+'/other';
export function districtDoors(shard,flows,profiles,original,water){
  const view=openDistrict(shard,{cacheLimit:512});
  const points=new Set(profiles.flatMap(q=>[q.home.id,q.work.id]));
  const stock=inventory(shard,points);
  const projection=new Map(flows.entries.map(q=>[profileKey(q.origin,q.destination),q]));
  const places=new Map(flows.places.map(p=>[p.id,p]));
  const env={g:checkedGround(view,original,water),cache:new Map()};
  const entries=[];
  const counts={homes:0,work:0,measured:0,notMeasured:0};
  for(const p of profiles){
    const choices=chooseSettlements(p.options);
    const q=projection.get(p.key);assert(q);
    assert(sum(q.sectors,s=>s.workers)===p.workers);
    if(!choices){entries.push({key:p.key,workers:p.workers,reason:'unassigned-pair'});continue}
    const group=stock.get(q.origin),work=stock.get(q.destination),base=places.get(q.destination);
    assert(q.origin===p.home.id&&q.destination===p.work.id);
    const [first,last]=[choices.from,choices.to].map((id,i)=>{
      const station=view.metro.lines.flatMap(l=>l.stations).find(s=>s.id===id);
      assert(station);
      const gate=choices.arms[i].timetable.origin.platform;
      // The tiny retained-lift approach is already inside the dispatch
      // proof. Exclude its upper bound from the walking search budget.
      assert(distance(gate,station.point)<=5.5001);
      return {id,point:station.point,walkM:5.5};
    });
    const home=p.home.basis==='housing-landing'&&!p.home.door?
      {available:0,within:0,doors:[],misses:[],reason:'unresolved-public-receipt'}:
      measuredDoors(env,group.households,p.home,first);
    counts.homes+=home.doors.length;counts.notMeasured+=home.misses.length;
    const sectors=q.sectors.map(({sector,workers})=>{
      const lots=work.bySector.get(sector)??[];
      const result=measuredDoors(env,lots,p.work,last);
      counts.work+=result.doors.length;counts.notMeasured+=result.misses.length;
      const assigned=base.assigned[sector],inbound=base.visiting[sector];
      assert(inbound>=workers&&assigned>=inbound);
      return {sector,workers,assigned,inbound,local:assigned-inbound,stock:sum(lots,q=>q.capacity),...result};
    });
    entries.push({key:p.key,workers:p.workers,district:shard.district,from:choices.from,to:choices.to,
      origin:q.origin,destination:q.destination,home,sectors});
  }
  counts.measured=counts.homes+counts.work;
  return {entries,counts};
}
export async function doorStudy({walk,digest,sectors,sectorDigest,progress=()=>{},limit}){
  const evidence=checked(walk,digest),model=readSectors(sectors,sectorDigest);
  assert.deepEqual(evidence.pin,approved);assert.equal(evidence.phaseDigest,phaseDigest);
  const a=readArtifact(join(import.meta.dirname,'../../rail-map'),approved);
  const local=Map.groupBy(evidence.records,q=>q.district),original=retainedWorld(a),water=hydrography();
  const entries=[],counts={};
  let districts=0;
  for(const [id,rows] of local){
    const r=districtDoors(a.district(id),model.district(id),rows,original,water);
    entries.push(...r.entries);districts++;
    for(const [k,v] of Object.entries(r.counts))counts[k]=(counts[k]??0)+v;
    progress({id,districts,counts,profiles:entries.length});
    if(limit&&districts>=limit)break;
  }
  const workers=sum(entries,q=>q.workers);
  if(!limit)assert.equal(workers,evidence.scope.workers);
  return {mode:limit?'diagnostic':'anonymous-public-door-range',pin:approved,ruralTablePin:evidence.ruralTablePin,
    walkDigest:digest,phaseDigest,sectorDigest,discrepancyM,districts,counts,workers,entries,
    assignments:null,actualTickets:null,formalWrites:0};
}
if(import.meta.main){
  const [walk,digest,sectors,sectorDigest,out,n]=process.argv.slice(2);
  assert(out,'WALK WALK_SHA256 SECTORS SECTORS_SHA256 OUT [limit]');
  const r=await doorStudy({walk,digest,sectors,sectorDigest,limit:n?+n:0,progress:q=>{
    if(q.districts<=3||q.districts%10===0)console.error(new Date().toISOString(),q.id,q.districts,q.profiles,q.counts.measured,q.counts.notMeasured);
  }});
  console.log(put(out,r),r.districts,r.counts,r.workers);
}
