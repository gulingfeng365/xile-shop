// A compact regional jet based on the original game's measured envelope.
// Standard-day gameplay data only. No real-aircraft procedure, airworthiness
// certificate, weather feed, licence or commercial operation is implied.
import {metre as m} from './city2d-grid.js';
import {airGap,immutable} from './city2d-rebuild-air-geometry.js';
import {runway,runwayEnds} from './city2d-rebuild-air-airfield.js';

export const jet=immutable({
  type:'支线客机',length:300,span:226,height:97,nose:145,tail:155,wing:113,
  halfCabin:19,floor:25,doorX:54,stairEdge:84,aisle:17,
  capacity:8,crew:3,stationaryM:8.1,
  mass:{empty:3150,guest:90,crew:90,max:5050,landing:4750},
  maxDeckM:1100,grade:.12,taxi:4,taxiMax:8.5,
  decision:43,rotate:49,touch:44,terminal:80,cruise:200,turnM:1800,
  reactionS:2,brake:2.6,abortBrake:3.2
});

// Local u is forward and v is to starboard. Leave the central aisle
// completely clear for the 16-unit pedestrian and the entry ahead of
// both engine nacelles. The parked jet can be serviced from either side.
const chair=(id,label,u,v)=>({id,label,point:[u,v],rect:[u-7,v-4.75,14,9.5]});
export const jetSeats=immutable([
  ...Array.from({length:jet.capacity},(_,i)=>chair(i+1,
    String(1+Math.floor(i/2))+(i%2?'B':'A'),21-22*Math.floor(i/2),i%2?13.5:-13.5)),
  chair('captain','机长',79,-13.5),chair('first-officer','副驾驶',79,13.5),
  chair('cabin','空乘',-68,-13.5)
]);
export const jetSeat=id=>jetSeats.find(s=>s.id===id)??null;
export function jetPoint({point:[x,y],heading},[u,v]){
  const sn=Math.sin(heading),cs=Math.cos(heading);
  return [x+cs*u-sn*v,y+sn*u+cs*v];
}
export const parkedJet=(site,gate)=>({point:gate.stand,heading:gate.heading,
  speedMps:0,elevationM:site.deckM,bank:0,pitch:0,gear:1,phase:'parked'});

export function seatWalk(site,gate,id,reverse=false){
  const seat=jetSeat(id);
  if(!seat||!site.doors.includes(gate))throw Error('missing airside seat');
  const sign=-site.sign*site.side,aircraft=parkedJet(site,gate);
  const points=[[jet.doorX,(runway.gateM-runway.bayM)*sign*m,0],
    [jet.doorX,jet.stairEdge*sign,0],[jet.doorX,jet.halfCabin*sign,jet.floor],
    [jet.doorX,0,jet.floor],[seat.point[0],0,jet.floor],[...seat.point,jet.floor]];
  const world=points.map(([u,v,z])=>({point:jetPoint(aircraft,[u,v]),elevationM:site.deckM+z/m}));
  if(airGap(world[0].point,gate.gate)>.001)throw Error('misaligned cabin stairs');
  if(reverse)world.reverse();
  let durationMs=0;
  const steps=[];
  for(let i=1;i<world.length;i++){
    const a=world[i-1],b=world[i],rise=b.elevationM-a.elevationM;
    const lengthM=Math.hypot(airGap(a.point,b.point),rise);
    const phase=rise?'stairs':Math.min(a.elevationM,b.elevationM)>site.deckM?'aisle':'apron';
    const speed=phase==='stairs' ? .75 : phase==='aisle' ? .9 : 1.4;
    const stopMs=durationMs+Math.ceil(1000*lengthM/speed);
    steps.push({a,b,phase,lengthM,startMs:durationMs,stopMs});
    durationMs=stopMs;
  }
  return {id,durationMs,steps};
}

export function seatWalkAt(walk,elapsedMs){
  if(!Number.isFinite(elapsedMs)||elapsedMs<0)throw Error('invalid jet boarding time');
  const row=walk.steps.find(q=>q.stopMs>elapsedMs)??walk.steps.at(-1);
  const {a,b,startMs,stopMs,phase}=row,t=Math.min(1,(elapsedMs-startMs)/(stopMs-startMs));
  const point=a.point.map((n,k)=>n+(b.point[k]-n)*t);
  const heading=Math.atan2(b.point[1]-a.point[1],b.point[0]-a.point[0]);
  const elevationM=a.elevationM+t*(b.elevationM-a.elevationM);
  return {phase,point,elevationM,heading,remainingMs:Math.max(0,walk.durationMs-elapsedMs)};
}

export const rollAccel=(jet.rotate**2-jet.taxi**2)/(2*runway.rotateM);
export const brakeRollM=(jet.touch**2-12**2)/(2*jet.brake);
export const decisionM=(jet.decision**2-jet.taxi**2)/(2*rollAccel);

// The schedule always dispatches against the full cabin envelope. No
// passenger weights or account details are pulled into the aircraft plan.
export function jetDispatch(from,to,distanceM,conditions={}){
  const payload=jet.capacity*jet.mass.guest+jet.crew*jet.mass.crew;
  const {dry=true,clear=true,extraKg=0,availableM=null}=conditions;
  if(![distanceM,extraKg,from.lengthM,to.lengthM,from.deckM,to.deckM].every(Number.isFinite)||
    distanceM<=0||extraKg<0||availableM!==null&&(!Number.isFinite(availableM)||availableM<0))
    throw Error('invalid jet dispatch input');
  const fuelKg=180+Math.ceil(distanceM*.0012);
  const startKg=jet.mass.empty+payload+fuelKg+extraKg;
  const landingKg=startKg-fuelKg+180;
  const departure=runwayEnds(from),arrival=runwayEnds(to);
  const usableM=Math.min(departure.end-departure.start,availableM??Infinity);
  const afterTouchM=arrival.end-arrival.touch;
  const stopM=Math.ceil(1.15*(decisionM+jet.decision*jet.reactionS+jet.decision**2/(2*jet.abortBrake)));
  const landingM=Math.ceil(1.35*(jet.touch*jet.reactionS+jet.touch**2/(2*jet.brake)));
  const launchM=Math.ceil(1.25*(runway.rotateM+120));
  const issues=[];
  if(dry!==true)issues.push('surface');
  if(clear!==true)issues.push('incursion');
  if(startKg>jet.mass.max||landingKg>jet.mass.landing)issues.push('mass');
  if(from.deckM>jet.maxDeckM||to.deckM>jet.maxDeckM||!(to.grade>0&&to.grade<=jet.grade))issues.push('field');
  if(stopM>usableM||launchM>usableM)issues.push('takeoff');
  if(landingM>afterTouchM)issues.push('landing');
  return {ok:!issues.length,issues,payloadKg:payload,fuelKg,startKg,landingKg,
    usableM,afterTouchM,launchM,stopM,landingM,takeoffSpareM:usableM-Math.max(stopM,launchM),
    landingSpareM:afterTouchM-landingM};
}
