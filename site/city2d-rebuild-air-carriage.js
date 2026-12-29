// Shared owner/client projection of one *admitted* passenger or worker.
// The door is controlled in two batches. Everyone joins the same stairs
// and aisle at an assigned time, whether or not all positions are filled.
import {metre as m} from './city2d-grid.js';
import {routeMetres} from './city2d-map-contract.js';
import {airGap,along,immutable} from './city2d-rebuild-air-geometry.js';
import {airfieldPoint} from './city2d-rebuild-air-airfield.js';
import {airRun,dutyClose} from './city2d-rebuild-air-dispatch.js';
import {airFlight,jetAt} from './city2d-rebuild-air-jet.js';
import {jet,jetSeat,parkedJet,seatWalk,seatWalkAt} from './city2d-rebuild-air-plane.js';
import {crewPosition,crewWalkMs} from './city2d-rebuild-air-practice.js';

const requirePlan=ok=>{if(!ok)throw Error('invalid airside movement')};
const staffing=['cabin','captain','first-officer'];
const boarding=[7,8,5,6,3,4,1,2],leaving=[1,2,3,4,5,6,7,8,'captain','first-officer','cabin'];
const crewRole=id=>typeof id==='string';
const localOf=(frame,[x,y])=>{
  const dx=x-frame.point[0],dy=y-frame.point[1],cs=Math.cos(frame.heading),sn=Math.sin(frame.heading);
  return [dx*cs+dy*sn,-dx*sn+dy*cs];
};
const lane=path=>{
  const metres=routeMetres(path);
  return {path,metres,durationMs:Math.ceil(1000*metres/1.4)};
};
function laneAt(way,elapsedMs,origin){
  const f=Math.max(0,Math.min(1,elapsedMs/way.durationMs));
  const p=along(way.path,way.metres*f);
  return {...p,elevationM:origin.elevationM,local:localOf(origin,p.point),
    speedMps:f<1?way.metres*1000/way.durationMs:0};
}
function stairsAt(walk,elapsedMs,plane){
  const {phase,heading,point,elevationM}=seatWalkAt(walk,elapsedMs);
  return {phase,point,elevationM,heading,local:localOf(plane,point),
    speedMps:phase==='aisle' ? .9 : phase==='stairs' ? .75 : 1.4};
}

// The planner needs the real disembarkation time for every seat without
// constructing an aircraft trajectory or inventing a speculative ticket.
export function airSeatExit(site,gate,id,arriveMs){
  const index=leaving.indexOf(id);
  requirePlan(index>=0&&Number.isSafeInteger(arriveMs)&&arriveMs>=0);
  const exitPath=seatWalk(site,gate,id,true);
  const exitMs=arriveMs+(crewRole(id)?36000+(index-8)*3000:4500+index*2200);
  return {exitPath,exitMs,endMs:exitMs+exitPath.durationMs};
}

