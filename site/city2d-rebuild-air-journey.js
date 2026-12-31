// Public, deterministic airport journey. Only the owner creates these
// itineraries. No ticket receipt, account, roster or balance is included.
import {airAirport,airGate} from './city2d-rebuild-air-airport.js';
import {airRun,dutyClose} from './city2d-rebuild-air-dispatch.js';
import {airTransfer,transferAt,transferInfo} from './city2d-rebuild-air-express.js';
import {airCarriage,carriageAt} from './city2d-rebuild-air-carriage.js';

export const commercialStages=Object.freeze(['departures','selection','express','back','aboard']);
const plans=new WeakMap(),requireEntry=ok=>{if(!ok)throw Error('invalid air journey')};
const time=t=>Number.isSafeInteger(t)&&t>=0;

// Cache only the selected journey, not a national stock of speculative
// departures. A changed reference or field invalidates the projection.
export function airJourney(q){
  const {stage,runId,from,at,role,seat,transferAt:transit}=q;
  const key=JSON.stringify([stage,runId,from,at,role,seat,transit]);
  const old=plans.get(q);if(old?.key===key)return old.plan;
  const run=airRun(runId),site=airAirport(from);
  requireEntry(site&&run?.from===from&&time(at));
  const exit=role==='ground'||stage==='back'?site:airAirport(run.to);
  const limit=role?dutyClose(run):run.boardCloseMs;
  const plan={site,run,limit,exit,gate:airGate(from,run.service)};
  if(stage==='express')plan.transfer=airTransfer(site,run.service,at);
  if(stage==='back'||stage==='aboard'){
    requireEntry(time(transit)&&transit<=at);
    plan.transfer=airTransfer(site,run.service,transit);
    requireEntry(at>=plan.transfer.endMs);
    let start=at;
    if(stage==='aboard'){
      plan.carriage=airCarriage(runId,role??seat,at);
      start=plan.carriage.endMs;
    }
    plan.returning=airTransfer(exit,run.service,start,true);
  }
  plans.set(q,{key,plan});return plan;
}
function byTrain(plan,stage,now){
  const p=transferAt(plan,now);
  return {stage,siteId:plan.siteId,...p,transfer:transferInfo(plan)};
}
function progress(q,t,deskPose,passage){
  const {stage,from}=q;
  const site=airAirport(from);
  if(stage==='departures'||stage==='selection')return deskPose(site,stage);
  const {run,limit,exit,gate,transfer,carriage,returning}=airJourney(q);
  const base={kind:'air',from,to:exit.id,service:run.service,runId:run.runId};
  if(stage==='express'){
    if(t<transfer.endMs)return {...base,...byTrain(transfer,'to-gate',t)};
    const opens=run.boardOpenMs;
    const phase=t<opens?'wait-gate':t<limit?'gate-open':'gate-closed';
    const remain=t<opens?opens-t:Math.max(0,limit-t);
    return {...base,stage:'gate',phase,siteId:from,point:gate.gate,heading:gate.heading,
      speedMps:0,elevationM:site.deckM,remainingMs:remain};
  }
  if(stage==='back'){
    if(t>=returning.endMs)return deskPose(site);
    return {...base,...byTrain(returning,'back',t)};
  }
  if(t<carriage.endMs){
    const {siteId,position,plane,remainingMs,phaseLeftMs,phase}=carriageAt(carriage,t);
    const {point,elevationM,speedMps,heading}=position;
    return {...base,stage:'aboard',phase,siteId,point,elevationM,speedMps,heading,
      carriage:{position,plane,id:carriage.id,phaseLeftMs},remainingMs};
  }
  if(t<returning.endMs)return {...base,...byTrain(returning,'from-gate',t)};
  return {...passage(exit,'exit',returning.endMs,t),...base};
}

export function projectJourney(q,t,deskPose,passage){
  const pose=progress(q,t,deskPose,passage);
  if(time(q.refreshMs)&&q.refreshMs>t){
    const until=q.refreshMs-t;
    if(!pose.remainingMs||pose.remainingMs>until)pose.remainingMs=until;
  }
  return pose;
}
