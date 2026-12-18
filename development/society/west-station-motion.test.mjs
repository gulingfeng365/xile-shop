import assert from 'node:assert/strict';
import test from 'node:test';
import {simulate,region} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {blocker} from '../../site/city2d-geometry.js';
import {blockKey,national} from '../../site/city2d-grid.js';
import {terminals} from '../../site/city2d-hubs.js';
import {dualPhaseV1} from './world-clock-contract.mjs';
import {createWestStationMotion} from './west-station-motion.mjs';
import {westStationHallVisits} from './west-station-visit.mjs';

const world=expand(region(simulate(0)),0,()=>{});
const scope={world:'live-63',epoch:'real-map-epoch',mapRevision:'actual-r116-shape',uid:'actor',cid:'life',generation:8};
const station=terminals.find(q=>q.name==='喜乐西站'),gate='metro-'+blockKey(station.i,station.j);
const x=7893290,y=8346600,street=(u,v)=>({scene:'street',x:u,y:v});
function rig(){
 let motionMs=1000,source='committed-server-footpoint-v1',coverage='clear',paused=false,point=street(x,y+40),answer=null;
 const motion=createWestStationMotion({world,
  readDoorAnchor:async()=>({scope,source,gate,motionMs,revision:1,sequence:50,position:point}),
  readClock:()=>({protocol:dualPhaseV1,motionMs,revision:1,paused}),
  wallClock:()=>5000,
  readCoverage:async q=>({...q,source:'committed-physical-sweep-v1',complete:coverage!=='partial',clear:coverage==='clear'})});
 const visits=westStationHallVisits({clock:()=>5000,readVerifiedStep:async()=>answer});
 return {motion,visits,record:e=>{answer=e},clock:()=>{motionMs+=100},coverage:flag=>{coverage=flag},
  source:flag=>{source=flag},point:p=>{point=p},pause:()=>{paused=true}};
}
test('a trusted outdoor footpoint walks to the real station door before producing the existing hall receipt',{skip:!national},async()=>{
 assert.equal(gate,'metro-241469164');
 assert.deepEqual(world.at(x,y).stops[gate].slice(0,2),[x,y]);
 const r=rig();let state=await r.motion.start(scope);
 assert.equal(state.position.y,y+40);
 r.clock();const early=await r.motion.step(scope,state,{op:'enter'});assert.equal(early.event,null);
 assert.deepEqual(early.next.position,state.position);state=early.next;
 for(let i=0;i<4;i++){
  r.clock();const walk=await r.motion.step(scope,state,{op:'walk',dx:0,dy:-1});
  assert.equal(walk.event,null);assert.ok(walk.next.position.y<state.position.y);state=walk.next;
 }
 assert.ok(Math.abs(state.position.y-(y+25.6))<1e-5);
 r.clock();const cross=await r.motion.step(scope,state,{op:'enter'});
 assert.deepEqual(cross.event.from,state.position);
 assert.deepEqual(cross.next.position,{scene:gate+':1',x:420,y:470});
 r.record(cross.event);
 const hall=await r.visits.advance(scope,null);
 assert.deepEqual(r.visits.resume(scope,hall),{floor:1,scene:gate+':1',x:420,y:470});
});
test('no client anchor, endpoint, wall, missing dynamic coverage or paused clock can grant entry',{skip:!national},async()=>{
 const r=rig();r.source('society_presence');
 assert.equal(await r.motion.start(scope),null);
 r.source('committed-server-footpoint-v1');
 r.point(street(x,y-24));assert.equal(blocker('street',x,y-24,world,true),'stone');
 assert.equal(await r.motion.start(scope),null);
 r.point(street(x,y+24));let state=await r.motion.start(scope);
 r.clock();
 assert.equal(await r.motion.step(scope,state,{op:'enter',x,y}),null);
 assert.equal(await r.motion.step({...scope,generation:9},state,{op:'enter'}),null);
 r.coverage('partial');
 const unsure=await r.motion.step(scope,state,{op:'enter'});assert.equal(unsure.event,null);
 assert.deepEqual(unsure.next.position,state.position);state=unsure.next;
 r.clock();r.coverage('blocked');
 const blocked=await r.motion.step(scope,state,{op:'enter'});assert.equal(blocked.event,null);
 r.clock();r.pause();
 assert.equal(await r.motion.step(scope,blocked.next,{op:'enter'}),null);
});

test('a legal server footpoint cannot walk through the actual west-station wall',{skip:!national},async()=>{
 const r=rig();r.point(street(x,y-13));
 const state=await r.motion.start(scope);
 assert.ok(state);
 r.clock();
 const stopped=await r.motion.step(scope,state,{op:'walk',dx:0,dy:-1});
 assert.deepEqual(stopped.next.position,state.position);
 assert.equal(stopped.event,null);
});
