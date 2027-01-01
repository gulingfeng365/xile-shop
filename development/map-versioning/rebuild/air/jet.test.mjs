import test from 'node:test';
import assert from 'node:assert/strict';
import {metre as m,pixelsPerKm} from '../../../../site/city2d-grid.js';
import {transitSize} from '../../../../site/city2d-vehicles.js';
import {seats} from '../../../../site/city2d-nation-data.js';
import {contains,overlaps} from '../../../../site/city2d-rebuild-block.js';
import {clip} from '../../../../site/city2d-rebuild-physics.js';
import {airports,airways} from '../../../../site/city2d-rebuild-air-airport.js';
import {airGrid} from '../../../../site/city2d-rebuild-air-grid.js';
import {jet,jetSeat,jetSeats,jetPoint,jetDispatch,seatWalk,seatWalkAt} from '../../../../site/city2d-rebuild-air-plane.js';
import {airFlight,jetAt,airElevation} from '../../../../site/city2d-rebuild-air-jet.js';
import {sampleSegment,segmentPieces} from '../../../../site/city2d-rebuild-air-course.js';
import {airGap} from '../../../../site/city2d-rebuild-air-geometry.js';
import {terrainEnvelope,wrapHeading} from '../../../../site/city2d-rebuild-air-space.js';

const plans=airways.flatMap(q=>[q.a,q.b].map(s=>airFlight(q.service,s)));
const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<=eps,a+' ≠ '+b);

test('the original 12.5 m jet seats eight passengers, two pilots and one flight attendant',()=>{
  assert.deepEqual([jet.length,jet.span,jet.height],transitSize.航空);
  assert.equal(jet.nose+jet.tail,jet.length);
  assert.equal(jetSeats.length,jet.capacity+jet.crew);
  assert.equal(jet.capacity,8);
  assert.ok(jetSeat('captain')&&jetSeat('first-officer')&&jetSeat('cabin'));
  assert.equal(jetSeat('ground'),null);assert.equal(jetSeat(0),null);
  assert.equal(jetSeat('1'),null);assert.equal(jetSeat(9),null);
  const door=[jet.doorX,0];
  for(const seat of jetSeats){
    const [u,v,w,d]=seat.rect;
    assert.ok(u>=-88&&u+w<=88&&v>=-19&&v+d<=19);
    assert.equal(clip(seat.rect,door,[seat.point[0],0],8),null);
    for(const other of jetSeats)if(other!==seat)assert.ok(!overlaps(seat.rect,other.rect));
  }
  for(const port of airports)for(const gate of port.doors)for(const seat of jetSeats){
    const a=seatWalk(port,gate,seat.id),b=seatWalk(port,gate,seat.id,true);
    const parked={point:gate.stand,heading:gate.heading};
    const occupant=jetPoint(parked,seat.point);
    assert.equal(a.durationMs,b.durationMs);
    near(airGap(seatWalkAt(a,0).point,gate.gate),0);
    near(airGap(seatWalkAt(a,a.durationMs).point,occupant),0);
    near(airGap(seatWalkAt(b,0).point,occupant),0);
    assert.ok(a.steps.some(s=>s.phase==='stairs'));
    for(let i=0;i<=10;i++){
      const out=seatWalkAt(a,i*a.durationMs/10),back=seatWalkAt(b,(10-i)*b.durationMs/10);
      near(airGap(out.point,back.point),0);near(out.elevationM,back.elevationM);
    }
  }
});

test('a heavy aircraft, a wet or occupied strip and a shortened runway cannot be cleared',()=>{
  const small=airports.find(f=>f.lengthM===950),other=airports[0];
  const issue=(q,kind)=>assert.ok(!q.ok&&q.issues.includes(kind));
  const standard=jetDispatch(small,small,300000);
  assert.equal(standard.usableM,886);assert.equal(standard.afterTouchM,836);
  assert.equal(standard.stopM,800);assert.equal(standard.landingM,622);
  assert.ok(standard.ok&&standard.takeoffSpareM===86&&standard.landingSpareM===214);
  issue(jetDispatch(small,other,300000,{dry:false}),'surface');
  issue(jetDispatch(small,other,300000,{clear:false}),'incursion');
  issue(jetDispatch(small,other,300000,{extraKg:800}),'mass');
  issue(jetDispatch(small,other,300000,{availableM:799}),'takeoff');
  issue(jetDispatch(other,{...small,lengthM:725},300000),'landing');
  issue(jetDispatch(other,{...small,grade:.13},300000),'field');
  assert.throws(()=>jetDispatch(other,small,Infinity));
});

