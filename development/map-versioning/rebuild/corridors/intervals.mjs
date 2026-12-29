// A reversible timetable comparison. Keep physical dwell, vehicle speed
// and approved transfers. Reallocate only part of a city's released train
// mileage to other lines in the same city. Do not trade money or approvals.
import assert from 'node:assert/strict';
import {nextMetroDeparture,compileMetroLine} from '../../../../site/city2d-rebuild-metro.js';
import {metro2Dwell} from '../../../../site/city2d-corridors.js';
import {precision} from '../station-scan.mjs';
import {stress,lineWithInterval} from './frequency.mjs';

export const intervalPolicy=Object.freeze({change:.15,quantumMs:5000,slackMs:5000,maxAddedWaitMs:30000});
export const weights=['projected','quota','allBeds'];
const sum=(arr,fn)=>arr.reduce((n,r)=>n+fn(r),0);
const sortById=(a,b)=>a.line<b.line?-1:a.line>b.line?1:0;
const demand=(row,key)=>row.tripScenarios[key];

export function intervalChoice(row,raw,limits=intervalPolicy){
  if(row.protect.length||!['consistent-low','consistent-high'].includes(row.priority)||
    row.commute.some(p=>p.centreM!=null&&p.centreM<=500))return null;
  const fast=row.priority==='consistent-high',old=row.headwayMs;
  const range=Math.min(limits.change*old,2*limits.maxAddedWaitMs);
  const amount=max=>Math.floor(Math.min(range,max)/limits.quantumMs)*limits.quantumMs;
  let next=old,to=row.fleet,minimumMs=null;
  if(fast){
    if(row.fleet!==1)return null;
    const line=compileMetroLine(raw);
    assert.equal(line.id,row.line);
    const [x,y]=line.stations.map(s=>s.id);
    minimumMs=nextMetroDeparture(line,x,y,0).rideMs+nextMetroDeparture(line,y,x,0).rideMs+
      2*metro2Dwell/50;
    const spare=amount(old-minimumMs-limits.slackMs);
    if(spare<=0)return null;
    next=old-spare;
  }else if(row.fleet===1){
    next=old+amount(Infinity);
    if(next===old)return null;
  }else{
    const enough=Math.ceil(row.cycleMs/Math.floor(old+range));
    if(enough>=row.fleet)return null;
    to=enough;next=Math.floor(row.cycleMs/to);
  }
  const period=row.fleet===1?next:row.cycleMs;
  const headwayGapMs=Math.ceil(period/to)-old,waitMs=Math.ceil(headwayGapMs/2);
  const option={line:row.line,district:row.district,city:row.city,from:row.fleet,to,
    oldHeadwayMs:old,requestedMs:next,headwayMs:next,headwayGapMs,waitMs,minimumMs};
  const checked=compileMetroLine(lineWithInterval(raw,option));
  assert(checked.headwayMs===next&&Math.abs(headwayGapMs)<=range&&waitMs<=limits.maxAddedWaitMs);
  const savedFraction=1-(checked.vehicles.length*row.cycleMs)/(checked.cycleMs*row.fleet);
  const moved=precision(row.trainKmPerMotionHour*savedFraction);
  assert(fast?moved<0:moved>0);
  const average=(next-old)/2;
  const minutes=k=>precision(demand(row,k)*average/60000);
  const cautious=fast?Math.min(...Object.values(row.tripScenarios)):stress(row);
  const net=Object.fromEntries(weights.map(k=>[k,minutes(k)]));
  return {...option,homes:row.homes,units:row.units,people:row.people,net,
    conservativeMinutes:Math.ceil(cautious*average/60)/1000,releasedKmH:moved};
}

export function effects(rows){
  const pos=rows.filter(q=>q.waitMs>0),neg=rows.filter(q=>q.waitMs<0);
  const totals=k=>precision(sum(rows,r=>r.net[k]));
  const effective=fn=>precision(sum(rows,fn));
  return {lines:rows.length,faster:neg.length,slower:pos.length,
    releasedTrains:sum(rows,r=>r.from-r.to),releasedKmH:effective(q=>q.releasedKmH),
    reducedKmH:precision(sum(pos,r=>r.releasedKmH)),reassignedKmH:precision(-sum(neg,r=>r.releasedKmH)),
    maxAddedWaitMs:Math.max(0,...pos.map(r=>r.waitMs)),homes:sum(rows,r=>r.homes),
    units:sum(rows,r=>r.units),people:sum(rows,r=>r.people),
    weightedUnitMs:sum(rows,r=>r.units*(r.headwayMs-r.oldHeadwayMs)/2),
    conservativeMinutes:effective(q=>q.conservativeMinutes),
    netMinutes:Object.fromEntries(weights.map(k=>[k,totals(k)]))};
}

// Prefixes prioritize lower time exposure per released train-km and larger
// minimum time benefits per returned train-km. Every selected city keeps a
// positive mileage saving and improves all demand scenarios independently.
export function chooseCity(proposals,reinvest=.75){
  assert(reinvest>0&&reinvest<=1);
  assert.equal(new Set(proposals.map(q=>q.line)).size,proposals.length);
  assert(new Set(proposals.map(q=>q.city)).size<=1);
  const ratio=q=>q.conservativeMinutes/q.releasedKmH;
  const less=proposals.filter(q=>q.releasedKmH>0).sort((a,b)=>ratio(a)-ratio(b)||sortById(a,b));
  const more=proposals.filter(q=>q.releasedKmH<0).sort((a,b)=>ratio(b)-ratio(a)||sortById(a,b));
  let result=null;
  for(let i=1;i<=less.length;i++)for(let j=1;j<=more.length;j++){
    const rows=less.slice(0,i).concat(more.slice(0,j)),stats=effects(rows);
    if(stats.reassignedKmH>stats.reducedKmH*reinvest+1e-8)break;
    if(stats.releasedKmH<=0||stats.weightedUnitMs>=0||stats.conservativeMinutes>=0||
      weights.some(k=>stats.netMinutes[k]>=0))continue;
    if(!result||stats.conservativeMinutes<result.stats.conservativeMinutes||
      stats.conservativeMinutes===result.stats.conservativeMinutes&&stats.releasedKmH>result.stats.releasedKmH)
      result={rows,stats};
  }
  return result;
}

export function serviceBudget(source,screen,locked){
  const proposals=[];
  for(const [district,group] of Map.groupBy(screen.rows,q=>q.district)){
    if(group.every(q=>q.protect.length||locked.has(q.line)||q.priority==='middle'))continue;
    const shard=source.artifact.district(district);
    const lines=new Map(shard.metro.lines.map(l=>[l.id,l]));
    for(const q of group)if(!locked.has(q.line)){
      const chosen=intervalChoice(q,lines.get(q.line));
      if(chosen)proposals.push(chosen);
    }
  }
  const choices=Map.groupBy(proposals,q=>q.city),variants=[];
  let selected;
  for(const reinvest of [.25,.5,.75,1]){
    const rows=[],cities=[];
    for(const [city,list] of choices){
      const result=chooseCity(list,reinvest);
      if(!result)continue;
      cities.push({city,...result.stats});rows.push(...result.rows);
    }
    const stats=effects(rows);
    variants.push({reinvest,cities:cities.length,...stats});
    if(reinvest===.75)selected={reinvest,rows,cities,stats};
  }
  return {limits:intervalPolicy,eligible:effects(proposals),variants,selected};
}
