// Housing-unit-weighted time is an exposure measure. PassengerTrips is
// independent of it and does not represent a ticket or a train count.
import assert from 'node:assert/strict';
import {ruralReplacements} from './replacement.mjs';
import {sizing} from './schedule.mjs';

const hour=3600000;
const sum=(rows,f)=>rows.reduce((n,v)=>n+f(v),0);
const round=x=>Math.round(x*1000)/1000;
const avg=(rows,f)=>rows.length?sum(rows,f)/rows.length:0;
const totals=(rows,f)=>Object.fromEntries([...Map.groupBy(rows,f)].map(([k,v])=>[k,v.length]));
const keyOf=rows=>new Map(rows.map(q=>[q.line,q]));
function weighted(values,k){
  const units=sum(values,t=>t.units);
  assert(units>0);
  return Math.round(sum(values,t=>t[k]*t.units)/units);
}
function measureDoorTimes(access,r,old){
  const {samples}=access,legs=[];
  let reviewHomes=0,reviewUnits=0,lateHomes=0,lateUnits=0;
  for(const [there,back,n] of samples){
    let long=false,late=false;
    for(let i=0;i<2;i++){
      const foot=i?back:there,before=old.old[i].expectedMs+foot,after=r.legs[i].meanMs+foot;
      const worst=r.legs[i].worstMs+foot;
      assert([before,after,worst].every(Number.isFinite)&&after<=worst);
      long||=worst>hour;late||=after>hour;
      legs.push({before,after,worst,units:n});
    }
    if(long){reviewHomes++;reviewUnits+=n}
    if(late){lateHomes++;lateUnits+=n}
  }
  const homes=samples.length,units=sum(samples,t=>t[2]);
  const worstMs=Math.max(...legs.map(t=>t.worst)),beforeMs=weighted(legs,'before'),afterMs=weighted(legs,'after');
  const maxByDirection=r.legs.map((leg,i)=>leg.worstMs+Math.max(...samples.map(t=>t[i])));
  return {homes,units,worstMs,maxByDirection,beforeMs,afterMs,changeMs:afterMs-beforeMs,
    reviewHomes,reviewUnits,lateHomes,lateUnits,overHour:worstMs>hour};
}
export function estimates(rows,dispatch,history,access){
  const lines=keyOf(rows),prior=keyOf(history.rows),walk=keyOf(access.rows),out=[];
  const {groups,retained}=dispatch;
  const fleet=[];
  for(const g of groups){
    const services=ruralReplacements(g);
    const cost=services[0].cost;
    const shared=services.length>1;
    const m={key:g.key,city:g.city,district:g.district,fleet:g.fleet,shared,
      lines:services.map(q=>q.lineId),period:g.period,headwayMs:services[0].headwayMs,
      phaseMs:g.phaseMs,dispatchTag:g.dispatchTag,...cost};
    delete m.allocatedM;delete m.directM;delete m.allocationShare;delete m.allocatedPrice;
    delete m.allocatedVehicleKmPerMotionHour;
    assert(Math.abs(sum(services,q=>q.cost.allocationShare)-1)<1e-6);
    assert(Math.abs(sum(services,q=>q.cost.allocatedM)-m.cycleM)<1e-4);
    fleet.push(m);
    for(const q of services){
      const line=q.lineId,row=lines.get(line),old=prior.get(line),foot=walk.get(line);
      assert(row&&!row.protect.length&&row.pairs.length===1&&foot&&!foot.reason);
      assert.deepEqual(row.stops.map(s=>s.id),q.stops.map(s=>s.anchorId));
      const timing=measureDoorTimes(foot,q,old);
      assert.equal(timing.homes,row.pairs[0].homes);assert.equal(timing.units,row.pairs[0].units);
      const fare=old.old.map(t=>t.fare);
      const peaks=[.1,.25,.5,1].map(share=>{
        const requests=row.tripScenarios.projected*sizing.busiest*share;
        return {share,requests:round(requests),load:round(requests/cost.seatsPerDirectionPerMotionHour),
          exceedsSeats:requests>cost.seatsPerDirectionPerMotionHour};
      });
      out.push({line,district:row.district,key:g.key,shared,shop:row.pairs[0].shop,people:row.people,
        trains:row.fleet,oldKmPerMotionHour:row.trainKmPerMotionHour,projected:row.tripScenarios.projected,
        priorHeadwayMs:row.headwayMs,headwayMs:q.headwayMs,fare,baseBusCoins:1,peaks,timing,
        entranceWalkM:q.stops.map(s=>s.walkM),worstGateMs:q.legs.map(s=>s.worstMs),
        allocatedVehicleKmPerMotionHour:q.cost.allocatedVehicleKmPerMotionHour,
        allocatedPrice:q.cost.allocatedPrice,seatRate:cost.seatsPerDirectionPerMotionHour});
    }
  }
  assert.equal(new Set(out.map(q=>q.line)).size,out.length);
  assert.equal(out.length+retained.size,rows.length);
  const kept=rows.filter(q=>retained.has(q.line)).map(q=>({line:q.line,district:q.district,reason:retained.get(q.line)}));
  const wavg=k=>Math.round(sum(out,q=>q.timing[k]*q.timing.units)/Math.max(1,sum(out,r=>r.timing.units)));
  const hours=q=>q.timing.overHour;
  const msMax=(values,f)=>values.reduce((m,v)=>Math.max(m,f(v)),0);
  const moved=sum(fleet,q=>q.vehicleKmPerMotionHour);
  const price=sum(fleet,q=>q.groupPrice);
  assert(Math.abs(sum(out,q=>q.allocatedPrice)-price)<.01);
  assert(Math.abs(sum(out,q=>q.allocatedVehicleKmPerMotionHour)-moved)<.01);
  const summary={covered:out.length,kept:kept.length,retained:totals(kept,q=>q.reason),
    districts:new Set(out.map(q=>q.district)).size,cities:new Set(fleet.map(q=>q.city)).size,
    homes:sum(out,q=>q.timing.homes),units:sum(out,q=>q.timing.units),projectedResidents:sum(out,q=>q.people),
    groups:fleet.length,interlinedGroups:fleet.filter(q=>q.shared).length,sharedRoutes:out.filter(q=>q.shared).length,
    vehicleCount:sum(fleet,q=>q.vehicles),taxibuses:sum(fleet.filter(q=>q.fleet==='v-taxibus'),q=>q.vehicles),
    midibuses:sum(fleet.filter(q=>q.fleet==='v-port'),q=>q.vehicles),vehicleCapital:price,
    formerTrains:sum(out,q=>q.trains),priorTrainKmPerMotionHour:round(sum(out,q=>q.oldKmPerMotionHour)),
    roadKmPerMotionHour:round(moved),throughKmPerMotionHour:round(sum(fleet,q=>q.sharedM*3600/q.headwayMs)),
    priorMeanMs:wavg('beforeMs'),meanMs:wavg('afterMs'),changeMs:wavg('changeMs'),
    meanHeadwayMs:Math.round(avg(out,q=>q.headwayMs)),priorMeanHeadwayMs:Math.round(avg(out,q=>q.priorHeadwayMs)),
    maxHeadwayMs:msMax(out,q=>q.headwayMs),maxAccessM:round(msMax(out,q=>Math.max(...q.entranceWalkM))),
    maxMs:msMax(out,q=>q.timing.worstMs),meanOverHourLines:out.filter(q=>q.timing.lateHomes>0).length,
    worstOverHourLines:out.filter(hours).length,worstOverHourHomes:sum(out,q=>q.timing.reviewHomes),
    worstOverHourUnits:sum(out,q=>q.timing.reviewUnits),
    demand:[.1,.25,.5,1].map((share,k)=>({share,aboveSeats:out.filter(q=>q.peaks[k].exceedsSeats).length})),
    highestSeatLoad:msMax(out,q=>q.peaks[1].load)};
  return {summary,rows:out,fleet,retained:kept,
    overHour:out.filter(hours).sort((a,b)=>b.timing.worstMs-a.timing.worstMs).map(q=>q.line)};
}
