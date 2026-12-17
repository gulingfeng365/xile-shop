// Run with CITY_NATIONAL=1 node --test tools/city2d-construction-commute.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {create,view} from '../development/society/model.mjs';
import {blocker} from '../site/city2d-geometry.js';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {identity,routinePhase,locate,second,sidewalk,routineScene} from '../site/city2d-routine.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const companies=view(create(0),'audit-reader').firms;
const observations=[
 [288,'road-1094435602:1','district-4-9:1',[8387219,9457376]],
 [349,'road-1041368786:1','district-5-9:1',[9538853.5,8999456]],
 [2866,'road-358475282:1','district-47-9:1',[2068726,3098496]],
 [3766,'road-1396026462:1','district-62-9:1',[5645450,12064496]]
];
const makeMap=()=>expand(region(simulate(0)),0,()=>{});
const world=makeMap(),timeFor=(p,k)=>Math.round((k-routinePhase(p,0).time+1728)*second);
const dist=(point,xy)=>Math.hypot(point.x-xy[0],point.y-xy[1]);
for(const [id,house,office,door] of observations)test('existing civic-'+id+' physically enters its original construction office',()=>{
 const p=identity('civic-'+id),get=(k,w=world)=>locate(w,p,timeFor(p,k),companies,{},true);
 const from=get(1200),doorTile=world.at(...door),lot=doorTile.lots.find(l=>l.plotId+':1'===office);
 assert.equal(from.room,house);
 assert.ok(lot&&lot.sector===9);
 assert.deepEqual(doorTile.stops[lot.plotId].slice(0,2),door);
 assert.equal(blocker('street',...door,world,true),undefined);
 assert.notEqual(pedestrianRoadPlace(doorTile,...door),'road');
 const walking=sidewalk(world,from.door,door);
 assert.ok(walking.total>0);
 assert.deepEqual(walking.pts.at(-1),door);
 for(let i=1;i<walking.pts.length;i++){
  const [x,y]=walking.pts[i-1],[u,v]=walking.pts[i],n=Math.ceil(Math.hypot(u-x,v-y)/2);
  for(let j=0;j<=n;j++)assert.equal(blocker('street',x+(u-x)*j/(n||1),y+(v-y)*j/(n||1),world,true),undefined);
 }
 for(const k of [0.001,14,27,43,62.999]){
  const q=get(k);assert.equal(q.room,'street');assert.equal(q.speech.actuallyWalking,true);
  assert.equal(blocker('street',q.x,q.y,world,true),undefined);
 }
 assert.ok(dist(get(62.999),door)<.08);
 for(const k of [63,63.1,310,647.99]){
  const q=get(k);assert.equal(q.room,office);assert.equal(q.speech.workplace,true);assert.deepEqual(q.door,door);
 }
 const leaving=get(648);
 assert.equal(leaving.room,'street'); assert.ok(dist(leaving,door)<.08);
 const nearAtWork=routineScene(world,[doorTile],office,companies,timeFor(p,80),{},0).filter(q=>q.id===p.id);
 assert.equal(nearAtWork.length,1);
 console.log('civic-'+id+' original door, verified walk '+(walking.total/24).toFixed(2)+'m');
});
test('a later fixed obstacle never turns an uncompleted construction commute into room entry',()=>{
 const blocked=makeMap();
 const [id,home,office,door]=observations[0],tile=blocked.at(...door);
 tile.boxes.push([door[0]-tile.x-6,door[1]-tile.y-6,12,12]);
 const p=identity('civic-'+id),read=k=>locate(blocked,p,timeFor(p,k),companies,{},true);
 for(const k of [.001,31,62.999,63,200,647.99,648,715,900,1200]){
  const q=read(k);assert.equal(q.room,home);
  assert.notEqual(q.entrance,office);assert.equal(q.commuting,false);assert.equal(q.speech.actuallyWalking,false);
 }
 assert.equal(read(80).activity,'通勤受阻，留在家中');
 assert.equal(routinePhase(p,timeFor(p,80)).index,1);
});
