// Optional isolated capacity experiment on one surveyed pair of platforms.
// Never mixed into districtCommute's population loop. No operational claim.
import {crosstown} from '../../../site/city2d-crosstown.js';
import {createPassengerSchedule,advancePassengerSchedule} from './world63-passenger-flow-schedule.mjs';
import {surveyedCorridor} from './national-commute.mjs';

const ms=60000;
const walk=([x,y],[a,b])=>Math.ceil((Math.abs(x-a)+Math.abs(y-b))/.075)*ms;

// All riders must refer to a single catchment and shift, and supply a unique
// local slot. A tie at the same platform favours an incumbent. New arrivals
// must still queue behind those already waiting. One synthetic clock, 1:1.
export function replayCommuteBus(place,riders,capacity){
 const corridor=surveyedCorridor(place);
 if(!corridor)return {formal:false,simulated:true,reason:'no-surveyed-corridor'};
 if(!Number.isSafeInteger(capacity)||capacity<=0||!riders.length)throw RangeError('bus cohort');
 const {source,index,points:[west,east,backEast,backWest]}=corridor;
 const cross=crosstown({list:[source]},new Map()),entry=cross.book.list[0];
 const [out,back]=[entry.legs[index],entry.legs.at(-1-index)];
 const start=riders[0].plan.start*ms,end=start+240*ms,rows=new Map();
 for(const {slot,plan,incumbent} of riders){
  if(!Number.isSafeInteger(slot)||slot<0||rows.has(slot)||typeof incumbent!=='boolean'||
   !plan.reachable||plan.origin!==place.id||plan.destination!==place.id||
   plan.homeBasis!=='surveyed-curbs'||plan.start*ms!==start||plan.end*ms!==end)
   throw RangeError('inconsistent bus rider');
  const fromStop=walk(east,plan.work),toStop=walk(plan.home,west);
  const queue=start-16*ms;
  rows.set(slot,{slot,incumbent,departMs:queue-toStop,waitMs:0,rideMs:0,
   walkMs:toStop,events:[],queue,fromStop,plan});
 }
 const arrivals=(list,leg,direction)=>list.sort((a,b)=>a.queue-b.queue||
  Number(b.incumbent)-Number(a.incumbent)||a.slot-b.slot).map(r=>({
   cid:r.slot,id:direction+'/'+r.slot,service:entry.id+'/'+direction,
   atMs:r.queue,from:leg.from,to:leg.to
  }));
 const observer={allow:()=>true,observe(t,accepted,events){
  for(const {cid,from} of accepted)rows.get(cid).events.push({action:'候车',atMs:t,stop:from});
  for(const {action,ids,vehicleId,stop} of events)for(const cid of ids){
   const r=rows.get(cid),prev=r.events.at(-1);
   if(action==='上车'){
    if(prev.action!=='候车'||prev.stop!==stop)throw Error('invalid boarding');
    r.waitMs+=t-prev.atMs;
   }else{
    if(prev.action!=='上车'||prev.vehicleId!==vehicleId)throw Error('invalid alighting');
    r.rideMs+=t-prev.atMs;
   }
   r.events.push({action,atMs:t,stop,vehicleId});
  }
 }};
 const startMs=start-16*ms;
 let state=createPassengerSchedule({cross,lines:[1,-1].map(direction=>({entry,direction,capacity})),
  population:rows.size,startMs,motionMs:startMs,worldMsPerMotionMs:1,calendarOffsetMs:-480*ms});
 state=advancePassengerSchedule(state,{cross,nowMs:end,arrivals:arrivals([...rows.values()],out,1)},observer);
 const returning=[];
 for(const r of rows.values()){
  if(r.events.length!==3)continue;
  r.walkMs+=r.fromStop;
  r.atWorkMs=r.events[2].atMs+r.fromStop;
  r.onTime=r.atWorkMs<=start;
  const access=walk(r.plan.work,backEast);
  r.walkMs+=access;
  r.queue=Math.max(end,r.atWorkMs)+access;
  returning.push(r);
 }
 state=advancePassengerSchedule(state,{cross,nowMs:end+60*ms,arrivals:arrivals(returning,back,-1)},observer);
 for(const r of rows.values()){
  if(r.events.length===6){
   const egress=walk(backWest,r.plan.home);
   r.walkMs+=egress;
   r.homeMs=r.events[5].atMs+egress;
  }else r.reason=r.queue<end?'missed-shift':'return-incomplete';
 }
 const {boarded,completed,leftBehind}=state.flow;
 return {formal:false,simulated:true,service:entry.id,capacity,boarded,completed,leftBehind,
  riders:[...rows.values()],reason:null};
}
