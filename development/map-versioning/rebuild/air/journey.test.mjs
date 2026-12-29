import test from 'node:test';
import assert from 'node:assert/strict';
import {airGap} from '../../../../site/city2d-rebuild-air-geometry.js';
import {airSupply,airRun} from '../../../../site/city2d-rebuild-air-dispatch.js';
import {airConnection} from '../../../../site/city2d-rebuild-air-connection.js';
import {projectAirport} from '../../../../site/city2d-rebuild-air-terminal.js';
import {airJourney} from '../../../../site/city2d-rebuild-air-journey.js';

const runs=airSupply().runs.map(q=>airRun('air/'+q.service+'/2/'+q.direction));
const walk=(q,t)=>projectAirport(q,t);
const join=(a,b)=>{
  assert.ok(airGap(a.point,b.point)<.0001,JSON.stringify([a.point,b.point]));
  assert.ok(Math.abs(a.elevationM-b.elevationM)<.0001);
};

test('gate, assigned seat, destination train and original door share one continuous timeline for all routes',()=>{
  for(const run of runs)for(const role of [null,'ground','cabin','captain','first-officer']){
    const {runId,from}=run;
    const link=airConnection(runId,run.boardOpenMs-900000,!!role);
    const request={kind:'air',stage:'express',from,at:link.latestDeskMs,runId,role};
    const {site,transfer,exit}=airJourney(request);
    const arrival=transfer.endMs,checkin=arrival+15000,expected=role==='ground'?run.from:run.to;
    assert.equal(exit.id,expected);
    assert.equal(walk(request,request.at).stage,'to-gate');
    assert.equal(walk(request,arrival).stage,'gate');
    assert.equal(walk(request,checkin).phase,'gate-open');
    assert.equal(walk(request,link.closeMs).phase,'gate-closed');
    assert.ok(checkin<link.closeMs);
    const riding={...request,stage:'aboard',transferAt:request.at,at:checkin,seat:role?null:7};
    const {returning,carriage}=airJourney(riding);
    assert.equal(airJourney(riding),airJourney(riding));
    assert.equal(returning.startMs,carriage.endMs);
    join(walk(request,checkin),walk(riding,checkin));
    const t=returning.startMs;
    join(walk(riding,t-.01),walk(riding,t));
    const gate=walk(riding,t);
    assert.equal(gate.stage,'from-gate');
    assert.equal(gate.siteId,expected);
    assert.equal(gate.transfer.reverse,true);
    const left=returning.endMs;
    join(walk(riding,left-.01),walk(riding,left));
    const end=walk(riding,left);
    assert.equal(end.stage,'exit');assert.equal(end.siteId,expected);
    assert.ok(end.remainingMs>0);
    const outside=walk(riding,left+end.remainingMs);
    assert.equal(outside.stage,'outside');assert.equal(outside.siteId,expected);
    assert.deepEqual(outside.point,exit.point);
    assert.deepEqual(outside,walk(riding,left+100*airSupply().cycleMs));
    assert.equal(site.id,from);
    assert.equal(walk(riding,checkin).to,expected);
    assert.equal(walk({...riding,refreshMs:checkin+4000},checkin).remainingMs,4000);
    assert.throws(()=>walk({...riding,transferAt:arrival},checkin));
  }
});

test('withdrawing from a gate must actually take the return train, including a missed flight',()=>{
  for(const run of runs){
    const {runId,from,boardOpenMs}=run;
    const visit={kind:'air',stage:'express',from,at:boardOpenMs-900000,runId,role:null};
    const {site,transfer}=airJourney(visit);
    const held=walk(visit,transfer.endMs);
    assert.equal(held.phase,'wait-gate');assert.equal(held.remainingMs,boardOpenMs-transfer.endMs);
    for(const at of [transfer.endMs,run.arriveMs+1]){
      const q={...visit,stage:'back',at,transferAt:visit.at};
      join(walk(visit,at),walk(q,at));
      const {returning}=airJourney(q);
      assert.equal(walk(q,returning.departMs).phase,'express');
      assert.equal(walk(q,returning.departMs).siteId,run.from);
      assert.equal(walk(q,returning.endMs-1).stage,'back');
      const logged=walk(q,returning.endMs);
      assert.equal(logged.stage,'desk');assert.deepEqual(logged.point,site.gatePoint);
    }
    assert.throws(()=>walk({...visit,stage:'back',at:transfer.endMs-1,transferAt:visit.at},run.arriveMs));
  }
});
