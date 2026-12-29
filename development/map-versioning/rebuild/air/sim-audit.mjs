// Offline control test. A sampled stick follows the flight director's
// needles using only the same twelve momentary inputs as a player. No
// simulation state, coordinate, attitude, wind or speed is injected.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {airports,airways} from '../../../../site/city2d-rebuild-air-airport.js';
import {airFlight} from '../../../../site/city2d-rebuild-air-jet.js';
import {airGap} from '../../../../site/city2d-rebuild-air-geometry.js';
import {jet} from '../../../../site/city2d-rebuild-air-plane.js';
import {simGuide,runwayRelative} from '../../../../site/city2d-rebuild-air-guidance.js';
import {simKeys as key,simAdvance,simTickMs,simSeed,simFinished} from '../../../../site/city2d-rebuild-air-sim.js';

export function stick(p,s){
  if(!s.frame)return key.toga|key.aid;
  if(s.status==='roll')return s.speedMps>=jet.decision&&s.pitchTarget<.09?key.up:0;
  if(s.status==='landing')return key.brake;
  const g=simGuide(p,s);
  const bank=Math.min(.5,Math.max(-.5,g.bank));
  let flags=0;
  const step=1.45*Math.PI/180;
  if(bank>.014&&bank>s.bank-step/2)flags|=key.right;
  if(bank<-.014&&bank<s.bank+step/2)flags|=key.left;
  if(g.pitch>s.pitchTarget+.0046)flags|=key.up;
  if(g.pitch<s.pitchTarget-.0046)flags|=key.down;
  const down=g.remainingM<3000||s.trackM<p.marks.liftM+230;
  if(s.gearDown!==down)flags|=key.gear;
  const v=s.speedMps;
  const effort=(.21+.000056*v*v+.2*s.gear+9.81*Math.sin(s.pitch))+.56*(g.speedMps-v)+g.acceleration;
  if(effort<-.26&&s.thrust<.1)flags|=key.brake;
  else if(effort/3.38>s.throttle+.021)flags|=key.more;
  else if(effort/3.38<s.throttle-.021)flags|=key.less;
  return flags;
}

export function routes(){
  return airways.flatMap(r=>[r.a,r.b].map(port=>airFlight(r.service,port)));
}
const round=n=>Math.round(n*1000)/1000;
function audit(plans,mode){
  let completed=0,samples=0,maxSink=0,maxSpeed=0,maxWander=0,maxBank=0,maxOffset=0,minFuel=Infinity;
  for(const plan of plans){
    const missed=mode==='missed',manual=mode==='manual',sign=plan.from.sign;
    let s=simSeed(plan,missed?'final':'departure');
    let rotation=null,oblique=false,alarms=0;
    const history=new Set(),label=plan.service+'/'+plan.from.id+' '+mode;
    while(!simFinished(s)){
      const flags=manual?stick(plan,s):s.frame===(missed?70:0)?key.toga:0;
      const old=s;
      s=simAdvance(plan,s,flags);
      if(manual)assert.equal(s.aid,0);
      assert.equal(s.frame,old.frame+1);
      const delta=airGap(s.point,old.point);
      assert.ok(delta<=(s.speedMps+old.speedMps)*simTickMs/2000+1e-6);
      assert.ok(Math.abs(old.elevationM-s.elevationM)<=6.1);
      assert.ok(Math.abs(old.speedMps-s.speedMps)<1);
      if(s.status==='roll')assert.equal(s.elevationM,plan.from.deckM);
      if(old.status==='roll'&&s.status==='flight'){
        rotation=runwayRelative(plan.from,s).along;
        assert.ok(s.speedMps>=jet.rotate&&sign*(s.point[0]-old.point[0])>0);
      }
      if(Math.abs(s.bank)>.01)oblique=true;
      if(s.phase==='missed'&&old.phase==='approach')alarms++;
      if(s.frame%5===0)maxWander=Math.max(maxWander,Math.abs(simGuide(plan,s).crossM));
      maxSpeed=Math.max(maxSpeed,s.speedMps);maxBank=Math.max(maxBank,Math.abs(s.bank));
      history.add(s.phase);
    }
    assert.equal(s.status,'landed',label+' '+s.reason+' at '+s.frame);
    assert.equal(s.goArounds,missed?1:0);
    assert.equal(alarms,missed?1:0);
    assert.ok(s.gear===1&&s.speedMps===0&&s.fuelKg>0&&oblique,label);
    assert.ok(s.touchdown.sinkMps>=0&&s.touchdown.sinkMps<=2.8);
    assert.equal(s.elevationM,plan.to.deckM);
    assert.ok(Math.abs(runwayRelative(plan.to,s).along)<plan.to.lengthM/2);
    if(missed){
      for(const phase of ['missed','crosswind','downwind','base','approach'])assert.ok(history.has(phase));
    }else{
      assert.ok(rotation!=null&&Math.abs(rotation)<plan.from.lengthM/2);
      for(const phase of ['takeoff-roll','climb','enroute','approach','landing-roll'])assert.ok(history.has(phase));
    }
    if(manual)assert.equal(s.manualTicks,s.frame);
    maxOffset=Math.max(maxOffset,Math.abs(s.touchdown.rightM));maxSink=Math.max(maxSink,s.touchdown.sinkMps);
    minFuel=Math.min(minFuel,s.fuelKg);completed++;samples+=s.frame;
  }
  return {completed,samples,maxSpeedMps:round(maxSpeed),maxBankDegrees:round(maxBank*180/Math.PI),
    maxTrackErrorM:round(maxWander),maxLandingOffsetM:round(maxOffset),maxSinkMps:round(maxSink),minFuelKg:round(minFuel)};
}
export function simulationReport(){
  const plans=routes();
  assert.equal(plans.length,54);
  return {manual:audit(plans,'manual'),director:audit(plans,'guided'),
    goAround:audit(airports.map(s=>plans.find(p=>p.to===s)),'missed')};
}
if(resolve(process.argv[1]??'')===fileURLToPath(import.meta.url)){
  console.log(JSON.stringify(simulationReport(),null,2));
}
