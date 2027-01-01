// Geometry only rejects impossibilities. A route can be accepted only after
// the measured stop approaches and every assigned origin are traversed.
import assert from 'node:assert/strict';
import {routeMetres} from '../../../../site/city2d-map-contract.js';
import {dist} from '../station-scan.mjs';
import {policy} from '../station-policy.mjs';

const reach=(gate,target)=>dist(gate.point,target.point)+gate.accessM<=policy.maxLegM+1e-7;
export function requirements(area,row){
  assert(!row.protect.length);
  const line=area.lines.get(row.line),[entry,exit]=line.stations;
  const shop=area.view.locate(row.shops[0]);
  const homes=area.users.get(row.line).map(u=>{
    assert.equal(u.shop,shop.id);
    const home=area.view.locate(u.id);
    return {id:u.id,point:home.point,units:home.spec.units,settlementId:home.settlementId};
  });
  assert.equal(homes.length,row.homes);
  assert.equal(homes.reduce((n,r)=>n+r.units,0),row.units);
  homes.sort((a,b)=>dist(b.point,shop.point)-dist(a.point,shop.point)||(a.id<b.id?-1:1));
  return {line,row,entry,exit,shop,homes};
}

export function surfaceBounds(demand,sites,radius=policy.maxLegM){
  const {entry,exit,homes,shop}=demand;
  const near=(q,p)=>dist(q.point,p.point)<=radius+1e-7;
  const atEntry=sites.filter(q=>near(q,entry)&&homes.every(h=>near(q,h)));
  const atExit=sites.filter(q=>near(q,exit)&&near(q,shop));
  return {atEntry,atExit};
}

export function railGates(area){
  const gates=[];
  for(const l of area.lines.values())for(const s of l.stations)for(const gate of [s,...s.exits??[]]){
    const accessM=gate.depthM+Math.min(routeMetres(gate.access),gate.returnAccess?routeMetres(gate.returnAccess):Infinity);
    gates.push({point:gate.point,entry:gate.id,station:s.id,line:l.id,accessM});
  }
  return gates;
}

// The two old street mouths remain a public O/D pair in their own right.
// Use only a single pair of substitute entrances serving both that O/D and
// all original homes. No reassignment to another shop or another district.
// Enumerate real reciprocal, in-station connections, at most two changes.
export function nearbyRail(area,demand,gates){
  const {row,entry,exit,homes,shop}=demand;
  const same=gates.filter(g=>g.line!==row.line);
  const starts=same.filter(g=>reach(g,entry)&&homes.every(h=>reach(g,h)));
  const destinations=Map.groupBy(same.filter(g=>reach(g,exit)&&reach(g,shop)),g=>g.line);
  const options=new Map();
  function walk(first,current,station,path){
    const route=area.lines.get(current);
    assert.equal(route.district,row.district);
    for(const target of destinations.get(current)??[]){
      if(station===target.station)continue;
      const key=[first.entry,...path,target.entry].join('/');
      options.set(key,{mode:'metro',entry:first.entry,exit:target.entry,lines:path});
    }
    if(path.length===3)return;
    for(const s of route.stations)if(s.id!==station)for(const t of s.transfers??[]){
      if(t.lineId===row.line||path.includes(t.lineId))continue;
      const peer=area.lines.get(t.lineId)?.stations.find(r=>r.id===t.stationId);
      assert(peer?.transfers?.some(q=>q.lineId===current&&q.stationId===s.id));
      walk(first,t.lineId,t.stationId,[...path,t.lineId]);
    }
  }
  for(const start of starts)walk(start,start.line,start.station,[start.line]);
  return [...options.values()].sort((a,b)=>a.lines.length-b.lines.length);
}

export function possiblyWalk(demand){
  return dist(demand.entry.point,demand.exit.point)<=policy.maxLegM&&
    demand.homes.every(h=>dist(h.point,demand.shop.point)<=policy.maxLegM);
}
