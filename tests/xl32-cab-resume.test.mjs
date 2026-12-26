import test from 'node:test';
import assert from 'node:assert/strict';
import {rememberCabExit,pendingCabExit,clearCabExit} from '../site/city2d-cab-resume.js';
import {cabLegs} from '../site/city2d-cab-route.js';
const scope='a'.repeat(64);
function setup(){
 const data=new Map(),storage=()=>({setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k),removeItem:k=>data.delete(k)});
 const ride={id:'r',mode:'网约车',city:0,from:cabLegs[0].name,to:cabLegs[1].name,vehicleId:'v',quoteId:'q',fare:8};
 const me={cid:'abc',generation:2,cabJourney:{...ride,generation:2,state:'riding'},
  cabReceipt:{...ride,receiptId:'paid',status:'settled'}};
 assert.ok(rememberCabExit(storage,scope,me,'r'));
 const query=(station=0,now=110)=>pendingCabExit(storage,scope,me,station,now);
 assert.equal(query(),null);
 delete me.cabJourney;
 me.cabArrival={id:'r',generation:2,to:ride.to,point:cabLegs[1].point,motionMs:100};
 return {storage,me,query};
}
test('recover only a confirmed, interrupted exit once in this tab',()=>{
 const {storage,query}=setup();
 assert.equal(query(null),null);assert.equal(query(0,99),null);
 assert.deepEqual(query(),cabLegs[1].point);clearCabExit(storage);
 assert.equal(query(),null);
});
test('wrong identity, conflicting ride, altered receipt and stale arrivals cannot move the player',()=>{
 for(const mutate of [m=>m.cid='other',m=>m.generation++,m=>m.railJourney={},m=>m.incident={},
   m=>m.cabReceipt.receiptId='old',m=>m.cabReceipt.status='pending',m=>m.cabArrival.point={x:0,y:0},
   m=>m.cabArrival.id='earlier',m=>m.cabJourney={id:'new'}]){
  const {me,query}=setup();mutate(me);assert.equal(query(),null);
 }
 for(const [at,now] of [[1,110],[0,120101],[-1,110]]){
  const {query}=setup();assert.equal(query(at,now),null);assert.equal(query(),null);
 }
 const {storage,me,query}=setup();
 assert.equal(pendingCabExit(storage,'b'.repeat(64),me,0,110),null);assert.equal(query(),null);
});
