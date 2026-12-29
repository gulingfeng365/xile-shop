// Offline repairs for authenticated regional vehicle groups. The road search
// is a hint: the existing operator, signed grounds and continuous time proof
// all have to admit the replacement before it can be used.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {streetRow} from '../../../../site/city2d-grid.js';
import {physicalStopPose} from '../../../../site/city2d-physical-bus.js';
import {busDwellMs} from '../../../../site/city2d-rebuild-link-bus.js';
import {compactBusRows,busObstruction} from './bus.mjs';
import {dispatchRegionalGroup,auditBusMotion} from './bus-survey.mjs';
import {busDiversions,corridorGrounds} from './bus-corridor.mjs';
import {planTramClock,certifyTramClock} from './bus-tram-clock.mjs';
import {crossingWindows} from './bus-tram-window.mjs';

const digest=q=>createHash('sha256').update(JSON.stringify(q)).digest('hex');
const eps=1e-5;
const close=(x,y)=>Math.abs(x-y)<eps;
const label=(a,b)=>a+'\n'+b;
const sameStop=(s,t)=>s.name===t.name&&close(s.x,t.axisPoint[0])&&close(s.y,t.axisPoint[1])&&
  close(s.footX,t.foot[0])&&close(s.footY,t.foot[1])&&close(s.doorX,t.anchor[0])&&close(s.doorY,t.anchor[1]);

function services(spec,g){
  const all=spec.runs??[spec],span=g.shortTurn;
  if(!span)return all;
  assert.equal(span.total,all.length);return all.slice(span.first,span.end);
}
function replayData(spec,g,original){
  assert.equal(g.key,spec.key);assert.equal(g.vehicleId,spec.key+':vehicle');
  const used=services(spec,g),index=new Map(g.calls.map((c,i)=>[label(c.service,g.stations[c.from].name),i]));
  assert.equal(index.size,2*used.length);
  const records=new Map();
  for(const source of used){
    const stations=source.stops.map(s=>physicalStopPose(original,s));
    const legs=stations.map((s,i)=>{
      const slot=index.get(label(source.key,s.name)),q=g.calls[slot];
      assert.ok(sameStop(s,g.stations[q.from])&&sameStop(stations[1-i],g.stations[q.to]),'curb mismatch '+source.key);
      const poses=q.rows.map(([travel,x,y,angle,length])=>({travel,x,y,angle,length}));
      return {slot,poses,travel:q.travel,length:q.length};
    });
    const cycleMs=2*busDwellMs+legs[0].travel+legs[1].travel;
    records.set(source.key,{key:source.key,name:source.name,color:source.color,stations,legs,cycleMs});
  }
  const subset=g.shortTurn?{...spec,runs:used}:spec;
  const probe=dispatchRegionalGroup(subset,original,records);
  assert.ok(!probe.unavailable&&probe.work,'operator rejected '+g.key);
  return {probe,records,used};
}

function safeWindows(leg,track,fleet){
  return crossingWindows(leg.rows,track,{fleet}).events.every(event=>event.windows.length);
}
function exactEnds(old,leg){
  const at=(a,i)=>a.poses.at(i);
  return [0,-1].every(i=>close(at(old,i).x,at(leg,i).x)&&close(at(old,i).y,at(leg,i).y)&&
    close(Math.cos(at(old,i).angle),Math.cos(at(leg,i).angle))&&close(Math.sin(at(old,i).angle),Math.sin(at(leg,i).angle)));
}

