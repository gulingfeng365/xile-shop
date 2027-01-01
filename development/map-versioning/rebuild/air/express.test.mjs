import test from 'node:test';
import assert from 'node:assert/strict';
import {airports,airways,airGate} from '../../../../site/city2d-rebuild-air-airport.js';
import {airportExpress,airTransfer,transferAt,nextExpress,expressAt} from '../../../../site/city2d-rebuild-air-express.js';
import {airGap} from '../../../../site/city2d-rebuild-air-geometry.js';

function near(p,q,r=1e-5){
  assert.ok(airGap(p,q)<=r,'points differ '+p+' / '+q);
}

test('the complete airport express fleet circulates without shared platforms or teleports',()=>{
  let fleet=0;
  for(const site of airports){
    const line=airportExpress(site);
    assert.ok(Object.isFrozen(line)&&line.maxWaitMs<70000);
    fleet+=line.vehicles.length;
    for(const {index:k,offsetMs:offset} of line.vehicles){
      const sameTime=expr=>expressAt(line,k,expr+offset+line.cycleMs);
      for(const edge of [0,line.halfMs,line.cycleMs]){
        const start=sameTime(edge),before=sameTime(edge-.001);
        near(start.point,before.point);
        assert.equal(start.phase,'ride');assert.equal(before.phase,'load');
        assert.ok(start.speedMps<.01&&before.speedMps===0);
      }
      for(const edge of [line.rideMs,line.rideMs+line.dwellMs,line.halfMs-line.dwellMs]){
        const start=sameTime(edge),before=sameTime(edge-.001);
        near(start.point,before.point);
        assert.ok(Math.abs(start.elevationM-before.elevationM)<1e-6);
        assert.ok(Math.abs(Math.sin(start.heading-before.heading))<1e-5);
      }
    }
    for(let t=0;t<line.cycleMs;t+=2000){
      const points=[];
      for(const car of line.vehicles){
        const pose=expressAt(line,car.index,t);
        assert.ok(pose.speedMps>=0&&pose.speedMps<=40);
        for(const p of points)assert.ok(airGap(p,pose.point)>line.length+1,'unsafe airport express');
        points.push(pose.point);
      }
    }
  }
  assert.ok(fleet>80);
});

test('54 secure gate links follow the actual next car on both directions, even at a cycle edge',()=>{
  let n=0;
  for(const site of airports)for(const gate of site.doors)for(const reverse of [false,true]){
    const line=airportExpress(site);
    const testTimes=[0,line.cycleMs-3017,1734171085502+site.city];
    for(const startMs of testTimes){
      const plan=airTransfer(site,gate.service,startMs,reverse);
      const begin=reverse?gate.gate:site.gatePoint,end=reverse?site.gatePoint:gate.gate;
      assert.equal(airGate(site.id,gate.service),gate);
      assert.ok(plan.departMs>startMs&&plan.arriveMs<plan.endMs);
      assert.ok(plan.waitMs>=0&&plan.waitMs<line.maxWaitMs);
      assert.equal(plan.arriveMs-plan.departMs,line.rideMs);
      const initial=transferAt(plan,startMs),final=transferAt(plan,plan.endMs);
      near(initial.point,begin);near(final.point,end);near(transferAt(plan,plan.endMs+86400000).point,end);
      assert.equal(initial.elevationM,reverse?site.deckM:site.terminalM);
      assert.equal(final.elevationM,reverse?site.terminalM:site.deckM);
      assert.equal(final.done,true);assert.equal(final.remainingMs,0);
      assert.equal(initial.remainingMs,plan.durationMs);
      for(const step of plan.steps){
        const b=transferAt(plan,step.endMs),a=transferAt(plan,step.endMs-.01);
        near(a.point,b.point,.001);
        assert.ok(Math.abs(a.elevationM-b.elevationM)<.001,'vertical gap at '+step.phase);
        if(step.phase==='lift')assert.equal(transferAt(plan,step.startMs+1900).speedMps,0);
        if(step.phase==='board-express'||step.phase==='leave-express'){
          const car=expressAt(line,plan.index,step.startMs);
          assert.equal(car.phase,step.phase==='board-express'?'load':'unload');
          assert.equal(car.vehicleId,plan.vehicleId);
        }
      }
      for(let i=0;i<=100;i++){
        const t=plan.departMs+i*(plan.arriveMs-plan.departMs)/100;
        const train=expressAt(line,plan.index,t),client=transferAt(plan,t);
        near(train.point,client.point);assert.equal(train.elevationM,client.elevationM);
      }
      // Arriving a millisecond too late to board requires the next real car.
      const next=nextExpress(line,plan.departMs-1999,reverse);
      assert.ok(next.departMs>plan.departMs&&next.vehicleId!==plan.vehicleId);
      n++;
    }
  }
  assert.equal(n,airways.length*4*3);
});

test('unavailable clocks, unknown services and foreign manifests do not create an express ticket',()=>{
  const s=airports[0],service=s.doors[0].service,line=airportExpress(s);
  for(const bad of [null,-1,NaN,undefined,'100',Number.MAX_SAFE_INTEGER]){
    assert.throws(()=>airTransfer(s,service,bad));
  }
  assert.throws(()=>nextExpress(line,0,'east'));
  assert.throws(()=>expressAt(line,100000,1));
  assert.throws(()=>airTransfer(s,'XL00000',100));
  assert.throws(()=>airportExpress({...s}));
  const path=airTransfer(s,service,500);
  assert.throws(()=>transferAt(path,499));
});
