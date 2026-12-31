import test from 'node:test';
import assert from 'node:assert/strict';
import {airAirport,airports} from '../../../../site/city2d-rebuild-air-airport.js';
import {airRun,airSupply} from '../../../../site/city2d-rebuild-air-dispatch.js';
import {airConnections,airChangeAllowanceMs} from '../../../../site/city2d-rebuild-air-connections.js';
import {airDepartures,deskAllowanceMs} from '../../../../site/city2d-rebuild-air-connection.js';
import {airTransfer} from '../../../../site/city2d-rebuild-air-express.js';
import {terminalPassage} from '../../../../site/city2d-rebuild-air-terminal.js';
import {airJourney} from '../../../../site/city2d-rebuild-air-journey.js';
import {atCounter} from './operator-fixture.mjs';

const {runs,cycleMs}=airSupply();
const byPair=(a,b)=>runs.find(q=>q.from===a&&q.to===b);
const doors=(a,b)=>airports.filter(s=>byPair(a,s.id)&&byPair(s.id,b));
const passage=(s,k)=>terminalPassage(s,k,0,0,s.point).remainingMs;

function checkLeg(link,startMs){
  const {run,transfer,returning,latestDeskMs,outsideMs}=link;
  const from=airAirport(run.from),to=airAirport(run.to);
  assert.deepEqual(airRun(run.runId),run);
  assert.equal(run.to,byPair(from.id,to.id).to);
  assert.equal(transfer.startMs,startMs);
  assert.equal(transfer.endMs,airTransfer(from,run.service,startMs).endMs);
  assert.ok(transfer.endMs+deskAllowanceMs<run.boardCloseMs);
  // Independent earliest cycle check from the previous gate closure.
  const previous=run.boardCloseMs-cycleMs;
  assert.ok(previous<=transfer.endMs+deskAllowanceMs);
  assert.ok(latestDeskMs>=startMs);
  assert.ok(airTransfer(from,run.service,latestDeskMs).endMs+deskAllowanceMs<run.boardCloseMs);
  assert.ok(airTransfer(from,run.service,latestDeskMs+1).endMs+deskAllowanceMs>=run.boardCloseMs);
  assert.ok(returning.reverse&&returning.siteId===to.id&&returning.startMs>run.arriveMs);
  assert.equal(returning.endMs,airTransfer(to,run.service,returning.startMs,true).endMs);
  assert.equal(outsideMs,returning.endMs+passage(to,'exit'));
}

test('all 380 directed airport pairs have a timed path with one or no change',()=>{
  for(const [nowMs,door] of [[0,true],[cycleMs-1,false],[cycleMs*15237+797845,true]]){
    let direct=0,changes=0,pairs=0,options=0;
    for(const from of airports){
      const entryMs=door?passage(from,'entry'):0;
      const firstRunIds=airDepartures(from.id,nowMs+entryMs).map(q=>q.run.runId);
      for(const to of airports){
        if(from===to)continue;
        const rows=airConnections(from.id,to.id,nowMs,{firstRunIds,door});
        assert.ok(rows.length>0);pairs++;
        direct+=Number(rows.some(q=>!q.change));changes+=Number(rows.every(q=>q.change));
        const targets=new Set(doors(from.id,to.id).map(q=>q.id));
        if(byPair(from.id,to.id))targets.add(null);
        let prior=0;
        for(const route of rows){
          const {arrivalMs,latestStartMs,legs:[first,second],change}=route;
          assert.ok(targets.delete(change?.siteId??null));
          assert.equal(route.entryMs,entryMs);
          assert.ok(arrivalMs>=prior);prior=arrivalMs;
          assert.equal(route.arrivalMs,route.legs.at(-1).outsideMs);
          assert.equal(latestStartMs,first.latestDeskMs-entryMs);
          assert.equal(first.run.from,from.id);
          assert.ok(firstRunIds.includes(first.run.runId));
          checkLeg(first,nowMs+entryMs);
          if(change){
            assert.equal(first.run.to,change.siteId);
            assert.equal(second.run.from,change.siteId);assert.equal(second.run.to,to.id);
            assert.equal(change.walkMs,passage(airAirport(change.siteId),'entry'));
            assert.equal(change.allowanceMs,airChangeAllowanceMs);
            assert.equal(change.readyMs,first.outsideMs+change.walkMs+change.allowanceMs);
            assert.equal(change.slackMs,second.latestDeskMs-change.readyMs);
            assert.ok(change.slackMs>=0&&change.walkMs>0&&change.allowanceMs>0);
            checkLeg(second,change.readyMs);
          }else{
            assert.equal(first.run.to,to.id);assert.equal(second,undefined);
          }
          options++;
        }
        assert.equal(targets.size,0);
      }
    }
    assert.deepEqual({direct,changes,pairs,options},{direct:54,changes:326,pairs:380,options:460});
  }
});

