import assert from 'node:assert/strict';
import test from 'node:test';
import {create,view} from '../development/society/model.mjs';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {identity,locate,fillScene} from '../site/city2d-routine.js';
import {pedestrianRoadPlace} from '../site/city2d-streets.js';
import {stations} from '../site/city2d-corridors.js';

const hour=3_600_000,midnight=16*hour;
const siteMap=()=>{const w=region(simulate(0));w.at(...streetStops.home.slice(0,2)).stops=streetStops;return expand(w,0,()=>{})};
test('existing Songxi Garden sidewalk walkers spread without changing real destinations or station activity',
 {skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const w=siteMap(),other=siteMap(),crew=view(create(midnight),'guest').firms;
 const stop=stations.find(p=>p.city===2&&p.name==='松溪花园');
 const tile=w.at(stop.i*width,originY(stop.j));
 assert.equal(tile.avenue.station.name,stop.name);
 const [x,y]=tile.stops['metro-'+tile.key];
 const tiles=[...new Set([-1,0,1].flatMap(i=>[-1,0,1].map(j=>w.at(x+i*width,y+j*720))))];
 let close=0,mixed=0,total=0;
 for(const [start,end] of [[7,10],[16,20]])for(let ms=start*hour;ms<end*hour;ms+=30_000){
  const p=fillScene(w,tiles,'street',crew,midnight+ms,{},[]).filter(q=>Math.hypot(q.x-x,q.y-y)<=500);
  total+=p.length;
  assert.equal(new Set(p.map(q=>q.id)).size,p.length);
  for(let a=0;a<p.length;a++)for(let b=a+1;b<p.length;b++){
   const q=p[a],r=p[b];
   if(!(q.step||r.step)||Math.hypot(q.x-r.x,q.y-r.y)>=12)continue;
   if(!q.visitor&&!r.visitor)close++;
   else if(q.visitor!==r.visitor)mixed++;
  }
 }
 // Same source replay before this correction: 32,680 samples, 1,062
 // resident/resident near-pairs in motion and 96 mixed near-pairs.
 assert.equal(total,32680);assert.equal(mixed,96);assert.ok(close<=950,'fewer unseparated residents: '+close);
 const a=identity('local-8317-10884-5'),b=identity('local-8317-10884-6');
 let previous;
 for(let offset=-12_000;offset<=12_000;offset+=250){
  const now=midnight+66_690_000+offset;
  const person=locate(w,b,now,crew);
  assert.deepEqual(person,locate(other,b,now,crew));
  assert.equal(person.room,'street');assert.equal(person.activity,'买好饭回家');
  assert.equal(person.entrance,'road-906884613:1');
  assert.ok(!blocker('street',person.x,person.y,w,true));
  assert.equal(pedestrianRoadPlace(w.at(person.x,person.y),person.x,person.y),null);
  if(previous)assert.ok(Math.hypot(person.x-previous.x,person.y-previous.y)<2,'no position jump while walking');
  previous=person;
  if(!offset){
   const passer=locate(w,a,now,crew);
   assert.equal(passer.activity,'下班买饭');
   const separation=Math.hypot(passer.x-person.x,passer.y-person.y);
   assert.ok(separation>=7,'before correction this pair was separated by 0.10u');
  }
 }
 console.log(JSON.stringify({station:stop.name,samples:total,scheduledCloseMovingPairs:close,mixedCloseMovingPairs:mixed}));
});
