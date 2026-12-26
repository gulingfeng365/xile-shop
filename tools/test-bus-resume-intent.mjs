import {strict as assert} from 'node:assert';
import test from 'node:test';
import {persistBoardedRide,readBoardedRide,restoreBoardedRide} from '../site/city2d-bus-ride-resume.js';
const scope='1'.repeat(64),other='2'.repeat(64);
function fixture(){
 let data;
 const storage={getItem:()=>JSON.stringify(data),setItem:(_,s)=>{data=JSON.parse(s)}};
 const ride={scope,key:'bus-a',from:'A',to:'B',arrivalPhase:45000,lastPhase:21000,
  wallAt:100000,serviceRevision:4,runAfterRide:true,line:{route:'bus-a',mode:'公交'}};
 const trip={scope,index:1,destination:{name:'家',x:900,y:700},longEgress:true,legs:[
  {line:{mode:'公交',route:'previous'},from:'P',to:'A'},
  {line:ride.line,from:'A',to:'B'},
  {line:{mode:'地铁',route:'next'},from:'B',to:'C'}]};
 return {ride,trip,storage,stored:()=>data};
}
test('keep a valid multi-leg route, current index and run preference',()=>{
 const {ride,trip,storage}=fixture();
 assert.ok(persistBoardedRide(storage,scope,ride,trip));
 const data=readBoardedRide(storage,scope);
 assert.deepEqual(data.autoTrip.legs,trip.legs);
 assert.equal(data.autoTrip.index,1);
 assert.equal(data.autoTrip.longEgress,true);
 assert.equal(restoreBoardedRide(data,scope).runAfterRide,true);
 assert.equal(readBoardedRide(storage,other),null);
});
test('do not attach a previous character’s destination to the new ride',()=>{
 const {ride,trip,storage,stored}=fixture();
 trip.scope=other;
 assert.ok(persistBoardedRide(storage,scope,ride,trip));
 assert.equal(stored().autoTrip,null);
 assert.equal(readBoardedRide(storage,scope).key,ride.key);
 assert.equal(persistBoardedRide(storage,other,ride,trip),false);
 assert.equal(stored().scope,scope);
});
test('discard a stale transfer without stranding the current passenger',()=>{
 for(const edit of [
  t=>t.scope=other,t=>delete t.scope,t=>t.index=-1,t=>t.index=1.5,t=>t.index=12,
  t=>t.legs[1].line.route='unrelated',t=>t.legs[1].from='D',t=>t.legs[1].to='C',
  t=>t.legs[1].line.mode='地铁',t=>t.legs[2]=null,t=>t.destination.x=null,
  t=>t.destination.y='123',t=>t.legs=[]
 ]){
  const {ride,trip,storage,stored}=fixture();
  persistBoardedRide(storage,scope,ride,trip);
  edit(stored().autoTrip);
  const data=readBoardedRide(storage,scope);
  assert.equal(data.autoTrip,null,String(edit));
  assert.equal(restoreBoardedRide(data,scope).key,ride.key);
 }
});
