// Count physical stations, not entry shafts, signs, platforms or line records.
// Consume only the pinned public geometry and the independently sealed door
// survey. There is deliberately no fallback to ticket or observed rider data.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {readArtifact,sha} from './artifact.mjs';
import {metre,national} from '../../../site/city2d-grid.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {compileMetroLine,nextMetroDeparture} from '../../../site/city2d-rebuild-metro.js';
import {expectRevision} from '../../../site/city2d-map-contract.js';

export const radiusM=1000;
export const precision=n=>Math.round(n*1000)/1000;
export const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])/metre;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const read=file=>JSON.parse(readFileSync(file));
export const parentPin=read(new URL('./review/evidence/pin.json',import.meta.url));
export function demandIndex(){
  const places=read(new URL('../../../design/world/settlements.json',import.meta.url));
  const cities=new Map();
  for(const city of new Set(places.map(p=>p.cityId))){
    const plan=read(new URL('../../../design/world/cities/'+city+'.json',import.meta.url));
    assert.equal(plan.city.id,city);cities.set(city,plan.city.population);
  }
  assert.equal(cities.size,63);
  assert.equal(places.reduce((s,p)=>s+p.population,0),25000000);
  return new Map(places.map(p=>[p.id,p]));
}
export function physicalNetwork(lines,radius=radiusM){
  assert.ok(national&&metre===24&&Number.isFinite(radius)&&radius>0);
  const groups=new Map(),byId=new Map(),bins=new Map(),siblings=new Map(),adjacent=new Set();
  const key=(a,b)=>a<b?a+'\0'+b:b+'\0'+a;
  const stops=new Set(),doors=new Set();
  for(const line of lines){
    assert(!byId.has(line.id));byId.set(line.id,line);
    const path=[];
    for(const s of line.stations){
      const id=s.hub??s.id,p=line.track[s.trackIndex];
      assert(p?.length===2&&p.every(Number.isFinite)&&!stops.has(s.id)&&!path.includes(id));
      stops.add(s.id);
      if(path.length)adjacent.add(key(path.at(-1),id));
      path.push(id);
      const row=groups.get(id)??{id,name:s.name,district:line.district,points:[],lines:[],exits:[]};
      assert.equal(row.district,line.district);
      row.points.push(p);row.lines.push(line.id);
      // Original city platforms share one street shaft. A second street
      // entrance is a gate on this same station and never another stop.
      for(const exit of [id,...(s.exits??[]).map(e=>e.id)]){
        if(!row.exits.includes(exit)){
          assert(!doors.has(exit));row.exits.push(exit);doors.add(exit);
        }
      }
      groups.set(id,row);
    }
    siblings.set(line.id,path);
  }
  const nearest=new Map(),pairs=new Map(),neighbours=new Map();
  const span=radius*metre;
  for(const s of groups.values())for(const p of s.points){
    const [x,y]=p.map(v=>Math.floor(v/span));
    for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++)
      for(const [t,q] of bins.get(i+','+j)??[]){
        if(s===t)continue;
        const d=dist(p,q);
        if(d>=radius)continue;
        const k=key(s.id,t.id);
        if(pairs.has(k)&&pairs.get(k).distanceM<=d)continue;
        const [a,b]=s.id<t.id?[s,t]:[t,s];
        pairs.set(k,{a:a.id,b:b.id,distanceM:d,adjacent:adjacent.has(k),sharedLine:a.lines.some(l=>b.lines.includes(l)),
          crossDistrict:a.district!==b.district});
        for(const [u,v] of [[a,b],[b,a]]){
          if(!nearest.has(u.id)||nearest.get(u.id).distanceM>d)nearest.set(u.id,{id:v.id,distanceM:d});
          if(!neighbours.has(u.id))neighbours.set(u.id,new Map());
          neighbours.get(u.id).set(v.id,d);
        }
      }
    const k=x+','+y;
    if(!bins.has(k))bins.set(k,[]);
    bins.get(k).push([s,p]);
  }
  // Also examine longer lines with overlapping catchments at BOTH ends.
  // A neighbouring platform with a different destination is not a substitute.
  const parallel=new Map();
  for(const [id,st] of siblings){
    if(st.length!==2)continue;
    const [a,b]=st;
    for(const [u,d] of neighbours.get(a)??[])for(const other of groups.get(u).lines){
      if(id===other||byId.get(id).district!==byId.get(other).district)continue;
      const path=siblings.get(other);
      if(path.length!==2)continue;
      const v=path[0]===u?path[1]:path[0],e=neighbours.get(b)?.get(v);
      if(e==null||!Number.isFinite(d))continue;
      if(!parallel.has(id))parallel.set(id,new Set());
      parallel.get(id).add(other);
    }
  }
  const index=[...pairs.values()].sort((a,b)=>a.distanceM-b.distanceM||cmp(a.a,b.a)||cmp(a.b,b.b));
  return {groups,nearest,siblings,parallel,pairs:index,stats:{radiusM:radius,physicalStations:groups.size,
    publicEntrances:doors.size,platformCalls:stops.size,lines:byId.size,interchanges:[...groups.values()].filter(s=>s.lines.length>1).length,
    multipleExitStations:[...groups.values()].filter(s=>s.exits.length>1).map(s=>s.id).sort(),nearPairs:index.length,
    adjacentNearPairs:index.filter(q=>q.adjacent).length,neighbourStations:nearest.size,
    crossDistrictPairs:index.filter(q=>q.crossDistrict).length}};
}
export function serviceProof(root,dir){
  const service=read(new URL('./review/evidence/services-national.json',import.meta.url));
  expectRevision(service.pin,root.pin);
  const index=new Map(service.districts.map(d=>[d.id,d]));
  return id=>{
    const data=readFileSync(join(dir,id+'.json'));
    assert.equal(sha(data),index.get(id).proofDigest,'door proof drift '+id);
    return JSON.parse(data);
  };
}
export function demandByLine(shard,proof){
  const rural=new Map(shard.metro.regional.filter(r=>r.kind==='rural').map(r=>[r.settlement,r]));
  const users=new Map(shard.metro.lines.map(l=>[l.id,[]])),transfer=new Set();
  for(const p of proof){
    assert.equal(p.district,shard.district);assert(!p.pending.length);
    const r=rural.get(p.place);
    for(const [id,slot,entry,exit] of p.rail){
      const [line,,,shop]=slot>=0?shard.shopping.routes[slot]:[r.line,null,null,r.targetDoor];
      users.get(line).push({id,shop,entry,exit,slot});
    }
    for(const [,,via] of p.transfers)for(const l of via)transfer.add(l);
  }
  for(const row of shard.footways?.transfers??[]){
    for(const id of [row.line,row.lineId,row.metro])if(typeof id==='string')transfer.add(id);
  }
  return {users,transfer};
}
export function classify(line,network,kind,uses,protectedUse,frozen=new Set()){
  const stops=network.siblings.get(line.id),clusters=stops.map(s=>network.groups.get(s));
  const close=stops.some(s=>network.nearest.has(s));
  const a=clusters[0],b=clusters.at(-1);
  const span=dist(line.track[line.stations[0].trackIndex],line.track[line.stations.at(-1).trackIndex]);
  const parallel=[...(network.parallel.get(line.id)??[])].sort();
  const reason=!close?'outside-range':frozen.has(line.id)?'in-progress':
    protectedUse||clusters.some(s=>s.lines.length>1)?'transfer':
    clusters.some(s=>s.exits.length>1)?'multiple-entrances':
    line.undersea?'island':kind==='terminal'?'terminal':kind==='extension'?'extension':
    stops.length!==2||kind==='city'?'multi-stop':
    !['local','rural'].includes(kind)?'unclassified':
    span>=radiusM&&!parallel.length?'distinct-corridor':
    !uses.length?'unverified-demand':null;
  return {line:line.id,district:line.district,name:line.name,kind,stops,
    separationM:precision(span),nearestM:Math.min(...[a,b].map(s=>network.nearest.get(s.id)?.distanceM??Infinity)),
    parallel,homes:uses.length,reason};
}
export const category=(l,reg)=>reg?.kind??(l.id.startsWith('xlu-')?'city':
  l.id.startsWith('xlm-')?'extension':l.id.startsWith('xlt-')?'terminal':'other');
