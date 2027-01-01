// CITY_NATIONAL=1 node corridors/screen.mjs DOOR_DIR TWO_STOPS_JSON OUT
import assert from 'node:assert/strict';
import {put,hash} from '../artifact.mjs';
import {precision} from '../station-scan.mjs';
import {corridorSource,sourceHashes} from './evidence.mjs';
import {context,pairEconomics} from './demand.mjs';

const sum=(rows,key)=>rows.reduce((n,r)=>n+(r[key]??0),0);
const isClose=r=>r.commute.some(q=>q.centreM!=null&&q.centreM<=500);
const metric=(r,trips)=>[trips/r.fleet,1000*trips/r.trackM];
const scenarios=['projected','quota','allBeds'];
const band=(values,f)=>values.toSorted((a,b)=>a-b)[Math.floor((values.length-1)*f)];

// Compare services on two separate inputs. Lower values simultaneously
// indicate a smaller assigned trip base per train and per km of actual
// tracks. These are review priorities, not a farebox or a closure rule.
export function grade(rows){
  const eligible=rows.filter(r=>!r.protect.length);
  assert(eligible.length,'no unprotected two-stop services');
  for(const r of eligible){
    assert(Number.isInteger(r.fleet)&&r.fleet>0&&r.trackM>0&&r.directHomes===r.homes);
    for(const k of scenarios)assert(Number.isFinite(r.tripScenarios[k])&&r.tripScenarios[k]>=0);
  }
  const values=eligible.map(r=>metric(r,r.tripScenarios.projected));
  const cut=f=>[0,1].map(i=>band(values.map(v=>v[i]),f));
  const lower=cut(.25),upper=cut(.75);
  const grades=rows.map(r=>{
    if(r.protect.length)return {...r,priority:'network'};
    const indicators=scenarios.map(k=>metric(r,r.tripScenarios[k]));
    const low=indicators.filter(v=>v.every((n,i)=>n<=lower[i])).length;
    const high=indicators.every(v=>v.every((n,i)=>n>=upper[i]));
    const priority=low===3?'consistent-low':low?'scenario-low':high?'consistent-high':'middle';
    return {...r,priority,lowCases:low,perTrain:precision(indicators[0][0]),perTrackKm:precision(indicators[0][1])};
  });
  return {rows:grades,thresholds:{scope:eligible.length,indicators:['perTrain','perTrackKm'],
    lower:lower.map(precision),median:cut(.5).map(precision),upper:upper.map(precision)}};
}

export function total(rows){
  const count=fn=>rows.filter(fn).length;
  return {lines:rows.length,districts:new Set(rows.map(q=>q.district)).size,protected:count(q=>q.protect.length),
    transfers:count(q=>q.connections),missing:count(q=>q.homes==null),reservesOnly:count(q=>q.people===0),
    rural:count(q=>q.kind==='rural'),noRetailOrigin:count(q=>q.originStores===0),
    local:count(q=>q.kind==='local'),terminal:count(q=>q.kind==='terminal'),extension:count(q=>q.kind==='extension'),
    under1km:count(q=>q.outboundM<1000),under500mSpacing:count(q=>q.separationM<500),
    gatePairBeyond800:count(q=>q.mouthSpanM>800),
    lowerBoundWalkScreen:count(q=>q.mouthSpanM<=800&&q.beyond800===0&&q.directHomes&&q.directHomes===q.homes),
    lineHomes:sum(rows,'homes'),lineUnits:sum(rows,'units'),linePeople:sum(rows,'people'),
    exitWorkstations:count(q=>q.commute[1].workstations>0),centreWithin500m:count(isClose),
    journeyKm:precision(sum(rows,'outboundM')/1000),trackKm:precision(sum(rows,'trackM')/1000),
    trainKmPerMotionHour:precision(sum(rows,'trainKmPerMotionHour')),fleet:sum(rows,'fleet')};
}
function grouped(rows,key){
  return Object.fromEntries([...Map.groupBy(rows,r=>r[key])].map(([k,v])=>[k,total(v)]));
}
export function screen(source){
  const projections=[];
  for(const ref of source.artifact.manifest.districts){
    const area=source.district(ref.id),ctx=context(area);
    for(const line of area.pairs)projections.push(pairEconomics(area,line,ctx));
  }
  const {rows,thresholds}=grade(projections);
  const {housing,census}=source;
  const nation=total(rows),unprotected=total(rows.filter(q=>!q.protect.length)),prior=housing.stats.all;
  assert.deepEqual([nation.lines,nation.districts,nation.fleet,nation.linePeople,nation.lineUnits,nation.lineHomes],
    [prior.lines,prior.districts,prior.fleet,prior.people,prior.units,prior.homes]);
  assert.equal(nation.noRetailOrigin,nation.rural);
  assert(rows.every(r=>r.kind!=='rural'||r.originStores===0));
  assert(rows.every(r=>r.kind!=='local'||r.originStores>0));
  return {version:1,mode:'offline-comparison',pin:source.pin,sourceHashes,
    scenarios,thresholds,doorCensus:census.stats,unique:housing.unique.all,nation,unprotected,
    priorities:grouped(rows,'priority'),previousReview:grouped(rows,'held'),kinds:grouped(rows,'kind'),
    cities:grouped(rows,'city'),districts:grouped(rows,'district'),rows};
}
if(import.meta.main){
  const [doors,housing,out]=process.argv.slice(2);
  assert(out,'CITY_NATIONAL=1 node corridors/screen.mjs DOOR_DIR TWO_STOPS_JSON OUT');
  const report=screen(corridorSource(doors,housing));
  put(out,report);
  const {nation,unprotected,thresholds,priorities}=report;
  console.log(JSON.stringify({digest:hash(report),nation,unprotected,thresholds,priorities}));
}
