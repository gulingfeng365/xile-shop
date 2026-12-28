// Offline one-day change of transport only. No fare, lease, presence or work
// receipt. A failed round trip leaves the original walking schedule intact.
import settlements from '../../../design/world/settlements.json' with {type:'json'};
import {national,pixelsPerKm} from '../../../site/city2d-grid.js';
import {catalog,busBodies,extended} from '../../../site/city2d-catalog.js';
import {scheduledBusRiders} from '../../../site/city2d-npc-street-mobility.js';
import {crosstown} from '../../../site/city2d-crosstown.js';
import {districtCommute,surveyedCorridor} from './national-commute.mjs';
import {crossPassengerService,busPassengerCall,createPassengerFlow,advancePassengerFlow} from './world63-passenger-flow.mjs';

const ms=60000,checks=(x,s)=>{if(!x)throw RangeError('ridership '+s)};
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const cores=new Map(settlements.filter(p=>p.kind==='main').map(p=>[p.id,p]));
const cache=new Map();
// Same body-to-catalogue match as world63-bus-inventory. These are isolated
// seats; the live vehicle's external occupancies are not available here.
const models=extended.filter(row=>{
 const v=catalog[row[4]],body=busBodies['公交'];
 return v?.body==='bus'&&2*v.model[0]===body[0]&&2*v.model[1]===body[1]&&v.model[3]===body[2];
});
export const dailyBusCapacity=models.length===1&&models[0][4]==='v-city'?models[0][5]:0;
const capacity=dailyBusCapacity;
const point=({x,y})=>[x/pixelsPerKm,y/pixelsPerKm];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const duration=path=>Math.ceil(path.slice(1).reduce((t,b,i)=>t+distance(path[i],b),0)*ms/.075);

// Keep the model's access paths separate from surveyed platform coordinates.
// Cross to the opposite platform via the two four-lane zebra offsets, never
// by assuming that the two directions share a curb.
function transfer(a,b){
 const [west,east]=a[0]<b[0]?[a,b]:[b,a];
 const x=(west[0]+east[0])/2,y=(west[1]+east[1])/2,z=166/pixelsPerKm;
 const path=[west,[west[0],y+z],[x+z,y+z],[x+z,y-z],[east[0],y-z],east];
 return a===west?path:path.reverse();
}
function network(p){
 if(cache.has(p.id))return cache.get(p.id);
 const corridor=surveyedCorridor(p);
 if(!corridor)return null;
 const {source,index,points}=corridor,cross=crosstown({list:[source]},new Map());
 const entry=cross.book.list[0],count=entry.legs.length;
 if(index===0||index>=count/2-1)return null; // only paired, non-terminal boarding doors
 const {plan}=districtCommute({district:p.districtId,places:[p]});
 const paths=new Map();
 for(const sector of [0,10]){
  const r=plan(0,sector,0,0);
  if(!r.reachable||r.homeBasis!=='surveyed-curbs')continue;
  const [west,east,reverseEast,reverseWest]=points;
  const path={home:r.home,work:r.work,access:[r.home,west],last:[east,r.work],
   reverseAccess:[r.work,...transfer(east,reverseEast)],reverseLast:[...transfer(reverseWest,west),r.home]};
  // An aggregate duration must identify exactly one pair of doors.
  paths.set(r.walkMinutes,paths.has(r.walkMinutes)?null:path);
 }
 const n={cross,entry,paths,out:index,back:count-1-index};
 cache.set(p.id,n);
 return n;
}

// Use the existing isolated timetable's 1:1 motion clock. Sample the matching
// physical run at both doors and in flight, not just an advertised headway.
function service(n,direction,queueMs){
 const {cross,entry}=n,i=direction===1?n.out:n.back,leg=entry.legs[i],next=entry.legs[i+1];
 let t=cross.next(queueMs,leg.key,leg.from);
 if(!Number.isFinite(t))return null;
 let bus=cross.at({},t,leg.key);
 if(!bus)return null;
 // Keep the existing scheduled passenger's opening and boarding phases.
 if(bus.legElapsed>6400){
  t=cross.next(bus.arrivalPhase,leg.key,leg.from);
  bus=Number.isFinite(t)&&cross.at({},t,leg.key);
  if(!bus)return null;
 }
 const boardMs=Math.ceil(t-bus.legElapsed+6400),alightMs=Math.ceil(bus.arrivalPhase);
 if(boardMs<queueMs||boardMs-queueMs>12*ms||alightMs<=boardMs)return null;
 const enter=cross.at({},boardMs,leg.key),exit=cross.at({},alightMs,next.key);
 const middle=Math.floor((boardMs+alightMs)/2),moving=cross.at({},middle,leg.key);
 if(!enter||!exit||!moving||moving.stopped||enter.vehicleId!==bus.vehicleId||
   moving.vehicleId!==bus.vehicleId||exit.vehicleId!==bus.vehicleId||enter.atStop!==leg.from||
   exit.atStop!==leg.to||enter.nextStop!==leg.to)return null;
 const onboard=scheduledBusRiders([moving],middle).onboard;
 if(!onboard.length||onboard.some(r=>r.vehicle!==bus.vehicleId||r.stop!==leg.to))return null;
 const reserved=onboard.length;
 if(reserved>=capacity)return null;
 const spec=crossPassengerService(entry,direction,{capacity,vehicleIds:[bus.vehicleId]});
 const board=busPassengerCall(spec,enter,{reserved}),alight=busPassengerCall(spec,exit);
 if(!board||board.alightOnly||!alight||board.stop!==leg.from||alight.stop!==leg.to)return null;
 return {spec,board,alight,leg:{vehicleId:bus.vehicleId,route:leg.key,from:leg.from,to:leg.to,
  stopMs:Math.ceil(t-bus.legElapsed),boardMs,alightMs,reserved,queueMs,capacity}};
}

