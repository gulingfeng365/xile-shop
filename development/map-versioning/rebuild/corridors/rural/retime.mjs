// If two vehicles of one duty meet on the same physical verge, first
// redistribute existing timetable slack between outbound and return runs.
// Never move the route, skip a stop, shorten the 9 s
// dwell, accelerate beyond the measured speed profile or add a vehicle.
import assert from 'node:assert/strict';
import {ruralModel} from '../../../../../site/city2d-rebuild-rural-stop.js';
import {validRuralGroup} from './reader.mjs';
import {sizing} from './schedule.mjs';
import {dwellMs,trace} from './trace.mjs';

export function *staggered(draft,plan,minutes){
  if(plan.rows.length!==1||draft.vehicles.length<2||draft.calls.length!==2)return;
  const row=plan.rows[0];
  const {seats}=ruralModel(draft.fleet);
  const peak=row.tripScenarios.projected*sizing.share*sizing.busiest;
  const maxMinute=Math.min(minutes,Math.floor(seats*60*sizing.usable/Math.max(.001,peak)));
  const runs=draft.calls.map(c=>{
    const s=draft.stations[c.from],d=draft.stations[c.to];
    const i=row.stops.findIndex(q=>q.anchorId===s.anchorId);
    const raw=row.legs[i],leg=trace(s,d,raw.turns);
    assert.equal(leg.travel,raw.travel);assert.equal(leg.length,c.length);
    return leg;
  });
  const count=draft.vehicles.length,used=2*dwellMs+runs[0].travel+runs[1].travel;
  for(let headway=draft.period/count;headway<=maxMinute*60_000;headway+=60_000){
    const period=headway*count,spare=period-used;
    assert(spare>=0);
    const shares=new Set([.25,.75,.125,.875,0,1,.5].map(t=>Math.round(spare*t)));
    for(const first of shares){
      if(period===draft.period&&first+runs[0].travel===draft.calls[0].travel)continue;
      let next=0;
      const calls=draft.calls.map((c,i)=>{
        const raw=runs[i],travel=raw.travel+(i?spare-first:first),offset=next;
        const rows=raw.rows.map(([t,...p])=>[t*travel/raw.travel,...p]);
        rows.at(-1)[0]=travel;next+=travel+dwellMs;
        return {...c,rows,travel,offset};
      });
      const alternative={...draft,calls,period};
      assert.equal(period,next);assert(validRuralGroup(alternative));
      yield alternative;
    }
  }
}
export function stagger(draft,plan,minutes,manager){
  for(const proposal of staggered(draft,plan,minutes)){
    const candidate=manager.find(proposal);
    if(!candidate.reason)return {draft:proposal,candidate};
  }
  return null;
}
