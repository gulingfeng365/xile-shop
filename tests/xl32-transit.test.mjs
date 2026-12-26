import test from 'node:test';
import assert from 'node:assert/strict';
import {cabMayEnter,dispatchCab,cabFareConfirmed} from '../site/city2d-cab.js';
import {confirmedBusResumePhase} from '../site/city2d-bus-continuation.js';
import {boardedAlightPoint,persistBoardedRide,readBoardedRide,restoreBoardedRide} from '../site/city2d-bus-ride-resume.js';
import {checkpointRailArrival,confirmedPendingRailArrival,railMotionProtocol,railwayElapsed} from '../site/city2d-rail-resume.js';
import {journeyGuide} from '../site/city2d-journey-guide.js';

const scope='a'.repeat(64);
const clock={protocol:railMotionProtocol,motionMs:0,worldMs:250000,paused:false,rate:50,revision:1};
function storage(){
 const data=new Map();
 return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
}

test('small clock jitter holds the last bus phase, larger jumps await reconciliation',()=>{
 const resume=motionMs=>confirmedBusResumePhase({before:5000,wallBefore:100,wallAfter:300,sample:{...clock,motionMs}});
 assert.equal(resume(4950),5000);
 assert.equal(resume(5100),5100);
 assert.equal(resume(2500),null);
 assert.equal(resume(7500),null);
});
test('unusable transfer legs do not displace the accepted seat',()=>{
 const tab=storage(),ride={key:'B1',line:{mode:'公交',route:'B1'},from:'A',to:'B',lastPhase:21,arrivalPhase:400};
 const onward={from:'B',to:'C',line:{mode:'地铁',route:'metro2:B>C'}};
 for(const leg of [onward,{...onward,line:{mode:'地铁'}},{...onward,from:' '},{...onward,line:{mode:'高铁',route:'G102'}}]){
  const trip={scope,index:0,destination:{x:2,y:3},legs:[ride,leg]};
  assert.ok(persistBoardedRide(tab,scope,ride,trip));
  const saved=readBoardedRide(tab,scope);
  assert.equal(!!saved.autoTrip,leg===onward);
  assert.equal(restoreBoardedRide(saved,scope).to,'B');
  for(const edit of [{key:'B2'},{to:'A'},{lastPhase:-1},{arrivalPhase:'0'}]){
   assert.equal(restoreBoardedRide({...saved,...edit},scope),null);
  }
 }
});
test('missing curb never drops passengers inside a vehicle',()=>{
 const ride={key:'B1',to:'B'},bus={atStop:'B',route:'B1',stopped:true,x:10,y:11};
 assert.equal(boardedAlightPoint({ride,bus}),null);
 const at=b=>boardedAlightPoint({ride,bus:{...bus,footX:0,footY:15,...b}});
 assert.deepEqual(at({}),{x:0,y:15});
 for(const edit of [{stopped:false},{route:'B2'},{footX:NaN}])assert.equal(at(edit),null);
});
test('manual input during a sheet revokes the automatic boarding callback',()=>{
 let held=false,there=false,count=0;
 const guide=journeyGuide({suspended:()=>held,atPlatform:()=>there,canWalk:()=>true,currentPosition:()=>[0,0],
  startWalk:()=>[],stopWalk(){},setMarker(){},clearMarker(){},publish(){}});
 guide.start({name:'A'},'公交',{x:20,y:0},{onArrival:()=>count++});
 held=true;guide.tick({manual:true});there=true;held=false;guide.tick();
 assert.equal(count,0);
});
test('a stale high-speed rail checkpoint cannot revive after a direction change',()=>{
 const tab=storage(),line={mode:'高铁',name:'G102',seconds:5,path:['A','B']};
 const ride={line:line.name,id:'r',from:'A',to:'B',departedAt:100,generation:2,
  departMotion:10,arriveMotion:5010,motionProtocol:railMotionProtocol};
 const me={generation:2,cid:'test',railHistory:[{...ride,arrivedAt:300000}]};
 const check=m=>confirmedPendingRailArrival(()=>tab,scope,m,[line]);
 assert.ok(checkpointRailArrival(()=>tab,scope,ride,me,line));
 assert.equal(check({...me,railJourney:{...ride,from:'B',to:'A'}}),null);
 assert.equal(check(me),null);
 assert.ok(checkpointRailArrival(()=>tab,scope,ride,me,line));
 assert.equal(check({...me,railJourney:ride}),null);
 assert.equal(check(me).to,'B');
 assert.equal(railwayElapsed({...ride,arriveMotion:1},11),null);
 assert.equal(railwayElapsed(ride,5500),5000);
});
for(const mode of ['出租车','网约车'])test(mode+' uses reachable available cars and a matching settled receipt',()=>{
 const request={mode,id:'trip',city:0,from:'A',to:'B'};
 const car={mode,city:0,available:true,freeSeats:1};
 const fleet=[{...car,id:'c'},{...car,id:'b'},{...car,id:'a',tripId:'busy'},{...car,id:'d',city:2},
  {...car,id:'e',freeSeats:0},{...car,id:'f'}];
 const roadPlan=v=>v.id==='f'?null:{pickupMs:500,rideMs:1000};
 assert.equal(dispatchCab(request,fleet,clock,roadPlan).vehicleId,'b');
 assert.equal(dispatchCab(request,fleet.reverse(),clock,roadPlan).vehicleId,'b');
 assert.equal(dispatchCab(request,fleet,clock,()=>null),null);
 const quote={...request,vehicleId:'b',quoteId:'q',fare:8};
 const receipt={...quote,receiptId:'s',status:'settled'};
 assert.ok(cabFareConfirmed(quote,receipt));
 for(const edit of [{status:'pending'},{fare:9},{vehicleId:'a'},{id:'old'},{quoteId:'old'}])
  assert.equal(cabFareConfirmed(quote,{...receipt,...edit}),false);
});
test('dispatch respects dual phase, police override, clearance and occupied exits',()=>{
 const node={x:0,y:0,key:'junction',signal:true};
 const go=opts=>cabMayEnter({node,axis:0,clock,clear:true,orders:[],events:[],...opts});
 assert.ok(go({}));assert.equal(go({axis:1}),false);
 const orders=[{key:node.key,at:0,until:500000,mode:'南北放行'}];
 assert.equal(go({orders}),false);assert.ok(go({orders,axis:1}));
 assert.equal(go({orders,axis:1,clock:{...clock,worldMs:90000}}),false);
 assert.equal(go({clear:false}),false);
 assert.equal(go({clock:{...clock,paused:true,rate:0}}),false);
});
