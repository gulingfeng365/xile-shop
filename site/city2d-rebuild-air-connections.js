// Street-door and desk previews share the timetable used at the gate.
// Nothing here books a seat, requests a price, or bypasses an admission.
import {airAirport,airDestination,airGate} from './city2d-rebuild-air-airport.js';
import {airSupply} from './city2d-rebuild-air-dispatch.js';
import {nextAirConnection} from './city2d-rebuild-air-connection.js';
import {airSeatExit} from './city2d-rebuild-air-carriage.js';
import {airTransfer,transferInfo} from './city2d-rebuild-air-express.js';
import {terminalPassage} from './city2d-rebuild-air-terminal.js';

// Planning allowance for confirming the street return, re-entering and
// selecting another flight. This is neither a new rule nor a forced wait.
export const airChangeAllowanceMs=60000;
const supply=airSupply(),tail=new WeakMap();
const clock=t=>Number.isSafeInteger(t)&&t>=0&&t<=Number.MAX_SAFE_INTEGER-6*supply.cycleMs;
const passage=(site,stage)=>terminalPassage(site,stage,0,0,site.point).remainingMs;

// The last passenger off may catch a different express. Compute a bound
// from all actual seats, including stairs and the walk back to the gate.
// Only the per-direction delay is cached, never the actor or a run.
function disembark(run){
  const site=airAirport(run.to),gate=airGate(run.to,run.service);
  if(!tail.has(gate)){
    let delay=0;
    for(let i=1;i<=run.capacity;i++){
      const row=airSeatExit(site,gate,i,run.arriveMs);
      delay=Math.max(delay,row.endMs-run.arriveMs);
    }
    tail.set(gate,delay);
  }
  return run.arriveMs+tail.get(gate);
}
function leg(service,from,deskMs,offered){
  const link=nextAirConnection(service,from,deskMs);
  if(!link?.canReach||offered&&!offered.has(link.run.runId))return null;
  const site=airAirport(link.run.to);
  const returning=transferInfo(airTransfer(site,service,disembark(link.run),true));
  return {...link,returning,outsideMs:returning.endMs+passage(site,'exit')};
}

// Every pair in the current network has a direct flight or a one-stop
// option. Enumerate all such corridors so a later first plane can still
// win when it has a better express or onward connection.
export function airConnections(from,to,nowMs,options={}){
  const origin=airAirport(from),destination=airAirport(to);
  if(!origin||!destination||origin===destination||!clock(nowMs)||
    !options||typeof options!=='object'||Array.isArray(options))return [];
  const {door=false,firstRunIds=null}=options;
  if(typeof door!=='boolean'||firstRunIds!==null&&!Array.isArray(firstRunIds))return [];
  const offered=firstRunIds&&new Set(firstRunIds);
  const entryMs=door?passage(origin,'entry'):0,deskMs=nowMs+entryMs;
  const plans=[];
  for(const {service} of origin.doors){
    const next=airDestination(service,from),direct=next===to;
    const site=airAirport(next);
    const onward=direct?null:site.doors.find(s=>airDestination(s.service,next)===to);
    if(!direct&&!onward)continue;
    const first=leg(service,from,deskMs,offered);
    if(!first)continue;
    const legs=[first];
    let change=null;
    if(onward){
      // The first trip must finish at the real street door. There is no
      // airside shortcut between gates, even for two planes at one apron.
      const walkMs=passage(site,'entry');
      const readyMs=first.outsideMs+walkMs+airChangeAllowanceMs;
      const second=leg(onward.service,next,readyMs,null);
      if(!second)continue;
      change={siteId:next,walkMs,allowanceMs:airChangeAllowanceMs,readyMs,
        slackMs:second.latestDeskMs-readyMs};
      legs.push(second);
    }
    const latestStartMs=first.latestDeskMs-entryMs,arrivalMs=legs.at(-1).outsideMs;
    plans.push({from,to,nowMs,entryMs,latestStartMs,arrivalMs,change,legs});
  }
  return plans.sort((a,b)=>a.arrivalMs-b.arrivalMs||a.legs.length-b.legs.length||
    a.legs[0].run.departMs-b.legs[0].run.departMs);
}