export function networkFrom(art){
  return physicalNetwork(art.manifest.districts.flatMap(r=>art.district(r.id).metro.lines));
}
export function scan(root,proofDir,{frozen=new Set()}={}){
  const art=readArtifact(root,parentPin),proof=serviceProof(art,proofDir),network=networkFrom(art),places=demandIndex();
  const lines=[];
  for(const ref of art.manifest.districts){
    const shard=art.district(ref.id),view=openDistrict(shard),{users,transfer}=demandByLine(shard,proof(ref.id));
    const byLine=new Map(shard.metro.regional.map(r=>[r.line,r]));
    for(const l of shard.metro.lines){
      const r=byLine.get(l.id),uses=users.get(l.id);
      const row=classify(l,network,category(l,r),uses,transfer.has(l.id),frozen);
      if(!row.reason){
        const source=places.get(r.settlement),destination=places.get(r.destination);
        const line=compileMetroLine(l),d=nextMetroDeparture(line,l.stations[0].id,l.stations[1].id,0);
        const homes=uses.map(u=>view.locate(u.id)),units=homes.reduce((n,h)=>n+h.spec.units,0);
        const maximumDirectM=Math.max(...uses.map((u,i)=>dist(homes[i].point,view.locate(u.shop).point)));
        const maxGridM=Math.max(...uses.map((u,i)=>homes[i].point.reduce((n,p,k)=>n+Math.abs(p-view.locate(u.shop).point[k]),0)/metre));
        Object.assign(row,{source:r.settlement,target:r.destination,origin:r.sourceDoor,store:r.targetDoor,
          units,capacity:homes.reduce((n,h)=>n+h.spec.people,0),localPopulation:source.population,
          localTrips:source.passengerTrips,localUnits:source.housingUnits,destinationJobs:destination.jobs,
          uniqueStores:new Set(uses.map(q=>q.shop)).size,vehicles:line.vehicles.length,
          maximumDirectM:precision(maximumDirectM),maxGridM:precision(maxGridM),
          actualLengthM:precision(l.lengthM),headwayMs:line.headwayMs,rideMs:d.rideMs});
      }
      lines.push(row);
    }
  }
  return {pin:art.pin,stats:network.stats,lines,pairs:network.pairs.map(p=>({...p,distanceM:precision(p.distanceM)})),
    stations:[...network.groups.values()].map(({points,...s})=>s)};
}
if(import.meta.main){
  const [root,doors,dest]=process.argv.slice(2),result=scan(root,doors);
  writeFileSync(dest,JSON.stringify(result)+'\n',{flag:'wx'});
  const totals=Object.fromEntries([...Map.groupBy(result.lines,row=>row.reason??'assess')].map(([reason,list])=>[reason,list.length]));
  console.log(JSON.stringify({stats:result.stats,totals}));
}
