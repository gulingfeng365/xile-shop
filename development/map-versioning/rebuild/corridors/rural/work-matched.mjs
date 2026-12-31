// Matched schedules. A more frequent but less connected table may simply
// drop a through itinerary. Never report gains for a disappeared journey.
// Anonymous cohorts contain counts, not rider identifiers. Report bounds
// on the number served under both versions, even for first-call ties.
import assert from 'node:assert/strict';
import {put} from '../../artifact.mjs';
import {approved,checked} from '../evidence.mjs';
import {week} from './phases.mjs';
import {phaseBook,phaseDigest,sum} from './weekly.mjs';
import {passengerAPI} from './work-network.mjs';
import {choosePair,weeklyProfiles,scopeSummary} from './work-walk.mjs';
import {firstCalls,chooseSettlements,requestsFor,offsetsMs} from './work-commute.mjs';

const choose=(r,mode)=>mode==='settlement'?chooseSettlements(r.options):choosePair(r.options);
const count=rows=>sum(rows,v=>v.events[0]+v.events[1]);

export function overlap(a,b,mode){
  assert(mode==='settlement'||mode==='approach');
  const tables=[a,b].map(q=>new Map(q.records.filter(r=>choose(r,mode)).map(r=>[r.key,r])));
  const both=[],otherA=[],otherB=[];
  for(const [k,r] of tables[0]){
    const v=tables[1].get(k);
    if(!v){otherA.push(r);continue}
    for(const key of ['workers','events','district','walkMinutes'])assert.deepEqual(r[key],v[key]);
    both.push(r);
  }
  for(const [k,r] of tables[1])if(!tables[0].has(k))otherB.push(r);
  function stats(rows){
    return {profiles:rows.length,workers:sum(rows,r=>r.workers),plans:count(rows)};
  }
  return {both:stats(both),onlyBefore:stats(otherA),onlyAfter:stats(otherB)};
}
function grouped(rows){
  const index=new Map();
  firstCalls(rows,(v,served)=>{
    assert(!index.has(v.name));
    index.set(v.name,{...v,served});
  });
  return index;
}
const mean=(x,n)=>n?Math.round(x/n):null;
function paired(a,b){
  let plans=0,faster=0,slower=0,unchanged=0,prior=0,next=0,waitA=0,waitB=0;
  let priorFirst=0,nextFirst=0,minBoth=0,maxBoth=0,priorFit=0,nextFit=0;
  let savingsLow=0,savingsHigh=0;
  for(const [k,x] of a){
    const y=b.get(k);if(!y)continue;
    const {n}=x;assert.equal(n,y.n);
    const gain=x.durationMs-y.durationMs;
    if(gain>0)faster+=n;
    else if(gain<0)slower+=n;
    else unchanged+=n;
    plans+=n;prior+=x.durationMs*n;next+=y.durationMs*n;
    waitA+=x.waitMs*n;waitB+=y.waitMs*n;
    priorFirst+=x.served;nextFirst+=y.served;
    if(x.fit)priorFit+=x.served;if(y.fit)nextFit+=y.served;
    const low=Math.max(0,x.served+y.served-n),high=Math.min(x.served,y.served);
    minBoth+=low;maxBoth+=high;
    savingsLow+=Math.min(low*gain,high*gain);
    savingsHigh+=Math.max(low*gain,high*gain);
  }
  return {plans,faster,slower,unchanged,
    before:{meanMs:mean(prior,plans),waitMs:mean(waitA,plans),first:priorFirst,firstFit:priorFit},
    after:{meanMs:mean(next,plans),waitMs:mean(waitB,plans),first:nextFirst,firstFit:nextFit},
    meanScheduleGainMs:mean(prior-next,plans),
    firstInBoth:[minBoth,maxBoth],bothFirstGainMs:[savingsLow,savingsHigh]};
}
export function compareRequests(before,after){
  const a=grouped(before),b=grouped(after);
  const full=paired(a,b);
  const clean=a.size===b.size&&a.size===before.length&&a.size===after.length&&
    full.plans===sum(before,q=>q.n)&&full.plans===sum(after,q=>q.n);
  const matched=clean?full:paired(grouped(before.filter(q=>b.has(q.name))),grouped(after.filter(q=>a.has(q.name))));
  assert.equal(full.plans,matched.plans);
  return {full,matched};
}
function range(rows,key){
  const xs=rows.map(key).filter(Number.isFinite);
  return xs.length?[Math.min(...xs),Math.max(...xs)]:null;
}
function stats(trials,kind,fit){
  const rows=trials.map(t=>t[kind]);
  return {plans:rows[0].plans,meanGainMs:range(rows,v=>v.meanScheduleGainMs),
    faster:range(rows,v=>v.faster),slower:range(rows,v=>v.slower),
    beforeMiss:range(rows,v=>v.plans-v.before.first),afterMiss:range(rows,v=>v.plans-v.after.first),
    beforeFit:fit?range(rows,v=>v.before.firstFit):null,afterFit:fit?range(rows,v=>v.after.firstFit):null,
    beforeMeanMs:range(rows,v=>v.before.meanMs),afterMeanMs:range(rows,v=>v.after.meanMs),
    beforeWaitMs:range(rows,v=>v.before.waitMs),afterWaitMs:range(rows,v=>v.after.waitMs),
    bothFirstGainMs:[Math.min(...rows.map(v=>v.bothFirstGainMs[0])),Math.max(...rows.map(v=>v.bothFirstGainMs[1]))]};
}

export async function compareWeeks({phases,first,second}){
  const model=phaseBook(phases);
  const reports=[first,second].map(({path,digest})=>{
    const r=checked(path,digest);
    assert(r.mode==='public-catchment-approaches'&&r.phaseDigest===phaseDigest);
    assert.deepEqual(r.pin,approved);assert.deepEqual(r.week,week);
    assert.deepEqual(r.scope,scopeSummary(r.records));
    assert.equal(r.unmatched+r.scope.workers,model.data.summary.available);
    return r;
  });
  const {busCall}=await passengerAPI(),profiles=reports.map(q=>weeklyProfiles(model,q)),results=[];
  for(const mode of ['settlement','approach']){
    const scope=overlap(...reports,mode);
    for(const rate of week.rates){
      const trials=[];
      for(const offsetMs of offsetsMs){
        const rows=reports.map((r,i)=>requestsFor(r,profiles[i],busCall,{mode,rate,offsetMs}).entries);
        assert.equal(sum(rows[0],q=>q.n),scope.both.plans+scope.onlyBefore.plans);
        assert.equal(sum(rows[1],q=>q.n),scope.both.plans+scope.onlyAfter.plans);
        const t=compareRequests(...rows);
        assert.equal(t.full.plans,scope.both.plans);
        trials.push({offsetMs,...t});
      }
      results.push({mode,rate,scope,full:stats(trials,'full',mode==='approach'),
        matched:stats(trials,'matched',mode==='approach'),trials});
    }
  }
  return {mode:'anonymous-matched-journeys',pin:approved,week,phaseDigest,results,
    walkDigests:[first.digest,second.digest],tables:reports.map(v=>v.ruralTablePin),
    actualPassengers:null,spending:null,writes:0};
}
if(import.meta.main){
  const [phases,a,b,c,d,out]=process.argv.slice(2);
  assert(out,'PHASES WALK_A SHA256_A WALK_B SHA256_B OUT');
  const report=await compareWeeks({phases,first:{path:a,digest:b},second:{path:c,digest:d}});
  console.log(put(out,report));
  for(const {mode,rate,scope,full,matched} of report.results)console.log(JSON.stringify({mode,rate,scope,full,matched}));
}
