// The operating network is compiled AFTER choosing the projects, but the
// new services and interchange stations were reserved BEFORE withdrawals.
// One signed map shard is the only source of lines, gates, yards and trips.
import assert from 'node:assert/strict';
import {metre} from '../../../site/city2d-grid.js';
import {railYardGeometry} from '../../../site/city2d-rebuild-yard.js';
import {openDistrict} from '../../../site/city2d-rebuild-district.js';
import {streetGround} from '../../../site/city2d-rebuild-ground.js';
import {compileMetroLine} from '../../../site/city2d-rebuild-metro.js';
import {joinBranches} from './through-edit.mjs';
import {installCity,cityRow} from './through-city.mjs';
import {surveyCorridor} from './through-shape.mjs';
import {walkBoth} from './regional.mjs';
import {parentPin,dist} from './station-scan.mjs';
import {planRailLinks} from './rail-link.mjs';
import {auditRailTimings} from './rail-link-timing.mjs';
import {planRailYards} from './rail-yard.mjs';

const sum=(list,fn)=>list.reduce((s,a)=>s+fn(a),0);
const length=l=>l.lengthM+l.returnLengthM;
const gates=l=>l.stations.flatMap(s=>[s,...s.exits??[]]);
export function attachTransfers(lines,links){
  const index=new Map();
  for(const l of lines)for(const s of l.stations){
    assert(!index.has(s.id)&&!s.transfers);
    index.set(s.id,{l,s});
  }
  for(const {a,b,viaM,via} of links)for(const [from,to] of [[a,b],[b,a]]){
    const x=index.get(from),y=index.get(to);
    assert(x&&y&&x.l!==y.l&&x.l.district===y.l.district);
    const {l,s}=y;
    (x.s.transfers??=[]).push({lineId:l.id,stationId:s.id,lineName:l.name,stationName:s.name,viaM,shaft:s.shaft,
      ...(via?.length?{via:from===a?via:via.toReversed()}:{})});
  }
}
function extent(district,points,plots,pad=10){
  const x=points.map(q=>q[0]),y=points.map(q=>q[1]);
  const rect=[Math.floor(Math.min(...x)-pad*metre),Math.floor(Math.min(...y)-pad*metre)];
  return {district,bounds:[...rect,Math.ceil(Math.max(...x)+pad*metre)-rect[0],
    Math.ceil(Math.max(...y)+pad*metre)-rect[1]],plots:[...new Set(plots)].sort(),streets:[]};
}
function updates(old,shard,mapping){
  const {district,metro:m}=shard,out=[],lines=new Map(m.lines.map(l=>[l.id,l]));
  function emit(id,before,after,layer='transit'){out.push({kind:'line',id,layer,before,after})}
  function footprint(l){
    const stops=gates(l);
    return extent(district,[...l.track,...l.returnTrack??[],...stops.flatMap(s=>[
      ...s.access,...s.returnAccess??[],...(s.transfers??[]).flatMap(t=>[...t.via??[],t.shaft])
    ])],stops.map(s=>s.plotId),15);
  }
  for(const l of old.metro.lines)if(mapping.has(l.id))emit(l.id,footprint(l),null);
  for(const line of m.lines){
    if(line.id.startsWith('xlr-through-')){
      const city=m.crossTown?.includes(line.id);
      emit(line.id,null,footprint(line),city?'streets':'transit');
    }else{
      const stops=line.stations.filter(s=>s.transfers);
      if(stops.length)emit(line.id+'/junctions',null,
        extent(district,stops.flatMap(s=>[...s.access,...s.returnAccess??[],...s.transfers.flatMap(t=>[...t.via??[],t.shaft])]),stops.map(s=>s.plotId)));
    }
  }
  for(const yard of m.yards){
    const g=railYardGeometry(yard,lines);
    const plots=yard.feeds.map(([id,i])=>lines.get(id).stations[i].plotId);
    emit(yard.id,null,extent(district,[...g.polygons.flat(),...g.tracks.flatMap(q=>q.points)],plots,4),'streets');
  }
  return out;
}
export function applyNetwork(source,priorSummary,plan,ctx,loads){
  const routes=plan.through.filter(q=>q.district===source.district);
  const urban=plan.crossTown.filter(q=>q.district===source.district);
  assert(urban.length<=1);
  const {shard:joined,service,mapping}=joinBranches(source,routes,{...ctx,loads});
  const shard=structuredClone(joined),summary=structuredClone(priorSummary),s=summary.streets;
  const metro=shard.metro;
  for(const spec of urban){
    const {groups,shape}=cityRow(shard,spec);
    const clear=surveyCorridor(ctx.boundary,ctx.water,shard);
    assert(clear(groups,shape,metro.lines)?.includes(spec.depthM),'rejected city alignment '+spec.id);
    const line=installCity(shard,spec),view=openDistrict(shard),ground=streetGround(view);
    for(const g of gates(line)){
      const old=openDistrict(source).locate(g.plotId),now=view.locate(g.plotId);
      assert.deepEqual(now,old,'lost a building or occupied parking '+g.plotId);
      assert(view.at(...g.point).stations.some(a=>a.id===g.id));
      assert(walkBoth(ground,now.point,g.point,520)!=null,'unreachable new entrance '+g.id);
    }
  }
  const {links,stats}=planRailLinks(shard,ctx);
  attachTransfers(metro.lines,links);
  const measured=auditRailTimings(shard,links,parentPin);
  assert.equal(measured.directions,links.length*2);
  for(const spec of urban)assert(metro.lines.find(l=>l.id===spec.id).stations.filter(s=>s.transfers).length>=2);
  const yard=planRailYards(shard,ctx);
  metro.yards=yard.yards;
  const regional=metro.lines.filter(l=>l.id.startsWith('xlr-'));
  const newCity=metro.lines.filter(l=>metro.crossTown?.includes(l.id));
  const through=metro.lines.filter(l=>l.id.startsWith('xlr-through-')&&!metro.crossTown?.includes(l.id));
  const data={
    throughLines:through.length,throughMembers:mapping.size,throughStops:sum(through,l=>l.stations.length),
    crossTownLines:newCity.length,crossTownStops:sum(newCity,l=>l.stations.length),crossTownEntrances:sum(newCity,l=>gates(l).length),
    connectionPairs:stats.links,connectionPassages:stats.corridors,connectionLengthM:stats.metres,
    transferLines:stats.lines,multiTransferLines:stats.multiStationLines,transferPlatforms:stats.stations,
    ...yard.stats
  };
  assert.equal(stats.hubs,s.cityMetroTransfers??0);
  assert.equal(data.yardLines,metro.lines.length);
  assert.equal(data.yardStorage,sum(metro.lines,l=>compileMetroLine(l).vehicles.length));
  assert.equal(data.yardFoundationIntrusions,0);
  assert.equal(data.throughMembers*2,sum(through,l=>gates(l).length));
  assert.equal(s.stationLifts+data.crossTownEntrances,sum(metro.lines,l=>gates(l).length));
  assert.equal(s.regionalLines-mapping.size+routes.length+urban.length,regional.length);
  Object.assign(s,data,{metroLines:metro.lines.length,stationLifts:s.stationLifts+data.crossTownEntrances,
    regionalLines:regional.length,regionalTrackM:sum(regional,length),regionalSingleTracks:regional.filter(l=>!l.returnTrack).length,
    railLengthM:sum(metro.lines,length)});
  return {shard,summary,links,service,stats,counters:data,changes:updates(source,shard,mapping)};
}
