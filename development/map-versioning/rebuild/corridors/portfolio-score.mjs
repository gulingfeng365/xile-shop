// Account for each changed line, dwelling and vehicle once. Time exposure
// and operating mileage use different clocks. Neither implies a revenue.
import assert from 'node:assert/strict';
import {precision} from '../station-scan.mjs';
import {effects,weights} from './intervals.mjs';

export function effectsOfPortfolio(screen,amendments){
  const lines=new Set(),mixed=[];
  const totals=effects(amendments.flatMap(q=>q.accepted));
  const net={...totals.netMinutes};
  let {units,homes,people,weightedUnitMs}=totals;
  let timedTrips=0,otherTrips=0,streetWorst=totals.maxAddedWaitMs,homeWorst=totals.maxAddedWaitMs;
  const include=id=>{
    assert(!lines.has(id),'line in multiple proposals '+id);
    lines.add(id);
    return screen.index.get(id);
  };
  for(const {accepted,runs,consolidation,pair} of amendments){
    for(const q of accepted)include(q.line);
    for(const q of runs)timedTrips+=q.hostTrips;
    if(consolidation){
      const {plan,verified}=consolidation;
      homeWorst=Math.max(homeWorst,verified.worstMs);
      streetWorst=Math.max(streetWorst,plan.report.worstMs);
      for(const c of plan.report.changes){
        const row=include(c.prior),change=(c.outMs+c.backMs)/2;
        assert(c.units===row.units&&c.homes===row.homes);
        homes+=c.homes;units+=c.units;people+=row.people;
        weightedUnitMs+=c.units*change;
        for(const k of weights)net[k]+=row.tripScenarios[k]*change/60000;
      }
      otherTrips+=verified.hostTrips;
    }
    if(pair){
      const {summary:s,audit}=pair;
      for(const v of audit.measurements){
        const row=include(v.line);
        homes+=row.homes;units+=row.units;people+=row.people;
        weightedUnitMs+=row.units*v.demand.quota.meanMs;
        for(const k of weights)net[k]+=v.demand[k].netMinutes;
      }
      otherTrips+=audit.hostTrips;
      streetWorst=Math.max(streetWorst,s.oldGateMs);homeWorst=Math.max(homeWorst,s.worstMs);
      mixed.push(pair.line);
    }
  }
  for(const k of weights)net[k]=precision(net[k]);
  assert(weights.every(k=>net[k]<0));
  assert.equal(timedTrips,4*(totals.homes+totals.lines));
  return {usedLines:lines.size,intervals:totals,mixed,homes,units,people,meanMs:Math.ceil(weightedUnitMs/units),
    streetWorstMs:streetWorst,homeWorstMs:homeWorst,hostTrips:timedTrips+otherTrips,netMinutes:net};
}
export function checkNetwork(before,after,pairs,retimed){
  assert.equal(before.lines,5500);assert.equal(before.two,4492);assert.equal(before.stations,13110);
  assert.equal(before.entrances,13889);assert.equal(before.interchanges,676);
  assert.equal(after.interchanges,before.interchanges);assert.equal(after.entrances,before.entrances);
  assert.equal(after.lines,before.lines-1-pairs);assert.equal(after.two,before.two-2-pairs);
  assert.equal(after.stations,before.stations-1-2*pairs);
  assert.equal(after.trains,before.trains-1-pairs-retimed.releasedTrains);
  assert(after.vehicleKmH<before.vehicleKmH&&after.trackKm<before.trackKm);
}
export function checkedCitySavings(choices){
  const cities=Map.groupBy(choices.rows,q=>q.city);
  assert.equal(cities.size,choices.cities.length);
  for(const row of choices.cities){
    const s=effects(cities.get(row.city));
    assert.deepEqual({city:row.city,...s},row);
    assert(s.reducedKmH>0&&s.reassignedKmH<=s.reducedKmH*choices.reinvest+1e-8);
    assert(s.releasedKmH>0&&s.releasedTrains>=0&&s.conservativeMinutes<0&&s.weightedUnitMs<0);
    assert(weights.every(k=>s.netMinutes[k]<0));
  }
}
