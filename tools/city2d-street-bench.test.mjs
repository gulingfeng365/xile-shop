import assert from 'node:assert/strict';
import test from 'node:test';
import {simulate,region} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker,streetBench,reachableStreetBench,streetBenchPosture} from '../site/city2d-geometry.js';
import {figure} from '../site/city2d-art.js';

const world=expand(region(simulate(0)),0,()=>{});
const x=7844015,y=8347164,away=[x,y+26];
const clear=(a,b,u,v)=>{
 const n=Math.max(1,Math.ceil(Math.hypot(u-a,v-b)/2));
 for(let i=0;i<=n;i++)if(blocker('street',a+(u-a)*i/n,b+(v-b)*i/n,world,true))return false;
 return true;
};

test('generated Ginkgo street bench: its real front is accessible from the street; the solid seat is not',()=>{
 const tile=world.at(x,y),bench=streetBench(tile);
 assert.equal(bench.id,'street-bench:1');
 assert.deepEqual(bench.box,[65,178,60,13]);
 assert.ok(clear(...away,x,y));
 assert.equal(reachableStreetBench(world,...away,clear),null);
 assert.equal(reachableStreetBench(world,x,y,clear)?.id,bench.id);
 assert.equal(clear(x,tile.y+bench.front,x,tile.y+bench.front),false);
 assert.equal(reachableStreetBench(world,x,tile.y+bench.front,clear),null);
 assert.equal(reachableStreetBench(world,x,y,(a,b,u,v)=>b===v&&clear(a,b,u,v)),null);
 assert.equal(reachableStreetBench(world,x+21,y,clear),null);
});

test('no interactive ghost when scenery omits a bench, intersects clearance, or has no contact box',()=>{
 const tile=world.at(x,y);
 for(const other of [{avenue:true},{lake:true},{omitted:{bench:true}},{boxes:[]},{key:0}]){
  const map={at:()=>({...tile,...other})};
  assert.equal(streetBench(map.at()),null);
  assert.equal(reachableStreetBench(map,x,y,clear),null);
 }
});

test('one physical posture only, never inherited by a second character, vehicle, movement, or other coordinate',()=>{
 const state=streetBenchPosture(),bench=reachableStreetBench(world,x,y,clear);
 assert.equal(state.sit(bench,null,x,y),false);
 assert.equal(state.sit(bench,'a',x,y),true);
 assert.equal(state.sit(bench,'a',x,y),false);
 assert.equal(state.active('a',x,y,true),bench.id);
 assert.equal(state.stand(),true);
 assert.equal(state.stand(),false);
 for(const args of [['b',x,y,true],['a',x,y,false],['a',x+1,y,true],['a',x,y,true,true]]){
  assert.equal(state.sit(bench,'a',x,y),true);
  assert.equal(state.active(...args),null);
  assert.equal(state.active('a',x,y,true),null);
 }
});

test('renderer bends both knees and lowers the head at the same world point, not just a UI label',()=>{
 function draw(style){
  const calls=[];
  const c=new Proxy({},{
   get(target,k){
    if(k==='orbit')return 0;
    if(k in target)return target[k];
    return (...args)=>{calls.push([k,c.fillStyle,...args])};
   }
  });
  figure(c,10,20,'#2468b6',2,false,1,style);
  return calls;
 }
 const standing=draw({}),sitting=draw({seated:true});
 const start=calls=>calls.find(a=>a[0]==='translate').slice(2);
 const knee=calls=>calls.filter(a=>a[0]==='roundRect'&&a[1]==='#213c38'&&a[4]===8&&a[5]===7);
 assert.deepEqual(start(standing),[10,20]);
 assert.deepEqual(start(sitting),[10,20]);
 assert.equal(knee(standing).length,0);
 assert.equal(knee(sitting).length,2);
 assert.ok(sitting.some(a=>a[0]==='translate'&&a[3]===-36),'head is lowered by six sprite units');
});
