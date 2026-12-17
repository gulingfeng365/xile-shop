import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readOfficialFarm} from './world63-farm-read.mjs';
import {farmCropStage} from '../../site/city2d-farm-visual.js';

const uid='known-player',now=1700000000000;
const authority={ok:true,uid,clock:{worldMs:now,paused:true},world:{processedMs:now}};
const stateWith=record=>({now,people:{[uid]:{farmTrial:record},other:{farmTrial:{startedAt:now,readyAt:now+720000}}}});
test('authenticated own crop projects state and formal time without exposing any other account or assets',()=>{
 const record={startedAt:now-1,readyAt:now+719999,site:'plot-ginkgo-1440',seed:20,owner:'private'};
 const own=readOfficialFarm(stateWith(record),uid,authority);
 assert.deepEqual(own,{source:'official-farm-read',status:'recorded',worldMs:now,paused:true,
  plot:{startedAt:now-1,readyAt:now+719999},site:'plot-ginkgo-1440'});
 assert.equal(farmCropStage(own),'sprout');
 const more=readOfficialFarm(stateWith(record),uid,{...authority,clock:{worldMs:now+400000,paused:false}});
 assert.equal(farmCropStage(more),'green');
 const ripe=readOfficialFarm(stateWith(record),uid,{...authority,clock:{worldMs:now+720000,paused:true}});
 assert.equal(farmCropStage(ripe),'ripe');
 assert.equal(readOfficialFarm(stateWith(record),'other',authority),null);
 assert.equal(readOfficialFarm(stateWith(record),uid,{...authority,clock:{worldMs:now-1,paused:true}}),null);
 assert.equal(readOfficialFarm(stateWith(record),uid,{...authority,ok:false}),null)
});
test('empty, future, unknown land, overflow and changed duration cannot pretend to be active crops',()=>{
 const valid={startedAt:now,readyAt:now+720000};
 const indoor=readOfficialFarm(stateWith(valid),uid,authority);
 assert.equal(indoor.site,'xile-demo-wheat-1');
 const empty=readOfficialFarm(stateWith(undefined),uid,authority);
 assert.equal(empty.status,'empty');
 assert.equal(empty.plot,null);
 const invalid=[{...valid,site:'unknown-land'}, {...valid,site:null},
  {...valid,readyAt:now+720001},{startedAt:now+1,readyAt:now+720001},
  {...valid,readyAt:Number.MAX_SAFE_INTEGER+1}, ['invalid']];
 for(const value of invalid){
  const result=readOfficialFarm(stateWith(value),uid,authority);
  assert.equal(result.status,'unavailable');
  assert.equal(result.plot,null);
  assert.equal(farmCropStage(result),null)
 }
});
