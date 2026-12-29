import test from 'node:test';
import assert from 'node:assert/strict';
import {airScheduleRevision,airSupply,airRun,dutyClose} from './schedule.mjs';
import {compileRotation} from './rotation-survey.mjs';
import {airports,airGate,airAirport} from '../../../../site/city2d-rebuild-air-airport.js';
import {airGap} from '../../../../site/city2d-rebuild-air-geometry.js';
import {airFlight,jetAt} from '../../../../site/city2d-rebuild-air-jet.js';
import {airTransfer} from '../../../../site/city2d-rebuild-air-express.js';
import {aircraftStatus,nextAirRun} from '../../../../site/city2d-rebuild-air-dispatch.js';
import {airConnection,airDepartures,scheduledJet,deskAllowanceMs} from '../../../../site/city2d-rebuild-air-connection.js';

const {cycleMs,runs,aircraft}=airSupply();
const idFor=(r,k)=>'air/'+r.service+'/'+k+'/'+r.direction;
const near=(p,q)=>assert.ok(airGap(p,q)<1e-4);
test('registered schedule is deterministic and all frames and resolved runs are coherent',()=>{
  const {summary}=compileRotation();
  assert.equal(summary.rotationRevision,airScheduleRevision);
  assert.equal(summary.checks.pairs,54*53/2);
  assert.equal(summary.aircraft,27);assert.equal(summary.seats,432);
  assert.equal(aircraft.length,27);assert.equal(runs.length,54);
  assert.equal(new Set(aircraft.map(q=>q.aircraftId)).size,27);
  assert.ok(Object.isFrozen(airSupply())&&Object.isFrozen(runs[0]));
  for(const template of runs){
    const run=airRun(idFor(template,0)),later=airRun(idFor(template,1));
    assert.match(run.runId,/^[a-zA-Z0-9._:/-]{1,160}$/);
    assert.equal(run.revision,airScheduleRevision);
    assert.equal(run.boardOpenMs,template.boardOpenMs);
    assert.equal(run.boardCloseMs,template.departMs-45000);
    assert.equal(dutyClose(run),run.departMs-90000);
    assert.equal(run.departMs-run.boardOpenMs,300000);
    assert.equal(airFlight(run.service,run.from).durationMs,run.arriveMs-run.departMs);
    assert.equal(run.km,Math.round(airFlight(run.service,run.from).airborneM)/1000);
    assert.equal(nextAirRun(run.service,run.from,run.boardCloseMs-1).runId,run.runId);
    assert.equal(nextAirRun(run.service,run.from,run.boardCloseMs).runId,later.runId);
    assert.equal(nextAirRun(run.service,run.from,dutyClose(run),true).runId,later.runId);
    assert.equal(nextAirRun(run.service,run.from,dutyClose(run)-1,true).runId,run.runId);
    const uid=run.aircraftId;
    const before=aircraftStatus(uid,run.boardOpenMs);
    assert.equal(before.station,run.from);assert.deepEqual(before.next,run);
    assert.equal(aircraftStatus(uid,run.departMs-1).station,run.from);
    assert.equal(aircraftStatus(uid,run.departMs).run.runId,run.runId);
    assert.equal(aircraftStatus(uid,run.arriveMs-1).run.runId,run.runId);
    const after=aircraftStatus(uid,run.arriveMs);
    assert.equal(after.station,run.to);assert.equal(after.next.from,run.to);
    assert.ok(after.next.boardOpenMs>=run.arriveMs+120000);
    assert.equal(later.arriveMs,run.arriveMs+cycleMs);
  }
});

test('no end-of-cycle handoff jumps or invented first flight before the initial departure',()=>{
  let overnight=0;
  for(const {aircraftId} of aircraft){
    const start=aircraftStatus(aircraftId,0);
    assert.ok(start.station&&!start.run);
    assert.equal(start.station,start.next.from);
    const legs=runs.filter(r=>r.aircraftId===aircraftId);
    const flights=Array.from({length:3},(_,k)=>legs.map(r=>airRun(idFor(r,k))))
      .flat().sort((a,b)=>a.departMs-b.departMs);
    let prior=null;
    for(const run of flights){
      if(run.departMs<cycleMs&&run.arriveMs>cycleMs)overnight++;
      if(prior){
        assert.equal(run.from,prior.to);
        assert.ok(run.boardOpenMs>prior.arriveMs);
      }
      const a=airGate(run.from,run.service),b=airGate(run.to,run.service);
      near(scheduledJet(aircraftId,run.departMs).point,a.stand);
      near(scheduledJet(aircraftId,run.departMs-1).point,a.stand);
      near(scheduledJet(aircraftId,run.arriveMs-1).point,b.stand);
      near(scheduledJet(aircraftId,run.arriveMs).point,b.stand);
      const plan=airFlight(run.service,run.from);
      for(let t=0;t<plan.durationMs;t+=60000){
        const status=scheduledJet(aircraftId,t+run.departMs);
        assert.equal(status.runId,run.runId);
        near(status.point,jetAt(plan,t).point);
      }
      prior=run;
    }
  }
  assert.ok(overnight>0);
  assert.equal(scheduledJet('stolen',5000),null);
  assert.equal(scheduledJet(aircraft[0].aircraftId,-1),null);
});

test('every desk reminder includes the correct last train, at each shift and passenger cutoff',()=>{
  for(const site of airports)for(const t of [0,cycleMs-5000,1734606708400])for(const duty of [false,true]){
    const board=airDepartures(site.id,t,duty);
    assert.equal(board.length,site.doors.length);
    let time=t;
    for(const c of board){
      const {run,transfer}=c;
      assert.equal(run.from,site.id);
      assert.ok(c.canReach&&transfer.endMs+deskAllowanceMs<c.closeMs);
      assert.ok(transfer.startMs===t&&transfer.departMs>t&&transfer.arriveMs<transfer.endMs);
      assert.ok(time<=run.departMs);
      time=run.departMs;
      const last=airTransfer(site,run.service,c.latestDeskMs);
      const late=airTransfer(site,run.service,c.latestDeskMs+1);
      assert.equal(last.departMs,c.lastTrainMs);
      assert.ok(last.endMs+deskAllowanceMs<c.closeMs);
      assert.ok(late.endMs+deskAllowanceMs>=c.closeMs);
      assert.equal(airConnection(run.runId,c.latestDeskMs,duty).canReach,true);
      assert.equal(airConnection(run.runId,c.latestDeskMs+1,duty).canReach,false);
      assert.equal(airAirport(run.to).id,run.to);
    }
  }
});

test('invalid services, aliases, clocks and oversized run IDs cannot mint an extra run',()=>{
  for(const id of [null,{},42,'','air/XL101/01/a','air/XL101/1/c','air/XL101/2/a\n',
    'air/XL101/-1/a','air/XL101/9999999999/b','air/XL0000/0/a',
    'air/XL0101/1/a','air/XL101/1/a/0','AIR/XL101/1/a','air/'+'1'.repeat(200)]){
    assert.equal(airRun(id),null);
  }
  assert.equal(nextAirRun('XL101','wrong',0),null);
  assert.equal(nextAirRun('XL101',runs[0].from,NaN),null);
  assert.deepEqual(airDepartures('unknown',0),[]);
  assert.deepEqual(airDepartures(airports[0].id,NaN),[]);
});
