import test from 'node:test';
import assert from 'node:assert/strict';
import {linksFixture} from './fixture.mjs';
import {linkGround} from './net.mjs';
import {silverGroup,verifyBusStop} from './bus.mjs';
import {releasedRegionalGroups,surveyRegionalGroup} from './bus-survey.mjs';
import {silverRightBus,silverRightRunAt,compilePhysicalBus} from '../../../../site/city2d-physical-bus.js';
import {busOptions,busLeg,busCall,busVehicle,turnDelta} from '../../../../site/city2d-rebuild-link-bus.js';

const fixture=await linksFixture(),{original}=fixture;
const groundAt=linkGround(fixture);
function verify(group,sample){
  let through=0;
  for(const s of group.stations){
    const options=busOptions(group,s.siteId);
    assert.equal(options.length,group.stations.length-1);
    for(const option of options){
      const l=busLeg(group,option),run=busCall(l,3_820_004_575);
      const v=t=>busVehicle(l,run,t);
      assert.deepEqual(busCall(l,run.boardUntilMs),run);
      assert.notEqual(busCall(l,run.boardUntilMs+1).runId,run.runId);
      assert.equal(v(run.openMs-1).canBoard,false);
      assert.equal(v(run.openMs).canBoard,true);
      assert.equal(v(run.boardUntilMs).canBoard,true);
      assert.equal(v(run.boardUntilMs+1).canBoard,false);
      assert.equal(v(run.departMs).stopped,false);
      assert.equal(v(run.alightMs).canAlight,true);
      assert.deepEqual(v(run.alightMs).door,l.destination.door);
      if(l.sections.length>1)through++;
      let metres=0;
      for(const c of l.sections){
        metres+=c.length/24;
        for(const dt of [1,8000,9001,9000+c.travel*.14,9000+c.travel*.5,8999+c.travel]){
          const t=Math.round(run.phase+c.elapsed+dt),real=sample(t,c.service),q=v(t);
          assert.equal(q.vehicleId,real.vehicleId);
          assert.equal(q.service,real.route);
          assert.equal(q.atStop,real.atStop);
          assert.equal(q.nextStop,real.nextStop);
          assert.equal(q.stopped,real.stopped);
          assert.ok(Math.hypot(q.point[0]-real.x,q.point[1]-real.y)<.001);
          assert.ok(Math.abs(turnDelta(real.angle,q.heading))<1e-6);
        }
      }
      assert.ok(Math.abs(l.km*1000-metres)<1e-7);
    }
  }
  return through;
}

test('Silver 1 uses its original timetable, surveyed standing point and right-hand door',async()=>{
  const route=compilePhysicalBus(original,silverRightBus);
  const group=await silverGroup(original,groundAt);
  assert.equal(group.key,'silver-bus:01');
  assert.equal(group.vehicleId,group.key);
  assert.equal(verify(group,(t,k)=>silverRightRunAt(t,route,k)),0);
  for(const s of group.stations){
    assert.equal(await verifyBusStop(original,s,groundAt),true);
    assert.equal(await verifyBusStop(original,{...s,street:s.axisPoint},groundAt),false);
    assert.equal(await verifyBusStop(original,{...s,door:s.street},groundAt),false);
  }
});

test('a coupled regional corridor changes sections on its original single bus, not at a phantom hub',async()=>{
  const specs=releasedRegionalGroups();
  assert.equal(specs.length,1808);
  assert.equal(specs.reduce((n,s)=>n+(s.runs?.length??1),0),12350);
  const spec=specs.find(s=>s.key==='city-physical-bus:0:9403:11569:9399:11565');
  const {group,dispatcher}=await surveyRegionalGroup(spec,{original,groundAt});
  assert.equal(group.calls.length,12);
  assert.equal(group.stations.length,7);
  assert.equal(verify(group,(t,k)=>dispatcher.at(original,t,k)),30);
  const t=group.stations[0],angles=busOptions(group,t.siteId);
  assert.equal(busLeg(group,{...angles[0],to:t.name}),null);
  assert.equal(busLeg(group,{...angles[0],service:'apricot-north-bus:06'}),null);
});
