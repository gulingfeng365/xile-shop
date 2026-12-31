// Independent pair rebuild: keep four street gates, place one primary
// well at each end and measure a new physically continuous running pair.
// Every candidate has a local identifier only. It is not a service offer.
import assert from 'node:assert/strict';
import {metro2Dwell} from '../../../../site/city2d-corridors.js';
import {compileMetroLine,nextMetroDeparture} from '../../../../site/city2d-rebuild-metro.js';
import {hash} from '../artifact.mjs';
import {precision} from '../station-scan.mjs';
import {rules} from '../through-plan.mjs';
import {alignment,buildThrough,surveyCorridor} from '../through-shape.mjs';
import {sensible} from './chain-shape.mjs';
import {sitePair} from './dual-gate.mjs';
import {pricePair,recommendedRoutes} from './dual-cost.mjs';
import {verifyGates} from './chain-district.mjs';

// Keep a whole operating train and the full scheduled terminal dwell.
// Re-use only the discretionary layover above the minimum cycle.
export function singleTrain(raw){
  const baseline=compileMetroLine(raw);
  assert(baseline.vehicles.length===1);
  assert.equal(raw.stations.length,2);
  const [a,b]=raw.stations.map(s=>s.id);
  const headwayMs=nextMetroDeparture(baseline,a,b,0).rideMs+
    nextMetroDeparture(baseline,b,a,0).rideMs+2*metro2Dwell/50;
  const id='xlr-through-'+hash({mode:'dual',track:raw.track,stations:raw.stations,headwayMs}).slice(0,20);
  const line={...raw,id,headwayMs},check=compileMetroLine(line);
  assert.equal(check.vehicles.length,1);
  assert.equal(check.headwayMs,check.cycleMs);
  return line;
}

export function* geometry(area,template,ctx,links){
  assert(!template.reason);
  const {members,gaps}=template;
  const remain=[...area.lines.values()].filter(l=>!members.includes(l));
  const survey=surveyCorridor(ctx.boundary,ctx.water,area.shard);
  const index=new Map(members.flatMap(l=>l.stations.map(s=>[s.id,s])));
  for(let variant=0;variant<4;variant++){
    const stops=template.stops.map((pair,i)=>variant&(1<<i)?pair.toReversed():pair.slice());
    const groups=stops.map(pair=>pair.map(id=>index.get(id)));
    const decline=reason=>({variant,stops,reason});
    if(!sensible(groups,members)){yield decline('spacing');continue}
    const shape=alignment(groups);
    if(!shape){yield decline('curve');continue}
    // The running pair and primary lift columns use the standard track
    // survey. Each secondary lift and passage is independently reserved
    // below at its actual depth. The first feasible level is preferred.
    const levels=survey(groups.map(g=>[g[0]]),shape,remain);
    if(!levels){yield decline('alignment');continue}
    const attempts=[];
    let found=false;
    for(const z of levels){
      const raw=buildThrough(groups,shape,z,600000);
      if(raw.lengthM<rules.minSpacingM){attempts.push([z,'short']);break}
      const line=singleTrain(raw);
      const result=sitePair(area,{members,gaps,stops,line,rebuilt:true},ctx,links);
      if(result.reason){attempts.push([z,result.reason]);continue}
      found=true;
      yield {...result,variant,attempts};
      break;
    }
    if(!found)yield {...decline('no-level'),attempts};
  }
}

export function serviceBoth(area,screen,geometry,world,ctx,fares,replay=false){
  const {line,members,details}=geometry;
  const costs=[];
  let trial=geometry.trial;
  for(const [j,member] of members.entries()){
    const row=screen.index.get(member.id);
    assert(row.kind==='local'&&!row.protect.length&&row.fleet===1);
    const opposite=members[1-j];
    const other=member.stations.map(s=>{
      const pair=details.stops.find(ids=>ids.includes(s.id));
      const id=pair.find(id=>id!==s.id);
      assert(opposite.stations.some(t=>t.id===id));return id;
    });
    const option={mode:'metro',lines:[opposite.id],entry:other[0],exit:other[1]};
    const value=pricePair(area,trial,line,{row,option},world,ctx.water,fares,replay);
    if(value.reason)return {reason:value.reason,prior:member.id};
    trial=recommendedRoutes(area,trial,member,value.routeByHome);
    costs.push({line:member.id,...value.service});
  }
  assert.deepEqual(verifyGates(area,members,line,trial),details.mapping);
  const homes=costs.reduce((n,c)=>n+c.homes,0),units=costs.reduce((n,c)=>n+c.units,0);
  let track=0,kmh=0;
  for(const [raw,sign] of [[members[0],1],[members[1],1],[line,-1]]){
    const l=compileMetroLine(raw);
    assert.equal(l.vehicles.length,1);
    track+=sign*(l.lengthM+(l.returnTrack?l.returnLengthM:0));
    kmh+=sign*(l.lengthM+l.returnLengthM)*3600/l.cycleMs;
  }
  const pressure=costs.map(q=>q.cost.meanDelayMs);
  const summary={homes,units,vehicles:1,depthM:line.depthM,headwayMs:line.headwayMs,
    railM:precision(line.lengthM+line.returnLengthM),removedM:precision(track),savedKmH:precision(kmh),
    delayMs:Math.ceil(costs.reduce((n,c)=>n+c.cost.meanDelayMs*c.units,0)/units),
    worstMs:Math.max(...costs.map(c=>c.cost.maxDelayMs)),eachMeanMs:Math.max(...pressure),
    oldGateMs:Math.max(...costs.map(c=>c.oldGateMs)),bestGateMs:Math.max(...costs.map(c=>c.bestGateMs)),
    streetMeanMs:Math.max(...costs.map(c=>c.choiceMeanMs)),
    eligible:costs.every(c=>c.individualAndMean),fare:Math.max(...costs.map(c=>c.fare))};
  return {trial,report:{details,costs,summary,digest:hash(trial)}};
}
