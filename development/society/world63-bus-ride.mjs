import {dualPhaseV1} from './world-clock-contract.mjs';

// A compact certificate of the exact officially compiled 6 路 route.
// Tested against compilePhysicalBus(region(...),apricotBus); no dynamic
// Player-facing coordinates, claims of rendered cars, or cash enter here.
export const busRouteCertificate=Object.freeze({
 route:'apricot-north-bus:06',name:'杏花北苑 6 路',revision:'apricot6-certificate-v1',
 dwell:9000,cycleMs:140428.4492938785,
 travel:Object.freeze([60954.668688906895,61473.780604971624]),
 stops:Object.freeze([
  Object.freeze({name:'杏花北苑',x:7898820,y:8364449}),
  Object.freeze({name:'杏花北苑西南站',x:7895460,y:8367329})
 ])
});
const b=busRouteCertificate,natural=n=>Number.isSafeInteger(n)&&n>=0;
const idIsValid=id=>typeof id==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(id);
const allowed=(a,keys)=>Object.keys(a).every(k=>keys.includes(k));
function schedule(cycle,index){
 if(!natural(cycle)||index!==0&&index!==1)return null;
 const base=cycle*b.cycleMs,second=b.dwell+b.travel[0];
 const doorBegin=base+(index?second:0),doorEnd=doorBegin+b.dwell;
 const arrival=Math.ceil(base+(index?b.cycleMs:second));
 if(!natural(arrival)||!Number.isFinite(doorBegin))return null;
 return {run:b.route+':'+cycle+':'+index,doorBegin,doorEnd,arrival}
}
function normalizeJourney(record,generation){
 if(!record||record.generation!==generation||record.revision!==b.revision||record.route!==b.route||
  !idIsValid(record.id)||!natural(record.boardedMotion))return null;
 const q=schedule(record.cycle,record.origin),from=b.stops[record.origin],to=b.stops[1-record.origin];
 if(!q||record.run!==q.run||record.boardedMotion<q.doorBegin||record.boardedMotion>=q.doorEnd||
  record.arrivalMotion!==q.arrival)return null;
 return {id:record.id,generation,revision:b.revision,route:b.route,vehicle:b.route,
  run:q.run,cycle:record.cycle,origin:record.origin,from:from.name,to:to.name,stops:[from.name,to.name],
  boardedMotion:record.boardedMotion,arrivalMotion:q.arrival,fare:0};
}
export function busRideView(p){
 const generation=p.generation??0;
 const active=normalizeJourney(p.busJourney,generation),last=normalizeJourney(p.busLastArrival,generation);
 return {...(active?{busJourney:active}:{}),...(last&&natural(p.busLastArrival.confirmedMotion)&&
  p.busLastArrival.confirmedMotion>=last.arrivalMotion?{busLastArrival:{...last,confirmedMotion:p.busLastArrival.confirmedMotion}}:{})}
}
export function officialBusRide(s,p,a,spot,check,clock){
 const generation=p.generation??0,phase=clock?.motionMs;
 check(clock?.protocol===dualPhaseV1&&clock.paused===false&&natural(phase),'公交正式运行时钟尚未确认');
 check(natural(generation)&&a.generation===generation,'角色已经变更');
 const current=normalizeJourney(p.busJourney,generation);
 if(a.op==='arrive'){
  check(allowed(a,['type','op','ride','generation','request'])&&current&&current.id===a.ride,'未找到本人的有效公交乘程');
  check(phase>=current.arrivalMotion,'公交尚未到站');
  p.busLastArrival={...p.busJourney,confirmedMotion:phase};
  delete p.busJourney;
  return [0,'已核实杏花北苑 6 路到站 · '+current.to];
 }
 check(a.op==='board'&&allowed(a,['type','op','route','run','from','to','generation','request'])&&
  a.route===b.route&&idIsValid(a.request),'当前仅核验杏花北苑 6 路');
 check(!current,'已有公交乘程，请先确认到站');
 check(!p.tram&&!p.ride&&!(p.flight?.until>s.now)&&!(p.railJourney?.motionProtocol?
  p.railJourney.arriveMotion>phase:p.railJourney?.until>s.now)&&
  !(p.metro2Journey&&p.metro2Journey.generation===generation),'请先结束其他在途行程');
 const index=b.stops.findIndex(stop=>stop.name===a.from);
 check(index>=0&&a.to===b.stops[1-index]?.name,'公交站序不匹配');
 const cycle=Math.floor(phase/b.cycleMs),q=schedule(cycle,index),place=b.stops[index];
 check(q&&a.run===q.run&&phase>=q.doorBegin&&phase<q.doorEnd,'实车未在本站停稳开门');
 // Presence is the existing signed-in location check, not a seat itself.
 // Never charge a fare or treat the client's x/y, claimed time or seat as proof.
 check(spot?.room==='street'&&spot.generation===generation&&natural(spot.x)&&natural(spot.y)&&Math.hypot(spot.x-place.x,spot.y-place.y)<29,
  '请走到实际候车点，等位置同步');
 p.busJourney={id:a.request,generation,revision:b.revision,route:b.route,run:q.run,cycle,origin:index,
  boardedMotion:phase,arrivalMotion:q.arrival};
 return [0,'已核验杏花北苑 6 路免费乘程 · '+place.name];
}
