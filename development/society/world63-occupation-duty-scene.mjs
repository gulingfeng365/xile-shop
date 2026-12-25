// Read-only duty projection. Call only with server-owned readers from the SAME
// snapshot. No writes, scheduling grants, dispatch rights or crowd generation.
import {occupationShiftWindow} from './world63-occupation-roster.mjs';
import {address,towns,industries} from '../../site/city2d-jobs.js';
import {width,originY} from '../../site/city2d-region.js';
const mm=60000,D=86400000,local=28800000;
const ni=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const str=x=>typeof x==='string'&&x.trim().length>0;
const pos=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite);
const stamp=(x,q)=>x&&x.epochId===q.epochId&&x.worldVersion===q.expectedVersion;
const subject=(x,id)=>x&&x.id===id.id&&x.cid===id.cid&&x.generation===id.generation;
const closed=code=>({ok:false,code,confirmedOnDuty:false,dispatchEligible:false});
function ctx(q){return q&&str(q.epochId)&&ni(q.expectedVersion,1)&&ni(q.worldMs,0,8640000000000000-D)}
export function scheduleIntent(shifts,group,worldMs,{days=null,commuteMinutes=0,onLeave=false}={}){
 const w=occupationShiftWindow(shifts,group,worldMs);
 if(!w||!ni(worldMs,0,8640000000000000-D)||!ni(commuteMinutes,0,240)||days!==null&&(!Array.isArray(days)||days.some(v=>!ni(v,0,6))||new Set(days).size!==days.length))return null;
 const day=Math.floor((worldMs+local)/D),start=(d)=>d*D-local+shifts[group].startMinute*mm;
 const allowed=d=>days===null||days.includes(new Date(d*D).getUTCDay());
 const windows=[day-1,day,day+1].filter(allowed).map(d=>({start:start(d),end:start(d)+shifts[group].durationMinutes*mm}));
 const active=windows.find(t=>worldMs>=t.start&&worldMs<t.end),next=windows.find(t=>worldMs<t.start);
 const due=!onLeave&&Boolean(active);
 return {intent:onLeave?'leave':due?'work':next&&worldMs>=next.start-commuteMinutes*mm?'go-to-work':'off-shift',scheduled:due,shiftGroup:group,shiftStart:active?.start??next?.start??null,formalPresence:false,dispatchEligible:false};
}
// The economy lists jobs by model. Map availability requires the actual built
// lot/city/sector/floor as well. A freight office is not a moving bus/seat.
export function civicWorksite(map,{city,sector,plotId,floor}={}){
 if(!ni(city,0,towns.length-1)||!ni(sector,0,industries.length-1)||!ni(floor,1,100))return null;
 const a=address(city,sector);if(a.id!==plotId)return null;
 const tile=map?.at(a.i*width,originY(a.j)),lot=tile?.lots?.find(l=>l.plotId===plotId&&l.city===city&&l.sector===sector);
 if(!lot||!ni(lot.levels,floor))return null;
 return {city,sector,plotId,floor,room:plotId+':'+floor,place:lot.name};
}
// Far-field work is O(unique groups), never a loop over their population.
// Output is just scheduled headcount; missing time profiles stay unclassified.
export function summarizeShiftGroups(groups,worldMs){
 if(!Array.isArray(groups)||groups.length>4096||!ni(worldMs,0,8640000000000000-D))return null;
 let total=0,scheduled=0,leave=0,unclassified=0;const seen=new Set();
 for(const g of groups){
  if(!str(g?.key)||seen.has(g.key)||!ni(g.count)||!Number.isSafeInteger(total+g.count))return null;
  seen.add(g.key);total+=g.count;
  const w=scheduleIntent(g.shifts,g.group,worldMs,g.calendar);
  if(!w)unclassified+=g.count;else if(w.intent==='leave')leave+=g.count;else if(w.scheduled)scheduled+=g.count;
 }
 return {total,scheduled,leave,unclassified,offShift:total-scheduled-leave-unclassified,actualAttendance:null,sceneEntities:0};
}
function calc(map,q,d){
 const id=d.readIdentity(q.index,q);
 if(!id?.ok||!stamp(id,q)||id.index!==q.index||!str(id.id)||!str(id.cid)||!ni(id.generation,1)||!ni(id.revision,1)||!(id.blocked===false||Array.isArray(id.blocked)&&id.blocked.length===0))return closed('identity-unverified');
 const a=d.readAssignment(id,q);
 if(!stamp(a,q)||!subject(a,id)||a.confirmed!==true||a.identityRevision!==id.revision||a.active!==true||!str(a.employerId)||!ni(a.revision,1)||!ni(a.employerRevision,1)||!str(a.roleKey)||!ni(a.city,0,towns.length-1)||!ni(a.sector,0,industries.length-1))return closed('assignment-unverified');
 const e=d.readEmployer(a.employerId,q);
 if(!stamp(e,q)||e.id!==a.employerId||e.revision!==a.employerRevision||e.open!==true||e.city!==a.city||e.sector!==a.sector||!Array.isArray(e.roles)||!e.roles.includes(a.roleKey))return closed('employer-unverified');
 const intent=scheduleIntent(e.shifts,a.shiftGroup,q.worldMs,a.calendar);
 if(!intent)return closed('no-current-schedule');
 const site=civicWorksite(map,e.site);
 if(!site||site.city!==e.city||site.sector!==e.sector)return closed('no-mapped-worksite');
 const p=d.readPresence(id,q);
 // An authoritative instantaneous current position is required. A historical
 // last-seen position, ETA, interpolated routine or cellphone fix is not one.
 if(!stamp(p,q)||!subject(p,id)||p.source!=='authoritative-scene'||p.sampleWorldMs!==q.worldMs||!ni(p.sceneRevision,1)||!str(p.room)||!ni(p.city,0,towns.length-1)||!pos(p.position))return closed('presence-unverified');
 const duty={ok:true,epochId:q.epochId,worldVersion:q.expectedVersion,sampleWorldMs:q.worldMs,sceneRevision:p.sceneRevision,assignmentRevision:a.revision,employerRevision:e.revision,shiftStart:intent.shiftStart,id:id.id,cid:id.cid,generation:id.generation,city:p.city,room:p.room,x:p.position[0],y:p.position[1],employerId:e.id,roleKey:a.roleKey,sector:a.sector,intent:intent.intent,state:'away',confirmedOnDuty:false,dispatchEligible:false};
 const atWork=p.city===site.city&&p.room===site.room;
 const home=Boolean(str(a.verifiedHomeRoom)&&a.verifiedHomeRoom!=='street'&&p.room===a.verifiedHomeRoom&&p.city===a.homeCity);
 // A verified interior is not necessarily work. A checked-in receipt from the
 // same active unit/assignment/shift is independent evidence for attendance.
 if(atWork){
  if(intent.intent==='leave')return {...duty,state:'leave'};
  if(!intent.scheduled)return {...duty,state:'leaving-work'};
  const c=d.readAttendance?.(id,q);
  if(!stamp(c,q)||!subject(c,id)||c.source!=='employer-attendance'||c.active!==true||c.employerId!==e.id||c.assignmentRevision!==a.revision||c.employerRevision!==e.revision||c.shiftStart!==intent.shiftStart||!ni(c.checkedInAt,Math.max(0,intent.shiftStart),q.worldMs))return {...duty,state:'arrived-not-checked-in'};
  return {...duty,state:'working',confirmedOnDuty:true};
 }
 const travel=d.readJourney?.(id,q);
 if(travel!=null){
  if(!stamp(travel,q)||!subject(travel,id)||travel.source!=='active-world-journey'||travel.active!==true||travel.city!==p.city||travel.sceneRevision!==p.sceneRevision||travel.room!==p.room||!pos(travel.at)||travel.at[0]!==p.position[0]||travel.at[1]!==p.position[1]||travel.employerId!==e.id||travel.assignmentRevision!==a.revision||!str(travel.journeyId)||!['walk','public-transport','private-vehicle'].includes(travel.mode))return {...duty,state:'travel-unverified'};
  if(travel.mode!=='walk'&&(!str(travel.vehicleId)||!str(travel.occupationReceipt)))return {...duty,state:'transport-unverified'};
  if(travel.destinationRoom===site.room&&travel.destinationCity===site.city)return {...duty,state:'commuting-to-work'};
  if(str(a.verifiedHomeRoom)&&travel.destinationRoom===a.verifiedHomeRoom&&travel.destinationCity===a.homeCity)return {...duty,state:'commuting-home'};
 }
 return {...duty,state:intent.intent==='leave'?'leave':home?'at-home':'away'};
}
export function readDutySceneMember(map,q,readers){
 if(!ctx(q)||!ni(q.index)||!readers||['readIdentity','readAssignment','readEmployer','readPresence'].some(k=>typeof readers[k]!=='function'))return closed('invalid-snapshot');
 return calc(map,q,readers);
}
// Bounded candidates must be furnished by the regional owner's spatial index,
// never enumerate the national population. Conflicting cid/id mappings are
// removed in full, not resolved by picking whichever claimant came first.
function visibleBounds(q,candidates){
 return ctx(q)&&Array.isArray(candidates)&&candidates.length<=48&&ni(q.city,0,towns.length-1)&&str(q.room)&&Array.isArray(q.bounds)&&q.bounds.length===4&&q.bounds.every(Number.isFinite)&&q.bounds[0]<=q.bounds[2]&&q.bounds[1]<=q.bounds[3];
}
function localRows(map,q,candidates,readers){
 const rows=[...new Set(candidates)].map(index=>readDutySceneMember(map,{...q,index},readers)).filter(v=>v.ok),ids=new Map(),cids=new Map();
 for(const v of rows){ids.set(v.id,(ids.get(v.id)||0)+1);cids.set(v.cid,(cids.get(v.cid)||0)+1)}
 return rows.filter(v=>ids.get(v.id)===1&&cids.get(v.cid)===1);
}
const inBounds=(v,q)=>v.city===q.city&&v.room===q.room&&q.bounds[0]<=v.x&&v.x<=q.bounds[2]&&q.bounds[1]<=v.y&&v.y<=q.bounds[3];
export function projectDutyViewport(map,q,candidates,readers){
 return visibleBounds(q,candidates)?localRows(map,q,candidates,readers).filter(v=>inBounds(v,q)):[];
}
// D1 readers can be asynchronous; take the current version before/after the
// read set, without turning per-query results from different epochs into one
// actor. identityRows from the roster bridge alone NEVER grant employment.
// Bind all readers to trusted local services, not messages sent by browsers.
export async function readDutySceneMemberAsync(map,q,readers){
 if(!ctx(q)||!ni(q.index)||!readers||['readHead','readIdentity','readAssignment','readEmployer','readPresence'].some(k=>typeof readers[k]!=='function'))return closed('invalid-snapshot');
 const bound=h=>stamp(h,q)&&h.worldMs===q.worldMs&&ni(h.sceneRevision,1);
 try{
  const before=await readers.readHead(q);
  if(!bound(before))return closed('snapshot-changed');
  const id=await readers.readIdentity(q.index,q);
  // Roster-only entries with no CID/generation or outstanding identity
  // blocks never trigger attendance/position access.
  if(!id?.ok||!str(id.cid)||!ni(id.generation,1)||!stamp(id,q)||id.index!==q.index||!(id.blocked===false||Array.isArray(id.blocked)&&id.blocked.length===0))return closed('identity-unverified');
  const a=await readers.readAssignment(id,q);
  if(!stamp(a,q)||!subject(a,id)||a.confirmed!==true||a.active!==true||!str(a.employerId)||a.identityRevision!==id.revision)return closed('assignment-unverified');
  const e=await readers.readEmployer(a.employerId,q);
  if(!stamp(e,q)||e.id!==a.employerId||e.revision!==a.employerRevision||e.open!==true)return closed('employer-unverified');
  const p=await readers.readPresence(id,q);
  if(!stamp(p,q)||!subject(p,id)||p.sceneRevision!==before.sceneRevision)return closed('presence-unverified');
  const site=civicWorksite(map,e.site),at=site&&site.city===p.city&&site.room===p.room;
  const attendance=at&&readers.readAttendance?await readers.readAttendance(id,q):null;
  const journey=!at&&readers.readJourney?await readers.readJourney(id,q):null;
  const after=await readers.readHead(q);
  if(!bound(after)||after.sceneRevision!==before.sceneRevision)return closed('snapshot-changed');
  return calc(map,q,{readIdentity:()=>id,readAssignment:()=>a,readEmployer:()=>e,readPresence:()=>p,readAttendance:()=>attendance,readJourney:()=>journey});
 }catch{return closed('read-unavailable')}
}

