import test from 'node:test';
import assert from 'node:assert/strict';
import {create,view} from '../development/society/model.mjs';
import {region,simulate,column,row} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {layout,pedestrianRoadPlace,roadCenter} from '../site/city2d-streets.js';
import {day,identity,locate,routineScene,sidewalk} from '../site/city2d-routine.js';
import {createWorldSceneClock} from '../site/city2d-world-calendar.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const midnight=day-8*3600000;
const model=create(midnight),firms=view(model,'guest').firms;
const world=expand(region(simulate(0)),0,()=>{});
const wallSample=(p,t,companies=firms)=>locate(world,p,midnight+t*1000,companies);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function centres(points){
 const prior=new Map(),cross=new Map();
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],n=Math.max(1,Math.ceil(distance(a,b)/3));
  for(let j=0;j<=n;j++){
   const x=a[0]+(b[0]-a[0])*j/n,y=a[1]+(b[1]-a[1])*j/n,t=world.at(x,y);
   for(const [key,d] of [
    ['row'+row(y),y-t.y-layout(t).cy],
    ['col'+column(x),x-t.x-roadCenter(t,y-t.y)]
   ]){
    if(Math.abs(d)<15)continue;
    const last=prior.get(key),sign=Math.sign(d);
    if(last&&sign!==last)cross.set(key,(cross.get(key)??0)+1);
    prior.set(key,sign)
   }
  }
 }
 return cross
}
function safe(x,y,allowJoin){
 const t=world.at(x,y);
 if(blocker('street',x,y,world,true))return false;
 if(pedestrianRoadPlace(t,x,y)!=='road')return true;
 const [u,v]=[Number(x.toFixed(6)),Number(y.toFixed(6))];
 return allowJoin&&[[-4,0],[4,0],[0,-4],[0,4]].some(([dx,dy])=>pedestrianRoadPlace(t,u+dx,v+dy)==='zebra')
}
for(const [label,legCases] of [
 ['market morning',[[170,27600],[173,30120]]],
 ['evening from an already scheduled visit',[[154,23340+46350],[159,25500+46350]]]
])test('Songze '+label+': same resident now takes one continuous real route instead of turning back across the same road',()=>{
 const isEvening=label.startsWith('evening'),shown=[];
 for(const [id,end] of legCases){
  const p=identity('civic-'+id),path=[],roles=firms[p.firm];
  assert.equal(roles.crew[p.slot].id,p.id);
  if(isEvening)assert.equal(roles.crew[p.slot].plan.visit,'visit');
  const origin=wallSample(p,end-75),finish=wallSample(p,end);
  const old=sidewalk(world,origin.door,finish.door),before=centres(old.pts);
  const pairedRoad=isEvening?'row10886':'row10887';
  assert.equal(before.get(pairedRoad),2);
  for(let i=0;i<600;i++){
   const t=end-75+i/8,q=wallSample(p,t);
   assert.equal(q.id,p.id);
   if(q.room!=='street'){assert.equal(path.length,0,'no flicker back indoors');continue}
   const now=[q.x,q.y];
   assert.ok(safe(...now,isEvening),p.id+' failed at '+t);
   if(path.length)assert.ok(distance(now,path.at(-1))<=4.002);
   path.push(now)
  }
  assert.ok(path.length>96,'has a visible route, not a jump');
  assert.ok(distance(path[0],origin.door)<4.001);
  assert.ok(distance(path.at(-1),finish.door)<4.001);
  assert.equal(centres(path).get(pairedRoad)??0,0);
  assert.ok(path.slice(1).reduce((d,q,k)=>d+distance(path[k],q),0)<old.total*.85);
  assert.equal(isEvening?-1:1,Math.sign(finish.door[0]-origin.door[0]),'distinct directional trips');
  const q=wallSample(p,end-2),t=world.at(q.x,q.y);
  assert.equal(routineScene(world,[t],'street',firms,midnight+(end-2)*1000).filter(q=>q.id===p.id).length,1);
  assert.equal(routineScene(world,[t],'street',firms,midnight+end*1000).filter(q=>q.id===p.id).length,0);
  const c=createWorldSceneClock();
  assert.ok(c.observe({protocol:'world63-dual-phase-v1',paused:false,rate:1.5,
   worldMs:midnight+(end-5)*1000,motionMs:10,revision:1},null,1000));
  assert.deepEqual(locate(world,p,c.worldMs(3000),firms),q);
  shown.push(end)
 }
 assert.ok(shown[1]-shown[0]>=36*60,'scheduled in distinct periods instead of one repeated procession');
});
