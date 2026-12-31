// Isolated fixtures only. No real vehicles, households, inventory or ledger.
import test from 'node:test';
import assert from 'node:assert/strict';
import {example,startMs} from './example.mjs';
import {advanceDistrictCycle,districtCycleReport} from './world63-district-cycle.mjs';
import {shiftMs} from '../../../site/city2d-jobs.js';

function run(t){
 const r=example();
 t.after(r.close);
 return r;
}
test('an absent generation in both the roster and the commute cannot authorize a trip or a second daily meal',t=>{
 const r=run(t),opening=r.opening(startMs);
 const member=opening.family.households[0].members.find(x=>x.cid===opening.bindings[0].cid);
 delete member.generation;
 delete opening.bindings[0].generation;
 assert.throws(()=>advanceDistrictCycle(r.initial,{opening,nowMs:startMs},r.cross),/generation/);
 assert.equal(districtCycleReport(r.initial).requested,0);
});
test('an unversioned opening cannot enter the checkpoint, even at revision zero',t=>{
 const r=run(t),opening=r.opening(startMs);
 opening.family.worldVersion=0;
 assert.throws(()=>advanceDistrictCycle(r.initial,{opening,nowMs:startMs},r.cross),/snapshot|version/);
});
test('a dedicated freight vehicle cannot be a scheduled passenger vehicle in the same frame',t=>{
 const r=run(t),opening=r.opening(startMs);
 const nowMs=startMs+128468;
 const sample=advanceDistrictCycle(r.initial,{opening,nowMs},r.cross);
 const bus=sample.passengers.flow.vehicles.find(x=>x.load>0);
 assert.ok(bus);
 const conflicted=structuredClone(sample);
 conflicted.freight.vehicles[0].id=bus.vehicleId;
 assert.throws(()=>districtCycleReport(conflicted),/fleet/);
 assert.equal(districtCycleReport(sample).riding,1);
});
test('a passenger waiting across a shift cannot simultaneously begin driving or appear as a busy actor',t=>{
 const r=run(t),opening=r.opening(startMs);
 const last=startMs+shiftMs-1;
 for(const binding of opening.bindings)binding.outbound.atMs=last;
 const end=advanceDistrictCycle(r.initial,{opening,nowMs:last+1},r.cross);
 const passenger=end.passengers.flow.waiting[0]?.cid;
 assert.ok(passenger);
 const next=r.opening(end.nowMs);
 for(const key of ['privateCarCids','busyCids']){
  assert.throws(()=>advanceDistrictCycle(end,{nowMs:end.nowMs,opening:{...next,[key]:[passenger]}},r.cross),/overlapping/);
 }
 assert.equal(districtCycleReport(end).waiting,2);
});
test('malformed shift state cannot leak owner-specific fields through an aggregate report',t=>{
 const r=run(t);
 const end=advanceDistrictCycle(r.initial,{opening:r.opening(startMs),nowMs:startMs+shiftMs},r.cross);
 const report=districtCycleReport(end);
 end.last.privateNote='not-public';
 assert.deepEqual(districtCycleReport(end),report);
 end.last.population={privateNote:'not-public'};
 assert.throws(()=>districtCycleReport(end),/prior shift totals/);
});
