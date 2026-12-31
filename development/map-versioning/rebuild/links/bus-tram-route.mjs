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

// Track centres recur every 1.5 blocks, so the two departure directions
// meet the same junction geometry every third block. If a west-facing curb
// has only one block to reach the median, it may be safer to travel briefly
// in the eastbound lane and cross at another junction. This is a search
// hint only. A valid signal window and the surveyed physical turn are
// required for each individual application.
export function preferredCrossing(column,incoming,outgoing){
  const ix=column%3;
  if(incoming===2||outgoing===2)return false;
  if(incoming===outgoing)return incoming===0||ix===2;
  if(incoming===1&&outgoing===0)return ix!==0;
  if(incoming===0&&outgoing===3)return ix!==1;
  return incoming===3&&outgoing===0||incoming===0&&outgoing===1;
}
function junctionChoices(road,route,k,track,level,limit){
  const row=streetRow(track.top+96),left=track.left/840;
  function safe(i,j,incoming,outgoing){
    if(j!==row||i<left||i>=left+72)return true;
    if(level===3)return preferredCrossing(i-left,incoming,outgoing);
    if(incoming===outgoing&&incoming%2){
      const ix=(i-left)%3;
      return ix===2||level>0&&ix===(incoming===1?1:0)||level>1;
    }
    return level>=2&&incoming!==2&&outgoing!==2;
  }
  return road.turns(route,k,safe,limit);
}
function divert(data,route,source,k,track,{road,grounds,limit,level}){
  const stats={edges:0,trials:0,operator:0,lane:0,phase:0};
  const prior=route.legs[k];
  const candidates=junctionChoices(road,route,k,track,level,limit);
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

export async function planTramDiversion(spec,base,track,options,{maxLevel=2,limit=6,trace,retry}={}){
  const {original,groundAt}=options;
  assert.ok(base.city===track.id&&base.key===spec.key&&!base.fleet&&!base.vehicles&&base.vehicleId===base.key+':vehicle');
  const calls=base.calls.slice(),replacements=[],omitted=[];
  let missed;
  if(retry){
    // Reuse every already surveyed leg. Do not spend another pass on a
    // confirmed crossing or remeasure a junction sequence already rejected.
    const {record,draft}=retry;
    assert.ok(record.reason==='unresolved-road'&&record.omitted.length>0&&maxLevel===3);
    const slots=new Set(record.omitted.map(q=>q.i));
    assert.equal(slots.size,record.omitted.length);
    missed=calls.map((_,i)=>slots.has(i));
    assert.equal(missed.filter(Boolean).length,slots.size);
    for(const q of record.replacements){
      assert.ok(!slots.has(q.i)&&q.service===calls[q.i].service);
      const {rows,travel,length}=draft.calls[q.i];
      calls[q.i]={...calls[q.i],rows,travel,length};
      replacements.push(q);
    }
  }else missed=calls.map(c=>!safeWindows(c,track));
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
        if(retry){
          const prior=retry.record.omitted.find(x=>x.i===i);
          assert.ok(prior.k===k&&prior.service===source.key);
          for(const t of retry.record.trace){
            if(t.k!==k||t.service!==source.key)continue;
            assert.ok(t.level>=0&&t.level<3&&!t.found);
            for(const v of junctionChoices(road,old,k,track,t.level,retry.record.limit??6))
              ctx.tried.add(JSON.stringify(v.turns));
          }
          assert.equal(ctx.tried.size,prior.attempted);
        }
        if(source.corridor&&source.surveyedEnvelope)for(let level=retry?3:0;level<=maxLevel;level++){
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

// Independent admission starts with the pinned old trajectory. Apply only
// the listed junction orders through the original operator. The proposed
// rows are comparison data and cannot supply a new road or stop.
export async function validateTramDiversion({spec,base,proposed,record,track,original,groundAt}){
  assert.equal(record.status,'candidate');assert.equal(base.key,record.key);
  assert.equal(record.previousMs,base.period);assert.equal(record.nextMs,proposed.period);
  assert.equal(track.id,base.city);assert.equal(record.city,base.city);
  assert.deepEqual(proposed.stations,base.stations);
  const calls=base.calls.slice(),replaced=new Map();
  for(const q of record.replacements){
    assert.ok(Number.isSafeInteger(q.i)&&calls[q.i]?.service===q.service&&!replaced.has(q.i));
    assert.ok(q.k===0||q.k===1);
    assert.ok(Array.isArray(q.turns)&&q.turns.length<=10&&q.turns.every(t=>Array.isArray(t)&&t.length>=4&&
      t.length<=5&&t.slice(0,2).every(Number.isSafeInteger)&&t.slice(2,4).every(d=>
        Array.isArray(d)&&d.length===2&&d.every(Number.isInteger)&&Math.abs(d[0])+Math.abs(d[1])===1)&&
      (t.length===4||Number.isSafeInteger(t[4])&&t[4]>=75&&t[4]<=180)));
    replaced.set(q.i,q);
  }
  if(replaced.size){
    const {probe,records,used}=replayData(spec,base,original);
    const grounds=await corridorGrounds(spec,groundAt);assert.ok(grounds?.length);
    const road=busDiversions(spec,grounds,original);
    for(const source of used){
      const route=records.get(source.key);
      const orders=route.legs.map(p=>replaced.get(p.slot));
      if(!orders.some(Boolean))continue;
      assert.ok(source.corridor&&source.surveyedEnvelope);
      const proposedTurns=orders.map((q,k)=>q?[q.turns]:[road.originalTurns(route,source,k),source.turns[k]]);
      let measured;
      for(const a of proposedTurns[0])for(const b of proposedTurns[1])
        measured??=road.measure(probe.work,source,[a,b]);
      assert.ok(measured,'unapproved lane '+source.key);
      for(const [k,order] of orders.entries()){
        if(!order)continue;
        const p=route.legs[k],before=calls[p.slot],leg=measured.legs[k];
        assert.equal(order.k,k);
        assert.ok(exactEnds(p,leg)&&order.beforeM===before.length/24&&order.beforeMs===before.travel&&
          order.afterM===leg.length/24&&order.measuredMs===leg.travel);
        const rows=compactBusRows(leg.poses);
        assert.equal(busObstruction(rows,grounds),null);
        calls[p.slot]={...before,rows,travel:leg.travel,length:leg.length};
        replaced.delete(p.slot);
      }
    }
    assert.equal(replaced.size,0);
  }
  const admission=sealTramDiversion(spec,base,track,original,calls,record.replacements);
  assert.ok(admission.group,'invalid clock '+record.id);
  assert.deepEqual(admission.group,proposed);
  assert.deepEqual(admission.checked,record.checked);assert.deepEqual(admission.changes,record.changes);
  return admission.checked;
}
