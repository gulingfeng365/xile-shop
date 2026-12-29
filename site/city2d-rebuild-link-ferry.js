// Pure display/schedule of the original, surveyed North Bay pilot vessel.
// The map owner alone accepts a trip; this module cannot allocate or debit.
import {ferryPilotAt} from './city2d-ferry-pilot.js';
import {linkWalk,motionTime} from './city2d-rebuild-link-motion.js';
const dwell=10000;
const id=(leg,cycle)=>leg.service+'/'+(leg.direction===0?'A':'B')+'/'+cycle;
function schedule(leg,cycle){
 const r=leg.route,i=leg.direction;if(!r?.ok||r.id!==leg.service||![0,1].includes(i)||!motionTime(cycle))return null;
 const start=cycle*r.period+(i?r.duration[0]+dwell:0),depart=start+dwell,end=depart+r.duration[i];
 const crossing=linkWalk([leg.origin.platform,leg.origin.door]).durationMs,
  disembark=linkWalk([leg.destination.door,leg.destination.platform]).durationMs;
 const run={runId:id(leg,cycle),vehicleId:r.id,cycle,dockMs:Math.ceil(start),openMs:Math.ceil(start),
  departMs:Math.ceil(depart),boardUntilMs:Math.ceil(depart-crossing)-1,
  arriveMs:Math.ceil(end),alightMs:Math.ceil(end),alightUntilMs:Math.ceil(end+dwell-disembark)-1};
 return Object.values(run).slice(2).every(motionTime)&&run.openMs<=run.boardUntilMs&&run.alightMs<=run.alightUntilMs?run:null;
}
export function ferryCall(leg,t,held=null){
 if(!motionTime(t)||!leg?.route?.ok)return null;
 let cycle=Math.floor(t/leg.route.period);
 if(held!==null){
  const m=/^north-bay-ferry:coast-pilot-v1\/([AB])\/(0|[1-9][0-9]*)$/.exec(held);
  if(!m||(m[1]==='A'?0:1)!==leg.direction)return null;
  cycle=Number(m[2]);const run=schedule(leg,cycle);return run?.runId===held?run:null;
 }
 let run=schedule(leg,cycle);if(run&&t>run.boardUntilMs)run=schedule(leg,cycle+1);
 return run;
}
export function ferryVehicle(leg,run,t){
 if(!motionTime(t)||!run||t<run.dockMs||t>run.alightUntilMs)return null;
 const v=ferryPilotAt(t,leg.route);
 if(!v||v.id!==run.vehicleId)return null;
 const isBoard=v.cycle===run.cycle&&v.atPort===leg.from&&v.to===leg.to;
 const isAlight=v.cycle===(run.cycle+(leg.direction===1?1:0))&&v.atPort===leg.to;
 const canBoard=isBoard&&t>=run.openMs&&t<=run.boardUntilMs,
  canAlight=isAlight&&t>=run.alightMs&&t<=run.alightUntilMs;
 return {runId:run.runId,vehicleId:run.vehicleId,point:[v.x,v.y],door:[v.x,v.y],
  heading:v.angle,progress:Math.max(0,Math.min(1,(t-run.departMs)/(run.arriveMs-run.departMs))),
  canBoard,canAlight,stopped:!!v.atPort,doors:v.atPort?1:0,atStop:v.atPort};
}
