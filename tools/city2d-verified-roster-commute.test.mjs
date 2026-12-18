import test from 'node:test';
import assert from 'node:assert/strict';
import {rosterEntry} from '../development/society/workforce.mjs';
import {identity,locate,roomTile,routineScene,day} from '../site/city2d-routine.js';
import {region,simulate} from '../site/city2d-region.js';
import {address} from '../site/city2d-jobs.js';
import {blocker} from '../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {expand} from '../site/city2d-roam.js';

assert.equal(process.env.CITY_NATIONAL,'1');
const midnight=day-8*3600000,hour=3600,on=28515,off=on+(648-63)*50,homeTime=on+(834-63)*50;
const person=identity('civic-31');
const office=address(0,6),map=()=>expand(region(simulate(0)),0,()=>{});
function fixture(){
 assert.equal(person.firm,6);assert.equal(person.city,0);
 const firms=Array.from({length:12},(_,sector)=>({city:0,sector,open:true,name:address(0,sector).name}));
 const state={firms,now:midnight,npcs:[]};
 state.npcs[person.index]={plan:{visit:'home'}};
 firms[person.firm].crew=[];
 firms[person.firm].crew[person.slot]=rosterEntry(state,person.firm,person.slot);
 return firms
}
const at=(w,f,seconds)=>locate(w,person,midnight+seconds*1000,f);
test('actual bakery employee crosses the two mapped doors once and stays indoors until the same-clock shift end',()=>{
 const w=map(),crew=fixture(),home=at(w,crew,6*hour);
 assert.equal(crew[person.firm].crew[person.slot].id,person.id);
 assert.equal(w.venues.get(home.room.split(':')[0]).use,'residential');
 assert.equal(w.venues.get(office.id).name,office.name);
 let start,last,streetEntries=0;
 for(let time=on-120;time<on;time+=.25){
  const q=at(w,crew,time);
  assert.ok(q);
  if(q.room!=='street'){assert.equal(q.room,home.room);assert.ok(!start);continue}
  if(!start){start=q;streetEntries++}
  assert.equal(q.entrance,office.id+':1');
  assert.notEqual(pedestrianRoadPlace(w.at(q.x,q.y),q.x,q.y),'road');
  assert.ok(!blocker('street',q.x,q.y,w,true));
  last=q;
 }
 assert.equal(streetEntries,1);
 assert.ok(Math.hypot(start.x-home.door[0],start.y-home.door[1])<=8.01);
 const entered=at(w,crew,on);
 assert.equal(entered.room,office.id+':1');
 assert.ok(Math.hypot(last.x-entered.door[0],last.y-entered.door[1])<=8.01);
 const officeTile=roomTile(w,entered.room),near=[officeTile,roomTile(w,home.room),w.at(last.x,last.y)];
 for(const time of [on,12*hour,off-1]){
  const q=at(w,crew,time);
  assert.deepEqual([q.x,q.y,q.room,q.step],[entered.x,entered.y,entered.room,0]);
  assert.equal(routineScene(w,near,'street',crew,midnight+time*1000).filter(x=>x.id===person.id).length,0);
 }
 const shiftEnded=at(w,crew,off+1);
 assert.equal(shiftEnded.activity,'下班买饭');
 assert.equal(shiftEnded.room,office.id+':1','same bakery already sells dinner; no pointless street loop');
 const returning=at(w,crew,homeTime-2);
 assert.equal(returning.room,'street');
 assert.equal(returning.entrance,home.room);
 assert.ok(Math.hypot(returning.x-home.door[0],returning.y-home.door[1])<=65);
 assert.equal(at(w,crew,homeTime).room,home.room);
});

test('same place and clock cannot place a stale or missing employee at work',()=>{
 const w=map(),crew=fixture(),lobby=office.id+':1';
 const current=crew[person.firm].crew[person.slot],tile=roomTile(w,lobby);
 assert.equal(at(w,crew,12*hour).room,lobby);
 for(const mismatch of [undefined,{...current,id:'civic-30'},{...current,index:30}]){
  const bad=crew.slice();
  bad[person.firm]={...crew[person.firm],crew:crew[person.firm].crew.slice()};
  bad[person.firm].crew[person.slot]=mismatch;
  assert.equal(at(w,bad,on-1),undefined);
  assert.equal(at(w,bad,12*hour),undefined);
  assert.ok(!routineScene(w,[tile],lobby,bad,midnight+12*hour*1000).some(p=>p.id===person.id));
 }
 assert.equal(at(w,crew,12*hour).room,lobby,'valid roster may show the workplace on the same sample');
});
