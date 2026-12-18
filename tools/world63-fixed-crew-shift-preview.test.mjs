import test from 'node:test';
import assert from 'node:assert/strict';
import {create,view} from '../development/society/model.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {day,identity,locate,previewFixedCrewMorningShift} from '../site/city2d-routine.js';

test('preview a dated individual white shift only across a real dwelling-to-work walking route',()=>{
 assert.equal(process.env.CITY_NATIONAL,'1');
 const world=expand(region(simulate(0)),0,()=>{}), midnight=day-28800000;
 const ledger=create(midnight), firms=view(ledger,'guest').firms, before=JSON.stringify(ledger);
 const person=identity('civic-28'),actorId=person.id;
 const {firm,slot}=person;
 assert.equal(firms[firm].crew[slot].id,actorId);
 assert.equal(firms[firm].name,'喜乐城大学');
 const shift={actorId,firm,date:1,home:'road-966293246:1',office:'district-0-5:1',arrivalSecond:8*3600+5*60};
 const old=t=>locate(world,person,midnight+t*1000,firms);
 const check=(t,entry=shift,roster=firms,who=actorId)=>previewFixedCrewMorningShift(world,who,midnight+t*1000,roster,entry);
 assert.equal(old(28500).room,shift.office,'08:05 is a preview only; existing 07:55 arrival remains');
 assert.equal(world.venues.get(shift.home.split(':')[0]).use,'residential');
 assert.equal(world.venues.get(shift.office.split(':')[0]).use,'education');
 assert.equal(check(shift.arrivalSecond-75).room,shift.home);
 const samples=[];
 for(let s=shift.arrivalSecond-60;s<shift.arrivalSecond;s+=.25){
  const q=check(s);
  if(q?.room!=='street')continue;
  assert.equal(q.id,actorId);
  assert.equal(q.commuting,true);
  assert.ok(!blocker('street',q.x,q.y,world,true));
  assert.notEqual(pedestrianRoadPlace(world.at(q.x,q.y),q.x,q.y),'road');
  if(samples.length){
   const prev=samples.at(-1);
   assert.ok(Math.hypot(q.x-prev.x,q.y-prev.y)<=8.001);
  }
  samples.push(q);
 }
 assert.ok(samples.length>60);
 const atWork=check(shift.arrivalSecond);
 assert.equal(atWork.room,shift.office);
 assert.ok(Math.hypot(samples.at(-1).x-atWork.door[0],samples.at(-1).y-atWork.door[1])<8.001);
 assert.equal(check(shift.arrivalSecond+2700).room,shift.office);
 assert.equal(check(shift.arrivalSecond+day/1000),null);
 assert.equal(check(shift.arrivalSecond,{...shift,home:'district-0-0:1'}),null);
 assert.equal(check(shift.arrivalSecond,{...shift,firm:0}),null);
 assert.equal(check(shift.arrivalSecond,null),null);
 assert.equal(check(shift.arrivalSecond,shift,firms,null),null);
 const closed=firms.slice();closed[firm]={...closed[firm],open:false};
 assert.equal(check(shift.arrivalSecond,shift,closed),null);
 const other=identity('civic-29'),oldOther=locate(world,other,midnight+shift.arrivalSecond*1000,firms);
 assert.ok(oldOther.room.startsWith('road-'));
 assert.equal(check(shift.arrivalSecond,{...shift,actorId:other.id,home:oldOther.room},firms,other.id),null,'unvalidated original campus route is ineligible');
 assert.equal(JSON.stringify(ledger),before);
 console.log(JSON.stringify({sampleCount:samples.length,home:shift.home,office:atWork.room,fixtureArrival:shift.arrivalSecond,existingArrival:28500}));
});
