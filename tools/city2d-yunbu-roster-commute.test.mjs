import assert from 'node:assert/strict';
import test from 'node:test';
import {create,view} from '../development/society/model.mjs';
import {region,simulate} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops,blocker} from '../site/city2d-geometry.js';
import {identity,locate,routinePhase} from '../site/city2d-routine.js';
import {compilePhysicalBus} from '../site/city2d-physical-bus.js';
import {regionalGapCityBusSpecs} from '../site/city2d-city-bus-regional-gap.js';
import {walkingConnectionDistance,longWalkingConnection} from '../site/city2d-traffic-clock.js';

const minute=60_000, localOffset=8*60*minute, midnight=24*60*minute-localOffset;
const routeKey='city-physical-bus:1:10634:10691:10636:10689';
const roster=[
 [116,['00:08:20','09:08:20','12:50:50']],
 [117,['20:09:10','05:09:10','08:51:40']],
 [118,['16:10:00','01:10:00','04:52:30']],
 [119,['12:00:00','21:00:00','00:42:30']]
];
// Search all 24 game hours, not a manufactured morning/evening commute.
// At least two consecutive one-minute samples per moving stage; a bracket
// and monotone binary check give the exact existing departure timestamp.
function departure(actor,stage){
 for(let at=midnight;at<midnight+1440*minute;at+=minute){
  if(routinePhase(actor,at).index!==stage||routinePhase(actor,at-minute).index===stage)continue;
  let lo=at-minute,hi=at;
  while(hi-lo>1){
   const mid=Math.floor((hi+lo)/2);
   if(routinePhase(actor,mid).index===stage)hi=mid;else lo=mid;
  }
  return hi;
 }
 assert.fail('missing scheduled departure '+actor.id+' '+stage);
}
const point=([x,y])=>({x,y});
const euclidean=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

test('the four existing Yunbu staff have no faster trip on the corrected market bus even without waiting',
 {skip:process.env.CITY_NATIONAL!=='1'},()=>{
 const world=region(simulate(0));world.at(...streetStops.home.slice(0,2)).stops=streetStops;expand(world,0,()=>{});
 const firms=view(create(midnight),'guest').firms;
 const route=compilePhysicalBus(world,regionalGapCityBusSpecs.find(line=>line.key===routeKey));
 assert.ok(route);
 const places=route.stations.map(p=>[p.footX,p.footY]);
 const paths={width:world.w,walkable:(x,y)=>!blocker('street',x,y,world,true)};
 const rows=[];
 for(const [index,times] of roster){
  const actor=identity('civic-'+index);
  assert.ok(actor&&actor.city===1);
  const f=firms[actor.firm],person=f.crew[actor.slot];
  assert.equal(person.id,actor.id);
  assert.ok(f.open&&!f.sealed&&!person.detained&&!person.resting);
  for(const [i,stage] of [0,2,6].entries()){
   const at=departure(actor,stage);
   assert.equal(new Date(at+localOffset).toISOString().slice(11,19),times[i]);
   const from=locate(world,actor,at-1,firms,{},true),to=locate(world,actor,at,firms,{},true);
   assert.ok(from.room!=='street'&&to.room==='street'&&to.speech.actuallyWalking);
   assert.ok(!from.speech.delayed&&!to.speech.delayed&&from.entrance!==to.entrance);
   assert.ok(world.venues.has(from.entrance.split(':')[0])&&world.venues.has(to.entrance.split(':')[0]));
   if(stage===0)assert.equal(to.entrance,'district-1-11:1');
   if(stage===2)assert.equal(from.entrance,'district-1-11:1');
   const a=from.door,b=to.door;
   const foot=walkingConnectionDistance(point(a),point(b),paths)??
    longWalkingConnection(point(a),point(b),paths)?.distance;
   assert.ok(Number.isFinite(foot)&&foot>0,'walking route must be physically verified');
   // Give the bus every advantage: no queue, no dwell, and access and
   // egress use straight-line (not merely the shortest walkable) distance.
   // Check both the standard 32u/game-s ×1.5 and slower 32u/real-s.
   for(const pace of [48,32]){
    const walkMs=foot*1000/pace;
    const fastestBus=Math.min(...places.map((p,j)=>route.legs[j].travel+
     (euclidean(a,p)+euclidean(places[1-j],b))*1000/pace));
    assert.ok(fastestBus>walkMs,'bus faster for '+actor.id+' '+times[i]+' @ '+pace);
    if(pace===48)rows.push({id:actor.id,stage,localTime:times[i],walkMs:Math.round(walkMs),bestBusLowerMs:Math.round(fastestBus)});
   }
  }
 }
 assert.equal(rows.length,12);
 console.log(JSON.stringify(rows));
});
