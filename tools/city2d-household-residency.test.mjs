import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {day,second,identity,locate,routinePhase,roomTile,routineScene} from '../site/city2d-routine.js';

const map=()=>expand(region(simulate(0)),0,()=>{});
const cases=[
 ['local-9401-11567-0','road-963793778:1','road-963793780:1'],
 ['local-8317-10862-0','road-905051661:1','road-905051664:1'],
 ['local-7921-12698-0','road-1058018253:1','road-1058018256:1'],
];
const stamp=(p,k)=>Math.round((k-routinePhase(p,0).time+1728)*second);
test('three fixed households in different municipalities spend most of the sampled day indoors',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const w=map(),secondView=map();
 for(const [id,home,work] of cases){
  const p=identity(id),trace=[];
  for(let k=0;k<1728;k++){
   const now=stamp(p,k),q=locate(w,p,now,[]);
   assert.equal(q.id,id);
   assert.equal(q.city,p.city);
   assert.equal(q.room,k<63||k>=648&&k<714?'street':k<648?work:home,id+' '+k);
   if(q.room==='street')assert.ok(!blocker('street',q.x,q.y,w,true));
   trace.push(q.room);
  }
  assert.equal(trace.filter(x=>x==='street').length,129);
  assert.deepEqual(locate(w,p,stamp(p,400),[]),locate(secondView,p,stamp(p,400),[]));
  assert.deepEqual(locate(w,p,stamp(p,900),[]),locate(w,p,stamp(p,900)+6*day,[]),'no unverified extra weekend errands');
  const lobby=routineScene(w,[roomTile(w,home)],home,[],stamp(p,900));
  assert.equal(lobby.filter(q=>q.id===id).length,1);
  assert.ok(!routineScene(w,[roomTile(w,home)],'street',[],stamp(p,900)).some(q=>q.id===id));
 }
});

test('a blocked real residential threshold does not emit a commuter or teleport into work mid-shift',()=>{
 const [id,home]=cases[0],p=identity(id),w=map();
 const q=locate(w,p,stamp(p,900),[]),[x,y]=q.door,blocked=map(),tile=blocked.at(x,y);
 tile.boxes.push([x-tile.x-13,y-tile.y-13,26,26]);
 for(const k of [1,62,63,400,648,713,714]){
  const staying=locate(blocked,p,stamp(p,k),[]);
  assert.equal(staying.room,home,'the blocked door stays in the household for that shift');
  assert.equal(staying.activity,'在家休息');
 }
});
