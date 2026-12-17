import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {coreX,coreY} from '../site/city2d-grid.js';
import {outsideCrowd} from '../site/city2d-crowd.js';
import {passers,visitorAt} from '../site/city2d-footfall.js';
import {fillScene,identity,locate,delayAt} from '../site/city2d-routine.js';
import {blocker} from '../site/city2d-geometry.js';
assert.equal(process.env.CITY_NATIONAL,'1');
function build(){
 const map=region(simulate(0));expand(map,0,()=>{});
 return [map,map.at(coreX+50,coreY+100)];
}
const [map,tile]=build(),[other,loaded]=build();
const ambient=(t,s)=>outsideCrowd(t,s*1000,Math.floor(s/72+8)%24,false,true);
const visitors=(t,s)=>{const out=[];passers(t,s*50000,{},delayAt,out);return out};
test('银杏路: no ambient 10-second crosswalk reversals; residents still commute on real paths',()=>{
 const tracks=new Map(),scheduled=new Map();
 for(let t=0;t<=120;t++){
  const a=ambient(tile,t);
  for(const p of a){
   const xs=tracks.get(p.id)||[];
   xs.push([p.x,p.y]);tracks.set(p.id,xs);
  }
  for(const p of fillScene(map,[tile],'street',[],t*50000,{},a)){
   if(!p.id.startsWith('ginkgo-'))continue;
   const legs=scheduled.get(p.id)||new Set();
   legs.add(p.destination);scheduled.set(p.id,legs);
  }
 }
 assert.ok(tracks.size>=10);
 for(const [id,path] of tracks)for(const i of [0,1]){
  const directions=new Set(path.slice(1).map((pt,k)=>Math.sign(pt[i]-path[k][i])).filter(Boolean));
  assert.ok(directions.size<=1,id);
 }
 assert.ok([...scheduled.values()].some(d=>d.size>=3));
});
test('visitor at real frontage walks, dwells, returns, keeps position across reload and the hour',()=>{
 const group=visitors(tile,0);
 assert.ok(group.length>=8);
 for(const p of group){
  const who=identity(p.id);
  let prev,lastMovement=-Infinity,dir=0,turns=0,moved=0;
  for(let s=0;s<1728;s++){
   const q=visitorAt(tile,who,s*50000,{end:1e10},0);
   if(prev&&prev.x!==q.x){
    const d=Math.sign(q.x-prev.x);
    if(dir&&d!==dir){assert.ok(s-lastMovement>40,p.id+' at '+s);turns++}
    assert.ok(!blocker('street',q.x,q.y,map,true),p.id+' at '+s);
    assert.ok(Math.abs(q.x-prev.x)<=36);lastMovement=s;dir=d;moved++;
   }
   if(s===72||s===71||s===73||s===81)assert.deepEqual(visitorAt(loaded,who,s*50000,{end:1e10},0),q);
   if(!q.step)assert.ok(Math.hypot(q.x-q.door[0],q.y-q.door[1])<1e-6||q.remaining>0);
   prev=q;
  }
  assert.ok(moved>0&&turns<=12,p.id);
 }
});
test('shared hour rollover preserves resident destination; interrupted visit retains position',()=>{
 const p=identity('ginkgo-4');
 for(const now of [3599999,3600000,3600001]){
  assert.deepEqual(locate(map,p,now,[]),locate(other,p,now,[]));
  assert.deepEqual(visitors(tile,now/50000),visitors(loaded,now/50000));
 }
 const v=visitors(tile,0)[0],note={until:500000,end:2500000,delay:500000,label:'驻足聊天'};
 const q=locate(map,v,200000,[],{[v.id]:note});
 assert.equal(q.activity,note.label);assert.deepEqual([q.x,q.y],[v.x,v.y]);
});
