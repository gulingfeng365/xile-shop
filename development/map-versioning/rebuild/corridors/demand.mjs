// Keep timetable supply, fitted capacity, approved activity projections and
// actual route assignments separate. A seat, workstation or trip estimate
// conveys no evidence of a sale, a vacancy or a person boarding a train.
import assert from 'node:assert/strict';
import {dist,precision} from '../station-scan.mjs';
import {readBlock} from '../../../../site/city2d-rebuild-district.js';
import {isRetailStore} from '../../../../site/city2d-rebuild-services.js';
import {compileMetroLine,nextMetroDeparture} from '../../../../site/city2d-rebuild-metro.js';
import {businessCentres} from '../../../../site/city2d-rebuild-place-centres.js';

const sum=(rows,fn)=>rows.reduce((n,q)=>n+fn(q),0);
const max=(rows,fn)=>rows.reduce((n,q)=>Math.max(n,fn(q)),0);
const base=q=>q.workstations>0||isRetailStore(q);
const shopCap=s=>s.capacity.unit==='visitor-places'?s.capacity.amount:0;
const jobSector=s=>s.type==='office'||s.type==='finance-service'||
  s.type==='media-cultural-service'||s.type==='construction-service';

// Straight-line 500 m context on the same administrative map. Never feed
// this radius to navigation as evidence that a door is reachable on foot.
export function context(area){
  const {shard,pin}=area,markets=new Map(),programmes=[];
  const named=businessCentres(pin).find(q=>q.city===shard.city);
  assert(named);
  const tags=shard.specs.map(base);
  const test=i=>tags[i<0?shard.legacy[-1-i][1]:i];
  for(const p of shard.places)for(const r of p.blocks){
    if(!r[5].some(test)&&!r[6].some(test))continue;
    for(const lot of readBlock(shard,p,r).lots)if(base(lot.spec)){
      if(isRetailStore(lot.spec))markets.set(p.id,1+(markets.get(p.id)??0));
      programmes.push(lot);
    }
  }
  function catchment(station){
    const near=programmes.filter(q=>dist(q.point,station.point)<=500);
    const shops=near.filter(q=>isRetailStore(q.spec)),jobs=near.filter(q=>q.spec.workstations>0);
    const destinations=jobs.toSorted((a,b)=>b.spec.workstations-a.spec.workstations||
      dist(station.point,a.point)-dist(station.point,b.point)||(a.id<b.id?-1:1));
    return {station:station.id,markets:shops.length,customerPlaces:sum(shops,q=>shopCap(q.spec)),
      workBuildings:jobs.length,workstations:sum(jobs,q=>q.spec.workstations),
      officeProgrammeStations:sum(jobs,q=>jobSector(q.spec)?q.spec.workstations:0),
      largestWorkplace:destinations[0]?.id??null,
      centreM:named.district===shard.district?precision(dist(station.point,named.point)):null};
  }
  return {markets,catchment};
}

