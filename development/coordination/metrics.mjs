// Metrics from a complete execution event log or, separately, from snapshots.
// Currency, models and tokenizer internals are intentionally outside this schema.
const modes=new Set(['active','waiting','left']);
const event=new Set(['worker-active','worker-waiting','worker-left','resume-succeeded','resume-failed','task-accepted','task-reworked']);
const time=n=>Number.isSafeInteger(n)&&n>=0;
export function summarizeCoordination({start,end,capacity,events,completeTimeline=false,startingWorkers}={}){
 if(!time(start)||!time(end)||end<=start||!Number.isInteger(capacity)||capacity<1||capacity>64
  ||!Array.isArray(events)||!Array.isArray(startingWorkers))throw Error('coordination-measure:invalid-input');
 const state=new Map();let clock=start,peak=0,occupiedMs=0,effectiveMs=0,waitingMs=0,completed=0,resumeOk=0,resumeNo=0,rework=0;
 const seen=new Set(), acceptedTasks=new Set(), reworkedTasks=new Set();
 for(const w of startingWorkers){
  if(typeof w?.id!=='string'||!modes.has(w.mode)||state.has(w.id))throw Error('coordination-measure:invalid-baseline');
  state.set(w.id,w.mode);
 }
 const sweep=next=>{
  if(!time(next)||next<clock||next>end)throw Error('coordination-measure:unordered-events');
  const measured=[...state.values()];
  const active=measured.filter(v=>v==='active').length,waiting=measured.filter(v=>v==='waiting').length,occupied=active+waiting;
  if(occupied>capacity)throw Error('coordination-measure:over-capacity');
  peak=Math.max(peak,occupied);
  occupiedMs+=occupied*(next-clock);effectiveMs+=active*(next-clock);waitingMs+=waiting*(next-clock);clock=next;
 };
 for(const e of events){
  if(!e||typeof e.eventId!=='string'||seen.has(e.eventId)||!event.has(e.type)||typeof e.id!=='string')
   throw Error('coordination-measure:invalid-or-replayed-event');
  seen.add(e.eventId);sweep(e.at);
  if(e.type.startsWith('worker-'))state.set(e.id,e.type.slice(7));
  else if(e.type==='resume-succeeded')resumeOk++;
  else if(e.type==='resume-failed')resumeNo++;
  else if(e.type==='task-accepted')acceptedTasks.add(e.id);
  else if(e.type==='task-reworked')reworkedTasks.add(e.id);
 }
 sweep(end);completed=acceptedTasks.size;rework=reworkedTasks.size;
 const elapsed=end-start,rated=completeTimeline===true;
 return {elapsedMs:elapsed,peakObservedOccupied:peak,timelineComplete:rated,
  averageOccupied:rated?occupiedMs/elapsed:null,
  averageEffective:rated?effectiveMs/elapsed:null,
  effectiveUtilization:rated?effectiveMs/(elapsed*capacity):null,
  waitingAgentMs:rated?waitingMs:null,
  resume:{successful:resumeOk,failed:resumeNo,rate:resumeOk+resumeNo?resumeOk/(resumeOk+resumeNo):null},
  tasks:{accepted:completed,reworked:rework,reworkRate:null},
  formalEWU:null,qualityDelta:null};
}
