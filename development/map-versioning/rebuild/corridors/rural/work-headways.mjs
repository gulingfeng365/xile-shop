// Exact first-call exposure for a scheduled duty with a common unknown
// clock phase. A rider whose first stop is s and downstream section is j
// takes the bus docking at x on j iff x-H < A + delta(s,j) - D(s) <= x.
// H is the actual headway, A the request at the kerb, D the last legal
// boarding offset and delta the same vehicle's along-duty time. The
// left-open inequality excludes the rider who caught the preceding bus.
// Sweep all distinct right endpoints, then recover one achieving phase
// via the original dispatcher. This is pressure, never a ticket count.
import assert from 'node:assert/strict';
import {put} from '../../artifact.mjs';
import {approved,checked} from '../evidence.mjs';
import {phaseBook,phaseDigest,sum} from './weekly.mjs';
import {week} from './phases.mjs';
import {choosePair,weeklyProfiles} from './work-walk.mjs';
import {chooseSettlements,loadedSegments} from './work-commute.mjs';
import {passengerAPI} from './work-network.mjs';

const mod=(n,h)=>(n%h+h)%h;
export function allPhases(rows,headway){
  assert(Number.isFinite(headway)&&headway>0&&Number.isSafeInteger(Math.ceil(headway)));
  // Thresholds are integer ticks. A 10000.5 ms headway includes a
  // difference of 10000 ms, whereas 10000 ms exactly does not.
  const span=Math.ceil(headway);
  const events=rows.slice().sort((a,b)=>a.t-b.t);
  let peak=0,k=0,n=0,at=null;
  for(const q of events){
    assert(Number.isSafeInteger(q.t)&&Number.isSafeInteger(q.n)&&q.n>0);
    n+=q.n;
    while(events[k].t<=q.t-span)n-=events[k++].n;
    if(n>peak){peak=n;at=q.t}
  }
  return {peak,at};
}

export function boardingPlans(report,model,mode,rate){
  assert(['settlement','approach'].includes(mode)&&week.rates.includes(rate));
  const plans=[];
  for(const r of report.records){
    const v=model.get(r.key);
    assert(v);
    const direct=mode==='settlement';
    const chosen=direct?chooseSettlements(r.options):choosePair(r.options);
    if(!chosen)continue;
    for(const [i,arm] of chosen.arms.entries()){
      const outside=direct?0:(i?chosen.last:chosen.first).out.ms;
      const stream=(i?v.back:v.out).map(([minute,n])=>({
        arrival:((week.day-1)*1440+minute)*(60000/rate)+outside+arm.anchorMs,n
      }));
      plans.push({key:chosen.key,arm,stream});
    }
  }
  return Map.groupBy(plans,q=>q.key);
}

function expand(plans,sections,busCall){
  const demand=new Map();
  for(const {arm,stream} of plans){
    const t=arm.timetable,h=t.period/t.vehicles.length;
    assert(Number.isSafeInteger(t.period)&&h>0&&Number.isSafeInteger(t.offset));
    const window=busCall({...t,offset:0},0);
    assert(window&&window.phase===0&&window.dockMs===0);
    const deadline=window.boardUntilMs;
    let previous=null;
    for(const id of arm.segments){
      const section=sections.get(id);
      assert(section?.period===t.period&&section.id===id&&section.dispatchTag===t.dispatchTag);
      if(previous)assert.equal(previous.to,section.from);
      else assert.equal(section.id,t.service);
      previous=section;
      const offset=mod(section.offset-t.offset,t.period);
      assert(Number.isSafeInteger(offset));
      if(!demand.has(id))demand.set(id,{id,h,seats:arm.seats,rows:[]});
      const d=demand.get(id);assert.equal(d.seats,arm.seats);assert.equal(d.h,h);
      for(const {arrival,n} of stream)d.rows.push({arrival,n,t:arrival+offset-deadline,arm});
    }
  }
  return demand;
}
export function allDutyBounds(plans,sections,busCall,{witness=true}={}){
  const result=[];
  for(const {id,h,seats,rows} of expand(plans,sections,busCall).values()){
    const {peak,at}=allPhases(rows,h);
    if(!peak)continue;
    // For fractional headways align a *whole* cycle to the maximizing
    // tick. The passenger clock is integer and cannot accept half a ms.
    const {offset,period}=sections.get(id);
    const offsetMs=mod(offset-at,Number.isInteger(h)?h:period);
    if(witness){
      let found=0;
      for(const {arrival,n,arm} of rows){
        const run=busCall(arm.timetable,arrival+offsetMs);
        const section=loadedSegments(arm,run,sections).find(q=>q.id===id);
        if(section.dockMs===at+offsetMs)found+=n;
      }
      assert.equal(found,peak,'dispatch witness '+id);
    }
    result.push({id,peak,seats,at,offsetMs,h,plans:sum(rows,q=>q.n)});
  }
  return result;
}

export function headwayStudy(report,model,busCall,mode,rate){
  const duties=boardingPlans(report,model,mode,rate),over=[],worst=[];
  const sections=new Map(report.sections.map(q=>[q.id,q]));
  let max=0,plans=0,arcs=0,uses=0;
  for(const [key,batch] of duties){
    plans+=sum(batch,q=>sum(q.stream,s=>s.n));
    const results=allDutyBounds(batch,sections,busCall);
    arcs+=results.length;
    for(const item of results){
      max=Math.max(max,item.peak);
      if(item.peak>item.seats)over.push({key,...item});
      uses+=item.plans;
    }
    worst.push({key,results});
  }
  const exceeding=new Set(over.map(q=>q.key)).size;
  return {summary:{mode,rate,duties:duties.size,plans,arcs,uses,max,exceeding,overSections:over.length},over,worst};
}
export async function phaseExposure({walk,digest,phases}){
  const report=checked(walk,digest),profiles=weeklyProfiles(phaseBook(phases),report);
  assert.equal(report.mode,'public-catchment-approaches');assert.equal(report.phaseDigest,phaseDigest);
  assert.deepEqual(report.pin,approved);assert.deepEqual(report.week,week);
  const {busCall}=await passengerAPI(),results=[];
  for(const rate of week.rates)for(const mode of ['settlement','approach']){
    results.push(headwayStudy(report,profiles,busCall,mode,rate));
  }
  return {mode:'first-choice-any-clock-phase',pin:approved,ruralTablePin:report.ruralTablePin,
    phaseDigest,walkDigest:digest,week,results,formalWrites:0,actualRiders:null};
}
if(import.meta.main){
  const [walk,digest,phases,out]=process.argv.slice(2);assert(out,'WALK WALK_SHA256 PHASES OUT');
  const result=await phaseExposure({walk,digest,phases});
  console.log(put(out,result));for(const r of result.results)console.log(JSON.stringify(r.summary));
}