test('every seat clears the real aisle, stairs and return train by the estimate',()=>{
  const seen=new Set();let earlier=0,total=0;
  for(const pattern of runs){
    const plans=airConnections(pattern.from,pattern.to,81123);
    const leg=plans.find(p=>!p.change).legs[0];
    const {run,transfer,returning}=leg;
    let tail=0;
    for(let seat=1;seat<=run.capacity;seat++){
      const plan=airJourney({stage:'aboard',from:pattern.from,runId:run.runId,
        seat,at:run.boardCloseMs-1,transferAt:transfer.startMs});
      assert.ok(plan.carriage.endMs<=returning.startMs);
      assert.ok(plan.returning.endMs<=returning.endMs);
      if(plan.returning.endMs<returning.endMs)earlier++;
      tail=Math.max(tail,plan.returning.endMs);total++;
    }
    assert.equal(tail,returning.endMs);seen.add(run.runId);
  }
  assert.equal(seen.size,54);assert.equal(total,432);assert.ok(earlier>0);
});

test('expired or absent owner departures cannot be selected from a stale calculation',()=>{
  const from=airports[10].id,to=airports[11].id;
  for(const t of [null,'100',-1,.1,NaN,Infinity,Number.MAX_SAFE_INTEGER]){
    assert.deepEqual(airConnections(from,to,t),[]);
  }
  for(const options of [null,[],{door:1},{firstRunIds:'all'},{firstRunIds:[]},{firstRunIds:['x']}]){
    assert.deepEqual(airConnections(from,to,0,options),[]);
  }
  for(const [a,b] of [[from,from],['',to],[from,'station/'+to]]){
    assert.deepEqual(airConnections(a,b,0),[]);
  }
  const [first]=airConnections(from,to,0,{door:true});
  const firstRunIds=[first.legs[0].run.runId];
  assert.equal(airConnections(from,to,first.latestStartMs,{door:true,firstRunIds}).length,1);
  assert.equal(airConnections(from,to,first.latestStartMs+1,{door:true,firstRunIds}).length,0);
  const [next]=airConnections(from,to,first.latestStartMs+1,{door:true});
  assert.notEqual(next.legs[0].run.runId,firstRunIds[0]);
  assert.equal(next.legs[0].run.departMs,first.legs[0].run.departMs+cycleMs);
});

test('a connection requires a physical return, new desk visit and independent gate authorization',async()=>{
  const from=airports[10],to=airports[19];
  const {f,calls}=await atCounter(from);
  await f.choose('flight-list');
  const [path]=airConnections(from.id,to.id,f.context.nowMs,{
    firstRunIds:f.reply.departures.map(row=>row.run.runId)});
  assert.ok(path.change);
  assert.equal(calls.quotes.length+calls.stock.length,0);
  let previous;
  for(const [index,link] of path.legs.entries()){
    if(index){
      assert.equal(f.context.record.trip,null);
      await f.enter();
      assert.ok(f.context.nowMs<=path.change.readyMs);
      f.setTime(path.change.readyMs);await f.step();
      await f.choose('flight-list');
    }
    const {run}=link;
    await f.choose('select-flight',q=>q.runId===run.runId);
    await f.choose('to-apron');
    assert.equal(f.reply.pose.transfer.endMs,link.transfer.endMs);
    f.setTime(Math.max(link.transfer.endMs,run.boardOpenMs));await f.step();
    const {fields}=f.offered('admit');
    if(previous){
      assert.notEqual(fields.offer,previous.offer);
      await f.step('admit',false,{runId:run.runId,offer:previous.offer});
      assert.equal(calls.seats.length,1);
      await f.step();
    }
    await f.choose('admit');previous=fields;
    assert.equal(calls.payments.length,index+1);
    assert.equal(calls.seats.length,index+1);
    assert.equal(calls.seats.at(-1).runId,run.runId);
    if(!index)await f.step('flight-list',false);
    const plan=airJourney(f.reply.itinerary);
    const site=airAirport(run.to);
    const outside=plan.returning.endMs+passage(site,'exit');
    assert.ok(outside<=link.outsideMs);
    f.setTime(outside-1);await f.step();
    assert.equal(f.offered('ack'),undefined);
    f.setTime(outside);await f.step();
    assert.equal(f.reply.pose.stage,'outside');
    const exit=await f.choose('ack');
    assert.deepEqual(exit.land,site.point);
    f.context.ground={...f.context.ground,point:exit.land,district:site.district,
      seq:f.context.ground.seq+1,motionMs:f.context.nowMs};
  }
  assert.equal(calls.duties.length,0);
  assert.deepEqual(f.context.ground.point,to.point);
});
