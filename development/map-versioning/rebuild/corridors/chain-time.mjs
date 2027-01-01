// Reprice each assigned gate pair, in both directions, against actual
// island positions, lifts and departures on the new through alignment.
import assert from 'node:assert/strict';
import {compileMetroLine,createRebuildMetro,nextMetroDeparture} from '../../../../site/city2d-rebuild-metro.js';
import {metro2Dwell} from '../../../../site/city2d-corridors.js';
import {buildThrough} from '../through-shape.mjs';
import {precision} from '../station-scan.mjs';
import {rules} from '../through-plan.mjs';

const key=(p,q)=>p+'/'+q;
const sum=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0);
const vehicleKm=l=>(l.lengthM+l.returnLengthM)*3600*l.vehicles.length/l.cycleMs;
const trackM=l=>l.lengthM+(l.returnTrack?l.returnLengthM:0);
const byAccess=new WeakMap();

export function gatePlan(area,raw){
  if(byAccess.has(raw))return byAccess.get(raw);
  const frames=new Map(),byDoor=new Map(),planned=new Set();
  const routes=area.regional.get(raw.id);
  assert(routes?.length&&area.users.get(raw.id)?.length&&!area.transfer.has(raw.id));
  const [a,b]=raw.stations;
  const entries=new Map(routes.filter(r=>r.kind==='rural').map(r=>[r.settlement,r]));
  for(const u of area.users.get(raw.id)){
    const h=area.view.locate(u.id);
    assert(h?.spec.units>0&&!byDoor.has(u.id));
    const rural=entries.get(h.settlementId);
    const [line,x,y,target]=u.slot>=0?area.shard.shopping.routes[u.slot]:
      [rural.line,rural.entryId??a.id,rural.exitId??b.id,rural.targetDoor];
    assert.equal(line,raw.id);assert.equal(target,u.shop);
    const label=key(x,y);
    const plan=frames.get(label)??{x,y,homes:0,units:0,entry:0,exit:0,place:h.settlementId};
    assert.equal(plan.place,h.settlementId);
    plan.homes++;plan.units+=h.spec.units;
    plan.entry=Math.max(plan.entry,u.entry);plan.exit=Math.max(plan.exit,u.exit);
    frames.set(label,plan);byDoor.set(u.id,plan);
  }
  for(const r of routes)planned.add(key(r.entryId??a.id,r.exitId??b.id));
  assert.deepEqual(new Set(frames.keys()),planned,'unassigned gate pair '+raw.id);
  const uses=[...frames.values()];
  for(const u of uses){
    const p=area.places.get(u.place);
    u.passengers=p.passengerTrips*u.units/Math.max(u.units,p.housingUnits);
  }
  const data={raw,uses,byDoor,measures:times(area.pin,raw)};
  byAccess.set(raw,data);
  return data;
}
function times(pin,raw){
  const line=compileMetroLine(raw),metro=createRebuildMetro({pin,lines:[line]}),gates=new Map();
  for(const s of line.stations)for(const e of [s,...s.exits]){
    assert(!gates.has(e.id));
    gates.set(e.id,s);
  }
  function cost(a,b){
    const x=gates.get(a),y=gates.get(b);
    assert(x&&y&&x!==y,'lost platform pair '+a+' '+b);
    const departure=nextMetroDeparture(line,x.id,y.id,0);
    const entry=metro.access(line.id,x.id,a,departure.direction);
    const exit=metro.access(line.id,y.id,b,departure.direction);
    assert(entry&&exit,'invalid two-way station path');
    const time=entry.durationMs+exit.durationMs+line.headwayMs/2+
      (departure.departMs-departure.closeMs)+(departure.alightMs-departure.departMs);
    return {entry,exit,time};
  }
  return {line,gates,cost};
}
export function delay(before,after,x,y,entry=0,exit=0){
  const was=before.cost(x,y),now=after.cost(x,y);
  const a=now.entry.distanceM-was.entry.distanceM,b=now.exit.distanceM-was.exit.distanceM;
  const exceeds=(total,increment)=>increment>1e-6&&total+increment>rules.limitM-.001;
  if(exceeds(entry,a)||exceeds(exit,b))return null;
  return {dt:Math.ceil(now.time-was.time),entry:precision(entry+a),exit:precision(exit+b)};
}
export function evaluateService(area,services,line){
  const next=times(area.pin,line),changes=[];
  let worst=-Infinity,pairs=0;
  for(const {measures,uses} of services){
    for(const [x,p] of measures.gates)for(const [y,q] of measures.gates){
      if(p===q)continue;
      // Even an unassigned direction must retain direct rail service
      // between every existing pair of distinct platforms.
      const {dt}=delay(measures,next,x,y);
      if(dt>rules.maxDelayMs)return {reason:'platform-time'};
      worst=Math.max(worst,dt);pairs++;
    }
    for(const r of uses){
      const out=delay(measures,next,r.x,r.y,r.entry,r.exit);
      const back=delay(measures,next,r.y,r.x,r.exit,r.entry);
      if(!out||!back)return {reason:'walk-limit'};
      changes.push({...r,prior:measures.line.id,passengers:precision(r.passengers),
        maxEntryM:Math.max(out.entry,back.exit),maxExitM:Math.max(out.exit,back.entry),
        outMs:out.dt,backMs:back.dt});
    }
  }
  const units=sum(changes,r=>r.units),homes=sum(changes,r=>r.homes);
  const average=fn=>Math.ceil(sum(changes,r=>(fn(r.outMs)+fn(r.backMs))*r.units)/(2*units));
  const meanLossMs=average(t=>Math.max(0,t)),meanDelayMs=average(t=>t);
  if(meanLossMs>rules.meanDelayMs)return {reason:'mean-loss'};
  const old=services.map(s=>s.measures.line),priorFleet=sum(old,l=>l.vehicles.length),fleet=next.line.vehicles.length;
  const priorKms=sum(old,vehicleKm),km=vehicleKm(next.line),priorM=sum(old,trackM),metres=trackM(next.line);
  return {units,homes,worstMs:worst,meanDelayMs,meanLossMs,pairs,priorFleet,fleet,
    priorTrackM:precision(priorM),trackM:precision(metres),extraTrackM:precision(metres-priorM),
    priorVehicleKmH:precision(priorKms),vehicleKmH:precision(km),extraVehicleKmH:precision(km-priorKms),
    headwayMs:next.line.headwayMs,changes};
}

