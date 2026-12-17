#!/usr/bin/env node
// CITY_NATIONAL=1 node tools/audit-world63-mingqu-npc-journey-load.mjs
import assert from 'node:assert/strict';
import {create,view} from '../development/society/model.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {identity,locate,routinePhase,day,second} from '../site/city2d-routine.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const companies=view(create(0),'readonly-audit').firms;
const map=()=>expand(region(simulate(0)),0,()=>{}),fixed=map();
const cohort=Array.from({length:60},(_,i)=>identity('civic-'+(240+i))).filter(p=>p?.city===4);
assert.equal(cohort.length,60);
const sampleStep=30000,night=day-8*3600000,window=15*60000;
const poses=(m,t)=>cohort.map(p=>locate(m,p,t,companies,{},true));
const walking=q=>q?.room==='street'&&q.speech?.actuallyWalking===true;
const local=t=>new Date(t-night).toISOString().slice(11,19);
const startCounts=[],outside=[],onRoute=[];let prev=poses(fixed,night-sampleStep).map(walking),max=0,peakAt=night;
for(let t=night;t<night+day;t+=sampleStep){
 const q=poses(fixed,t),next=q.map(walking);
 startCounts.push(next.filter((value,i)=>value&&!prev[i]).length);
 outside.push(q.filter(p=>p?.room==='street').length);onRoute.push(next.filter(Boolean).length);
 const rolling=startCounts.slice(-(window/sampleStep)).reduce((a,b)=>a+b,0);
 if(rolling>max){max=rolling;peakAt=t} prev=next;
}
const p95=xs=>xs.slice().sort((a,b)=>a-b)[Math.ceil(xs.length*.95)-1];

const actor=identity('civic-269'),clock=k=>Math.round((k-routinePhase(actor,0).time+1728)*second);
const step=clock(62.999),arrival=clock(63.1),read=(m,t)=>locate(m,actor,t,companies,{},true);
const original=read(fixed,step),office=read(fixed,arrival),blockedMap=map(),tile=blockedMap.at(...office.door);
assert.equal(walking(original),true);
assert.ok(Math.hypot(original.x-office.door[0],original.y-office.door[1])<.08);
assert.equal(blocker('street',...office.door,blockedMap,true),undefined);
tile.boxes.push([office.door[0]-tile.x-6,office.door[1]-tile.y-6,12,12]);
const obstructed=read(blockedMap,step),forced=read(blockedMap,arrival);
assert.ok(blocker('street',...office.door,blockedMap,true));
assert.equal(obstructed.room,'street');assert.equal(walking(obstructed),false);
console.log(JSON.stringify({city:'明渠市',fixedSourceRoster:cohort.length,sampledGameSeconds:sampleStep/1000,frames:outside.length,
 observedWalkingStarts:startCounts.reduce((a,b)=>a+b,0),maxStartsInSampledRolling15GameMinutes:max,peakWindowEndsLocal:local(peakAt),
 simultaneousStreetResidents:{p95:p95(outside),max:Math.max(...outside)},
 simultaneousFollowingComputedFootRoute:{p95:p95(onRoute),max:Math.max(...onRoute)},
 simultaneousRouteComputations:null,blockedDoor:{id:actor.id,originalRoom:office.room,beforeDeadlineStreet:true,
  walkingPathAvailableBeforeDeadline:false,obstructedLastMetres:+(Math.hypot(obstructed.x-office.door[0],obstructed.y-office.door[1])/24).toFixed(3),
  legacyIndoorsDespiteBlock:forced.room===office.room},
 notes:'Existing fixed cohort in the seeded production-shape roster at one clock day, not the live world or the total city population. Street includes idle/stalled people. Walking follows an already computed geometry path, not concurrent route planner workloads. Starts are sampled false→true, not telemetry, and short intervals below 30 game seconds can be missed.'
},null,2));
