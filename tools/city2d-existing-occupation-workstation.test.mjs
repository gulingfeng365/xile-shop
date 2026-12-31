import test from 'node:test';
import assert from 'node:assert/strict';
import {create,view} from '../development/society/model.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {sceneCompaniesFromCrew,identity,locate,routinePhase,routineScene,roomTile,fillScene,second} from '../site/city2d-routine.js';
import {indoorCrowd} from '../site/city2d-crowd.js';
import {jobAt,towns} from '../site/city2d-jobs.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const map=()=>expand(region(simulate(0)),0,()=>{});
const state=create(0),firms=sceneCompaniesFromCrew(view(state,'guest').firms);
const moment=(p,phase)=>(phase-routinePhase(p,0).time+1728)%1728*second;
const actor=(city,sector,role=0)=>identity('civic-'+((city*12+sector)*5+role));
const alter=(p,update)=>{const next=firms.slice();next[p.firm]={...firms[p.firm],...update};return next};
test('all 63 cities use the existing named civilian workers at actual mapped open work positions, not substitute persons',t=>{
 const w=map();let total=0;
 for(let city=0;city<towns.length;city++)for(let sector=0;sector<12;sector++){
  if(sector===1)continue; // already independently verified police behavior
  const points=new Set();
  for(let role=0;role<5;role++){
   const p=actor(city,sector,role);if(!p)continue; // legacy civic-32 contacts are separate
   const now=moment(p,200),f=firms[p.firm],n=f.crew[p.slot],q=locate(w,p,now,firms);
   assert.equal(q?.id,n.id);assert.equal(q.name,n.name);assert.equal(q.job,jobAt(f,role).title);
   assert.equal(q.room,'district-'+city+'-'+sector+':1');assert.equal(q.activity,'在岗');
   assert.equal(q.scheduledWorkstation?.formalPresence,false);
   assert.equal(q.scheduledWorkstation?.plotId,q.room.slice(0,-2));
   assert.equal(q.scheduledWorkstation?.role,role);
   assert.equal(blocker(q.room,q.x,q.y,w,true),undefined,q.id);
   assert.equal(q.step,0);assert.deepEqual(locate(w,p,now+1000,firms),{...q,remaining:routinePhase(p,now+1000).remaining});
   assert.ok(!points.has(q.x+','+q.y),'different role, different position');points.add(q.x+','+q.y);total++;
  }
 }
 assert.equal(total,63*11*5-1);t.diagnostic('actual named positions checked: '+total);
});
test('actual scene replaces the generic service host with one observed roster identity; commute and return remain the existing day',t=>{
 const w=map();
 for(const [city,sector,role] of [[0,4,0],[2,5,0],[3,6,0],[62,7,0],[2,3,1]]){
  const p=actor(city,sector,role),now=moment(p,200),q=locate(w,p,now,firms),sceneTile=roomTile(w,q.room);
  const lot=w.venues.get(q.room.slice(0,-2));
  const roster=fillScene(w,[sceneTile],q.room,firms,now,{},indoorCrowd(lot,0,9),1.5);
  assert.equal(roster.filter(v=>v.id===p.id).length,1);assert.deepEqual(roster.find(v=>v.id===p.id),q);
  assert.equal(routineScene(w,[sceneTile],'street',firms,now).filter(v=>v.id===p.id).length,0);
  const home=locate(w,p,moment(p,1500),firms),leave=locate(w,p,moment(p,55),firms),back=locate(w,p,moment(p,985),firms);
  assert.notEqual(home.room,q.room);assert.equal(home.scheduledWorkstation,undefined);assert.equal(leave.scheduledWorkstation,undefined);assert.equal(back.scheduledWorkstation,undefined);
  assert.equal(home.id,p.id);assert.equal(leave.id,p.id);assert.equal(back.id,p.id);
  t.diagnostic(p.id+' '+q.job+': '+leave.room+' -> '+q.room+' -> '+back.room+' -> '+home.room);
 }
});
test('scoped missing, wrong or unavailable roster, wrong building, inactive employer, and active detours cannot imply a staffed work point',()=>{
 const w=map(),p=actor(2,4),now=moment(p,200),base=locate(w,p,now,firms),f=firms[p.firm],crew=f.crew.slice();
 const room=base.room,tile=roomTile(w,room),lot=w.venues.get(room.slice(0,-2));
 for(const update of [{crew:undefined},{city:3},{sector:5},...['id','index','name'].map(key=>{const copy=crew.slice();copy[p.slot]={...copy[p.slot],[key]:key==='index'?p.index+1:'wrong'};return {crew:copy}})]){
  const invalid=alter(p,update);
  assert.equal(locate(w,p,now,invalid),undefined);
  assert.equal(routineScene(w,[tile],room,invalid,now).filter(x=>x.id===p.id).length,0);
 }
 for(const key of ['detained','resting']){const copy=crew.slice();copy[p.slot]={...copy[p.slot],[key]:true};assert.equal(locate(w,p,now,alter(p,{crew:copy})),undefined)}
 for(const update of [{open:false},{sealed:true}]){const q=locate(w,p,now,alter(p,update));assert.notEqual(q?.room,room);assert.equal(q?.scheduledWorkstation,undefined)}
 assert.equal(locate(w,p,now,alter(p,{sites:[10]})),undefined);
 lot.closed=true;assert.equal(locate(w,p,now,firms),undefined);lot.closed=false;
 const delayed=locate(w,p,now,firms,{[p.id]:{until:now+1000,end:now+2000,delay:1000,label:'短暂停留'}});
 assert.equal(delayed.scheduledWorkstation,undefined);
 assert.equal(locate(w,p,now,[]).scheduledWorkstation,undefined,'legacy preview may not claim a verified roster workstation');
 assert.equal(locate(w,p,now,[],{},false,true),undefined,'explicit observed roster requires evidence even when all rows are missing');
 assert.equal(routineScene(w,[tile],room,[],now).filter(x=>x.id===p.id).length,0,'actual scene must not manufacture any named worker from an empty roster');
 const missing=firms.slice();delete missing[p.firm];
 assert.equal(routineScene(w,[tile],room,missing,now).filter(x=>x.id===p.id).length,0);
 // Server-side historic family simulation uses the original raw household
 // records, not a claim that these rows are an observed public work crew.
 const raw=[];raw[p.firm]={open:true,crew:state.npcs.slice(p.firm*5,p.firm*5+5)};
 const rawHome=locate(w,p,moment(p,1500),raw);
 assert.equal(rawHome.id,p.id);assert.equal(rawHome.scheduledWorkstation,undefined);
 const special=locate(w,p,now,alter(p,{form:'门诊部'}));assert.equal(special.job,'全科医生');
});
