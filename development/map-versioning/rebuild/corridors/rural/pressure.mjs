// Exact immutable 30-minute survey as the starting point. There is no
// passenger database. Test 50% of each settlement projection in one motion
// hour, 60% in the busy direction. Preserve every service that already has
// seats. Only an entire crowded duty can change its vehicle or headway.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {load} from '../../artifact.mjs';
import {ruralBerth,ruralModel} from '../../../../../site/city2d-rebuild-rural-stop.js';
import {approved,checked} from '../evidence.mjs';
import {dispatch,sizing} from './schedule.mjs';
import {validRuralGroup,ruralDirectory,ruralSiteId} from './reader.mjs';
import {ruralReplacements} from './replacement.mjs';
import {intersectionPlan,reserveOwners,pathLimits} from './conflicts.mjs';
import {domains} from './verify.mjs';
import {dwellMs,trace} from './trace.mjs';
import {reviewedData,seal} from './build.mjs';
import {estimates} from './economy.mjs';

const sum=(rows,f)=>rows.reduce((n,r)=>n+f(r),0);
const compare=(a,b)=>a<b?-1:a>b?1:0;
const byLine=rows=>new Map(rows.map(v=>[v.line,v]));
const hour=3_600_000,tick=1000;
const models=['v-taxibus','v-port'];
export const pressureCase=Object.freeze({share:.5,busiest:.6,usable:1,tick,minutes:30,
  basis:'projected-peak-not-sales',scope:'fixed-duty-and-path'});

function arcIndex(round,links){
  const arcs=new Map();
  function connect(ids,q,fleet){
    for(let i=0;i<2;i++){
      const key=ids[i]+'>'+ids[1-i];
      assert(!arcs.has(key));
      arcs.set(key,{...q.legs[i],fleet});
    }
  }
  for(const q of round.rows)if(q.legs)connect(q.stops.map(s=>s.anchorId),q,q.fleet);
  for(const q of links.rows)if(q.legs)connect(q.anchors,q,'v-port');
  return arcs;
}

// For fixed stops and speed limits the fastest cycle is the sum of the
// measured minimum leg times and all mandatory dwells. Any smaller fleet
// necessarily exceeds the peak headway or a physical time bound.
export function requirements(requests,rawPeriod,baseHeadway,wide,whole=false){
  assert(rawPeriod>0&&requests>0&&baseHeadway<=30*60_000);
  return models.filter(f=>wide||f==='v-taxibus').map(fleet=>{
    const m=ruralModel(fleet);
    // The smallest number of complete calls in any rolling hour is
    // floor(3600000 / headway), including when the hour starts one ms
    // after a call. Requiring that integer supply removes fractional buses.
    const bound=whole?hour/Math.ceil(requests/m.seats):m.seats*hour/requests;
    const limit=Math.min(baseHeadway,Math.floor(bound/tick)*tick);
    assert(limit>dwellMs+100);
    return {fleet,limit,price:m.price,count:Math.ceil(rawPeriod/limit)};
  }).sort((a,b)=>a.count-b.count||a.price-b.price);
}
export function inspectDuty(group,rows,arcs,access,whole=false){
  const baseHeadway=group.period/group.vehicles.length;
  const reference=ruralReplacements(group);
  const load=reference.map(({lineId})=>{
    const row=rows.get(lineId),peak=row.tripScenarios.projected*pressureCase.share*pressureCase.busiest;
    return {line:lineId,peak,walk:[0,1].map(i=>Math.max(...access.get(lineId).samples.map(q=>q[i])))};
  });
  const requests=Math.max(...load.map(r=>r.peak));
  const available=ruralModel(group.fleet).seats*(whole?Math.floor(hour/baseHeadway):hour/baseHeadway);
  const over=load.filter(q=>q.peak>available).map(q=>q.line);
  if(!over.length)return {group,baseHeadway,over,lower:group.vehicles.length,...pathLimits(group)};
  const bare=group.calls.map(c=>{
    const from=group.stations[c.from],to=group.stations[c.to];
    const raw=arcs.get(from.anchorId+'>'+to.anchorId);
    assert(raw&&raw.length===c.length);
    const leg=trace(from,to,raw.turns);
    assert(leg.travel===raw.travel&&c.travel>=raw.travel&&leg.rows.length===c.rows.length);
    for(const [n,row] of leg.rows.entries())for(let k=1;k<5;k++)assert.equal(row[k],c.rows[n][k]);
    return {...leg,wide:raw.fleet==='v-port'};
  });
  const rawPeriod=sum(bare,q=>q.travel+dwellMs),wide=bare.every(q=>q.wide);
  const options=requirements(requests,rawPeriod,baseHeadway,wide,whole);
  return {group,baseHeadway,over,whole,load:byLine(load),bare,requests,rawPeriod,options,
    lower:options[0].count,...pathLimits(group)};
}
function adjusted(duty,model,count,headway,pivot){
  const {group:g,bare,rawPeriod}=duty,{fleet}=model;
  const period=count*headway,spare=period-rawPeriod;
  assert(headway<=model.limit&&spare>=0);
  const stations=g.stations.map(s=>{
    const berth=ruralBerth(fleet,s.dir,s.street);
    assert(berth);
    assert.deepEqual(berth.axisPoint,s.axisPoint);
    return {...s,...berth};
  });
  const baseDrive=rawPeriod-bare.length*dwellMs;
  let old=0,added=0,elapsed=0;
  const calls=g.calls.map((c,i)=>{
    const raw=bare[i],offset=elapsed;
    old+=raw.travel;
    const allocation=pivot<0?Math.round(spare*old/baseDrive):i>=pivot?spare:0;
    const travel=raw.travel+allocation-added;
    const rows=raw.rows.map(([t,...p])=>[t*travel/raw.travel,...p]);
    rows.at(-1)[0]=travel;
    elapsed+=travel+dwellMs;added=allocation;
    return {...c,rows,travel,offset};
  });
  assert.equal(elapsed,period);
  const vehicles=Array.from({length:count},(_,i)=>fleet===g.fleet&&g.vehicles[i]||
    'rural-'+g.key+'-'+fleet+'-'+(i+1));
  const draft={key:g.key,city:g.city,district:g.district,stations,calls,fleet,
    vehicleId:vehicles[0],vehicles,period};
  assert(validRuralGroup(draft));
  return draft;
}
function allowed(duty,draft){
  for(const r of ruralReplacements(draft)){
    const q=duty.load.get(r.lineId);
    const seats=duty.whole?r.cost.seats*Math.floor(hour/r.headwayMs):r.cost.seatsPerDirectionPerMotionHour;
    if(q.peak>seats||
      r.legs.some((l,i)=>l.worstMs+q.walk[i]>hour))return false;
  }
  return true;
}

