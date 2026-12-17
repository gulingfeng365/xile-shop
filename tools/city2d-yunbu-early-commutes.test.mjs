import assert from 'node:assert/strict';
import test from 'node:test';
import {create,view} from '../development/society/model.mjs';
import {region,simulate,column,row} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {day,identity,locate,roomTile,routineScene} from '../site/city2d-routine.js';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {createWorldSceneClock} from '../site/city2d-world-calendar.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const newMap=()=>expand(region(simulate(0)),0,()=>{});
const w=newMap(),other=newMap(),midnight=day-28800000,crew=view(create(midnight),'guest').firms;
const roster=[
 {idx:61,arrives:27720,home:'road-890897202:1',work:'district-1-0:1',district:'云埠市市政厅'},
 {idx:78,arrives:30120,home:'road-890813890:1',work:'district-1-3:1',district:'云埠市商业银行'}
];
test('two existing Yunbu employees now walk to the original municipal and bank entrances at different morning times',()=>{
 const districts=new Set(),origins=new Set(),clock=createWorldSceneClock();
 for(const {idx,arrives,home,work,district} of roster){
  const p=identity('civic-'+idx),f=crew[p.firm],at=seconds=>midnight+1000*seconds;
  assert.equal(f.crew[p.slot].id,p.id);
  assert.equal(f.open,true);
  const a=locate(w,p,at(arrives-70),crew),b=locate(w,p,at(arrives),crew);
  assert.equal(a.room,home);
  assert.equal(b.room,work);
  assert.equal(b.destination,district);
  assert.equal(w.venues.get(home.split(':')[0]).use,'residential');
  assert.equal(b.activity,'在岗');
  const tileXY=point=>[column(point[0]),row(point[1])].join(':');
  origins.add(tileXY(a.door));districts.add(tileXY(b.door));
  const dots=[];
  for(let seconds=arrives-70;seconds<arrives;seconds+=.125){
   const now=at(seconds),q=locate(w,p,now,crew);
   assert.equal(q.id,p.id);
   if(q.room!=='street'){
    assert.equal(q.room,home);assert.equal(dots.length,0);
    continue
   }
   const tile=w.at(q.x,q.y);
   assert.notEqual(pedestrianRoadPlace(tile,q.x,q.y),'road');
   assert.ok(!blocker('street',q.x,q.y,w,true));
   if(dots.length)assert.ok(Math.hypot(q.x-dots.at(-1).x,q.y-dots.at(-1).y)<=4.001);
   dots.push(q)
  }
  assert.ok(dots.length>160&&dots.length<208);
  assert.ok(Math.hypot(dots[0].x-a.door[0],dots[0].y-a.door[1])<=4.001);
  assert.ok(Math.hypot(dots.at(-1).x-b.door[0],dots.at(-1).y-b.door[1])<=4.001);
  const t=at(arrives-8),q=locate(w,p,t,crew);
  assert.equal(routineScene(w,[w.at(q.x,q.y)],'street',crew,t).filter(n=>n.id===p.id).length,1);
  assert.equal(routineScene(w,[roomTile(w,work)],work,crew,at(arrives+240)).filter(n=>n.id===p.id).length,1);
  assert.ok(clock.observe({protocol:'world63-dual-phase-v1',rate:1.5,worldMs:t-3000,motionMs:100,revision:idx,paused:false},null,1000));
  assert.deepEqual(locate(other,p,clock.worldMs(3000),crew),q);
  const closed=crew.slice();closed[p.firm]={...f,open:false};
  assert.equal(locate(w,p,at(arrives),closed).activity,'求职登记');
 }
 assert.equal(districts.size,2);
 assert.equal(origins.size,2);
 assert.equal(roster[1].arrives-roster[0].arrives,2400);
});
