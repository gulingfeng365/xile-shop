import test from 'node:test';
import assert from 'node:assert/strict';
import {create,view} from '../development/society/model.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {sceneCompaniesFromCrew,identity,locate,roomTile,routinePhase,routineScene,day} from '../site/city2d-routine.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {createWorldSceneClock} from '../site/city2d-world-calendar.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const map=()=>expand(region(simulate(0)),0,()=>{});
const midnight=day-8*3600000,actors=[28,31,51],arrivals=[28500,28515,28530];
const get=(w,p,c,seconds)=>locate(w,p,midnight+seconds*1000,c);
const official=new Map();
const ledger=create(midnight);
for(const [i,index] of actors.entries()){
 const p=identity('civic-'+index);
 official.set(p.id,{p,on:arrivals[i]});
 if(index!==51)ledger.npcs[index].plan={visit:'home'}; // existing direct-to-home plan, not a new status
}
const firms=sceneCompaniesFromCrew(view(ledger,'guest').firms);
function verifyMove(w,p,seconds,end,lo,crew=firms,west=false){
 let first,last,entries=0,inMotion=false,seams=0,distanceTravelled=0;
 const safe=(x,y)=>{
  if(west){x=Number(x.toFixed(6));y=Number(y.toFixed(6))}
  const tile=w.at(x,y);
  if(pedestrianRoadPlace(tile,x,y)!=='road')return true;
  if(west&&[[-4,0],[4,0],[0,-4],[0,4]].some(([dx,dy])=>pedestrianRoadPlace(tile,x+dx,y+dy)==='zebra')){
   seams++;return true
  }
  return false
 };
 for(let t=seconds;t<end;t+=.25){
  const q=get(w,p,crew,t);
  assert.equal(q?.id,p.id);
  if(q.room!=='street'){assert.ok(!inMotion,'walk does not blink back indoors');continue}
  if(!inMotion){entries++;first=q;inMotion=true}
  assert.ok(safe(q.x,q.y),'stays out of unmarked traffic lanes');
  assert.ok(!blocker('street',q.x,q.y,w,true));
  if(last){
   const step=Math.hypot(q.x-last.x,q.y-last.y);
   distanceTravelled+=step;
   assert.ok(step<=8.01,'at most eight map units in one quarter of a game second');
   for(let i=1;i<4;i++){
    const {x,y}=get(w,p,crew,t-.25+i/16); // actual polyline, not a chord through corner props
    assert.ok(safe(x,y),JSON.stringify({id:p.id,t,x,y}));
    assert.ok(!blocker('street',x,y,w,true));
   }
  }
  last=q;
 }
 assert.equal(entries,1);
 const goal=get(w,p,crew,end);
 assert.ok(Math.hypot(last.x-goal.door[0],last.y-goal.door[1])<8.01);
 assert.ok(distanceTravelled>lo,p.id+': route distance '+distanceTravelled);
 return {first,last,goal,seams}
}

test('three real city-0 roster members leave existing home entrances for the actual workplace, then remain inside on shift',()=>{
 const w=map(),w2=map(), noon=12*3600;
 for(const {p,on} of official.values()){
  assert.equal(firms[p.firm].crew[p.slot].id,p.id);
  assert.equal(firms[p.firm].open,true);
  const early=get(w,p,firms,on-60);
  assert.ok(w.venues.get(early.room.split(':')[0])?.use==='residential');
  const {first,last,goal}=verifyMove(w,p,on-60,on,250);
  assert.ok(Math.hypot(first.x-early.door[0],first.y-early.door[1])<8.01);
  assert.equal(goal.room,'district-0-'+(p.firm%12)+':1');
  assert.deepEqual(get(w,p,firms,noon),get(w2,p,firms,noon));
  const atWork=get(w,p,firms,noon);
  assert.equal(atWork.room,goal.room);
  const tiles=[w.at(last.x,last.y),w.at(first.x,first.y)];
  const street=routineScene(w,tiles,'street',firms,midnight+(on-5)*1000);
  assert.equal(street.filter(q=>q.id===p.id).length,1,'unique on the actual visible route');
  assert.ok(!routineScene(w,tiles,'street',firms,midnight+noon*1000).some(q=>q.id===p.id),'midday is on shift, not artificially added to the street');
  const room=routineScene(w,[roomTile(w,atWork.room)],atWork.room,firms,midnight+noon*1000);
  assert.equal(room.filter(q=>q.id===p.id).length,1);
 }
});

test('a real existing direct-home plan walks two residents from the bakery to the original same home, including 1.5× elapsed sampling',()=>{
 const w=map(),w2=map();
 for(const index of [28,31]){
  const {p,on}=official.get('civic-'+index),end=on+(834-63)*50;
  const {last,goal}=verifyMove(w,p,end-60,end,350);
  assert.equal(goal.room,get(w,p,firms,6*3600).room);
  assert.match(get(w,p,firms,22*3600).activity,/在家/);
  assert.equal(get(w,p,firms,end-5).activity,'提早回家');
  assert.equal(routinePhase(p,midnight+end*1000).index,5);
  const c=createWorldSceneClock(),snap={protocol:'world63-dual-phase-v1',rate:1.5,worldMs:midnight+(end-20)*1000,motionMs:1234,revision:1,paused:false};
  assert.ok(c.observe(snap,null,1000));
  assert.equal(c.worldMs(3000),midnight+(end-17)*1000);
  assert.deepEqual(locate(w2,p,c.worldMs(3000),firms),get(w,p,firms,end-17));
  assert.ok(w.at(last.x,last.y));
 }
});


test('western government precinct takes real curb-to-zebra joins and completes both walks home without duplicating staff',()=>{
 const w=map(),state=create(midnight);
 for(const i of [0,5])state.npcs[i].plan={visit:'home'};
 const crew=sceneCompaniesFromCrew(view(state,'guest').firms);
 let totalSeams=0;
 for(const [index,on,firm] of [[0,30480,0],[5,30505,1]]){
  const p=identity('civic-'+index),home=get(w,p,crew,on-90);
  assert.equal(crew[firm].crew[p.slot].id,p.id);
  assert.equal(w.venues.get(home.room.split(':')[0]).use,'residential');
  const inbound=verifyMove(w,p,on-75,on,400,crew,true);
  assert.equal(inbound.goal.room,'district-0-'+firm+':1');
  assert.ok(Math.hypot(inbound.first.x-home.door[0],inbound.first.y-home.door[1])<8.01);
  const walked=[w.at(inbound.first.x,inbound.first.y),w.at(inbound.last.x,inbound.last.y)];
  const street=routineScene(w,walked,'street',crew,midnight+(on-1)*1000);
  assert.equal(street.filter(q=>q.id===p.id).length,1);
  assert.equal(get(w,p,crew,12*3600).room,inbound.goal.room);
  const dinnerTime=on+(714-63)*50;
  const dinner=verifyMove(w,p,dinnerTime-75,dinnerTime,1100,crew,true);
  assert.equal(dinner.goal.room,'district-0-6:1');
  const returnTime=on+(834-63)*50;
  const returning=verifyMove(w,p,returnTime-75,returnTime,350,crew,true);
  assert.equal(returning.goal.room,home.room);
  assert.equal(get(w,p,crew,22*3600).room,home.room);
  totalSeams+=inbound.seams+dinner.seams+returning.seams;
 }
 assert.ok(totalSeams>0,'at least one measured path actually needs a verified curb seam');
});
