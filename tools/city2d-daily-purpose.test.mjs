import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {coreX,coreY} from '../site/city2d-grid.js';
import {outsideCrowd} from '../site/city2d-crowd.js';
import {passers,visitorAt} from '../site/city2d-footfall.js';
import {fillScene,identity,locate,delayAt,routinePhase,day,second} from '../site/city2d-routine.js';
import {blocker} from '../site/city2d-geometry.js';
assert.equal(process.env.CITY_NATIONAL,'1');
function build(){
 const map=region(simulate(0));expand(map,0,()=>{});
 return [map,map.at(coreX+50,coreY+100)];
}
const [map,tile]=build(),[other,loaded]=build();
const ambient=(t,s)=>outsideCrowd(t,s*1000,Math.floor(s/72+8)%24,false,true);
const visitors=(t,s)=>{const out=[];passers(t,s*50000,{},delayAt,out);return out};
test('银杏路: no ambient 10-second crosswalk reversals',()=>{
 const tracks=new Map();
 for(let t=0;t<=120;t++){
  const a=ambient(tile,t);
  for(const p of a){
   const xs=tracks.get(p.id)||[];
   xs.push([p.x,p.y]);tracks.set(p.id,xs);
  }
 }
 assert.ok(tracks.size>=10);
 for(const [id,path] of tracks)for(const i of [0,1]){
  const directions=new Set(path.slice(1).map((pt,k)=>Math.sign(pt[i]-path[k][i])).filter(Boolean));
  assert.ok(directions.size<=1,id);
 }
});
test('every named Silver Ginkgo resident completes one real home/work/shop/family circuit per world day',()=>{
 const companies=[],snapshot=JSON.stringify(companies);
 for(let i=0;i<9;i++){
  const id='ginkgo-'+i,p=identity(id),morning=(1728-routinePhase(p,0).time)%1728*second;
  const stages=[],destinations=new Set();
  let last,roadTravel=0;
  for(let at=morning;at<morning+day;at+=second){
   const phase=routinePhase(p,at),q=locate(map,p,at,companies);
   assert.equal(q.id,id);
   assert.ok(!blocker(q.room,q.x,q.y,map,true),id+' '+phase.index);
   if(!last||phase.index!==last.stage)stages.push(phase.index);
   destinations.add(q.destination);
   if(last&&q.room==='street'&&last.q.room==='street'){
    const step=Math.hypot(q.x-last.q.x,q.y-last.q.y);
    assert.ok(step<80,id+' phase '+phase.index+' jumped '+step);
    roadTravel+=step
   }
   if((at-morning)%(120*second)===0){
    assert.deepEqual(q,locate(other,p,at,companies),id+' across reload');
    assert.deepEqual(q,locate(map,p,at+day,companies),id+' next day');
    if(q.room==='street')assert.equal(fillScene(map,[tile],'street',companies,at,{},ambient(tile,at/second))
     .filter(v=>v.id===id).length,1);
   }
   last={stage:phase.index,q};
  }
  assert.deepEqual(stages,[0,1,2,3,4,5,6,7],id);
  assert.deepEqual([...destinations],['银行街口','喜乐超市','中学门前','银杏路小院']);
  assert.ok(roadTravel>200,id+' must actually walk');
 }
 assert.equal(JSON.stringify(companies),snapshot);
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