function divert(data,route,source,k,track,{road,grounds,limit,level}){
  const row=streetRow(track.top+96),left=track.left/840;
  const stats={edges:0,trials:0,operator:0,lane:0,phase:0};
  const prior=route.legs[k];
  // Enter the tramway on an uninterrupted perpendicular street, favouring
  // the physical gaps between stop positions over the three-block repeat.
  function safe(i,j,incoming,outgoing){
    if(j!==row||i<left||i>=left+72)return true;
    if(incoming===outgoing&&incoming%2){
      const ix=(i-left)%3;
      return ix===2||level>0&&ix===(incoming===1?1:0)||level>1;
    }
    if(level<2)return false;
    // Avoid driving against the tram in the median. The existing road and
    // signal planners still have final say on a parallel eastbound bend.
    return level>2||incoming!==2&&outgoing!==2;
  }
  const candidates=road.turns(route,k,safe,limit);
  const backs=[road.originalTurns(route,source,1-k),source.turns[1-k]];
  const seen=new Set();
  for(const option of candidates){
    const next=option.turns;
    if(data.tried.has(JSON.stringify(next)))continue;
    data.tried.add(JSON.stringify(next));stats.edges++;
    let measured;
    for(const opposite of backs){
      const pair=k?[opposite,next]:[next,opposite];
      const stamp=JSON.stringify(pair);
      if(seen.has(stamp))continue;
      seen.add(stamp);stats.trials++;
      const result=road.measure(data.work,source,pair);
      if(result&&exactEnds(prior,result.legs[k])){measured=result.legs[k];break}
      stats.operator++;
    }
    if(!measured)continue;
    const rows=compactBusRows(measured.poses);
    if(busObstruction(rows,grounds)){stats.lane++;continue}
    if(!safeWindows({rows},track)){stats.phase++;continue}
    return {stats,rows,travel:measured.travel,length:measured.length,turns:next};
  }
  return {stats};
}
export function attestUrbanClock(spec,g,original){
  const {probe}=replayData(spec,g,original);
  return auditBusMotion(g,probe.dispatcher,original);
}

export async function planTramDiversion(spec,base,track,options,{maxLevel=2,limit=6,trace}={}){
  const {original,groundAt}=options;
  assert.ok(base.city===track.id&&base.key===spec.key&&!base.fleet&&!base.vehicles&&base.vehicleId===base.key+':vehicle');
  const calls=base.calls.slice(),replacements=[],omitted=[];
  const missed=calls.map(c=>!safeWindows(c,track));
  if(missed.some(Boolean)){
    const {probe,records,used}=replayData(spec,base,original);
    const grounds=await corridorGrounds(spec,groundAt);
    assert.ok(grounds?.length,'unresolved district '+spec.key);
    const road=busDiversions(spec,grounds,original);
    for(const source of used){
      const old=records.get(source.key);
      for(const [k,p] of old.legs.entries()){
        const i=p.slot;
        if(!missed[i])continue;
        const ctx={tried:new Set(),work:probe.work};
        let q;
        if(source.corridor&&source.surveyedEnvelope)for(let level=0;level<=maxLevel;level++){
          q=divert(ctx,old,source,k,track,{road,grounds,limit,level});
          trace?.({service:source.key,k,level,...q.stats,found:!!q.rows});
          if(q.rows)break;
        }
        if(!q?.rows){omitted.push({i,service:source.key,k,attempted:ctx.tried.size});continue}
        const {rows,length,travel,turns}=q;
        replacements.push({i,service:source.key,k,turns,beforeM:calls[i].length/24,afterM:length/24,
          beforeMs:calls[i].travel,measuredMs:travel});
        calls[i]={...calls[i],rows,length,travel};
      }
    }
  }
  if(omitted.length)return {reason:'unresolved-road',omitted,replacements,calls};
  return sealTramDiversion(spec,base,track,original,calls,replacements);
}

export function sealTramDiversion(spec,base,track,original,calls,replacements){
  const schedule=planTramClock({...base,calls},track,{minimums:base.calls.map(c=>c.travel)});
  if(!schedule.calls)return {reason:schedule.reason,blocked:schedule.blocked,replacements,calls};
  const {dispatchTag,retiming,...payload}=base;
  assert.ok(schedule.period>=base.period-eps&&schedule.calls.every((c,i)=>c.offset+eps>=base.calls[i].offset));
  const next={...payload,period:schedule.period,calls:schedule.calls};
  const tag=digest(next).slice(0,16);
  const g=base.shortTurn?{...next,dispatchTag:'d'+tag}:
    {...next,retiming:{tag:'r'+tag,formerMs:retiming?.formerMs??base.period,periodMs:next.period}};
  const checked=certifyTramClock(g,track);
  if(!checked.ok)return {reason:'inconclusive',checked,replacements,calls};
  attestUrbanClock(spec,g,original);
  return {group:g,checked,replacements,changes:schedule.changes};
}
