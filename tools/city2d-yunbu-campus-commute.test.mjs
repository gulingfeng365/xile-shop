import test from 'node:test';
import assert from 'node:assert/strict';
import {create,view} from '../development/society/model.mjs';
import {region,simulate,column,row} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {layout,pedestrianRoadPlace,roadCenter} from '../site/city2d-streets.js';
import {day,identity,locate,routinePhase,routineScene,sidewalk} from '../site/city2d-routine.js';
import {createWorldSceneClock} from '../site/city2d-world-calendar.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const map=()=>expand(region(simulate(0)),0,()=>{});
const world=map(),zero=day-28800000,actor=identity('civic-88'),crew=view(create(zero),'guest').firms;
const departs=zero+16*3600000+actor.seed%13*50000,arrives=departs+63*50000;
function trafficPoint(w,x,y){
 const t=w.at(x,y);
 return [t,pedestrianRoadPlace(t,x,y)]
}
function roadCounts(w,path){
 const prev=new Map(),count=new Map();
 for(let i=1;i<path.length;i++){
  const [x,y]=path[i-1],[u,v]=path[i],n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/3));
  for(let k=0;k<=n;k++){
   const a=x+(u-x)*k/n,b=y+(v-y)*k/n,t=w.at(a,b);
   for(const [key,d] of [
    ['row'+row(b),b-t.y-layout(t).cy],
    ['col'+column(a),a-t.x-roadCenter(t,b-t.y)]
   ]){
    if(Math.abs(d)<15)continue;
    const last=prev.get(key),sign=Math.sign(d);
    if(last&&sign!==last)count.set(key,(count.get(key)??0)+1);
    prev.set(key,sign)
   }
  }
 }
 return [...count]
}
test('Yunbu fixed university worker keeps their original shift and addresses but crosses the long road only once',()=>{
 assert.equal(crew[actor.firm].crew[actor.slot].id,actor.id);
 assert.equal(routinePhase(actor,departs-1).index,7);
 assert.equal(routinePhase(actor,departs).index,0);
 assert.equal(routinePhase(actor,arrives-1).index,0);
 assert.equal(routinePhase(actor,arrives).index,1);
 const house=locate(world,actor,departs-1,crew),job=locate(world,actor,arrives,crew);
 assert.equal(house.room,'road-890980518:1');
 assert.equal(job.room,'district-1-5:1');
 const baseline=sidewalk(world,house.door,job.door);
 assert.equal(roadCounts(world,baseline.pts).find(([road])=>road==='col10632')[1],3);
 const points=[];
 for(let at=departs;at<arrives;at+=1000){
  const q=locate(world,actor,at,crew);
  assert.equal(q.id,actor.id);
  assert.equal(q.room,'street');
  const [tile,place]=trafficPoint(world,q.x,q.y);
  assert.equal(column(q.x),10632);
  assert.ok(!blocker('street',q.x,q.y,world,true));
  if(place==='road'){
   const x=Number(q.x.toFixed(6)),y=Number(q.y.toFixed(6));
   assert.ok([.5,1,1.5,2,2.5,3,3.5,4,4.5].some(d=>[[d,0],[-d,0],[0,d],[0,-d]].some(([u,v])=>
    pedestrianRoadPlace(tile,x+u,y+v)==='zebra')),JSON.stringify({raw:[q.x,q.y],at,progress:(at-departs)/(arrives-departs),road:place}));
  }
  if(points.length)assert.ok(Math.hypot(q.x-points.at(-1)[0],q.y-points.at(-1)[1])<=.8);
  points.push([q.x,q.y])
 }
 assert.deepEqual(points[0],house.door);
 assert.ok(Math.hypot(points.at(-1)[0]-job.door[0],points.at(-1)[1]-job.door[1])<=.8);
 const counts=roadCounts(world,points);
 assert.deepEqual(counts,[['row10693',1],['col10632',1],['row10692',1],['row10691',1]]);
 const sampled=departs+1150000,pose=locate(world,actor,sampled,crew);
 assert.equal(routineScene(world,[world.at(pose.x,pose.y)],'street',crew,sampled).filter(q=>q.id===actor.id).length,1);
 const clock=createWorldSceneClock();
 assert.ok(clock.observe({protocol:'world63-dual-phase-v1',rate:1.5,worldMs:sampled-3000,motionMs:100,revision:9,paused:false},null,1000));
 assert.deepEqual(locate(map(),actor,clock.worldMs(3000),crew),pose);
});
