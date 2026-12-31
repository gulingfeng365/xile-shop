// Replay *hypothetical* first choices against the published clock. Stop
// at first-call shortage: no speculative fallback, denied fare, dupe
// transfer, rescheduled employee or second ticket is created. The ledger
// resets for every clock phase and demand hypothesis.
import assert from 'node:assert/strict';
import {put} from '../../artifact.mjs';
import {checked,approved} from '../evidence.mjs';
import {week} from './phases.mjs';
import {activeStudy,phaseBook,phaseDigest,sum} from './weekly.mjs';
import {passengerAPI} from './work-network.mjs';
import {scopeSummary,weeklyProfiles,choosePair} from './work-walk.mjs';

const hours=3600000;
export const offsetsMs=Object.freeze([0,127,311,613,907,1217,1511].map(t=>t*1000));
export const hypotheses=Object.freeze(['settlement','approach','fits']);
const cmp=(a,b)=>a<b?-1:a>b?1:0;
const maximum=q=>q.length?Math.max(...q):0;
const delta=(a,b)=>Math.abs(a-b)<1e-4;
const unit=q=>Math.round(q*1000)/1000;

export function loadedSegments(arm,run,info){
  const t=arm.timetable,first=info.get(arm.service);
  assert(first?.id===arm.segments[0]&&t.service===first.id);
  assert.equal(first.offset,t.offset);
  const parts=[];
  let moment=run.phase,stop=first.from;
  for(const id of arm.segments){
    const s=info.get(id);assert(s);
    assert(s.key===first.key&&s.period===t.period&&s.dispatchTag===t.dispatchTag);
    assert.equal(s.from,stop);
    // Offset is the vehicle's timetable across the entire duty; dockMs
    // rounds up to the motion tick. Never merge slots from two vehicles.
    const fromStart=(s.offset-t.offset+t.period)%t.period;
    const expected=run.phase+fromStart;
    assert(delta(moment,expected));
    const dockMs=Math.ceil(expected);
    parts.push({id,slot:run.vehicleId+'/'+id+'/'+dockMs,dockMs,m:s.m});
    moment+=9000+s.travel;stop=s.to;
  }
  assert(delta(moment,run.phase+9000+t.travelMs));
  return parts;
}

