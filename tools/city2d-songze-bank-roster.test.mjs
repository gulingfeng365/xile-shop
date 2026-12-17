import assert from 'node:assert/strict';
import test from 'node:test';
import {create,view} from '../development/society/model.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {identity,locate,routinePhase,routineScene} from '../site/city2d-routine.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {createWorldSceneClock} from '../site/city2d-world-calendar.js';

const hour=3600000,day=24*hour,midnight=day-8*hour;
const world=()=>expand(region(simulate(0)),0,()=>{});
const stamp=s=>midnight+s*1000;
const roles=[[135,30900,'银行柜员'],[138,32700,'保险员']];
const observedPath=(w,p,crew,on)=>{
 let first,last,metres=0,samples=0,seenOutside=false;
 for(let s=on-75;s<on;s+=.125){
  const q=locate(w,p,stamp(s),crew,{},true);
  assert.equal(q?.id,p.id);
  if(q.room!=='street'){assert.ok(!seenOutside);continue}
  first??=q;seenOutside=true;
  assert.ok(q.speech.actuallyWalking);
  assert.ok(!blocker('street',q.x,q.y,w,true));
  const x=Number(q.x.toFixed(6)),y=Number(q.y.toFixed(6)),tile=w.at(x,y);
  assert.ok(pedestrianRoadPlace(tile,x,y)!=='road'||
   [[-4,0],[4,0],[0,-4],[0,4]].some(([dx,dy])=>pedestrianRoadPlace(tile,x+dx,y+dy)==='zebra'));
  if(last){const delta=Math.hypot(q.x-last.x,q.y-last.y);assert.ok(delta<=4.001);metres+=delta/24}
  last=q;samples++;
 }
 assert.ok(samples>400&&metres>65);
 return {first,last,metres};
};
test('two existing Songze bank staff walk to the same real workplace at different daytime starts',
 {skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const w=world(),replica=world(),state=create(midnight),crew=view(state,'guest').firms;
 for(const [index,on,job] of roles){
  const p=identity('civic-'+index);
  assert.equal(p.job,job);assert.equal(crew[p.firm].crew[p.slot].id,p.id);
  assert.equal(crew[p.firm].open,true);
  const home=locate(w,p,stamp(on-75),crew),atWork=locate(w,p,stamp(on),crew);
  assert.equal(home.room,'road-906968048:1');assert.equal(atWork.room,'district-2-3:1');
  assert.equal(atWork.destination,'松泽市商业银行');
  const authoritativeAtWork=view(create(stamp(on)),'guest').firms[p.firm].crew[p.slot];
  assert.equal(authoritativeAtWork.activity,atWork.activity);
  assert.equal(authoritativeAtWork.id,p.id);
  assert.equal(routinePhase(p,stamp(on)-1).index,0);assert.equal(routinePhase(p,stamp(on)).index,1);
  const leave=on+(648-63)*50; // original 8h07m30s still holds, not a new wage contract
  assert.equal(routinePhase(p,stamp(leave)-1).index,1);assert.equal(routinePhase(p,stamp(leave)).index,2);
  assert.equal(locate(w,p,stamp(leave),crew).room,'street');
  const {first,last,metres}=observedPath(w,p,crew,on);
  assert.ok(Math.hypot(first.x-home.door[0],first.y-home.door[1])<4.01);
  assert.ok(Math.hypot(last.x-atWork.door[0],last.y-atWork.door[1])<4.01);
  const clock=createWorldSceneClock();
  assert.ok(clock.observe({protocol:'world63-dual-phase-v1',rate:1.5,worldMs:stamp(on-32),motionMs:1234,revision:1,paused:false},null,1000));
  const now=clock.worldMs(3000),moving=locate(w,p,now,crew);
  assert.equal(now,stamp(on-29));assert.deepEqual(moving,locate(replica,p,now,crew));
  assert.equal(routineScene(w,[w.at(moving.x,moving.y)],'street',crew,now).filter(q=>q.id===p.id).length,1);
  const closed=crew.slice();closed[p.firm]={...crew[p.firm],open:false};
  const closedPose=locate(w,p,stamp(on),closed);
  assert.ok(closedPose&&closedPose.room!=='district-2-3:1');
  assert.match(closedPose.activity,/求职/);
  assert.deepEqual(routinePhase(p,stamp(on)+day),routinePhase(p,stamp(on)));
  console.log(JSON.stringify({id:p.id,job,on,leave,walkMetres:Math.round(metres)}));
 }
 // Another branch's same job must keep its original offset.
 const nearby=identity('civic-75');
 assert.equal(routinePhase(nearby,stamp(30900)).index,1);
});
