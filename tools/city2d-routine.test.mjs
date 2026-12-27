import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {identity,locate,routineScene,roomTile,second,day,routinePhase} from '../site/city2d-routine.js';
import {blocker} from '../site/city2d-geometry.js';

const city=()=>expand(region(simulate(0)),0,()=>{});
test('Three-city commutes use walkable pavements and real doors in every shift',()=>{
 const map=city();
 for(let n=0;n<180;n++){
  if(n===32)continue; // the existing Ginkgo Road contact retains their post
  const p=identity('civic-'+n),stages=new Set();
  for(let t=0;t<1728;t+=23){
   const q=locate(map,p,t*second,[]);
   stages.add(q.activity);
   assert.ok(!blocker(q.room,q.x,q.y,map,true),q.id+' '+q.room);
   if(q.room!=='street')assert.ok(roomTile(map,q.room));
  }
  assert.equal(stages.size,8);
 }
});
test('Same address, shift and location across clients, room transitions and tile seams',()=>{
 const a=city(),b=city(),p=identity('local-70-4-0');
 const tiles=[70,71].map(i=>a.at(i*width,originY(4)));
 let last;const rooms=[];
 for(let t=0;t<1728;t+=3){
  const q=locate(a,p,t*second,[]);
  assert.deepEqual(q,locate(b,p,t*second,[]));
  const scene=routineScene(a,q.room==='street'?tiles:[roomTile(a,q.room)],q.room,[],t*second);
  assert.equal(scene.filter(v=>v.id===p.id).length,1);
  if(last?.room!==q.room)rooms.push(q.room);
  if(last&&last.room==='street'&&q.room==='street')assert.ok(Math.hypot(q.x-last.x,q.y-last.y)<120);
  last=q;
 }
 // Both the contact and dinner are now in this household's actual home.
 // There is no second trip from the apartment to itself.
 const [office,,shop,,home]=rooms;
 assert.equal(new Set([office,shop,home,'street']).size,4);
 assert.deepEqual(rooms,[office,'street',shop,'street',home,'street',office]);
 assert.deepEqual(routinePhase(p,0),routinePhase(p,day));
});
test('Old street routines respect protected roles and the fixed local contact',()=>{
 const map=city(),tiles=[map.at(0,0)];
 assert.equal(identity('civic-32'),undefined);
 const old=identity('ginkgo-0');
 assert.deepEqual(routinePhase(old,0),routinePhase(old,216*second),'preview keeps the legacy demo cadence');
 for(const bad of ['local-0-0-0','local-70-4-19','civic-180','civic-01','__proto__'])assert.equal(identity(bad),undefined);
 const crowd=routineScene(map,tiles,'street',[],3600000);
 assert.ok(crowd.length>=5);
 assert.ok(crowd.every(n=>n.id.startsWith('ginkgo-')&&!n.child));
});

import {outsideCrowd,indoorCrowd} from '../site/city2d-crowd.js';
import {layouts} from '../site/city2d-jobs.js';
test('Ambient walkers stay off roofs and clear shopfronts and benches in the three business districts',()=>{
 const map=city();
 for(const [i,j] of layouts.flat()){
  const tile=map.at(i*width,originY(j));
  for(let stamp=0;stamp<42000;stamp+=350){
   const people=outsideCrowd(tile,stamp,15,false,true);
   assert.ok(people.length>=7);
   for(const p of people.filter(p=>!p.id.startsWith('civic-'))){
    assert.ok(!blocker('street',p.x,p.y,map,true),[i,j,p.id,p.x-tile.x,p.y-tile.y].join(' '));
   }
  }
 }
});
test('Each trip reaches the actual door before crossing into the next room',()=>{
 const map=city();
 for(let n=0;n<180;n++){
  const p=identity('civic-'+n);
  if(!p)continue;
  const start=routinePhase(p,0).time;
  for(const end of [63,714,834,990]){
   const at=(end-start+1728)*second;
   const q=locate(map,p,at-500,[]);
   const next=locate(map,p,at,[]);
   assert.equal(q.entrance,next.room,q.id+' '+end);
   if(q.room==='street')assert.ok(Math.hypot(q.x-q.door[0],q.y-q.door[1])<1,q.id+' '+end);
  }
 }
});
test('Legacy streets and lobbies keep the same residents as the shared schedule across all three cities',()=>{
 const map=city();
 for(const [i,j] of [[70,4],[369,135],[184,57]]){
  const tile=map.at(i*width,originY(j));
  const lobby=indoorCrowd(tile.lots[1],0,6,1);
  const walkers=outsideCrowd(tile,0,7);
  for(const people of [lobby,walkers]){
   const generated=people.filter(p=>p.id.startsWith('local-'));
   assert.ok(generated.length>0,i+','+j);
   for(const p of generated){
    const expected=identity(p.id);
    for(const key of ['name','hair','hat','color','job'])assert.equal(p[key],expected[key],p.id+' '+key);
   }
  }
 }
});