test('all 54 gate-to-gate routes have continuous taxi, turns, runway and touchdown kinematics',()=>{
  assert.equal(plans.length,54);
  assert.equal(airFlight('unknown','unknown'),null);
  assert.equal(airFlight(plans[0].service,plans[1].service),null);
  for(const p of plans){
    const {a,b,marks}=p;
    assert.ok(Object.isFrozen(p)&&p.dispatch.ok);
    const start=jetAt(p,0),finish=jetAt(p,p.durationMs+500000);
    assert.equal(start.speedMps,0);assert.equal(finish.speedMps,0);
    near(airGap(start.point,a.stand),0);near(airGap(finish.point,b.stand),0);
    near(start.elevationM,p.from.deckM);near(finish.elevationM,p.to.deckM);
    near(wrapHeading(start.heading-a.heading),0);near(wrapHeading(finish.heading-b.heading),0);
    near(jetAt(p,marks.liftMs).speedMps,49);near(jetAt(p,marks.touchMs).speedMps,44);
    const runM=marks.liftM-jetAt(p,marks.rollMs).distanceM;
    near(runM,417);
    assert.ok(marks.rollMs<marks.liftMs&&marks.liftMs<marks.clearMs&&marks.clearMs<marks.approachMs&&
      marks.approachMs<marks.touchMs&&marks.touchMs<marks.runwayOutMs&&marks.runwayOutMs<p.durationMs);
    for(const q of p.parts){
      const x=jetAt(p,q.endMs-.001),y=jetAt(p,q.endMs);
      near(airGap(x.point,y.point),0,.001);near(x.elevationM,y.elevationM,.001);
      near(x.speedMps,y.speedMps,.001);near(wrapHeading(x.heading-y.heading),0,.001);
      near(airGap(y.point,sampleSegment(q,q.lengthM).point),0,.001);
      near(airGap(jetAt(p,q.startMs).point,q.origin),0,.001);
      if(q.startMs>=marks.liftMs&&q.endMs<=marks.touchMs)continue;
      const site=q.startMs<marks.liftMs?p.from:p.to;
      for(const {from,to,slack} of segmentPieces(q,2)){
        assert.ok(contains(site.deck,...from,(jet.stationaryM+slack)*m));
        for(const d of site.doors)if(d.service!==p.service)
          assert.ok(airGap(from,d.stand)>2*jet.stationaryM+slack,'taxi overlaps another berth');
        assert.ok(airGap(from,to)<=2.0001);
      }
    }
    for(let k=0;k<=500;k++){
      const ms=p.durationMs*k/500,x=jetAt(p,ms);
      assert.ok(x.speedMps>=0&&x.speedMps<=200&&Math.abs(x.bank)<=.36&&Math.abs(x.verticalMps)<=18);
      if(x.airborne)assert.ok(ms>=marks.liftMs&&ms<=marks.touchMs);
      if(x.phase==='enroute')assert.equal(x.gear,0);
      if(x.phase==='taxi-out'||x.phase==='taxi-in')assert.equal(x.gear,1);
    }
  }
});

test('terrain and city skyline clear the complete initial climb, curved airway and final approach',()=>{
  for(const p of plans)for(const q of p.parts){
    if(q.startMs<p.marks.liftMs||q.endMs>p.marks.touchMs)continue;
    const field=q.phase==='climb'?p.from:q.phase==='approach'?p.to:null;
    for(const leg of segmentPieces(q,field?20:150)){
      let required=airGrid.skylineM+12;
      if(field){
        const x=seats[field.city].air[0]*pixelsPerKm;
        if(Math.max(...[leg.from,leg.to].map(r=>Math.abs(r[0]-x)/m))<=2000)required=18;
      }
      const ground=terrainEnvelope(leg.from,leg.to,12+leg.slack);
      const z=Math.min(airElevation(p,leg.a),airElevation(p,leg.b));
      assert.ok(z>=ground+required,'blocked flight '+p.service+' / '+p.from.name+' at '+leg.a);
    }
  }
});
