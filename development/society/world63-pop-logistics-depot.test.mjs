import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {openLogistics,logisticsBootstrap,initLogisticsManifest,logisticsEmployer,logisticsScope as scope} from './world63-pop-logistics-depot.mjs';
import {pilotSceneMap,pilotScenePath,pilotSceneAdvance,stepMs} from './world63-occupation-pilot-scene.mjs';
import {address,resident} from '../../site/city2d-jobs.js';
import {width,originY} from '../../site/city2d-region.js';
const start=Date.UTC(2026,11,26,0,0),city=1,sector=8,firm=city*12+sector,room=address(city,sector).id+':1';
const map=pilotSceneMap();
function env(){
 const native=new DatabaseSync(':memory:');const db={prepare:q=>({bind:(...v)=>({first:async()=>native.prepare(q).get(...v)})})};
 native.exec("CREATE TABLE pop_pilot_meta(pilot_id,epoch,mode);CREATE TABLE pop_pilot_duty_head(epoch_id,world_version,scene_rev,world_ms,scope);");
 native.prepare('insert into pop_pilot_meta values(?,?,?)').run(scope.pilotId,scope.epoch,scope.mode);
 native.exec(readFileSync(new URL('world63-pop-logistics-depot.sql',import.meta.url),'utf8'));
 const h={epochId:scope.epoch,worldVersion:1,sceneRevision:1,worldMs:start,motionMs:0};
 native.prepare('insert into pop_pilot_duty_head values(?,?,?,?,?)').run(scope.epoch,1,1,start,'private-pop-duty-d1-v1');
 const update=()=>native.prepare('update pop_pilot_duty_head set world_ms=?,scene_rev=?').run(h.worldMs,h.sceneRevision);
 const roles=[4,2,3].map(i=>({role:i,index:firm*5+i,id:resident(firm,i).id,cid:'npc-pilot:freight:'+i,generation:2,revision:1}));
 const positions=[null,null,null],checks=[null,null,null],stamp=()=>({epochId:h.epochId,worldVersion:1}),r=id=>roles.findIndex(x=>x.index===id.index);
 const readers={
  readHead:()=>({...h}),readIdentity:index=>({...stamp(),...roles.find(x=>x.index===index),ok:true,blocked:false}),
  readAssignment:id=>({...id,revision:4,identityRevision:1,confirmed:true,active:true,employerId:logisticsEmployer,employerRevision:2,roleKey:'base:'+roles[r(id)].role,city,sector,shiftGroup:0}),
  readEmployer:()=>({...stamp(),id:logisticsEmployer,revision:2,open:true,city,sector,roles:['base:2','base:3','base:4'],shifts:[{startMinute:480,durationMinutes:240}],site:{city,sector,plotId:address(city,sector).id,floor:1}}),
  readPresence:id=>({...id,source:'authoritative-scene',city,sampleWorldMs:h.worldMs,sceneRevision:h.sceneRevision,room:positions[r(id)]?.room??'street',position:positions[r(id)]?.position??[0,0]}),
  readAttendance:id=>({...id,source:'employer-attendance',active:true,employerId:logisticsEmployer,employerRevision:2,assignmentRevision:4,shiftStart:start,checkedInAt:checks[r(id)]})};
 // Start inside the mapped door threshold and walk separately to adjacent actual desks.
 // This does not claim a home commute: door->desk is the portion exercised here.
 function walk(role,target){
  const a=address(city,sector),door=map.at(a.i*width,originY(a.j)).stops[a.id].slice(0,2);
  const old=positions[role],segs=old?[pilotScenePath(map,room,city,old.position,target)]:[pilotScenePath(map,'street',city,door,door),pilotScenePath(map,room,city,[420,490],target)];
  assert(segs.every(Boolean));let v={city,phase:old?'work-interior':'street',room:old?room:'street',position:old?old.position:door,segments:segs,segment:0,cursor:0,crossedDoors:0,visitedRooms:['street'],seq:0,walked:0,waitMs:0};
  for(let i=0;i<30&&v.phase!=='arrived';i++){v=pilotSceneAdvance(map,v,positions.filter((x,i)=>x&&i!==role),h);h.worldMs+=stepMs;h.motionMs+=stepMs;h.sceneRevision++;update()}
  assert.equal(v.phase,'arrived');assert.equal(v.crossedDoors,old?0:1);assert(v.walked>50);positions[role]=v;checks[role]=h.worldMs;
 }
 const open=()=>openLogistics({db,scope,map,readers,roleIndices:Object.fromEntries(roles.map(x=>[x.role,x.index]))});
 return {db,native,roles,positions,checks,readers,walk,open,h,update};
}
const scan={bill:'LOG-TEST-001',units:4};
test('waybill must match, physical station receiving / rack / courier / signed opposite counter; stocks and money conserved',async()=>{
 const e=env(),d=e.open();assert(!(await d.view()).ok);assert(!(await initLogisticsManifest(e.db,null)).ok);
 assert((await initLogisticsManifest(e.db,logisticsBootstrap)).ok);assert(!(await initLogisticsManifest(e.db,logisticsBootstrap)).ok);
 const before=await d.view();assert.equal(before.cargo.inbound,4);assert.equal(before.syntheticMoney.escrow,12);assert(!(await d.execute('receive',scan)).ok);
 e.walk(0,[400,250]);assert(!(await d.execute('receive',{...scan,units:5})).ok);assert(!(await d.execute('receive',{...scan,bill:'different'})).ok);
 assert.equal((await d.execute('receive',scan)).cargo.unsorted,4);assert.equal((await d.execute('sort',scan)).syntheticMoney.recognizedCost,4);
 assert(!(await d.execute('handoff',scan)).ok);e.walk(1,[440,250]);assert.equal((await d.execute('handoff',scan)).cargo.courier,4);
 e.walk(2,[540,250]);assert(!(await d.execute('sign',scan)).ok);e.walk(1,[500,250]);const runs=await Promise.all([d.execute('sign',scan),d.execute('sign',scan)]);assert.equal(runs.filter(x=>x.ok).length,1);
 const final=await e.open().view();assert.equal(final.stamps,4);assert.equal(final.stage,'signed');assert.deepEqual(final.cargo,{inbound:0,unsorted:0,rack:0,courier:0,recipient:4});
 assert.deepEqual(final.syntheticMoney,{currency:'联邦币',escrow:0,station:16,handling:4,recognizedRevenue:12,recognizedCost:4,net:8});
 assert.equal(final.payable,false);assert.equal(e.native.prepare("select count(*) n from sqlite_master where name like '%wallet%'").get().n,0);
});
test('stale head, no shift/signature, wrong order, generation change and wrong database do not advance custody',async()=>{
 const e=env(),d=e.open();await initLogisticsManifest(e.db,logisticsBootstrap);e.walk(0,[400,250]);
 assert(!(await d.execute('sort',scan)).ok);e.native.exec('UPDATE pop_pilot_duty_head SET scene_rev=0');assert(!(await d.execute('receive',scan)).ok);e.update();
 e.checks[0]=null;assert(!(await d.execute('receive',scan)).ok);e.checks[0]=e.h.worldMs;assert((await d.execute('receive',scan)).ok);
 e.roles[0].generation++;assert(!(await d.execute('sort',scan)).ok);e.roles[0].generation--;
 e.native.exec('create table users(id)');assert(!(await d.view()).ok);assert(!(await d.execute('sort',scan)).ok);e.native.exec('drop table users');
 e.h.worldMs+=4*3600000;e.update();assert(!(await d.execute('sort',scan)).ok);assert.equal((await d.view()).stage,'received');
});
