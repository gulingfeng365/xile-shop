#!/usr/bin/env node
// CITY_NATIONAL=1 node tools/audit-world63-campus-door-blocked-in-motion.mjs
import assert from 'node:assert/strict';
import {create,view} from '../development/society/model.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {identity,locate,routinePhase,second} from '../site/city2d-routine.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const firms=view(create(0),'campus-motion-audit').firms,p=identity('civic-269');
const time=k=>Math.round((k-routinePhase(p,0).time+1728)*second);
const project=(m,k)=>locate(m,p,time(k),firms,{},true);
const snapshot=q=>({room:q.room,x:q.x,y:q.y,walking:q.speech.actuallyWalking});
const map=()=>expand(region(simulate(0)),0,()=>{});
const normal=map(),home=project(normal,1200),school=project(normal,63.1),last=project(normal,50);
assert.equal(home.room,'road-1094352278:1');assert.equal(school.room,'district-4-5:1');
assert.equal(last.room,'street');assert.equal(last.speech.actuallyWalking,true);
assert.ok(Math.hypot(last.x-home.door[0],last.y-home.door[1])>100);
const pathLocal={t0:50,t1:50.001,arrival:63.1};
function addReadOnlyScenarioObstacle(m){
 const tile=m.at(...school.door),[x,y]=school.door;
 assert.equal(blocker('street',x,y,m,true),undefined);
 tile.boxes.push([x-tile.x-6,y-tile.y-6,12,12]);
 assert.ok(blocker('street',x,y,m,true));
}
const pre=map();addReadOnlyScenarioObstacle(pre);
const preBlocked=[.1,50,50.001,63.1].map(k=>snapshot(project(pre,k)));
const mid=map(),observed=project(mid,pathLocal.t0);
assert.equal(observed.room,'street');assert.equal(observed.speech.actuallyWalking,true);
addReadOnlyScenarioObstacle(mid); // only in memory, after observing the mid-route pose
const next=project(mid,pathLocal.t1),arrival=project(mid,pathLocal.arrival);
const meta={npc:p.id,intervalGameMs:time(pathLocal.t1)-time(pathLocal.t0),previousDistanceFromHomeMetres:+(Math.hypot(observed.x-home.door[0],observed.y-home.door[1])/24).toFixed(3),
 preBlocked,midBlocked:{previous:snapshot(observed),next:snapshot(next),atDuty:snapshot(arrival),
 returnsToHomeInOneSample:next.room===home.room,entersBlockedClassroom:arrival.room===school.room,
 preservesLastStreetPose:next.room==='street'&&Math.hypot(next.x-observed.x,next.y-observed.y)<2&&!next.speech.actuallyWalking},
 limits:'One genuine registered door and role in isolated map geometry. The obstacle is injected into memory for the scenario; no live obstacle or character observation is claimed. Outdoor coordinates are not compared with indoor local coordinates.'};
console.log(JSON.stringify(meta,null,2));
