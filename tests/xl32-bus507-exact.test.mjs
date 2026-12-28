import test from 'node:test';
import assert from 'node:assert/strict';
import {confirmedBusResumePhase} from '../site/city2d-bus-continuation.js';
import {boardedAlightPoint,persistBoardedRide,readBoardedRide,restoreBoardedRide} from '../site/city2d-bus-ride-resume.js';
import {railMotionProtocol} from '../site/city2d-rail-resume.js';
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