export function schedule(area,candidate){
  const {groups,shape,levels,members}=candidate;
  const base=buildThrough(groups,shape,levels[0],86400000);
  const sample=compileMetroLine(base),first=sample.stations[0].id,last=sample.stations.at(-1).id;
  const loop=nextMetroDeparture(sample,first,last,0).rideMs+nextMetroDeparture(sample,last,first,0).rideMs+
    2*metro2Dwell/50;
  const services=members.map(l=>gatePlan(area,l));
  const headway=Math.min(...services.map(s=>s.measures.line.headwayMs));
  const fleet=sum(services,s=>s.measures.line.vehicles.length);
  const planned=sum(services,s=>sum(s.uses,r=>r.passengers));
  const maxFleet=fleet+Math.floor(planned/160);
  const start=Math.max(2,Math.ceil(loop/(headway+7100)));
  let reason='fleet-growth';
  for(let count=start;count<=maxFleet;count++){
    const interval=Math.floor(loop/count);
    if(interval<110000)break;
    const line={...base,headwayMs:interval};
    let report;
    try{report=evaluateService(area,services,line)}
    catch(e){if(e.message==='unsafe metro separation'){reason='separation';continue}throw e}
    if(report.reason){
      reason=report.reason;
      if(reason==='walk-limit')break;
      continue;
    }
    if(report.fleet>maxFleet||report.headwayMs>headway+7100)continue;
    return {line,report};
  }
  return {reason};
}
