import test from 'node:test';
import assert from 'node:assert/strict';
import {stepVerifiedRoute} from './walk-route-tick-fixture.mjs';
const state={character:'fixture-A',route:'confirmed-foot-route',topology:'rev7',phase:'walking',through:1000,speed:10,maxStep:0.5,point:{x:0,y:0},next:0,waypoints:[{x:20,y:0}]};
const tick=(at)=>({at,paused:false,character:state.character,topology:state.topology,route:state.route});
test('duplicate and out-of-order ticks cannot move twice',()=>{
 const a=stepVerifiedRoute(state,tick(1250),()=> 'clear');
 assert.equal(a.point.x,2.5);assert.equal(stepVerifiedRoute(a,tick(1250),()=> 'clear'),a);
 assert.equal(stepVerifiedRoute(a,tick(1249),()=> 'clear'),a);
});
test('delayed wake caps current motion; there is no background jump',()=>{
 let checks=0;
 const a=stepVerifiedRoute(state,tick(51_000),(from,to)=>{
  checks++;assert.ok(to.x-from.x<=0.5);return 'clear';
 });
 assert.equal(a.point.x,2.5);assert.equal(checks,5);assert.equal(a.through,51_000);
});
test('unknown edge blocks at last trusted point',()=>{
 const a=stepVerifiedRoute(state,tick(1250),(from)=>from.x<1?'clear':'unknown');
 assert.deepEqual(a.point,{x:1,y:0});assert.equal(a.phase,'blocked');
 assert.equal(stepVerifiedRoute(a,tick(1400),()=> 'clear'),a);
});
test('wrong identity, route or topology requires replan, not movement',()=>{
 for(const key of ['character','route','topology']){
  const a=stepVerifiedRoute(state,{...tick(1250),[key]:'changed'},()=>{throw Error('unexpected traversal')});
  assert.equal(a.phase,'needs-replan');assert.deepEqual(a.point,state.point);
 }
 const p=stepVerifiedRoute(state,{...tick(1250),paused:true},()=>{throw Error('unexpected traversal')});
 assert.equal(p.phase,'paused');assert.deepEqual(p.point,state.point);
});
test('an arrival stops precisely at the destination',()=>{
 const a=stepVerifiedRoute({...state,waypoints:[{x:1,y:0}]},tick(1250),()=> 'clear');
 assert.equal(a.phase,'arrived');assert.deepEqual(a.point,{x:1,y:0});
});
