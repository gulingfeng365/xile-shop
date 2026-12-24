// Run with CITY_NATIONAL=1. --all-stops covers all starts.
// --blocked-exit reverses the obstacle scenario to exercise the final walk.
// --both blocks the nearest boarding and exit platforms simultaneously.
// --guards also checks closed access, a changed scope and loss of the original bus.
// No game account or deployment. Use real route geometry and a controlled
// obstruction at the nearest stop to exercise the asynchronous page planner.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {survey} from '../site/city2d-crosstown-survey.js';
import {crosstown} from '../site/city2d-crosstown.js';
import {metre} from '../site/city2d-grid.js';
import {throughCandidates,sameRun} from '../site/city2d-through-service.js';
import {findFootPath} from '../site/city2d-journey-guide.js';
import {saveBusQueue,takeBusQueue} from '../site/city2d-visual-return.js';
import {persistBoardedRide,readBoardedRide,restoreBoardedRide,boardedBusShouldAlight} from '../site/city2d-bus-ride-resume.js';
import {verifyBusContinuation,walkingConnectionDistance,longWalkingConnection} from '../site/city2d-traffic-clock.js';
const src=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const begin=src.indexOf('function* surveyBoardingWalk('),end=src.indexOf('function previewBusServices(',begin);
assert.ok(begin>=0&&end>begin);
const search=runInNewContext(src.slice(begin,end)+'\nsurveyBusWalks',{findFootPath});
const all=process.argv.includes('--all-stops'),stations=new Map();
const list=Object.keys(survey).map(id=>{
 const [city,number]=id.split('|').map(Number);
 return {city,number,hub:id+'站',name:id+'路'}
});
const n=crosstown({list},stations);
const platform=name=>n.point(stations.get(name));
const both=process.argv.includes('--both'),blockedExit=both||process.argv.includes('--blocked-exit');
const guards=process.argv.includes('--guards'),otherScope='b'.repeat(64);
const stats={blockedExit,both,guards,lines:0,checks:0,alternate:0,otherPair:0,noRoute:0};
const advance=runInNewContext(src.slice(src.indexOf('function continueCityBus('),
 src.indexOf('if(world63OwnerPlay)for(',src.indexOf('function continueCityBus(')))+'\ncontinueCityBus');