function candidate(n,start,end,walkMinutes){
 const path=n.paths.get(walkMinutes);
 if(!path)return null;
 const outbound=service(n,1,(start-16)*ms);
 const inbound=service(n,-1,end*ms+duration(path.reverseAccess));
 if(!outbound||!inbound)return null;
 const out={...outbound.leg,departMs:outbound.leg.queueMs-duration(path.access),
  arriveMs:outbound.leg.alightMs+duration(path.last),access:path.access,last:path.last};
 const back={...inbound.leg,departMs:end*ms,arriveMs:inbound.leg.alightMs+duration(path.reverseLast),
  access:path.reverseAccess,last:path.reverseLast};
 if(out.arriveMs>start*ms||back.arriveMs>Math.max(1080,end+walkMinutes)*ms)return null;
 return {outbound,inbound,out,back};
}

// Replay the selected load for each actual vehicle with the same isolated
// queue, capacity and alighting rules used by the full passenger schedule.
function confirmed(run){
 const {spec,board,alight,leg,groups,count}=run;
 const state=createPassengerFlow({services:[spec],population:count});
 let s=state;
 for(const [id,group] of groups.sort((a,b)=>a.queueMs-b.queueMs).entries()){
  s=advancePassengerFlow(s,{nowMs:group.queueMs,arrivals:[{id:'workers-'+id,count:group.count,
   service:spec.key,from:leg.from,to:leg.to}]});
 }
 s=advancePassengerFlow(s,{nowMs:leg.boardMs,calls:[board]});
 if(s.waiting.length||s.boarded!==count||s.leftBehind||s.vehicles[0]?.load!==count)return false;
 s=advancePassengerFlow(s,{nowMs:leg.alightMs,calls:[alight]});
 return s.completed===count&&s.vehicles.every(v=>v.load===0);
}

function dispatch(row,p){
 const n=network(p),runs=new Map(),groups=[];
 const result={id:p.id,cityId:p.cityId,day:row.day,route:n?.entry.id??null,capacity,
  worked:row.worked,eligible:0,riders:0,walkOnly:row.worked,denied:0,noConnection:0,busLegs:0,trips:[]};
 function ledger(run){
  const key=run.leg.vehicleId;
  if(!runs.has(key))runs.set(key,{...run,groups:[],count:0});
  const v=runs.get(key);
  checks(v.leg.boardMs===run.leg.boardMs&&v.leg.alightMs===run.leg.alightMs,'vehicle conflict');
  return v;
 }
 for(const [flowIndex,[start,end,walkMinutes,count,id]] of row.flows.entries()){
  if(!count||id!==p.id)continue;
  const pair=n&&candidate(n,start,end,walkMinutes);
  if(!pair){result.noConnection+=count;continue}
  result.eligible+=count;
  groups.push({flowIndex,start,end,walkMinutes,count,pair,out:ledger(pair.outbound),back:ledger(pair.inbound),take:0});
 }
 // One matched pair per worker. Round-robin among competing clock/door
 // cohorts. Work is bounded by runs × seats, never by population size.
 groups.sort((a,b)=>a.start-b.start||a.flowIndex-b.flowIndex);
 let changed;
 do{
  changed=false;
  for(const g of groups){
   if(g.take===g.count||g.out.count+g.out.leg.reserved>=capacity||g.back.count+g.back.leg.reserved>=capacity)continue;
   g.take++;g.out.count++;g.back.count++;changed=true;
  }
 }while(changed);
 for(const g of groups)if(g.take){
  for(const [run,leg] of [[g.out,g.pair.out],[g.back,g.pair.back]]){
   leg.seatFirst=(run.seated??leg.reserved)+1;
   run.seated=leg.seatFirst+g.take-1;
   checks(run.seated<=capacity,'seat numbers');
  }
  g.out.groups.push({queueMs:g.pair.out.queueMs,count:g.take});
  g.back.groups.push({queueMs:g.pair.back.queueMs,count:g.take});
 }
 for(const run of runs.values())if(run.count)run.ok=confirmed(run);
 for(const g of groups){
  if(!g.take||!g.out.ok||!g.back.ok)continue;
  result.riders+=g.take;
  result.trips.push({day:row.day,id:p.id,flowIndex:g.flowIndex,first:0,count:g.take,start:g.start,end:g.end,
   walkMinutes:g.walkMinutes,outbound:g.pair.out,inbound:g.pair.back});
 }
 result.denied=result.eligible-result.riders;
 result.walkOnly-=result.riders;
 result.busLegs=2*result.riders;
 return result;
}

