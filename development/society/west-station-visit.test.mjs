import assert from 'node:assert/strict';
import test from 'node:test';
import {terminals} from '../../site/city2d-hubs.js';
import {blockKey,national} from '../../site/city2d-grid.js';
import {westStationHallVisits} from './west-station-visit.mjs';

const west=terminals.find(s=>s.name==='喜乐西站'),gate='metro-'+blockKey(west.i,west.j),scene=gate+':1';
const player={world:'live-63',uid:'actor-one',cid:'role-a',generation:2};
const outside={scene:'street'},indoor=(x,y)=>({scene,x,y});
const start=(sequence=1)=>({op:'enter',...player,mode:'foot',gate,from:outside,to:indoor(420,470),at:1000,sequence});
function harness(){
 let now=1000,event=null;
 return {time:t=>{now=t},event:e=>{event=e},
  service:westStationHallVisits({clock:()=>now,readVerifiedStep:async scope=>{assert.deepEqual(scope,player);return event}})};
}
test('verified transition, real hall walk and one exit preserve the same character without a ticket',{skip:!national},async()=>{
 const h=harness();h.event(start());
 let held=await h.service.advance(player,null);assert.equal(held.state,'in-hall');
 assert.deepEqual(h.service.resume(player,held),{floor:1,scene,x:420,y:470});
 for(let y=445,n=2;y>=220;y-=25,n++){
  h.event({...start(n),op:'walk',from:held.position,to:indoor(420,y)});
  held=await h.service.advance(player,held);assert.ok(held);
 }
 assert.deepEqual(h.service.resume(player,held),{floor:1,scene,x:420,y:220});
 h.event({...start(20),op:'exit',from:held.position,to:outside});assert.equal(await h.service.advance(player,held),null);
 for(let y=245,n=21;y<=495;y+=25,n++){
  h.event({...start(n),op:'walk',from:held.position,to:indoor(420,y)});
  held=await h.service.advance(player,held);assert.ok(held);
 }
 h.event({...start(40),op:'exit',from:held.position,to:outside});
 const exited=await h.service.advance(player,held);
 assert.equal(exited.state,'exited');assert.equal(exited.position,undefined);
 assert.equal(h.service.resume(player,exited),null);
 h.event(start());assert.equal(await h.service.advance(player,exited),null);
});
test('client payload, history, wrong scope/gate, unsafe movement and stale markers cannot reopen hall',{skip:!national},async()=>{
 const h=harness();
 assert.equal(await h.service.advance(player,null,start()),null);
 assert.equal(h.service.resume(player,{...player,railHistory:[{to:'喜乐西站'}]}),null);
 for(const invalid of [{...start(),uid:'actor-two'},{...start(),cid:'role-b'},{...start(),generation:3},
  {...start(),world:'trial'},{...start(),gate:'metro-0'},{...start(),mode:'car'},{...start(),to:indoor(420,220)},
  {...start(),at:1001}]){
  h.event(invalid);assert.equal(await h.service.advance(player,null),null);
 }
 h.event(start());const held=await h.service.advance(player,null);
 assert.equal(h.service.resume({...player,cid:'role-b'},held),null);
 h.event({...start(2),op:'walk',from:held.position,to:indoor(420,220)});assert.equal(await h.service.advance(player,held),null);
 h.time(181000);assert.equal(h.service.resume(player,held),null);
 h.event(start(2));assert.equal(await h.service.advance(player,held),null);
});
