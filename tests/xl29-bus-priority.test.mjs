import test from 'node:test';
import assert from 'node:assert/strict';
import {createTransitPriority} from '../site/city2d-ambient-motion.js';
import {stationaryRoadOverlap} from '../site/city2d-traffic.js';

const bus=(t,extra={})=>({bus:true,route:'apricot-city-v2/7/5',vehicleId:'seven',
 x:t*.15,y:0,angle:0,groundRevision:17,...extra});
const footprint=b=>({x:b.x,y:b.y,c:Math.cos(b.angle),s:Math.sin(b.angle),
 halfLength:115,halfWidth:24,level:'surface'});
test('an off-grid frame still reserves the final available pose before the route changes',()=>{
 const priority=createTransitPriority(),calls=[];
 const groups=priority([bus(1)],1,{footprint,sample:(_,t)=>{
  calls.push(t);return t<=180?bus(t):bus(t,{route:'next'})
 }});
 assert.deepEqual(calls,[180,360]);
 assert.equal(groups.length,1);
 const person={...footprint(bus(0)),x:144,halfLength:5,halfWidth:5};
 assert.ok(!stationaryRoadOverlap(footprint(bus(1)),person));
 assert.ok(stationaryRoadOverlap(groups[0][0],person))
});
test('future bus poses from a replacement ground survey cannot reserve the obsolete approach',()=>{
 const groups=createTransitPriority()([bus(0)],0,{footprint,sample:(_,t)=>bus(t,{groundRevision:18})});
 assert.deepEqual(groups,[])
});
test('same world samples are reused while time advances but discarded after a clock rewind',()=>{
 const priority=createTransitPriority(540,180),world={};
 const calls=[];
 const options={world,footprint,sample:(_,t)=>{calls.push(t);return bus(t)}};
 priority([bus(0)],0,options);
 assert.deepEqual(calls,[180,360,540]);calls.length=0;
 priority([bus(70)],70,options);
 assert.deepEqual(calls,[]);
 priority([bus(20)],20,options);
 assert.deepEqual(calls,[180,360,540])
});
test('stopped buses and discontinuities never create a moving reservation',()=>{
 for(const sample of [()=>bus(0),(_,t)=>bus(t,{vehicleId:'replacement'}),()=>bus(0,{x:4000})]){
  assert.deepEqual(createTransitPriority()([bus(0)],0,{footprint,sample}),[])
 }
});
