import test from 'node:test';
import assert from 'node:assert/strict';
import {linksFixture} from './fixture.mjs';
import {railConnection} from './rail-plan.mjs';
import {railwayFixture,replayConnection,rideRailStep} from './rail-journeys.mjs';
import {railSites} from '../../../../site/city2d-rebuild-link-rail.js';

const fixture=await linksFixture(),{original}=fixture;
const start='喜乐西站',via='云埠东站',end='澄岭北站';
const proposal=(c,siteId=c.first.siteId,to=end)=>c.success('railPlan',{siteId,to});
const fields=q=>{
  const {id,label,disabled,...action}=q.actions[0];
  assert.equal(id,'waitRail');assert.equal(disabled,false);
  return action;
};

test('all city pairs use physical door, station and train clocks with no unaccounted transfer time',()=>{
  const nowMs=1234567;
  let count=0;
  for(const a of railSites)for(const b of railSites){
    const route=railConnection({original,siteId:a.siteId,to:b.name,nowMs});
    if(a===b){assert.equal(route,null);continue}
    count++;
    assert.equal(route.from,a.name);assert.equal(route.to,b.name);
    const first=route.legs[0],last=route.legs.at(-1);
    assert.equal(first.entryMs,nowMs);assert.equal(last.streetMs,route.streetMs);
    assert.equal(route.transfers,route.legs.length-1);
    const seen=new Set();
    for(const [i,l] of route.legs.entries()){
      assert.ok(!seen.has(l.siteId));seen.add(l.siteId);
      assert.ok(l.entryMs<l.readyMs&&l.readyMs<=l.boardMs&&l.boardMs<l.departMs&&
        l.departMs<l.arriveMs&&l.arriveMs<l.alightMs&&l.alightMs<l.exitMs&&l.exitMs<l.streetMs);
      if(i){
        const before=route.legs[i-1];
        assert.equal(before.destinationId,l.siteId);assert.equal(before.to,l.from);
        assert.equal(before.streetMs,l.entryMs);
      }
    }
    const riding=route.legs.reduce((n,r)=>n+r.arriveMs-r.departMs,0);
    assert.equal(route.durationMs,route.streetMs-nowMs);
    assert.equal(route.durationMs,riding+route.walkMs+route.waitMs+route.doorMs);
  }
  assert.equal(count,90);
});

test('eight distinct departures and seven checked street changes complete after repeated disconnects',async()=>{
  const q=await replayConnection(fixture,start,'潮田北站');
  assert.equal(q.rides,8);assert.equal(q.transfers,7);assert.ok(q.walkM>600);
  assert.equal(new Set(q.services).size,8);
});

test('a schedule is read-only and cannot skip to a transfer, charge a later train or supply a future clock',async()=>{
  const c=await railwayFixture(fixture,start);
  const q=await proposal(c);
  assert.equal(c.calls.length,1);assert.equal(c.calls[0].to,via);assert.equal(c.grants.length,0);
  assert.equal(c.record(),null);
  const fromStart=fields(q);
  assert.equal(fromStart.to,via);assert.equal(fromStart.destination,end);
  assert.equal((await c.call('railPlan',{siteId:c.first.siteId,to:end,nowMs:10000})).reason,'invalid-operation');
  assert.equal((await c.call('railPlan',{siteId:c.first.siteId,to:'unknown'})).reason,'unavailable');
  const [first,second]=q.railPlan.legs;
  assert.equal((await c.call('waitRail',{...fromStart,siteId:second.siteId,service:second.service,to:end})).reason,'not-here');
  assert.equal((await c.call('waitRail',{...fromStart,destination:'松泽湖站'})).reason,'rail-changed');
  assert.equal((await c.call('waitRail',{...fromStart,runId:q.plan.run.runId})).reason,'invalid-operation');
  assert.equal(c.grants.length,0);assert.equal(c.record(),null);
  await c.success('waitRail',fromStart);
  assert.equal((await c.call('railPlan',{siteId:first.siteId,to:end})).reason,'busy');
  assert.equal((await c.call('dismissRail')).reason,'invalid-phase');
  c.advance(first.readyMs);
  const cancelled=await c.success('cancel');
  c.advance(cancelled.pose.stageEndsMs);
  const ack=await c.success('ack');
  assert.equal(ack.nextRail,undefined);assert.equal(c.grants.length,0);
});

test('a missed connection and a failed second fare leave the completed first ticket intact',async()=>{
  const c=await railwayFixture(fixture,start);
  const q=await proposal(c),hint=await rideRailStep(c,q,{reload:true});
  c.advance(q.railPlan.legs[1].departMs+15000);
  const survey=await c.success('nearby');
  assert.deepEqual(survey.nextRail,hint);
  assert.equal((await c.call('nearby',{}, {scope:'7'.repeat(64)})).reason,'unverified-actor');
  const next=await proposal(c,hint.siteId,hint.to);
  assert.ok(next.plan.run.departMs>q.railPlan.legs[1].departMs);
  assert.equal(next.plan.from,via);assert.equal(c.grants.length,1);
  const stage=await c.success('waitRail',fields(next));
  const at=next.railPlan.legs[0].boardMs;
  c.advance(at);
  const prompt=await c.success(),{runId,offer}=prompt.actions[0];
  assert.equal(stage.pose.run.runId,runId);
  c.blocked(true);
  assert.equal((await c.call('board',{runId,offer})).reason,'no-payment');
  assert.equal(c.grants.length,1);
  await c.reload();
  const retry=await c.success();
  assert.equal(retry.pose.stage,'wait');assert.equal(retry.actions[0].disabled,true);
  c.blocked(false);c.price(2);
  assert.equal((await c.call('board',{runId,offer})).reason,'fare-changed');
  const fresh=await c.success();
  assert.equal(c.grants.length,1);
  const purchased=await c.success('board',{runId,offer:fresh.actions[0].offer});
  assert.equal(purchased.receipt.amount,2);assert.equal(c.grants.length,2);
  assert.equal(c.grants[0].to,via);assert.equal(c.grants[1].to,end);
  assert.notEqual(c.grants[0].runId,c.grants[1].runId);
});

test('a passenger may drop the remaining destination without spending a ticket or changing the street',async()=>{
  const c=await railwayFixture(fixture,start);
  const q=await proposal(c),hint=await rideRailStep(c,q);
  assert.deepEqual((await c.success('nearby')).nextRail,hint);
  const before=c.ground();
  assert.equal((await c.success('dismissRail')).dismissed,true);
  assert.deepEqual(c.ground(),before);assert.equal(c.grants.length,1);
  await c.reload();
  assert.equal((await c.success('nearby')).nextRail,undefined);
  assert.equal((await c.call('dismissRail')).reason,'invalid-phase');
});