function queueFor(flight,id,run,at){
  const {from,a}=flight,crew=crewRole(id);
  const rank=(crew?staffing:boarding).indexOf(id);
  const order=crew?rank+boarding.length:rank;
  const u=a.x-jet.doorX/m+(order%2?1:-1)*(1.5+.95*Math.floor(order/2));
  const pt=(x,y)=>airfieldPoint(from,x,y);
  const seatPath=seatWalk(from,a,id);
  const enter=lane([a.gate,pt(a.x-jet.doorX/m,48.9),pt(u,48.9),pt(u,48.06)]);
  // Merge downstream of the ticket counter. Incoming and outbound
  // groups use opposite edges of a 2 m holding strip.
  const join=1400,merge=seatWalkAt(seatPath,join).point;
  const approach=lane([enter.path.at(-1),[enter.path.at(-1)[0],merge[1]],merge]);
  const mergeMs=run.departMs+(crew?-77500+rank*2500:-37500+rank*1750);
  const approachMs=mergeMs-approach.durationMs,aisleMs=mergeMs-join;
  const seatedMs=aisleMs+seatPath.durationMs;
  requirePlan(rank>=0&&approachMs>=at+enter.durationMs&&seatedMs<=run.departMs-(crew?60000:15000));
  return {id,rank,enter,approach,seatPath,approachMs,mergeMs,aisleMs,seatedMs,
    ...airSeatExit(flight.to,flight.b,id,run.arriveMs)};
}
function cartFor(flight,run,at){
  const {from,a}=flight,pt=(u,v)=>airfieldPoint(from,a.x+u,v);
  // Cross at the far end of the queue, then approach the luggage
  // trolley from behind. Keep the tow and passenger lanes free.
  const path=[a.gate,pt(1,49),pt(1,48.85),pt(4.7,48.85),pt(4.7,47.92),
    pt(10.6,47.92),pt(10.6,45.6)];
  const enter=lane(path);
  const clear=lane([path.at(-1),pt(10.6,47.92)]);
  const leave=lane(path.slice(0,-1).reverse());
  const clearMs=run.departMs-30000,exitMs=run.departMs+16000;
  requirePlan(at+enter.durationMs<=run.departMs-75000);
  return {enter,clear,leave,clearMs,exitMs,endMs:exitMs+leave.durationMs};
}
function patrolFor(flight,run){
  const {from,marks}=flight;
  const start=marks.enrouteMs,end=marks.lastTurnMs,span=end-start;
  const first=run.departMs+Math.round(start+span*.46);
  const back=run.departMs+Math.round(start+span*.74);
  const row=1+(Math.round(flight.lengthM)%4),stop='row'+row;
  const walkMs=crewWalkMs(from,'cabin','jump',stop);
  requirePlan(span>165000&&back-first>walkMs*2+30000);
  return {row,stop,first,back,walkMs};
}
export function airCarriage(runId,id,at){
  const run=airRun(runId),ground=id==='ground';
  requirePlan(run&&(ground||jetSeat(id))&&Number.isSafeInteger(at)&&at>=run.boardOpenMs&&
    at<(crewRole(id)?dutyClose(run):run.boardCloseMs));
  const flight=airFlight(run.service,run.from);
  requirePlan(flight&&flight.to.id===run.to&&flight.durationMs===run.arriveMs-run.departMs&&flight.dispatch.ok);
  const flow=ground?cartFor(flight,run,at):queueFor(flight,id,run,at);
  const patrol=id==='cabin'?patrolFor(flight,run):null;
  const home=parkedJet(flight.from,flight.a),away=parkedJet(flight.to,flight.b);
  return immutable({run,flight,id,ground,at,flow,patrol,home,away,endMs:flow.endMs});
}
// Rotate the floor and seat together. The wing-low side of a banked
// aircraft is physically lower even when the cabin view stays level.
function onboard(plane,local,heading){
  const [u,v]=local,sn=Math.sin(plane.heading),cs=Math.cos(plane.heading);
  const a=Math.sin(plane.pitch),b=Math.cos(plane.pitch);
  const c=Math.cos(plane.bank),d=Math.sin(plane.bank);
  const h=jet.floor*c-v*d,right=v*c+jet.floor*d,forward=u*b-h*a;
  return {local,point:[plane.point[0]+forward*cs-right*sn,plane.point[1]+forward*sn+right*cs],
    elevationM:plane.elevationM+(u*a+h*b)/m,heading,speedMps:plane.speedMps};
}
function seatPosition(air,plane,now){
  const {id,patrol,flight}=air;
  if(patrol&&now>=patrol.first&&now<patrol.back){
    const {stop,first,back,walkMs}=patrol;
    const f=Math.min(1,(now-first)/walkMs,(back-now)/walkMs);
    const p=crewPosition(flight.from,flight.a,plane,id,'jump',stop,f);
    return onboard(plane,p.local,p.heading+(now>back-walkMs?Math.PI:0));
  }
  return onboard(plane,jetSeat(id).point,plane.heading);
}
// The actor always follows the original run. Do not look up the current
// position of a tail number after expiry: it could be several cities away.
export function carriageAt(air,now){
  const {at,run,ground,flow:q,flight,home,away,endMs}=air;
  requirePlan(Number.isFinite(now)&&now>=at);
  const elapsed=Math.min(now,endMs)-run.departMs;
  const plane=elapsed<0?home:elapsed>=flight.durationMs?away:jetAt(flight,elapsed);
  const arrived=!ground&&(now>=run.arriveMs||plane.distanceM>flight.lengthM/2);
  const siteId=arrived?run.to:run.from;
  const sample=(phase,position,changeMs)=>({phase,position,plane,siteId,done:now>=endMs,
    phaseLeftMs:Math.max(0,changeMs-now),remainingMs:Math.max(0,endMs-now)});
  if(ground){
    const {enter,clear,clearMs,leave,exitMs}=q;
    if(now<clearMs)return sample('cart',laneAt(enter,now-at,home),clearMs);
    if(now<exitMs)return sample('guide-out',laneAt(clear,now-clearMs,home),exitMs);
    return sample('clear-stand',laneAt(leave,now-exitMs,home),endMs);
  }
  if(now<q.approachMs)return sample('queue',laneAt(q.enter,now-at,home),q.approachMs);
  if(now<q.mergeMs)return sample('join',laneAt(q.approach,now-q.approachMs,home),q.mergeMs);
  if(now<q.seatedMs){
    const pos=stairsAt(q.seatPath,now-q.aisleMs,home);
    return sample('board-'+pos.phase,pos,q.seatedMs);
  }
  if(now<q.exitMs){
    const pos=seatPosition(air,plane,now);
    if(now<run.departMs)return sample('seated',pos,run.departMs);
    if(now>=run.arriveMs)return sample('wait-exit',pos,q.exitMs);
    return sample(plane.phase,pos,run.arriveMs);
  }
  const pos=stairsAt(q.exitPath,Math.min(now,endMs)-q.exitMs,away);
  if(now>=endMs){pos.speedMps=0;requirePlan(airGap(pos.point,flight.b.gate)<.001)}
  return sample('leave-'+pos.phase,pos,endMs);
}
