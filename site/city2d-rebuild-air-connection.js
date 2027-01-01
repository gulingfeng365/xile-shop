// From a verified terminal desk, the correct train can matter more
// than walking speed. Invert the actual finite timetable, including the
// last millisecond to enter a train, rather than subtracting an average.
import {airAirport,airGate} from './city2d-rebuild-air-airport.js';
import {airTransfer,transferInfo} from './city2d-rebuild-air-express.js';
import {airRun,nextAirRun,dutyClose,aircraftStatus} from './city2d-rebuild-air-dispatch.js';
import {airFlight,jetAt} from './city2d-rebuild-air-jet.js';
import {parkedJet} from './city2d-rebuild-air-plane.js';

const valid=n=>Number.isSafeInteger(n)&&n>=0;
export const deskAllowanceMs=15000;

function lastTrain(plan,closeMs){
  const {line}=plan;
  const postMs=plan.endMs-plan.departMs,preMs=plan.departMs-plan.startMs-plan.waitMs;
  const last=closeMs-1-deskAllowanceMs-postMs;
  let latest=-Infinity;
  for(const car of line.vehicles){
    const t=car.offsetMs+Math.floor((last-car.offsetMs)/line.cycleMs)*line.cycleMs;
    latest=Math.max(latest,t);
  }
  return latest>=preMs?{trainMs:latest,leaveMs:latest-preMs}:null;
}

export function airConnection(runId,nowMs,duty=false){
  const run=airRun(runId);
  if(!run||!valid(nowMs)||typeof duty!=='boolean')return null;
  const site=airAirport(run.from),gate=airGate(run.from,run.service);
  const closeMs=duty?dutyClose(run):run.boardCloseMs;
  const transfer=airTransfer(site,run.service,nowMs);
  const last=lastTrain(transfer,closeMs),canReach=!!last&&nowMs<=last.leaveMs;
  return {run,duty,gate:gate.code,closeMs,canReach,latestDeskMs:last?.leaveMs??null,
    lastTrainMs:last?.trainMs??null,transfer:transferInfo(transfer)};
}

export function nextAirConnection(service,from,nowMs,duty=false){
  const site=airAirport(from);
  if(!site||!airGate(from,service)||!valid(nowMs)||typeof duty!=='boolean')return null;
  const ready=airTransfer(site,service,nowMs).endMs+deskAllowanceMs;
  const run=nextAirRun(service,from,ready,duty);
  return run&&airConnection(run.runId,nowMs,duty);
}

export function airDepartures(from,nowMs,duty=false){
  const site=airAirport(from);
  if(!site||!valid(nowMs)||typeof duty!=='boolean')return [];
  return site.doors.map(d=>nextAirConnection(d.service,from,nowMs,duty))
    .filter(c=>c?.canReach).sort((a,b)=>a.run.departMs-b.run.departMs);
}

// Resolve the flight by the aircraft, not the other way around. The
// passenger and every working crew member use the same boarding movement.
export function scheduledJet(aircraftId,nowMs){
  const status=aircraftStatus(aircraftId,nowMs);
  if(!status)return null;
  if(status.run){
    const {run,elapsedMs}=status,p=airFlight(run.service,run.from);
    if(!p||run.to!==p.to.id||run.arriveMs-run.departMs!==p.durationMs)return null;
    return {aircraftId,runId:run.runId,...jetAt(p,elapsedMs)};
  }
  const {station,next}=status;
  return {aircraftId,station,runId:null,nextRunId:next.runId,
    ...parkedJet(airAirport(station),airGate(station,next.service))};
}