export function protectedUses(row,via=false){
  const keep=[];
  if(row.connections||via)keep.push('transfer');
  if(!['local','rural'].includes(row.kind))keep.push(row.kind);
  if(row.undersea)keep.push('water');
  if(row.secondary)keep.push('multiple-street-mouths');
  if(row.replacement)keep.push('prior-replacement');
  if(row.homes===null)keep.push('unmeasured-origins');
  return keep;
}
function run(line){
  const [a,b]=line.stations;
  return nextMetroDeparture(line,a.id,b.id,0).rideMs;
}
function depotRows(area,line){
  const yards=area.shard.metro.yards.filter(q=>q.feeds.some(f=>f[0]===line.id));
  let shares=0,reserved=0;
  for(const y of yards)for(const [id,,,count] of y.feeds){
    if(id!==line.id)shares++;
    else reserved+=count;
  }
  assert.equal(reserved,line.vehicles.length);
  return {depots:yards.map(y=>y.id),sharedFeeds:shares};
}
export function assignedDemand(area,raw){
  const {rows,view,places,users,regional}=area;
  const row=rows.get(raw.id),r=regional.get(raw.id)?.find(q=>!q.entryId);
  const entries=users.get(raw.id),origin=places.get(r?.settlement),target=places.get(r?.destination);
  const shops=new Map(),origins=new Set(),stops=raw.stations;
  let units=0,legacy=0,maxDirectM=0,beyond800=0;
  for(const {id,shop,slot} of entries){
    assert(!origins.has(id));origins.add(id);
    const home=view.locate(id);
    assert(home?.spec.kind==='housing'&&home.spec.units>0);
    if(!shops.has(shop))shops.set(shop,view.locate(shop));
    const lot=shops.get(shop);
    assert(isRetailStore(lot?.spec));
    const distance=dist(home.point,lot.point);
    maxDirectM=Math.max(distance,maxDirectM);
    units+=home.spec.units;legacy+=Number(!id.startsWith('xlb-'));
    if(distance>800)beyond800++;
    if(r&&!row.replacement){
      assert.equal(home.settlementId,r.settlement);
      assert.equal(lot.id,r.targetDoor);
      assert.equal(lot.settlementId,r.destination);
      if(slot>=0)assert.deepEqual(area.shard.shopping.routes[slot],[raw.id,...stops.map(q=>q.id),shop]);
    }
  }
  if(!area.transfer.has(raw.id)&&row.homes!==null){
    assert.deepEqual([entries.length,units,legacy],[row.homes,row.units,row.legacyHomes]);
  }
  if(r){
    assert.equal(row.kind,r.kind);
    assert.equal(origin.districtId,raw.district);assert.equal(target.districtId,raw.district);
  }
  return {directHomes:entries.length,directUnits:units,shops:[...shops.keys()].sort(),
    commercialPlaces:sum([...shops.values()],q=>shopCap(q.spec)),
    maxEntryM:max(entries,q=>q.entry),maxExitM:max(entries,q=>q.exit),
    beyond800,maxDirectM:entries.length?precision(maxDirectM):null,
    mouthSpanM:precision(dist(...stops.map(q=>q.point))),origin,target};
}
export function pairEconomics(area,raw,ctx){
  const row=area.rows.get(raw.id),line=compileMetroLine(raw);
  assert.equal(line.stations.length,2);
  const {origin,target,...service}=assignedDemand(area,raw);
  const separation=dist(...raw.stations.map(s=>raw.track[s.trackIndex]));
  assert.deepEqual([row.outboundM,row.returnM,row.rideMs,row.headwayMs,row.fleet],
    [precision(line.lengthM),precision(line.returnLengthM),run(line),line.headwayMs,line.vehicles.length]);
  const {people,estimatedTrips,capacity,fleet}=row;
  const trackM=line.lengthM+(line.returnTrack?line.returnLengthM:0);
  const driveM=line.lengthM+line.returnLengthM;
  const ratio=origin?origin.passengerTrips/origin.population:null;
  const travel=ratio!=null&&people!=null?precision(people*ratio):null;
  const full=ratio!=null&&capacity!=null?precision(capacity*ratio):null;
  const active=origin?{originStores:ctx.markets.get(origin.id)??0,sourceJobs:origin.jobs,
    sourceEmployed:origin.employed,destinationJobs:target.jobs,
    employedScale:precision(people*origin.employed/origin.population)}:{};
  const commute=raw.stations.map(ctx.catchment);
  return {...row,...service,...active,commute,protect:protectedUses(row,area.transfer.has(raw.id)),
    separationM:precision(separation),trackM:precision(trackM),...depotRows(area,line),
    trainKmPerMotionHour:precision(driveM*3600*fleet/line.cycleMs),
    runsPerMotionHour:precision(3600000*fleet/line.cycleMs),cycleMs:line.cycleMs,
    tripScenarios:{projected:travel,quota:estimatedTrips,allBeds:full}};
}