// Pass one day's settlement reports in their original order. In each main
// centre, only local posts on this representative corridor are candidates.
// noConnection counts local timing/path mismatches. denied counts persons
// with a viable timetable but no confirmed seat pair. All other districts,
// cross-settlement posts and failed attempts are included in walkOnly.
export function nationalRidership(rows){
 checks(national&&nat(capacity)&&capacity>0,'national bus catalogue');
 checks(Array.isArray(rows)&&rows.length>0,'settlements');
 const cities=[],ids=new Set(),day=rows[0].day;
 const totals={worked:0,eligible:0,riders:0,walkOnly:0,denied:0,noConnection:0,busLegs:0};
 for(const row of rows){
  checks(nat(day)&&day>0&&day===row.day&&!ids.has(row.id)&&nat(row.worked)&&Array.isArray(row.flows),'daily row');
  ids.add(row.id);
  let count=0;
  for(const f of row.flows){
   checks(Array.isArray(f)&&f.length===5&&[480,540,600,660].includes(f[0])&&
    [240,480].includes(f[1]-f[0])&&nat(f[2])&&f[2]>0&&nat(f[3])&&typeof f[4]==='string','flow');
   count+=f[3];
  }
  checks(count===row.worked,'attendance');
  const p=cores.get(row.id);
  if(!p){
   totals.worked+=count;totals.walkOnly+=count;
   continue;
  }
  checks(p.cityId===row.cityId&&p.districtId===row.districtId&&row.center?.[0]===p.center[0]&&
   row.center?.[1]===p.center[1]&&count<=p.population,'residence');
  const city=dispatch(row,p);
  cities.push(city);
  for(const key of Object.keys(totals))totals[key]+=city[key];
 }
 return {day,formal:false,simulated:true,model:'v-city',capacity,totals,cities};
}

// Stable zero-based rank in row.flows[flowIndex], in ascending worker slot
// order. A seat is leg.seatFirst + index - trip.first, scoped to day and
// vehicleId. null means keep the original districtCommute plan unchanged.
export function rideFor(city,flowIndex,index){
 if(!nat(flowIndex)||!nat(index))return null;
 return city?.trips?.find(t=>t.flowIndex===flowIndex&&index>=t.first&&index<t.first+t.count)??null;
}

function walking(path,progress){
 const lengths=path.slice(1).map((b,i)=>distance(path[i],b));
 let remaining=progress*lengths.reduce((a,b)=>a+b,0);
 for(const [i,length] of lengths.entries()){
  if(remaining<=length)return path[i].map((x,k)=>x+(path[i+1][k]-x)*remaining/length);
  remaining-=length;
 }
 return path.at(-1);
}
export function ridershipAt(trip,minute){
 if(!trip)return null;
 checks(Number.isFinite(minute)&&minute>=0&&minute<1440,'time');
 const now=Math.round(minute*ms),{outbound:out,inbound:back}=trip;
 if(now<out.departMs||now>=back.arriveMs)return {activity:'home',mode:'home',position:out.access[0]};
 if(minute>=trip.start&&minute<trip.end)return {activity:'working',mode:'work',position:out.last.at(-1)};
 const leg=minute<trip.start?out:back;
 const activity=leg===out?'outbound':'returning';
 if(now<leg.queueMs)return {activity,mode:'walk',position:walking(leg.access,(now-leg.departMs)/(leg.queueMs-leg.departMs))};
 if(now<leg.boardMs)return {activity,mode:'waiting',position:leg.access.at(-1)};
 if(now<leg.alightMs){
  const n=network(cores.get(trip.id)),bus=n.cross.at({},now,leg.route);
  if(!bus||bus.vehicleId!==leg.vehicleId)return null;
  return {activity,mode:'bus',vehicleId:leg.vehicleId,position:point(bus)};
 }
 if(now<leg.arriveMs)return {activity,mode:'walk',position:walking(leg.last,(now-leg.alightMs)/(leg.arriveMs-leg.alightMs))};
 return {activity,mode:'waiting',position:leg.last.at(-1)};
}
