import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {silverRightApproachWait,silverRightBusSurvey,compilePhysicalBus,silverRightBus} from '../site/city2d-physical-bus.js';
import {national,coreX,coreY} from '../site/city2d-grid.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
const scope='verified-owner-fixture',control={},[x,y]=streetStops.bus;
const world=()=>{
 const w=region(simulate(0));w.at(coreX,coreY).stops={...streetStops};expand(w,0,()=>{});return w
};
const ctx=(world,patch={})=>({world,scope,control,now:0,x,y,state:'validating',valid:true,...patch});
test('one click in the legacy sign survives real async route survey and starts at most one walk',{skip:!national},()=>{
 const city=world(),route=compilePhysicalBus(city,silverRightBus),p=route.stations[0];
 const curb={x:p.footX,y:p.footY,id:'silver-right:银杏路'};
 const queue=silverRightApproachWait(),survey=silverRightBusSurvey({timer:()=>0});
 assert.equal(queue.arm(ctx(city)),true);
 assert.equal(queue.arm(ctx(city)),false,'repeat cannot stack intended walks');
 assert.equal(survey.request(city),null);
 assert.equal(survey.pump(city,{maxSteps:2}),false);
 assert.equal(queue.tick(ctx(city,{now:1,state:survey.state(city)})),null);
 for(let i=0;i<50&&survey.state(city)==='validating';i++)survey.pump(city,{maxSteps:128});
 assert.equal(survey.state(city),'operating');
 assert.deepEqual(queue.tick(ctx(city,{now:800,state:survey.state(city),berth:curb})),{kind:'walk',control,berth:{x:curb.x,y:curb.y}});
 assert.equal(queue.tick(ctx(city,{now:801,state:survey.state(city),berth:curb})),null);
});
test('cancel, timed-out, obstructed or stale contexts never launch an eventual walk or issue a ride',()=>{
 const city={},curb={x:7843625,y:8346762,id:'silver-right:银杏路'};
 const queue=silverRightApproachWait({timeoutMs:120});
 assert.equal(queue.arm(ctx(city)),true);
 assert.equal(queue.cancel(),true);
 assert.equal(queue.tick(ctx(city,{state:'operating',berth:curb})),null);
 for(const patch of [{scope:'different owner'},{world:{}},{control:{}},{valid:false},{x:x+1}]){
  assert.equal(queue.arm(ctx(city)),true);
  assert.deepEqual(queue.tick(ctx(city,{state:'operating',berth:curb,...patch})),{kind:'invalid',control});
  assert.equal(queue.tick(ctx(city,{state:'operating',berth:curb})),null);
 }
 for(const patch of [{state:'unavailable'},{state:'operating'},{state:'operating',berth:{x,y,id:'old-sign'}}]){
  assert.equal(queue.arm(ctx(city)),true);
  assert.deepEqual(queue.tick(ctx(city,patch)),{kind:'unavailable',control});
 }
 assert.equal(queue.arm(ctx(city)),true);
 assert.deepEqual(queue.tick(ctx(city,{now:120,state:'operating',berth:curb})),{kind:'timeout',control});
 assert.equal(queue.tick(ctx(city,{now:130,state:'operating',berth:curb})),null);
 const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
 const settle=source.slice(source.indexOf('function updateSilverApproachWait()'),source.indexOf('function getApricotRoute()'));
 assert.match(settle,/return startAutoWalk\(\{\.\.\.outcome\.berth/);
 assert.doesNotMatch(settle,/enterSilverBus|silverService\.wait|fetch\(|\.compete\(/);
 assert.match(source,/cancel\(\);tell\('回到'/);
 assert.match(source,/updateSilverApproachWait\(\);\n  maybeValidateCivic/);
});