// Merge into an already bounded routineScene. Source rows include all valid
// subjects from this neighborhood, INCLUDING those just proven to be in a
// different room; otherwise an obsolete interpolated copy survives upstairs.
// Missing authoritative evidence leaves the old style alone and confers no
// job/attendance state. This function does not mutate the user's old save.
export function overlayDutyScene(map,q,candidates,readers,ordinary){
 if(!Array.isArray(ordinary)||ordinary.length>512)throw new TypeError('bounded existing scene required');
 const fallback=()=>ordinary.filter((v,i,l)=>!str(v?.id)||l.findIndex(x=>x?.id===v.id)===i);
 if(!visibleBounds(q,candidates))return fallback();
 const safe=localRows(map,q,candidates,readers),replacedIds=new Set(safe.map(v=>v.id)),replacedCids=new Set(safe.map(v=>v.cid));
 const remaining=fallback().filter(v=>!replacedIds.has(v.id)&&!replacedCids.has(v.cid));
 for(const v of safe){
  if(!inBounds(v,q))continue;
  const visual=ordinary.find(o=>o.id===v.id&&(!o.cid||o.cid===v.cid));
  // Only borrow visual fields, never stale activity, action buttons or actor ids.
  const art=visual?Object.fromEntries(['name','color','hair','appearance','dir','step'].filter(k=>Object.hasOwn(visual,k)).map(k=>[k,visual[k]])):{};
  remaining.push({...art,...v});
 }
 return remaining;
}
