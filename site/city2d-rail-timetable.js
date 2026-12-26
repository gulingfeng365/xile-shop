import {durationText} from './city2d-rail-time.js';
import {expressLines,expressPlan,dwellMs} from './city2d-rail-express.js';

// Optional sandbox timetable. The three services share the double-track
// G102 section. Offset passage there, not departure from unrelated termini.
// A conservative whole-section reservation. Round up to a whole
// three-slot cycle, leaving clearance at the receiving platform.
const blockMs=Math.max(0,...expressLines.flatMap(s=>s.tracks.map(line=>
 (line.seconds*1000+dwellMs)*(line.name==='G102'?3:1))));
export const headwayMs=(Math.floor(blockMs/60000)+1)*60000;
const slots=new Map();
for(const [index,{forward,reverse,path}] of expressLines.entries()){
 for(const service of [forward,reverse]){
  const stops=service===forward?path:[...path].reverse();
  const full=expressPlan(stops[0],stops.at(-1),service);
  const shared=full.legs.find(l=>l.line.name==='G102');
  if(!shared)continue;
  const offset=((index*(headwayMs/3)-shared.depart)%headwayMs+headwayMs)%headwayMs;
  slots.set(service,{offset,full});
 }
}
export function expressDeparture(service,origin,now){
 if(!Number.isFinite(now)||now<0)return null;
 const slot=slots.get(service);
 const leg=slot?.full.legs.find(l=>l.from===origin);
 if(!leg)return null;
 const first=slot.offset+leg.depart;
 const cycle=Math.max(0,Math.floor((now-first)/headwayMs)+1);
 const depart=first+cycle*headwayMs;
 const start=depart-leg.depart;
 if(!Number.isSafeInteger(start+slot.full.duration))return null;
 return {id:service+'@'+start,service,origin,depart,start,opens:depart-dwellMs,boarding:now>=depart-dwellMs};
}

// No auto-boarding. Recheck the same run when the user clicks the button.
export function showExpressGate(button,plan,clock){
 const label=button.textContent;
 let shown;
 function tick(){
  if(!button.isConnected||!button.closest('dialog')?.open)return;
  const now=clock(),run=expressDeparture(plan.service,plan.origin,now);
  const remaining=run&&Math.ceil(((run.boarding?run.depart:run.opens)-now)/1000);
  shown=run?.boarding?run.id:null;
  button.disabled=!shown;
  button.textContent=!run?'等待铁路时钟':shown?label+' · '+durationText(remaining)+'后关门':
    plan.service+' · '+durationText(remaining)+'后检票';
  setTimeout(tick,250);
 }
 tick();
 return ()=>shown;
}

// At a transfer recommend a train with the full boarding window remaining.
// This is a passenger estimate, never a reservation or permission to board.
export function timedConnections(rides,now){
 if(!Number.isFinite(now)||now<0||!rides?.length)return null;
 let arrival=now;
 const legs=[];
 for(const ride of rides){
  if(legs.length&&legs.at(-1).terminal!==ride.origin)return null;
  const ready=legs.length?arrival+dwellMs-1:now;
  const train=expressDeparture(ride.service,ride.origin,ready);
  if(!train)return null;
  const wait=train.depart-arrival;
  arrival=train.depart+ride.duration;
  legs.push({train,wait,arrival,terminal:ride.terminal});
 }
 return {legs,elapsed:arrival-now,arrival};
}
