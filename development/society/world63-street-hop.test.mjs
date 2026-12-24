import test from 'node:test';
import assert from 'node:assert/strict';
import {planWorld63StreetHop} from './world63-street-hop.mjs';
import {proposeInitialStreetAnchor} from './world63-initial-placement.mjs';
import {simulate,region} from '../../site/city2d-region.js';
import {expand} from '../../site/city2d-roam.js';
import {coreX,coreY} from '../../site/city2d-grid.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';

const world=expand(region(simulate(12)),12,()=>{});
const actor={cid:'fixture-character',worldEpoch:'formal-v1:100',generation:1};
const topologyVersion='fixture-map-current';
const clock={paused:false,rate:50,worldMs:100_000,revision:7};
const creation={source:'verified-initial-character-creation',...actor,worldMs:0,clockRevision:clock.revision,
 topologyVersion,receiptId:'fixture-initial'};
const accepted=proposeInitialStreetAnchor({creation,actor,world,topologyVersion,clock:{...clock,worldMs:0}});
const base={accepted,actor,world,topologyVersion,clock,step:{direction:'east',sequence:1}};

test('same-life first sidewalk step advances one edge, returns immutable plan, no other effects',()=>{
 assert.ok(accepted);
 const plan=planWorld63StreetHop(base);
 assert.ok(plan);
 assert.equal(plan.next.x,accepted.x+12);
 assert.equal(plan.next.y,accepted.y);
 assert.equal(plan.expected.sequence,0);
 assert.equal(plan.next.sequence,1);
 assert.equal(accepted.sequence,0);
 assert.equal(plan.next.admission,undefined);
 assert.equal(planWorld63StreetHop({...base,accepted:plan.next}),null);
 const next=planWorld63StreetHop({...base,accepted:plan.next,step:{direction:'east',sequence:2},
  clock:{...clock,worldMs:117_000}});
 assert.equal(next?.next.x,accepted.x+24);
});

test('no stale/paused/future, wrong-life, client position, skipped sequence, or topology drift',()=>{
 for(const patch of [
  {clock:{...clock,paused:true}},{clock:{...clock,revision:8}},{clock:{...clock,worldMs:16_999}},
  {clock:{...clock,worldMs:120_001}},{actor:{...actor,generation:2}},{actor:{...actor,worldEpoch:'other'}},
  {topologyVersion:'other'},{step:{...base.step,x:900,y:900}},
  {step:{...base.step,sequence:0}},{step:{...base.step,sequence:2}},
  {accepted:{...accepted,source:'browser-presence'}}
 ])assert.equal(planWorld63StreetHop({...base,...patch}),null);
});

test('a field sample rejects a home wall and unmarked traffic lanes, including crossed edges',()=>{
 assert.equal(planWorld63StreetHop({...base,accepted:{...accepted,y:coreY+190},step:{direction:'north',sequence:1}}),null,'north hits house boundary');
 const x=coreX+160;
 const edge=Array.from({length:400},(_,i)=>coreY+i).find(y=>
  pedestrianRoadPlace(world.at(x,y),x,y)!=='road'&&pedestrianRoadPlace(world.at(x,y+12),x,y+12)==='road');
 assert.ok(edge);
 assert.equal(planWorld63StreetHop({...base,accepted:{...accepted,x,y:edge},step:{direction:'south',sequence:1}}),null,'cannot cross into an unmarked lane');
 assert.equal(planWorld63StreetHop({...base,world:{...world,at:(x,y)=>({...world.at(x,y),lake:true})}}),null);
});