// Keep an old vehicle's elapsed cycle whenever possible. Retiming only
// spends available slack. Secondary objectives are catalogue valuation,
// unchanged movements and unchanged phases, in that order.
function *candidates(duty){
  const {options,group:g,lower,rawPeriod}=duty;
  const order=options.slice().sort((a,b)=>a.price-b.price);
  const max=Math.max(...order.map(q=>q.count))+1;
  for(let count=lower;count<=max;count++)for(const model of order){
    if(count<model.count)continue;
    const first=Math.ceil(rawPeriod/count/tick)*tick;
    const minutes=Math.ceil(first/60_000)*60_000;
    const original=Math.ceil(g.period/count/tick)*tick;
    for(const headway of new Set([original,minutes,first,model.limit])){
      if(headway>model.limit||headway<first)continue;
      for(const pivot of [-1,...g.calls.map((_,i)=>i)]){
        const draft=adjusted(duty,model,count,headway,pivot);
        if(allowed(duty,draft))yield draft;
      }
    }
  }
}
async function choose(duty,manager){
  const reason=new Set();
  for(const draft of candidates(duty)){
    const preferred=duty.group.phaseMs;
    let found=preferred<draft.period/draft.vehicles.length?manager.find(draft,[preferred]):{reason:'shared-road-time'};
    if(found.reason==='shared-road-time')found=manager.find(draft);
    if(!found.reason)return {group:await dispatch(draft,found.phaseMs)};
    reason.add(found.reason);
  }
  return {reason:reason.size?[...reason].join('+'):'over-one-hour'};
}
export async function relieve(input,base,digest,progress=()=>{},{whole=false}={}){
  const {source,history,round,links,access}=reviewedData(input);
  const scan=checked(join(base,'survey.json'),digest),{ruralTablePin:pin}=scan;
  assert.deepEqual(pin.pin,approved);assert.equal(scan.minutes,30);
  const manifest=load(join(base,pin.key),pin),before=load(join(base,'study.json'),scan.study);
  assert.equal(before.overHour.length,0,'hold every over-hour line and rebuild the 30-minute case first');
  assert(!before.pressure,'use a 30-minute pre-pressure survey');
  const retained=new Map(before.retained.map(q=>[q.line,q.reason]));
  const reader=ruralDirectory({pin:approved,view:{pin:approved},read:k=>readFileSync(join(base,k)),ruralTablePin:pin});
  const rows=byLine(source.rows),arcs=arcIndex(round,links),walk=byLine(access.rows);
  const duties=[];
  for(const ref of manifest.routes){
    const group=await reader.group(ruralSiteId(ref.group,0));
    const d=inspectDuty(group,rows,arcs,walk,whole);
    duties.push(d);
  }
  const busy=duties.filter(d=>d.over.length),over=sum(busy,d=>d.over.length);
  const beforeCount=sum(duties,d=>d.group.vehicles.length),minimum=sum(duties,d=>d.lower);
  assert.equal(beforeCount,scan.stats.vehicles);
  if(!whole)assert.equal(over,before.summary.demand.find(q=>q.share===.5).aboveSeats);
  else assert(over>=before.summary.demand.find(q=>q.share===.5).aboveSeats);
  progress({beforeCount,minimum,over,busy:busy.length});
  const owners=reserveOwners(),groups=[],failed=[],adjustments=[];
  const counts={blocks:0,pairs:0};
  let verified=0;
  for(const zone of domains(duties)){
    const manager=intersectionPlan(owners);
    const keep=zone.filter(q=>!q.over.length),review=zone.filter(q=>q.over.length);
    for(const d of keep){
      const g=d.group;
      assert.deepEqual(manager.find(g,[0]),{phaseMs:0});
      if(zone.length>1)manager.commit(g);
      groups.push(g);
    }
    review.sort((a,b)=>a.options.length-b.options.length||b.lower-a.lower||compare(a.group.key,b.group.key));
    for(const d of review){
      const {group,reason}=await choose(d,manager);
      const prior=d.group;
      if(reason){
        const members=[...d.load.keys()];
        failed.push({key:prior.key,members,reason});
        for(const id of members)retained.set(id,'pressure-'+reason);
      }else{
        if(zone.length>1)manager.commit(group);
        groups.push(group);
        adjustments.push({key:group.key,lines:d.over,minimum:d.lower,priorFleet:prior.fleet,
          priorVehicles:prior.vehicles.length,priorHeadwayMs:d.baseHeadway,
          vehicles:group.vehicles.length,fleet:group.fleet,headwayMs:group.period/group.vehicles.length});
      }
    }
    const stats=manager.stats();counts.blocks+=stats.blocks;counts.pairs+=stats.pairs;
    verified+=zone.length;progress({verified,changed:adjustments.length,held:failed.length});
  }
  const study=estimates(source.rows,{groups,retained},history,access);
  const actual=study.summary.vehicleCount;
  const lower=minimum-sum(failed,e=>busy.find(d=>d.group.key===e.key).lower);
  assert(actual>=lower&&study.overHour.length===0&&study.summary.demand[2].aboveSeats===0);
  const capacity={};
  if(whole){
    const source=new Map(study.fleet.map(g=>[g.key,g]));
    const complete=study.rows.map(q=>{
      const calls=Math.floor(hour/q.headwayMs),minSeats=source.get(q.key).seats*calls;
      const requests=q.projected*pressureCase.share*pressureCase.busiest;
      return {minSeats,calls,requests,load:requests/minSeats};
    });
    const maxLoad=Math.max(...complete.map(q=>q.load));
    assert(maxLoad<=1);
    capacity.window={mode:'rolling-whole-calls',ms:hour,aboveSeats:0,maxLoad,
      minCalls:Math.min(...complete.map(q=>q.calls)),minSeats:Math.min(...complete.map(q=>q.minSeats))};
  }
  const pressure={...pressureCase,...capacity,baseDigest:digest,beforeCount,beforeOver:over,affected:busy.length,
    fixed:duties.length-busy.length,minimum,lower,actual,gap:actual-lower,adjustments,
    faster:adjustments.filter(v=>v.headwayMs<v.priorHeadwayMs).length,
    larger:adjustments.filter(v=>v.fleet==='v-port'&&v.priorFleet!==v.fleet).length};
  const report={format:'world63-rural-survey-v1',pin:approved,mode:'survey-only',sizing,minutes:30,
    excluded:before.excluded,heldFoot:before.heldFoot,stats:counts,split:before.split,failed,pressure,...study};
  return {groups,report};
}
if(import.meta.main){
  const args=process.argv.slice(2),check=args.includes('--check'),whole=args.includes('--whole-hours');
  const [input,base,digest,out]=args.filter(q=>q!=='--check'&&q!=='--whole-hours');
  assert(out,'supply INPUT BASE30 BASE_SURVEY_SHA256 OUT [--whole-hours] [--check]');
  let next=0;
  const record=await relieve(input,base,digest,q=>{
    if(!q.verified||q.verified>=next){
      console.error(new Date().toISOString(),q);next=(q.verified??0)+250;
    }
  },{whole});
  const result=await seal(out,record,{check});
  const {adjustments,...pressure}=record.report.pressure;
  console.log(JSON.stringify({pressure,...result}));
}