// Process earlier boardings before downstream requests. Simultaneous
// contenders receive the same deterministic ordering in every replay.
// A passenger remaining on board consumes a seat in every intervening
// section, but remains a single request when counting a denied ride.
export function firstCalls(requests,recordPlan){
  const usage=new Map(),legs=new Map(),duties=new Set();
  let first=0,excess=0,fit=0,firstFit=0,exposure=0,best=0,bodyM=0;
  let worst=0,total=0,waiting=0;
  requests.sort((a,b)=>a.boardMs-b.boardMs||a.arrival-b.arrival||cmp(a.name,b.name));
  for(const q of requests){
    const {segments,seats,n}=q;
    assert(segments.length&&n>0&&seats>0);
    let served=n;
    for(const s of segments){
      if(!usage.has(s.slot))usage.set(s.slot,{id:s.id,dockMs:s.dockMs,seats,requests:0,served:0});
      const record=usage.get(s.slot);
      assert(record.seats===seats&&record.id===s.id);
      served=Math.min(served,record.seats-record.served);
    }
    assert(served>=0);
    recordPlan?.(q,served);
    first+=served;excess+=n-served;
    fit+=q.fit?n:0;firstFit+=q.fit?served:0;
    total+=q.durationMs*n;waiting+=q.waitMs*n;worst=Math.max(worst,q.durationMs);
    duties.add(q.key);
    for(const s of segments){
      const record=usage.get(s.slot);
      record.requests+=n;record.served+=served;assert(record.served<=record.seats);
      exposure+=n;bodyM+=s.m*n;
    }
  }
  for(const v of usage.values()){
    if(!legs.has(v.id))legs.set(v.id,{id:v.id,capacity:v.seats,requests:0,served:0,rides:0,
      peak:0,peakDockMs:null,full:0,above:0,events:[]});
    const p=legs.get(v.id);
    assert.equal(p.capacity,v.seats);
    p.requests+=v.requests;p.served+=v.served;p.rides++;
    if(v.requests>p.peak){p.peak=v.requests;p.peakDockMs=v.dockMs}
    if(v.served===v.seats)p.full++;
    if(v.requests>v.seats)p.above++;
    p.events.push([v.dockMs,v.requests]);
    best=Math.max(best,v.requests);
  }
  for(const p of legs.values()){
    const rows=p.events.sort(([a],[b])=>a-b);
    let k=0,total=0;
    p.maxRollingHour=0;
    for(const [t,n] of rows){
      total+=n;
      while(rows[k][0]<=t-hours)total-=rows[k++][1];
      p.maxRollingHour=Math.max(p.maxRollingHour,total);
    }
    delete p.events;
  }
  const plans=first+excess,rows=[...legs.values()].sort((a,b)=>cmp(a.id,b.id));
  const summary={plans,duties:duties.size,sections:rows.length,loadedSlots:usage.size,
    pressurePeak:best,pressureRollingHour:maximum(rows.map(q=>q.maxRollingHour)),
    overSections:rows.filter(q=>q.above).length,first,excess,fit,firstFit,
    meanMs:plans?Math.round(total/plans):null,worstMs:plans?worst:null,
    meanWaitMs:plans?Math.round(waiting/plans):null,requestedSegmentUses:exposure,
    requestedPersonKm:unit(bodyM/1000)};
  assert.equal(plans,sum(requests,q=>q.n));
  assert.equal(exposure,sum(rows,q=>q.requests));
  return {summary,rows};
}

export function chooseSettlements(options){
  const direct=options.filter(o=>o.arms.every(q=>q.segments.length===1)&&
    o.from.slice(0,o.from.lastIndexOf('-'))===o.to.slice(0,o.to.lastIndexOf('-')));
  if(direct.length===1)return direct[0];
  if(options.length===1)return options[0];
  return null;
}

export function requestsFor(report,profiles,busCall,{rate,offsetMs,mode}){
  assert(week.rates.includes(rate)&&Number.isSafeInteger(offsetMs)&&offsetMs>=0&&hypotheses.includes(mode));
  const entries=[],parts=new Map(report.sections.map(s=>[s.id,s]));
  assert.equal(parts.size,report.network.sections);
  // day 31 at a hypothetical steady clock, with discontinuities only
  // between scenarios. This is not a read of a live world timestamp.
  const startMs=(week.day-1)*24*hours/rate+offsetMs;
  const minuteMs=60000/rate;
  assert(Number.isSafeInteger(minuteMs)&&Number.isSafeInteger(startMs));
  let undistributed=0,late=0,assigned=0;
  for(const r of report.records){
    const q=profiles.get(r.key),gateOnly=mode==='settlement';
    const option=gateOnly?chooseSettlements(r.options):choosePair(r.options);
    if(!option){undistributed+=r.events[0]+r.events[1];continue}
    assigned+=r.workers;
    for(const i of [0,1]){
      const arm=option.arms[i];
      const outside=gateOnly?0:(i?option.last:option.first).out.ms;
      const inside=gateOnly?0:(i?option.first:option.last).back.ms;
      for(const [m,n] of (i?q.back:q.out)){
        const now=startMs+m*minuteMs,arrival=now+outside+arm.anchorMs;
        const run=busCall(arm.timetable,arrival);
        assert(run&&arrival<=run.boardUntilMs&&run.dockMs>=0);
        const boardMs=Math.max(arrival,run.openMs),waitMs=boardMs-arrival;
        const durationMs=run.alightMs+arm.endMs+inside-now;
        assert(boardMs<=run.boardUntilMs&&waitMs>=0&&durationMs>waitMs);
        if(!gateOnly)assert(durationMs>=option.times[i].fastestMs&&durationMs<=option.times[i].worstMs);
        const fit=!gateOnly&&durationMs<=r.walkMinutes*minuteMs;
        if(mode==='fits'&&!fit){late+=n;continue}
        const segments=loadedSegments(arm,run,parts);
        entries.push({name:r.key+'/'+i+'/'+m,key:option.key,seats:arm.seats,n,
          arrival,boardMs,durationMs,waitMs,fit,segments});
      }
    }
  }
  assert.equal(sum(entries,q=>q.n)+undistributed+late,report.scope.scheduled);
  return {entries,undistributed,late,assigned};
}
export function commuteStudy(report,profiles,busCall,{rate,offsetMs,mode}){
  const {entries,undistributed,late,assigned}=requestsFor(report,profiles,busCall,{rate,offsetMs,mode});
  const {summary,rows}=firstCalls(entries);
  if(mode==='settlement')summary.fit=summary.firstFit=null;
  return {rate,offsetMs,mode,assigned,undistributed,late,...summary,rows};
}

