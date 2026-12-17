import assert from 'node:assert/strict';
import test from 'node:test';
import {twoWheelModel,twoWheelProps,cycleCanMount,advanceCycle,drawTwoWheel,createTwoWheelRack} from '../site/city2d-two-wheel.js';
import {stationaryRoadOverlap} from '../site/city2d-traffic.js';

const layout={walkable:()=>true,clear:()=>true,surface:()=>'paved'};
const sample=(id,model)=>({id,model,x:100,y:100,heading:0,speed:0,roll:0});
test('same-model individual vehicles retain distinct collision identities during movement',()=>{
 const a=sample('owned-abc','bike'),b=sample('owned-def','bike');
 assert.deepEqual(twoWheelProps(a),{...twoWheelProps(b),id:a.id});
 assert.notEqual(twoWheelProps(a).id,twoWheelProps(b).id);
 const others=[a,b].filter(v=>v.id!==a.id).map(twoWheelProps);
 assert.equal(others.length,1);
 assert.equal(stationaryRoadOverlap(twoWheelProps(a),others[0]),true);
 assert.equal(cycleCanMount(a,{x:100,y:119},layout),true);
 const next=advanceCycle(a,{x:1,y:0},.04,layout);
 assert.ok(next.x>a.x);
 assert.equal(next.id,a.id);
 assert.equal(next.model,a.model);
});
test('owned projection draws the chosen model; malformed identity and legacy fixtures stay distinct',()=>{
 const calls=[];
 const ctx=new Proxy({orbit:0},{get:(o,k)=>k in o?o[k]:(...a)=>calls.push([k,...a])});
 assert.equal(twoWheelModel(sample('owned-x','constructor')),null);
 assert.equal(twoWheelModel(sample('bike','moto')),null);
 assert.equal(twoWheelProps(sample('owned-no-type',undefined)),null);
 drawTwoWheel(ctx,sample('owned-ee','ebike'));
 assert.ok(calls.some(([k])=>k==='ellipse'));
 assert.deepEqual(createTwoWheelRack(0,0).map(twoWheelModel),['bike','ebike','moto']);
});
