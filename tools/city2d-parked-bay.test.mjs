import assert from 'node:assert/strict';
import {test} from 'node:test';
import {roadVehicleFootprint,pedestrianVehicleBlocked} from '../site/city2d-traffic.js';
import {footGait} from '../site/city2d-journey-guide.js';
import {region,simulate,width,originY} from '../site/city2d-region.js';
import {expand} from '../site/city2d-roam.js';
import {streetStops} from '../site/city2d-geometry.js';
import {parkingBays,throughLane} from '../site/city2d-streets.js';
import {sampleNpcStreetMobility,npcCarOverlaps,NPC_CAR_CYCLE_MS} from '../site/city2d-npc-street-mobility.js';
const world=region(simulate(0));
world.at(...streetStops.home.slice(0,2)).stops=streetStops;
expand(world,0,()=>{});
const silver=world.at(9337*width,originY(11592));
const sample=(tile,ms,occupied=[],options={})=>sampleNpcStreetMobility({tiles:[tile],ms,occupied,...options}).cars[0];
const bay=c=>[c.id,c.x,c.y,c.heading,c.selfParked];
for(const fps of [15,30,60,120]){
 test('Silver parked car stays in place alongside passing traffic at '+fps+' fps',()=>{
  const tile={...silver},car=sample(tile,15000);
  assert.equal(car.selfParked,true);
  assert.equal(car.driverInside,false);
  const lane={kind:'car',route:'h11592/122/1',angle:0,halfLength:43,halfWidth:18,
   x:car.x,y:tile.y+throughLane(tile,car.x-tile.x,1)};
  assert.equal(Math.abs(car.y-lane.y)-car.halfWidth-lane.halfWidth,14);
  assert.equal(npcCarOverlaps(car,lane,0),false);
  for(let step=0;step<=2*fps;step++){
   const t=step/fps;
   const actor={...lane,x:lane.x+(t-1)*160};
   const next=sample(tile,15000+t*1000,[actor]);
   assert.deepEqual(bay(next),bay(car),'car must not move when a gap is still clear');
  }
 });
}
test('leaving owner and returning owner approach the very same bay across the cycle boundary',()=>{
 const tile={...silver};
 for(let n=0;n<3;n++){
  const ms=n*NPC_CAR_CYCLE_MS;
  const parked=sample(tile,ms+18000),returned=sample(tile,ms+24000);
  assert.ok(parked.selfParked&&returned.selfParked);
  assert.deepEqual(bay(parked),bay(returned));
  assert.equal(sample(tile,ms+32000).selfParked,false,'owner can still drive away');
 }
});
test('initially occupied preferred bay stays excluded even as the other vehicle leaves',()=>{
 const tile={...silver};
 const preferred=sample({...silver},15000);
 const guard={x:preferred.x,y:preferred.y,heading:0,halfLength:43,halfWidth:18};
 const first=sample(tile,15000,[guard]);
 assert.ok(!npcCarOverlaps(first,guard,0));
 assert.notDeepEqual(bay(first),bay(preferred));
 assert.deepEqual(bay(sample(tile,15016)),bay(first));
 assert.deepEqual(bay(sample(tile,24000)),bay(first));
});
test('actual occupied bays and stolen identity cannot produce a duplicate',()=>{
 const tile={...silver},car=sample(tile,15000);
 const all=parkingBays(tile).map(q=>({x:q.x+tile.x,y:q.y+tile.y,heading:0,halfLength:43,halfWidth:18}));
 assert.equal(sample(tile,15001,all),undefined);
 assert.equal(sample(tile,15002,[],{stolen:[car.id]}),undefined);
});
for(const wantsRun of [false,true]){
 test((wantsRun?'running':'walking')+' into the parked car stops the player even as lane traffic approaches',()=>{
  const tile={...silver},car=sample(tile,15000);
  const lane={kind:'car',route:'h11592/122/1',angle:0,halfLength:43,halfWidth:18,
   x:car.x,y:tile.y+throughLane(tile,car.x-tile.x,1)};
  const {pace}=footGait({wantsRun,moving:true});
  const x=car.x;
  let y=car.y+40,hits=0;
  for(let step=0;step<60;step++){
   const next=sample(tile,15000+step*1000/60,step<30?[]:[lane]);
   const body=roadVehicleFootprint({...next,angle:next.heading});
   const target=y-pace/60;
   if(pedestrianVehicleBlocked([body],x,y,x,target))hits++;
   else y=target;
   assert.deepEqual(bay(next),bay(car));
  }
  assert.ok(hits>=30);
  assert.ok(y>car.y+car.halfWidth&&y<car.y+40);
 });
}
test('actual through-vehicle overlap remains excluded even after selecting a bay',()=>{
 const tile={...silver},car=sample(tile,15000);
 const blocker={kind:'bus',route:'bus-1',x:car.x,y:car.y,angle:0,halfLength:64,halfWidth:24};
 const alternate=sample(tile,15020,[blocker]);
 assert.ok(alternate);
 assert.ok(!npcCarOverlaps(alternate,blocker,0));
 assert.deepEqual(bay(sample(tile,15040)),bay(alternate));
});
