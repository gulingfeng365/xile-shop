// Use the *passenger's* offered options, not graph reachability between
// vehicle sections. Every scored leg must have a reverse offered at the
// same two physical signs. Dwell and in-vehicle time include all stops.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {approved} from '../evidence.mjs';
import {ruralDirectory,ruralSiteId} from './reader.mjs';
import {ruralReplacements} from './replacement.mjs';
import {pairKey} from './weekly.mjs';

export async function passengerAPI(root=process.env.CORRIDOR_LINK_ROOT??resolve(import.meta.dirname,'../../../../..')){
  return import(pathToFileURL(join(root,'site/city2d-rebuild-link-bus.js')).href);
}
export function anchors(source,active){
  const points=new Map();
  for(const row of source.rows){
    if(!active.has(row.line))continue;
    assert(!row.protect.length&&row.pairs.length===1);
    for(const [i,stop] of row.stops.entries()){
      const [pair]=row.pairs,settlement=i?pair.to:pair.from;
      assert.equal(stop.id,i?pair.exit:pair.entry);assert(!points.has(stop.id));
      points.set(stop.id,{id:stop.id,settlement,district:row.district,line:row.line,point:stop.point});
    }
  }
  assert.equal(points.size,active.size*2);
  return points;
}

// Motion timings from the real opening and cut-off of each slot. Integer
// and fractional headways are both replayed through the dispatcher.
export function tripBounds(busCall,leg,origin,destination){
  const h=leg.period/leg.vehicles.length;
  let fastestMs=Infinity,worstMs=0;
  const fixed=origin.walkMs+destination.doorMs+destination.walkMs;
  for(const [slot,id] of leg.vehicles.entries()){
    const run=busCall(leg,Math.ceil(leg.period*2+slot*h+leg.offset));
    assert.equal(run.vehicleId,id);
    const last=busCall(leg,run.boardUntilMs);
    const next=busCall(leg,run.boardUntilMs+1);
    assert.equal(run.runId,last.runId);assert.notEqual(run.runId,next.runId);
    assert(run.openMs<=run.boardUntilMs&&run.departMs<run.arriveMs&&run.alightMs+destination.doorMs<=run.clearMs);
    fastestMs=Math.min(fastestMs,run.alightMs-run.boardUntilMs+fixed);
    worstMs=Math.max(worstMs,next.alightMs-run.boardUntilMs-1+fixed);
  }
  return {fastestMs,worstMs};
}
export function passengerPairs(api,g,points,sections){
  const {key,period,vehicles,dispatchTag,district}=g;
  const stops=new Map(),direct=new Map();
  for(const r of ruralReplacements(g)){
    for(const [i,stop] of r.stops.entries()){
      const p=points.get(stop.anchorId);
      assert(p&&p.district===district&&r.lineId===p.line);
      assert.deepEqual(p.point,stop.anchor);
      stops.set(stop.siteId,{...stop,...p});
      direct.set(r.legs[i].service,r.legs[i]);
    }
  }
  assert.equal(stops.size,g.stations.length);
  const byStation=new Map();
  for(const c of g.calls){
    assert(!sections.has(c.service));
    sections.set(c.service,{key,period,vehicles:vehicles.length,dispatchTag,district,
      id:c.service,from:g.stations[c.from].siteId,to:g.stations[c.to].siteId,
      offset:c.offset,m:c.length/24,travel:c.travel,direct:direct.has(c.service)});
  }
  const rides=[];
  for(const {siteId} of g.stations)for(const option of api.busOptions(g,siteId)){
    const leg=api.busLeg(g,option);
    assert(leg?.dispatchTag===dispatchTag&&leg.source==='rural');
    const origin=stops.get(leg.origin.siteId),destination=stops.get(leg.destination.siteId);
    const {from,to,service,offset,travelMs,capacity}=leg;
    assert.equal(from,origin.name);assert.equal(to,destination.name);
    const segments=leg.sections.map(s=>s.service);
    assert.equal(segments.length,option.stops);assert.equal(segments[0],service);
    let previous=origin.siteId;
    for(const id of segments){
      const part=sections.get(id);
      assert(part?.key===key&&part.from===previous);previous=part.to;
    }
    assert.equal(previous,destination.siteId);
    const times=tripBounds(api.busCall,leg,origin,destination);
    const isDirect=origin.line===destination.line;
    if(isDirect){
      assert.equal(segments.length,1);
      assert.equal(times.worstMs,direct.get(service).worstMs);
    }
    const curb=({platform,door})=>({platform,door});
    const timetable={service,mode:'bus',offset,travelMs,dispatchTag,period,
      fleet:leg.fleet,vehicles,vehicleId:g.vehicleId,origin:curb(leg.origin),destination:curb(leg.destination)};
    assert.deepEqual(api.busCall(timetable,period),api.busCall(leg,period));
    const value={key,district,dispatchTag,origin,destination,service,segments,timetable,
      capacity,headwayMs:period/vehicles.length,isDirect,...times};
    rides.push(value);
    const k=origin.siteId+'>'+destination.siteId;
    const v=byStation.get(k)??[];v.push(value);byStation.set(k,v);
  }
  const pairs=[];
  let missingReverse=0,sameSettlement=0;
  for(const v of rides){
    const {origin:a,destination:b}=v;
    if(a.settlement===b.settlement){sameSettlement++;continue}
    const reverse=byStation.get(b.siteId+'>'+a.siteId)??[];
    if(!reverse.length){missingReverse++;continue}
    if(a.settlement>b.settlement)continue;
    for(const back of reverse)pairs.push({key:pairKey(a.settlement,b.settlement),district,legs:[v,back]});
  }
  return {pairs,missingReverse,sameSettlement,options:rides.length};
}
export async function workNetwork({root,source,scan,study,active,api}){
  api??=await passengerAPI();
  const table=ruralDirectory({pin:approved,view:{pin:approved},ruralTablePin:scan.ruralTablePin,
    read:k=>readFileSync(join(root,k))});
  const points=anchors(source,active),sections=new Map(),pairs=[];
  const info={groups:0,direct:0,options:0,sameSettlement:0,missingReverse:0};
  for(const f of study.fleet){
    const g=await table.group(ruralSiteId(f.key,0));
    assert(g?.dispatchTag===f.dispatchTag&&g.district===f.district&&g.period/g.vehicles.length===f.headwayMs);
    const batch=passengerPairs(api,g,points,sections);
    info.groups++;
    for(const k of ['options','sameSettlement','missingReverse'])info[k]+=batch[k];
    pairs.push(...batch.pairs);
  }
  info.direct=pairs.filter(q=>q.legs[0].isDirect).length;
  assert.equal(info.direct,active.size);
  info.paired=pairs.length;info.sections=sections.size;
  const index=Map.groupBy(pairs,r=>r.key);
  info.ambiguous=[...index.values()].filter(q=>q.length>1).length;
  return {points,sections,index,info};
}
