// Run with CITY_NATIONAL=1. --all-stops covers all starts.
// --blocked-exit reverses the obstacle scenario to exercise the final walk.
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
const blockedExit=process.argv.includes('--blocked-exit');
const stats={blockedExit,lines:0,checks:0,alternate:0,anotherRoute:0,noRoute:0};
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
 const blocked=blockedExit?last:first,adjacent=blockedExit?last-1:first+1;
 const a=n.point(e.stops[blocked]),b=n.point(e.stops[adjacent]);
 const near={x:a.x+.49*(b.x-a.x),y:a.y};
 const from=blockedExit?n.point(e.stops[first]):near;
 const to=blockedExit?near:n.point(e.stops[last]);
 const options=throughCandidates(n,from,to,3000*metre);
 const passable=(x,y)=>Math.hypot(x-a.x,y-a.y)>32;
 const it=search(from,to,options,platform,{width:18000000,passable,roadway:()=>0});
 let step;
 do step=it.next();while(!step.done);
 stats.checks++;
 const plan=step.value;
 if(!plan){stats.noRoute++;return}
 assert.ok(plan.walkingDistance<Math.hypot(to.x-from.x,to.y-from.y));
 assert.ok(passable(plan.checkedStart.x,plan.checkedStart.y));
 assert.ok(passable(plan.checkedEnd.x,plan.checkedEnd.y));
 assert.equal(plan.accessProof.points.at(-1)[0],plan.checkedStart.x);
 assert.equal(plan.accessProof.points.at(-1)[1],plan.checkedStart.y);
 assert.equal(n.journey(plan.line.route,plan.to).count,plan.legs.length);
 validateChain(plan,from,to,passable);
 const board=blockedExit?first:adjacent,alight=blockedExit?adjacent:last;
 if(plan.from===e.stops[board].name&&plan.to===e.stops[alight].name)stats.alternate++;
 else stats.anotherRoute++;
}
for(const e of n.book.list){
 const count=e.legs.length/2;
 for(const base of [0,count+1]){
  for(let k=0;k<count-1;k+=all?1:count)check(e,base,k,count)
 }
 if(++stats.lines%100===0)console.log(JSON.stringify(stats));
}
console.log(JSON.stringify({...stats,done:true}));
assert.equal(stats.noRoute,0);
