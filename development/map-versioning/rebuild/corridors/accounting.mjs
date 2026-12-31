// Count the post-composition network *once*. Shared platforms, repeated
// assignments, spare capacity and two ends of a transfer are not extra lines.
import assert from 'node:assert/strict';
import {compileMetroLine} from '../../../../site/city2d-rebuild-metro.js';
import {precision} from '../station-scan.mjs';

export function account(){
  const ids=new Set(),gates=new Set(),stops=new Set(),vehicles=new Set();
  let outboundM=0,trackM=0,vehicleKmH=0,directions=0,two=0,yards=0,districts=0;
  function district(shard){
    districts++;yards+=shard.metro.yards.length;
    const reserved=new Map();
    for(const y of shard.metro.yards)for(const [line,,,count] of y.feeds)
      reserved.set(line,(reserved.get(line)??0)+count);
    for(const raw of shard.metro.lines){
      const l=compileMetroLine(raw);
      assert(!ids.has(l.id)&&l.district===shard.district);
      ids.add(l.id);
      assert.equal(reserved.get(l.id),l.vehicles.length);
      reserved.delete(l.id);
      two+=Number(l.stations.length===2);
      outboundM+=l.lengthM;
      trackM+=l.lengthM+(l.returnTrack?l.returnLengthM:0);
      vehicleKmH+=(l.lengthM+l.returnLengthM)*3600*l.vehicles.length/l.cycleMs;
      for(const v of l.vehicles){assert(!vehicles.has(v.id));vehicles.add(v.id)}
      for(const s of raw.stations){
        stops.add(s.hub??s.id);gates.add(s.hub??s.id);
        for(const e of s.exits??[])gates.add(e.id);
        directions+=s.transfers?.length??0;
      }
    }
    assert.equal(reserved.size,0);
  }
  function totals(){
    assert.equal(districts,296);assert.equal(directions%2,0);
    return {districts,lines:ids.size,two,stations:stops.size,entrances:gates.size,
      interchanges:directions/2,trains:vehicles.size,yards,
      outboundKm:precision(outboundM/1000),trackKm:precision(trackM/1000),vehicleKmH:precision(vehicleKmH)};
  }
  return {district,totals,ids,gates};
}

export function burden(changes){
  const total={homes:0,units:0,weighted:0,loss:0,worstMs:0,hostTrips:0,retimed:0,joined:0,rejected:0};
  for(const {accepted,rejected,runs,consolidation} of changes){
    total.rejected+=rejected.length;
    const measured=new Map(runs.map(q=>[q.line,q]));
    for(const q of accepted){
      total.retimed++;
      const r=measured.get(q.line),dt=(q.headwayMs-q.oldHeadwayMs)/2;
      total.units+=r.units;total.homes+=r.homes;total.weighted+=r.units*dt;total.loss+=r.units*dt;
      total.worstMs=Math.max(total.worstMs,q.waitMs);total.hostTrips+=r.hostTrips;
    }
    if(consolidation){
      total.joined++;
      const {verified,plan}=consolidation;
      total.units+=verified.units;total.homes+=verified.homes;total.hostTrips+=verified.hostTrips;
      total.worstMs=Math.max(total.worstMs,verified.worstMs);
      for(const q of plan.report.changes){
        total.weighted+=q.units*(q.outMs+q.backMs)/2;
        total.loss+=q.units*(Math.max(0,q.outMs)+Math.max(0,q.backMs))/2;
      }
    }
  }
  const {loss,weighted,...coverage}=total;
  return {...coverage,meanMs:Math.ceil(weighted/total.units),meanLossMs:Math.ceil(loss/total.units)};
}
