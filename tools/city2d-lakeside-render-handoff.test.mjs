import test from 'node:test';
import assert from 'node:assert/strict';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {southwestCityBusSpecs} from '../site/city2d-city-bus-southwest.js';
import {regionalCityBuses,regionalFirstRelease,regionalSeparatedRelease} from '../site/city2d-regional-bus.js';
import {interlinedCityBus} from '../site/city2d-interlined-bus.js';

assert.equal(process.env.CITY_NATIONAL,'1');
test('two adjacent real buses never duplicate, reload or switch time when the active regional cache changes',()=>{
 const [east,west]=southwestCityBusSpecs;
 const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(w,0,()=>{});
 const {primary}=regionalSeparatedRelease(regionalFirstRelease([east,west]));
 assert.equal(primary.length,2);
 let built=0,pumps=0;
 const reg=regionalCityBuses({specs:primary,make:options=>{
  built++;
  const server=interlinedCityBus({...options,now:()=>0});
  return {...server,pump(...args){pumps++;return server.pump(...args)}};
 }});
 // Prime both real route certificates without materializing either actor.
 const phase=1200, query={from:{x:6995000,y:7822450},to:{x:6995000,y:7822450},accessUnits:12000};
 assert.deepEqual(reg.planningServices(w,query),[]);
 for(let i=0;i<1200&&reg.planningPending(w);i++)reg.pumpPlanning(w);
 assert.equal(reg.planningServices(w,query).length,4);
 assert.equal(built,2);
 assert.equal(reg.at(w,phase),null);
 const doors=primary.map(s=>reg.platform(w,s.stops[0].name,s.key));
 assert.ok(doors.every(Boolean));
 const bit=p=>reg.nearby(w,phase,p.x,p.y);
 const note=[];
 function active(i){
  const s=primary[i],p=doors[i];
  assert.equal(reg.state(w,p.x,p.y),'operating');
  const paint=bit(p);
  assert.equal(paint.length,1);
  assert.equal(paint[0].route,s.key);
  assert.equal(reg.at(w,phase,primary[1-i].key),null);
  return {id:paint[0].vehicleId,x:paint[0].x,y:paint[0].y,cycle:paint[0].cycle};
 }
 // Sample actual map space through both directed handoffs; the old actor
 // leaves view before the new one appears and a precompiled route stays ready.
 const original=primary.map((_,i)=>active(i)),before=pumps;
 for(const dir of [1,-1,1,-1]){
  let domains=[];
  const a=dir>0?doors[1]:doors[0],b=dir>0?doors[0]:doors[1];
  assert.equal(reg.state(w,a.x,a.y),'operating');
  for(let i=0;i<=160;i++){
   const t=i/160,p={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
   const state=reg.state(w,p.x,p.y),actors=bit(p);
   assert.ok(state==='operating'||state==='out-of-area',state);
   assert.ok(actors.length<=1);
   const ids=actors.map(v=>v.vehicleId);
   assert.equal(ids.length,new Set(ids).size);
   assert.equal(reg.planningServices(w,query).length,4,'both different timetable options remain available and do not spawn actors');
   if(i<160&&domains.at(-1)!==actors[0]?.route)domains.push(actors[0]?.route);
  }
  const final=dir>0?0:1;
  assert.deepEqual(active(final),original[final],'same actual vehicle, cycle, and coordinates after returning');
  note.push(domains.filter(Boolean));
 }
 assert.equal(pumps,before);assert.equal(built,2);
 assert.ok(note.every(s=>s.length===2&&s[0]!==s[1]));
 // Only a genuine map revision should invalidate the queued station proof.
 w.busGroundRevision=()=>7;
 assert.equal(reg.platform(w,west.stops[0].name,west.key),null);
 assert.deepEqual(reg.services(w),[]);
 assert.deepEqual(bit(doors[1]),[]);
 assert.equal(reg.state(w,doors[1].x,doors[1].y),'validating');
});
