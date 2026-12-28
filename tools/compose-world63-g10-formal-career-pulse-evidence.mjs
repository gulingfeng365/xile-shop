import {createHash} from 'node:crypto';
// Existing ordinary career only; no new endpoint/ledger or wage calculation.
export function createCareerPresenceEvidence(digest){
 const proofs=new WeakSet(),entries=new WeakSet();
 const integer=n=>Number.isSafeInteger(n)&&n>=0;
 const goodHash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
 const validName=s=>typeof s==='string'&&s.length>0&&s.length<=160;
 const parse=s=>{try{return typeof s==='string'?JSON.parse(s):s??null}catch{return null}};
 const epochOK=e=>e&&['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(e.id)&&integer(e.worldMs);
 const position=p=>p&&typeof p.room==='string'&&/^(street|[a-z0-9-]{1,64}:(?:[1-9]|[12][0-9]|3[0-6]))$/.test(p.room)&&Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&[0,1].includes(p.vehicle);
 const rowKey=p=>position(p)?JSON.stringify([p.room,p.x,p.y,p.vehicle]):null;
 const phase=c=>{
  if(!c||c.paused!==false||!integer(c.worldMs)||![50,1.5].includes(c.rate))return null;
  if(c.protocol==='world63-dual-phase-v1'&&integer(c.revision)&&integer(c.motionMs))return {protocol:c.protocol,revision:c.revision,rate:c.rate,motionMs:c.motionMs};
  if(c.protocol===undefined&&c.motionMs===undefined&&c.rate===50&&(c.revision===null||integer(c.revision)))return {protocol:'legacy-50',revision:c.revision,rate:50,motionMs:null};
  return null;
 };
 const phaseOK=p=>p&&((p.protocol==='legacy-50'&&p.rate===50&&p.motionMs===null&&(p.revision===null||integer(p.revision)))||(p.protocol==='world63-dual-phase-v1'&&[50,1.5].includes(p.rate)&&integer(p.revision)&&integer(p.motionMs)));
 const markOK=m=>m&&m.v===1&&goodHash(m.scope)&&integer(m.seen)&&m.seen>0&&integer(m.worldAt)&&integer(m.startWorld)&&m.startWorld<=m.worldAt&&typeof m.row==='string'&&phaseOK(m.phase);
 async function scope(actor,person,epoch){
  const x=parse(epoch);
  if(!validName(actor)||!validName(person?.cid)||!integer(person.generation)||!person.generation||!epochOK(x))return null;
  try{const h=await digest(JSON.stringify(['formal-career-presence-v1',actor,person.cid,person.generation,x.id,x.worldMs]));return goodHash(h)?h:null}catch{return null}
 }
 async function next(actor,person,epoch,oldRow,oldRaw,newRow,clock){
  const k=rowKey(newRow),p=phase(clock),owner=await scope(actor,person,epoch);
  if(!k||!p||!owner||!integer(newRow.seen)||newRow.seen===0)return null;
  const old=parse(oldRaw),gap=oldRow&&integer(oldRow.seen)?newRow.seen-oldRow.seen:-1;
  // Bind continuity to the exact previously committed position row, not merely
  // a timestamp from an outfit which can lag the separate presence write.
  const continuous=markOK(old)&&old.scope===owner&&old.seen===oldRow?.seen&&old.row===rowKey(oldRow)&&gap>0&&gap<5000&&
   old.phase.protocol===p.protocol&&old.phase.revision===p.revision&&old.phase.rate===p.rate&&
   (p.motionMs===null||p.motionMs>=old.phase.motionMs)&&clock.worldMs>=old.worldAt&&
   clock.worldMs-old.worldAt<=p.rate*(gap+1000);
  return {v:1,scope:owner,seen:newRow.seen,row:k,worldAt:clock.worldMs,startWorld:continuous?old.startWorld:clock.worldMs,phase:p};
 }
 function paired(row,raw,now){
  const m=parse(raw);
  return markOK(m)&&integer(now)&&m.seen<=now&&now-m.seen<5000&&row?.seen===m.seen&&rowKey(row)===m.row?m:null;
 }
 async function capture(query,actor,now=Date.now){
  if(!validName(actor))return null;
  const started=now(),row=await query(`SELECT p.room,p.x,p.y,p.vehicle,p.seen,json_extract(o.detail,'$._careerPresence') AS careerMark
   FROM society_presence p JOIN society_entities e ON e.kind='people' AND e.entity_id=p.actor AND json_type(e.body,'$.work')='object'
   LEFT JOIN society_outfits o ON o.actor=p.actor WHERE p.actor=? AND p.seen>?`,actor,started-5000).first(),observed=now();
  if(!paired(row,row?.careerMark,observed))return null;
  const entry=Object.freeze({row,observed,actor});entries.add(entry);return entry;
 }
 async function validate(actor,person,epoch,row,raw,now,clock){
  const m=paired(row,raw,now),p=phase(clock);if(!m||!p||m.worldAt>clock.worldMs)return null;
  const owner=await scope(actor,person,epoch);if(!owner||m.scope!==owner)return null;
  // A later clock revision can consume only the already observed old interval;
  // no interpolation past that actual location sample. Reversed motion rejects.
  if(m.phase.protocol===p.protocol&&m.phase.motionMs!==null&&p.motionMs<m.phase.motionMs)return null;
  const proof=Object.freeze({startWorld:m.startWorld,throughWorld:m.worldAt});proofs.add(proof);return proof;
 }
 async function validateAtPulse(actor,person,epoch,row,raw,now,clock,entry){
  const proof=await validate(actor,person,epoch,row,raw,now,clock);
  if(proof)return proof;
  // A later fresh position can be ahead of this request's already sampled
  // world clock; use only the earlier fresh ingress observation in the SAME
  // uninterrupted chain. Missing/stale/current contradictory presence denies.
  const current=paired(row,raw,now),initial=entry&&entries.has(entry)&&paired(entry.row,entry.row.careerMark,entry.observed);
  if(!current||!initial||entry.actor!==actor||now<entry.observed||now-entry.observed>30000||
   current.scope!==initial.scope||current.startWorld!==initial.startWorld||current.seen<initial.seen||
   current.phase.protocol!==initial.phase.protocol||current.phase.revision!==initial.phase.revision||current.phase.rate!==initial.phase.rate||
   current.worldAt<=clock?.worldMs)return null;
  return validate(actor,person,epoch,entry.row,entry.row.careerMark,entry.observed,clock);
 }
 function accumulate(work,evidence,worldNow,shiftLimit){
  if(!evidence||!proofs.has(evidence)||!work||!integer(work.elapsed)||!integer(work.last)||!integer(worldNow)||!integer(shiftLimit)||work.elapsed>=shiftLimit||
   !integer(evidence?.startWorld)||!integer(evidence?.throughWorld)||evidence.startWorld>evidence.throughWorld||evidence.throughWorld>worldNow)return 0;
  const start=Math.max(work.last,evidence.startWorld),through=evidence.throughWorld;
  if(through<=start)return 0;
  const credited=Math.min(shiftLimit-work.elapsed,through-start);
  work.elapsed+=credited;
  // Advance to exactly the last observed world time, not to delayed processing
  // time. CAS/replay retain the existing single-write semantics.
  work.last=through;
  return credited;
 }
 return {next,validate,capture,validateAtPulse,accumulate};
}
export const workerHash='1f6799a1804632cbf1e1ac2de9a9c57aa187de4a026ed15bf8d918ba79f9378d';
export const originalPulse='case"pulse":{let y=m||c.assignment||c.tram;if(!y&&c.habits)return 0;Y(y);let x=m?Math.max(y.last,o?.onlineSince??0):y.last;return e.now>=x&&e.now-x<=12e3*50&&(y.elapsed=Math.min(F,y.elapsed+e.now-x)),y.last=e.now,0}';
export function replaceCareerPulseAnchors(host){
 const once=(s,a,b)=>{if(s.split(a).length!==2)throw Error('nonunique career pulse anchor: '+a.slice(0,90));return s.replace(a,()=>b)};
 const before='async function cc(e,t,n,r=Date.now(),o,i,xileFormalParking=false){';
 let s=once(host,before,'const _xlCareerPresenceV1=('+createCareerPresenceEvidence.toString()+')(w1);\n'+before.replace('xileFormalParking=false','xileFormalParking=false,careerClock=null'));
 s=once(s,"json_extract(e.body,'$.social') AS social,json_extract(e.body,'$.caravan') AS caravan,p.seen,json_extract(o.detail,'$.drive') AS drive,json_extract(o.detail,'$.onlineSince') AS onlineSince,json_extract(o.detail,'$.registeredMotion') AS registeredMotion",
 "json_extract(e.body,'$.social') AS social,json_extract(e.body,'$.caravan') AS caravan,p.seen,json_type(e.body,'$.work') AS careerWorking,p.room AS careerPriorRoom,p.x AS careerPriorX,p.y AS careerPriorY,p.vehicle AS careerPriorVehicle,json_extract(o.detail,'$.drive') AS drive,json_extract(o.detail,'$.onlineSince') AS onlineSince,json_extract(o.detail,'$._careerPresence') AS careerPrior,json_extract(o.detail,'$.registeredMotion') AS registeredMotion");
 const online='Number.isSafeInteger(o)&&(m.onlineSince=c?.seen>0&&r-c.seen<5e3?c.onlineSince??o:o),';
 s=once(s,online,online+"xileFormalParking&&c?.careerWorking==='object'&&(m._careerPresence=await _xlCareerPresenceV1.next(t,c,c?.deskEpoch,c&&{seen:c.seen,room:c.careerPriorRoom,x:c.careerPriorX,y:c.careerPriorY,vehicle:c.careerPriorVehicle},c?.careerPrior,{seen:r,room:s,x:a,y:A,vehicle:Number(d)},careerClock)),");
 s=once(s,'let{onlineSince:j,drive:X,_deskPresenceProof:discardPrivateDeskProof','let{onlineSince:j,drive:X,_careerPresence:discardPrivateCareerPresence,_deskPresenceProof:discardPrivateDeskProof');
 s=once(s,'async function wh(e){let{worldMs:t,paused:n,calendar:r}=await m2(e);return{now:t,paused:n,...r?{calendar:r}:{}}}',
 'async function wh(e){const clock=await m2(e),{worldMs:t,paused:n,calendar:r}=clock;return{now:t,paused:n,...r?{calendar:r}:{},_careerClock:clock}}');
 s=once(s,'t[u2]===!0);return G0({...p,...u})}if(a?.type==="camera")','t[u2]===!0,c._careerClock);return G0({...p,...u})}if(a?.type==="camera")');
 s=once(s,'let f,d;const _read=async()=>','let f,d,_careerPulseEntry=null;const _read=async()=>');
 s=once(s,'else{f=await _read();d=await m2(e)}','else{f=await _read();if(e[u2]===!0&&n?.type==="pulse"&&f.state?.people?.[t]?.work)try{_careerPulseEntry=await _xlCareerPresenceV1.capture(l,t)}catch{}d=await m2(e)}');
 const read=`["start","pulse","duty","backup","handover","cancel","deliver"].includes(n.type)&&!_mfgPresenceSnapshot&&(S=await l(\`SELECT p.room,p.x,p.y,json_extract(o.detail,'$.onlineSince') AS onlineSince
      FROM society_presence p LEFT JOIN society_outfits o ON o.actor=p.actor
      WHERE p.actor=? AND p.seen>?\`,t,Date.now()-5e3).first()),`;
 const readNew=`["start","pulse","duty","backup","handover","cancel","deliver"].includes(n.type)&&!_mfgPresenceSnapshot&&(S=await l(e[u2]===!0&&n.type==="pulse"&&h.people[t]?.work?\`SELECT p.room,p.x,p.y,p.vehicle,p.seen,json_extract(o.detail,'$.onlineSince') AS onlineSince,
      json_extract(o.detail,'$._careerPresence') AS careerMark,
      (SELECT json_object('id',request_id,'worldMs',world_ms) FROM society_receipts WHERE actor='' AND delta=0 AND command='initial-national-world' AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) AS careerEpoch
      FROM society_presence p LEFT JOIN society_outfits o ON o.actor=p.actor WHERE p.actor=? AND p.seen>?\`:\`SELECT p.room,p.x,p.y,json_extract(o.detail,'$.onlineSince') AS onlineSince
      FROM society_presence p LEFT JOIN society_outfits o ON o.actor=p.actor
      WHERE p.actor=? AND p.seen>?\`,t,Date.now()-5e3).first()),e[u2]===!0&&n.type==="pulse"&&h.people[t]?.work&&S&&(S._careerEvidence=await _xlCareerPresenceV1.validateAtPulse(t,h.people[t],S.careerEpoch,S,S.careerMark,Date.now(),d,_careerPulseEntry)),`;
 s=once(s,read,readNew);
 s=once(s,originalPulse,originalPulse.replace('Y(y);let x=','Y(y);if(l&&m){_xlCareerPresenceV1.accumulate(y,o?._careerEvidence,e.now,F);return 0}let x='));
 return s;
}
const sha=s=>createHash('sha256').update(s).digest('hex');
export function composeCareerPulse(host,expected=workerHash){
 if(sha(host)!==expected)throw Error('wrong verified formal Worker');
 const output=replaceCareerPulseAnchors(host);return {output,before:expected,after:sha(output)};
}