const scope='a'.repeat(64),world={busGroundRevision:()=>1};
const continues=(a,b)=>sameRun(n.book,a,b);
const poseAt=(key,t)=>n.at(world,t,key);
function validateChain(plan,from,to,passable){
 const memory=new Map();
 const storage={setItem:(k,v)=>memory.set(k,v),getItem:k=>memory.get(k),removeItem:k=>memory.delete(k)};
 const destination={name:'门口',...to};
 const trip={...plan,state:'approach',scope,destination,index:0,leg:plan.legs[0]};
 let pose={scene:'auto',...from,at:50};
 saveBusQueue(()=>storage,scope,pose,trip,null,true,continues);
 if(guards){
  assert.equal(takeBusQueue(()=>storage,otherScope,pose,continues),null);
  saveBusQueue(()=>storage,scope,pose,trip,null,true,continues);
  assert.equal(takeBusQueue(()=>storage,scope,{...pose,x:pose.x+1},continues),null);
  saveBusQueue(()=>storage,scope,pose,trip,null,true,continues);
 }
 const walking=takeBusQueue(()=>storage,scope,pose,continues);
 assert.equal(walking?.state,'verify-approach');
 assert.equal(walking.runToStop,true);
 assert.equal(walking.legs.length,plan.legs.length);
 const leg=walking.leg,key=leg.line.route,curb=platform(leg.from);
 assert.ok(passable(curb.x,curb.y));
 pose={scene:'auto',...curb,at:100};
 walking.state='wait';
 saveBusQueue(()=>storage,scope,pose,walking,{planned:leg,route:key,from:leg.from,to:leg.to},true,continues);
 const queue=takeBusQueue(()=>storage,scope,pose,continues);
 assert.equal(queue?.state,'verify-wait');
 assert.equal(queue.runAfterWait,true);
 assert.equal(takeBusQueue(()=>storage,scope,pose,continues),null);
 const t=n.next(7200000,key,leg.from),bus=poseAt(key,t);
 assert.ok(bus.stopped&&bus.atStop===leg.from&&bus.nextStop===leg.to);
 assert.equal(bus.footX,curb.x);
 assert.equal(bus.footY,curb.y);
 const line={...leg.line,throughVehicle:bus.vehicleId,throughTo:plan.to};
 const initial={scope,from:leg.from,to:leg.to,key,line,serviceRevision:1,
  arrivalPhase:bus.arrivalPhase,lastPhase:t,wallAt:100,runAfterRide:true};
 assert.ok(persistBoardedRide(storage,scope,initial,queue));
 const saved=readBoardedRide(storage,scope);
 assert.equal(saved.autoTrip.legs.length,plan.legs.length);
 if(guards){
  assert.equal(readBoardedRide(storage,otherScope),null);
  assert.equal(restoreBoardedRide(saved,otherScope),null);
  if(plan.legs.length>1){
   for(const missing of [
    ()=>null,
    (route,time)=>({...poseAt(route,time),vehicleId:'different'}),
    (route,time)=>({...poseAt(route,time),stopped:false}),
    (route,time)=>({...poseAt(route,time),groundRevision:2})
   ]){
    const held=restoreBoardedRide(saved,scope);
    advance(held,held.arrivalPhase,n.book,missing);
    assert.equal(held.key,key);
    assert.equal(held.arrivalPhase,bus.arrivalPhase);
   }
  }
 }
 const ride=restoreBoardedRide(saved,scope);
 assert.ok(ride.runAfterRide);
 for(let i=1;i<plan.legs.length;i++){
  advance(ride,ride.arrivalPhase,n.book,poseAt);
  assert.equal(ride.key,plan.legs[i].line.route);
 }
 assert.equal(ride.to,plan.to);
 assert.equal(n.arrived(world,ride.arrivalPhase-1,ride),null);
 const end=n.arrived(world,ride.arrivalPhase,ride);
 assert.ok(end&&boardedBusShouldAlight({ride,phase:ride.arrivalPhase,proof:end}));
 assert.equal(end.x,plan.checkedEnd.x);
 assert.equal(end.y,plan.checkedEnd.y);
 const terrain={width:18000000,walkable:passable};
 const continuation=verifyBusContinuation({...saved.autoTrip,index:plan.legs.length,
  actualAlight:{name:ride.to,...end}},end,{currentScope:scope,
  walk:(a,b)=>walkingConnectionDistance(a,b,terrain),
  verifiedLongWalking:(a,b)=>longWalkingConnection(a,b,terrain)});
 assert.equal(continuation.kind,'last');
 assert.equal(continuation.point.x,to.x);
 assert.equal(continuation.point.y,to.y);
}
function check(e,base,k,count){
 const first=base+k,last=base+count;
 const board=first+Number(!blockedExit||both),alight=last-Number(blockedExit);
 const start=n.point(e.stops[first]),finish=n.point(e.stops[last]);
 const near=(a,b)=>({x:a.x+.49*(b.x-a.x),y:a.y});
 const from=near(start,n.point(e.stops[board])),to=near(finish,n.point(e.stops[alight]));
 const options=throughCandidates(n,from,to,3000*metre);
 const passable=(x,y)=>(board===first||Math.hypot(x-start.x,y-start.y)>32)&&
  (alight===last||Math.hypot(x-finish.x,y-finish.y)>32);
 const preview=walkable=>{
  const it=search(from,to,options,platform,{width:18000000,passable:walkable,roadway:()=>0});
  let step;
  do step=it.next();while(!step.done);
  return step.value
 };
 if(guards){
  const closed=new Set(options.map(c=>{
   const p=platform(c.from);return p.x+','+p.y
  }));
  assert.equal(preview((x,y)=>!closed.has(x+','+y)),null);
 }
 stats.checks++;
 const plan=preview(passable);
 if(!plan){if(!stats.noRoute)console.log('no route',e.id,base,k,count);stats.noRoute++;return}
 assert.ok(plan.walkingDistance<Math.hypot(to.x-from.x,to.y-from.y));
 assert.ok(passable(plan.checkedStart.x,plan.checkedStart.y));
 assert.ok(passable(plan.checkedEnd.x,plan.checkedEnd.y));
 assert.equal(plan.accessProof.points.at(-1)[0],plan.checkedStart.x);
 assert.equal(plan.accessProof.points.at(-1)[1],plan.checkedStart.y);
 assert.equal(n.journey(plan.line.route,plan.to).count,plan.legs.length);
 validateChain(plan,from,to,passable);
 if(plan.from===e.stops[board].name&&plan.to===e.stops[alight].name)stats.alternate++;
 else stats.otherPair++;
}
for(const e of n.book.list){
 const count=e.legs.length/2;
 for(const base of [0,count+1]){
  for(let k=0;k<count-(both?2:1);k+=all?1:count)check(e,base,k,count)
 }
 if(++stats.lines%100===0)console.log(JSON.stringify(stats));
}
console.log(JSON.stringify({...stats,done:true}));
assert.equal(stats.noRoute,0);
