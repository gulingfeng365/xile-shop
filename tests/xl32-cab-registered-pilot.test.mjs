import test from 'node:test';
import assert from 'node:assert/strict';
import {cabAction} from '../development/society/xl32-cab.mjs';
import {cabLegs} from '../site/city2d-cab-route.js';
const id='12345678-1234-4234-8234-123456789abc';
const check=(ok,message)=>{if(!ok)throw Error(message||'not allowed')};
function setup(){
 const people={a:{cid:'role-a',generation:2},b:{cid:'role-b',generation:1}};
 const car={id,mode:'出租车',city:0,ownerKind:'enterprise',operatorId:'pilot-operator',licensed:true,serviceStatus:'active',stopIndex:1,seats:4};
 const s={people,firms:[],works:[],development:{},treasury:0,trafficOrders:[],assemblies:[],cabFleetPilot:{scope:'isolated-cab-pilot-v1',vehicles:[car]}};
 const clock={protocol:'world63-dual-phase-v1',revision:3,motionMs:33000000000,worldMs:1700000000000,paused:false,rate:1.5};
 const at=(actor,op,fields={},index=0,spotOverride=null)=>cabAction(s,people[actor],{op,generation:people[actor].generation,request:crypto.randomUUID(),...fields},check,{room:'street',...(spotOverride??(op==='board'&&people[actor].cabJourney?.index===index?people[actor].cabJourney.boardDoor:cabLegs[index].point)),vehicle:0},clock,actor);
 const call=(actor='a',index=0)=>at(actor,'call',{mode:'出租车',from:cabLegs[index].name,to:cabLegs[1-index].name},index);
 const advance=t=>{clock.worldMs+=Math.round((t-clock.motionMs)*clock.rate);clock.motionMs=t;};
 return {s,clock,car,people,at,call,advance};
}
test('registered licensed fleet refuses missing registry and unauthorized vehicles; no fabricated car',()=>{
 const f=setup();f.car.licensed=false;assert.throws(()=>f.call(),/暂无空车/);
 delete f.s.cabFleetPilot;assert.throws(()=>f.call(),/车队/);
 assert.equal(f.s.treasury,0);assert.equal(f.people.a.cabJourney,undefined);
});
test('real opposite-stop pickup, one reservation, verified boarding, fee only once and final actual curb',()=>{
 const f=setup();assert.equal(f.call()[0],0);const q=f.people.a.cabJourney;
 assert.equal(q.vehicleId,id);assert.ok(q.plan.until-f.clock.motionMs>=cabLegs[1].duration);
 assert.throws(()=>f.call('b'),/暂无空车/);
 const fields={id:q.id,quoteId:q.quoteId,fare:q.fare};
 assert.throws(()=>f.at('a','board',fields),/未到/);
 f.advance(q.plan.until);
 assert.throws(()=>f.at('a','board',{...fields,fare:99}),/报价/);
 assert.throws(()=>f.at('a','board',fields,1),/原站/);
 assert.throws(()=>f.at('a','board',fields,0,cabLegs[0].point),/实际车辆侧门/);assert.equal(f.s.treasury,0);
 assert.equal(f.at('a','board',fields)[0],-6);assert.equal(f.s.treasury,6);
 assert.throws(()=>f.at('a','board',fields),/未到/);assert.equal(f.s.treasury,6);
 assert.throws(()=>f.at('b','arrive',{id:q.id}),/行程/);
 assert.throws(()=>f.at('a','arrive',{id:q.id}),/尚未到站/);
 f.advance(q.plan.until);assert.equal(f.at('a','arrive',{id:q.id})[0],0);
 assert.equal(f.people.a.cabArrival.to,cabLegs[1].name);assert.deepEqual(f.people.a.cabArrival.point,q.exitDoor);assert.notDeepEqual(f.people.a.cabArrival.point,cabLegs[1].point);assert.equal(f.car.stopIndex,1);
 assert.equal(f.car.reservation,undefined);assert.equal(f.s.treasury,6);
});
test('cancel during pickup continues empty physical reposition instead of teleporting or creating substitute fleet',()=>{
 const f=setup();f.call();const q=f.people.a.cabJourney;const end=q.plan.until;
 assert.equal(f.at('a','cancel',{id:q.id})[0],0);assert.equal(f.car.stopIndex,1);
 assert.equal(f.car.reposition.until,end);assert.throws(()=>f.call('b'),/暂无空车/);
 f.advance(end);assert.equal(f.call('b')[0],0);assert.equal(f.car.stopIndex,0);
 assert.equal(f.people.b.cabJourney.plan.until,end);assert.equal(f.s.treasury,0);
});
test('expired reservation releases only at its physical pickup curb; no fee or duplicate occupation',()=>{
 const f=setup();f.call();const q=f.people.a.cabJourney;f.advance(q.expires);
 assert.equal(f.call('b')[0],0);assert.equal(f.car.stopIndex,0);
 assert.equal(f.people.a.cabJourney,undefined);assert.equal(f.car.reservation.actor,'b');assert.equal(f.s.treasury,0);
});
