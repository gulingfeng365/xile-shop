// CITY_NATIONAL=1 node --test development/society/world63-campus-stay-contract.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import {projectRegisteredClassroomStay as project} from './world63-campus-stay-contract.mjs';
import {region,simulate} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {identity} from '../../site/city2d-routine.js';
import {schools} from '../../site/city2d-schools.js';
assert.equal(process.env.CITY_NATIONAL,'1');
const map=expand(region(simulate(0)),0,()=>{});
// Existing NPC profile and school lot; the CID, current observation and
// one absolute dated class below are explicitly isolated test records.
// No timetable or enrollment is inferred from the fixed NPC and lot alone.
const npcId='civic-181',school=54,id='road-1058268212',room=id+':1',epoch='class-trial-epoch';
const scheduled=100*86400000+3600000;
function sample(){
 const binding={npcId,cid:'fixture-existing-learner',generation:2,worldEpoch:epoch,stateVersion:9};
 return {
  clock:{worldMs:scheduled,revision:3,paused:false,worldEpoch:epoch,stateVersion:9},actor:{...binding,active:true},
  enrollment:{...binding,school,active:true,member:'self',attend:22},
  lesson:{...binding,school,room,id:'fixture-single-class',scheduleRevision:'fixture-single-record-v1',startWorldMs:scheduled,endWorldMs:scheduled+2400000},
  presence:{...binding,room,worldMs:scheduled,clockRevision:3}
 };
}
const makeReaders=rows=>Object.fromEntries(Object.keys(rows).map(k=>[k,()=>rows[k]]));
const get=(rows,mapView=map)=>project({map:mapView,npcId,readers:makeReaders(rows)});
test('existing school lot and fixed profile do not authorize a classroom label',async()=>{
 assert.equal(identity(npcId).index,181);
 assert.equal(schools[school].id,id);
 const data=sample(); data.lesson=null;
 assert.equal(await get(data),null,'even existing course credit does not authorize a timetable');
 assert.equal(await project({map,npcId,readers:{}}),null);
 assert.equal(await project({map,npcId,readers:{...makeReaders(sample()),lesson:()=>{throw Error('fixture unavailable')}}}),null);
 const realLotRemoved={...map,at(...xy){const tile=map.at(...xy);return {...tile,stops:{...tile.stops,[id]:undefined}}}};
 assert.equal(await get(sample(),realLotRemoved),null);
});
test('only authorized fixture slot and observed enrollment in the actual classroom show class',async()=>{
 const correct=sample(),source=structuredClone(correct);
 assert.deepEqual(await get(correct),{npcId,schoolId:id,room,activity:'上课',lessonId:'fixture-single-class'});
 assert.deepEqual(correct,source);
 for(const [why,mutate] of [
  ['parent of a pupil is not the pupil',d=>{d.enrollment.member='child'}],
  ['another role in same account',d=>{d.enrollment.cid='different-character'}],
  ['new generation cannot inherit old school schedule',d=>{d.lesson.generation++}],
  ['old world epoch',d=>{d.lesson.worldEpoch='past-world'}],
  ['mixed committed state versions',d=>{d.lesson.stateVersion--}],
  ['wrong classroom',d=>{d.lesson.room=id+':2'}],
  ['not onsite',d=>{d.presence.room='street'}],
  ['previous moment was onsite',d=>{d.presence.worldMs--}],
  ['missing approved revision',d=>{delete d.lesson.scheduleRevision}],
  ['too early',d=>{d.clock.worldMs--;d.presence.worldMs--}],
  ['end is exclusive',d=>{d.clock.worldMs=d.lesson.endWorldMs;d.presence.worldMs=d.clock.worldMs}],
  ['same time tomorrow does not invent a recurring class',d=>{d.clock.worldMs+=86400000;d.presence.worldMs=d.clock.worldMs}]
 ]){
  const d=sample();mutate(d);assert.equal(await get(d),null,why);
 }
});
