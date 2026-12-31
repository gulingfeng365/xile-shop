// Repeatable travel-time and distance diagnostics only. No fare model,
// assumed load factor, payroll rate or operator revenue is used here.
import assert from 'node:assert/strict';
import {airports} from '../../../../site/city2d-rebuild-air-airport.js';
import {airSupply} from '../../../../site/city2d-rebuild-air-dispatch.js';
import {airGap} from '../../../../site/city2d-rebuild-air-geometry.js';
import {airConnections,airChangeAllowanceMs} from '../../../../site/city2d-rebuild-air-connections.js';

const {revision,cycleMs}=airSupply(),sampleCount=24;
const minutes=t=>Math.round(t/600)/100;
const stats=values=>{
  const sorted=values.slice().sort((a,b)=>a-b);
  const q=p=>sorted[Math.ceil(p*sorted.length)-1];
  return {min:sorted[0],p50:q(.5),p95:q(.95),max:sorted.at(-1)};
};
const kilometres=path=>path.legs.reduce((n,v)=>n+Math.round(v.run.km*1000),0)/1000;
const direct=[],via=[],choice=[],arrival=[],nondirect=[],delays=[];
const detours=[];let twice=0;
let corridorCount=0,preferredTransfer=0,both=0,changedExpress=0,alternate=0,longer=0,shorter=0;
for(const from of airports)for(const to of airports){
  if(from===to)continue;
  const gapKm=airGap(from.point,to.point)/1000;
  let methods=null,first=null;
  for(let k=0;k<sampleCount;k++){
    const nowMs=cycleMs+Math.floor(k*cycleMs/sampleCount);
    const rows=airConnections(from.id,to.id,nowMs,{door:true});
    const ids=rows.map(p=>p.change?.siteId??null).sort();
    if(methods===null){methods=ids;corridorCount+=rows.length}
    assert.deepEqual(ids,methods);
    const best=rows[0],nonstop=rows.find(q=>!q.change);
    assert.ok(best);
    for(const route of rows){
      assert.ok(route.latestStartMs>=nowMs);
      if(route.change){
        const [a,b]=route.legs;
        assert.ok(a.outsideMs+route.change.walkMs+airChangeAllowanceMs<=b.latestDeskMs);
        assert.ok(a.returning.reverse&&!b.transfer.reverse);
        changedExpress++;
      }
    }
    if(!k)first=nonstop??best;
    if(nonstop&&rows.length>1)both++;
    if(nonstop&&best.change)preferredTransfer++;
    if(k===0){
      (nonstop?direct:via).push([from.id,to.id]);
      if(rows.length>1)choice.push([from.id,to.id]);
      if(!nonstop){
        const shortestKm=Math.min(...rows.map(kilometres));
        if(shortestKm>=2*gapKm)twice++;
        detours.push({from:from.name,to:to.name,straightKm:Math.round(gapKm*10)/10,shortestKm,
          ratio:Math.round(shortestKm/gapKm*100)/100});
      }
    }
    const elapsed=minutes(best.arrivalMs-nowMs);
    arrival.push(elapsed);
    if(!nonstop)nondirect.push(elapsed);
    if(best.change)delays.push(minutes(best.legs[1].run.departMs-best.legs[0].run.arriveMs));
    if(rows.length>1&&rows.some(q=>kilometres(q)<kilometres(best)))longer++;
    if(rows.length>1&&rows.some(q=>kilometres(q)>kilometres(best)))shorter++;
    if(!nonstop&&best.change.siteId!==first.change.siteId)alternate++;
  }
}
const pairs=airports.length*(airports.length-1);
assert.equal(pairs,direct.length+via.length);
detours.sort((a,b)=>b.ratio-a.ratio);
console.log(JSON.stringify({
  revision,cycleMs,sampleCount,sampleStepMs:cycleMs/sampleCount,airChangeAllowanceMs,
  directed:{pairs,direct:direct.length,oneChangeOnly:via.length,alternatives:choice.length,corridorCount},
  samples:{total:arrival.length,directAndTransfer:both,transferFasterThanDirect:preferredTransfer,
    changedExpress,alternateHub:alternate,
    firstArrivalLongerKmThanAlternative:longer,firstArrivalShorterKmThanAlternative:shorter},
  minutes:{firstArrivalAtDoor:stats(arrival),firstArrivalWithoutDirect:stats(nondirect),
    firstArrivalStopoverParkingToPushback:stats(delays)},
  oneChangeOnly:{twiceDoorDistance:twice,
    longestDetours:detours.slice(0,6)},
},null,2));
