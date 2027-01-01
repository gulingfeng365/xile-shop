// Existing direct services only. Keep every trajectory, gate, stop and
// timetable leg. For a one-train shuttle vary terminal layover. For a
// circulating fleet choose whole consists, never slow a moving train.
import assert from 'node:assert/strict';
import {compileMetroLine,nextMetroDeparture} from '../../../../site/city2d-rebuild-metro.js';
import {precision} from '../station-scan.mjs';
import {policy} from '../station-policy.mjs';
import {rules} from '../through-plan.mjs';

export const frequencies=Object.freeze({
  modest:Object.freeze({scale:.05,maxWaitMs:rules.meanDelayMs,partial:true}),
  balanced:Object.freeze({scale:.15,maxWaitMs:rules.meanDelayMs,partial:true}),
  wider:Object.freeze({scale:.25,maxWaitMs:policy.maxMeanDelayMs,partial:false})
});

// The additional stress case gives each projected worker one round trip,
// limited by the measured workstations on the far side. These are competing
// planning assumptions. Do not add them and call the result ridership.
export function stress(row){
  const loads=Object.values(row.tripScenarios);
  assert(loads.length===3&&loads.every(v=>Number.isFinite(v)&&v>=0));
  const commutes=2*Math.min(row.employedScale,row.commute[1].workstations);
  assert(Number.isFinite(commutes)&&commutes>=0);
  return Math.max(commutes,...loads);
}
function central(row){
  return row.commute.some(p=>p.centreM!=null&&p.centreM<=500);
}
export function release(row,choice=frequencies.balanced){
  if(row.protect.length||central(row)||row.priority!=='consistent-low'&&
    (choice.partial||row.priority!=='scenario-low'))return null;
  const demand=stress(row),old=row.headwayMs;
  // Evaluate against a phase-independent change, not a fortunate departure.
  // Round the headway gap upward when applying limits.
  const assess=(interval,remaining,period)=>{
    const gap=Math.ceil(period/remaining)-old,wait=Math.ceil(gap/2);
    if(gap<=0||wait>choice.maxWaitMs||gap>Math.min(old,policy.maxDelayMs))return null;
    const fraction=1-(remaining*row.cycleMs)/(period*row.fleet);
    const saved=row.fleet===1?fraction:row.fleet-remaining;
    const budget=policy.maxPassengerMinutes*(choice.partial?saved:Math.max(1,saved));
    const burden=Math.ceil(wait*demand/60)/1000;
    if(!(saved>0)||burden>budget+1e-9)return null;
    return {line:row.line,district:row.district,from:row.fleet,to:remaining,
      oldHeadwayMs:old,requestedMs:interval,headwayMs:Math.floor(period/remaining),
      headwayGapMs:gap,waitMs:wait,demand,passengerMinutes:burden,budgetMinutes:precision(budget),
      releasedKmH:precision(row.trainKmPerMotionHour*fraction)};
  };
  if(row.fleet>1){
    for(let count=1;count<row.fleet;count++){
      const option=assess(Math.floor(row.cycleMs/count),count,row.cycleMs);
      if(option)return option;
    }
    return null;
  }
  const top=Math.floor(Math.min(old*choice.scale,choice.maxWaitMs*2)/5000)*5000;
  for(let extra=top;extra>=5000;extra-=5000){
    const option=assess(old+extra,1,old+extra);
    if(option)return option;
  }
  return null;
}

const run=(l,i)=>nextMetroDeparture(l,l.stations[i].id,l.stations[1-i].id,0);
export function lineWithInterval(line,option){
  assert(line.id===option.line&&line.district===option.district&&line.stations.length===2);
  const next={...line,headwayMs:option.requestedMs};
  const a=compileMetroLine(line),b=compileMetroLine(next);
  assert.equal(a.vehicles.length,option.from);
  assert.equal(b.vehicles.length,option.to);
  assert.equal(a.headwayMs,option.oldHeadwayMs);
  assert.equal(b.headwayMs,option.headwayMs);
  assert.equal(Math.ceil(b.cycleMs/b.vehicles.length)-a.headwayMs,option.headwayGapMs);
  assert.equal(b.lengthM,a.lengthM);assert.equal(b.returnLengthM,a.returnLengthM);
  for(const i of [0,1]){
    const old=run(a,i),fresh=run(b,i);
    assert.equal(fresh.rideMs,old.rideMs);
    assert.equal(fresh.departMs-fresh.closeMs,old.departMs-old.closeMs);
    assert.equal(fresh.alightMs-fresh.arriveMs,old.alightMs-old.arriveMs);
  }
  return next;
}

export function sensitivity(screen,locked=new Set()){
  const variants={};
  for(const [id,choice] of Object.entries(frequencies)){
    const rows=[];
    const stats={services:0,oneTrain:0,fewerTrains:0,vehicles:0,kmH:0,maxWaitMs:0,
      doors:0,units:0,people:0,additionalMinutes:0};
    for(const row of screen.rows){
      if(locked.has(row.line))continue;
      const selected=release(row,choice);
      if(!selected)continue;
      rows.push(selected);stats.services++;
      if(row.fleet===1)stats.oneTrain++;else stats.fewerTrains++;
      stats.maxWaitMs=Math.max(stats.maxWaitMs,selected.waitMs);
      stats.vehicles+=row.fleet-selected.to;stats.kmH+=selected.releasedKmH;
      stats.doors+=row.homes;stats.units+=row.units;stats.people+=row.people;
      stats.additionalMinutes+=selected.passengerMinutes;
    }
    stats.districts=new Set(rows.map(r=>r.district)).size;
    stats.additionalMinutes=precision(stats.additionalMinutes);stats.kmH=precision(stats.kmH);
    variants[id]={choice,stats,rows};
  }
  return variants;
}