export async function analyseCommutes({walk,digest,phases,root,api}){
  const r=checked(walk,digest),model=phaseBook(phases);
  assert.equal(r.mode,'public-catchment-approaches');assert.equal(r.phaseDigest,phaseDigest);
  assert.deepEqual(r.pin,approved);assert.deepEqual(r.week,week);assert.deepEqual(r.scope,scopeSummary(r.records));
  const {scan,study}=activeStudy(root,r.digest);
  assert.deepEqual(scan.ruralTablePin,r.ruralTablePin);
  const profiles=weeklyProfiles(model,r);
  api??=await passengerAPI();
  const results=[];
  for(const rate of week.rates)for(const mode of hypotheses){
    const trials=[],usage=new Map();
    for(const offsetMs of offsetsMs){
      const {rows,...summary}=commuteStudy(r,profiles,api.busCall,{rate,offsetMs,mode});
      trials.push(summary);
      for(const q of rows){
        if(!usage.has(q.id))usage.set(q.id,{id:q.id,firstPhase:offsetMs,base:offsetMs===0?q:null,
          maxPressure:0,maxRollingHour:0,overloadScenarios:0});
        const p=usage.get(q.id);p.maxPressure=Math.max(p.maxPressure,q.peak);
        p.maxRollingHour=Math.max(p.maxRollingHour,q.maxRollingHour);
        if(q.above)p.overloadScenarios++;
      }
    }
    const range=k=>{
      const v=trials.map(q=>q[k]).filter(Number.isFinite);
      return v.length?[Math.min(...v),Math.max(...v)]:null;
    };
    const compare={rate,mode,plans:range('plans'),excess:range('excess'),fit:range('fit'),
      firstFit:range('firstFit'),overSections:range('overSections'),pressurePeak:range('pressurePeak'),
      activeDuties:range('duties'),knownKm:range('requestedPersonKm')};
    results.push({compare,trials,sections:[...usage.values()]});
  }
  const vehicleKm=sum(study.fleet,g=>g.vehicleKmPerMotionHour);
  return {mode:'anonymous-first-call-pressure',pin:approved,ruralTablePin:r.ruralTablePin,walkDigest:digest,
    phaseDigest,week,offsetsMs,hypotheses,network:r.network,scope:r.scope,unmatched:r.unmatched,
    vehicles:scan.stats.vehicles,vehicleKmPerMotionHour:unit(vehicleKm),results,
    actualTickets:null,accountCharges:null,formalWrites:0};
}
if(import.meta.main){
  const [walk,digest,phases,root,out]=process.argv.slice(2);
  assert(out,'WALK WALK_SHA256 PHASES TABLE OUT');
  const proof=await analyseCommutes({walk,digest,phases,root});
  console.log(put(out,proof));for(const {compare} of proof.results)console.log(JSON.stringify(compare));
}
