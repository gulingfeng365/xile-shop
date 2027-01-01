// Server-only actual commute/check-in read seam. Never grants movement, wages,
// a job, a seat or physical display. Compact schedule intent is not read here.
import {connections} from '../../site/city2d-hubs.js';
import {railwayPassage,sameRailwayRole,railMotionProtocol} from '../../site/city2d-rail-resume.js';
import {readFormalPopMember,formalPopDurableAuthority,formalPopEventProofDescriptor} from './world63-pop-formal-durable.mjs';
export const actualCommuteEvidenceAuthority=Symbol('verified same subject actual commute evidence only');
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,S=(x,max=128)=>typeof x==='string'&&x.length>0&&x.length<=max&&x===x.trim(),H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),requestId=x=>typeof x==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(x);
const parse=x=>{try{return typeof x==='string'?JSON.parse(x):null}catch{return null}};
const J=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)))),b=>b.toString(16).padStart(2,'0')).join('');
const Q=(db,sql,...args)=>db.prepare(sql).bind(...args),F=(db,sql,...args)=>Q(db,sql,...args).first();
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
const flags={actualEvidenceOnly:true,complete:false,physicalPosition:null,displayAuthority:false,authorizesMovement:false,authorizesSeat:false,authorizesAttendance:false,authorizesPay:false,modelIntent:null};
const life=p=>p&&S(p.cid)&&N(p.generation,1)&&p.deceased!==true&&p.lifeStatus!=='deceased'&&p.incident?.stage!=='dead';
const role=(q,p)=>life(p)&&q.cid===p.cid&&q.generation===p.generation;
const baseOK=q=>q&&['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(q.epochId)&&N(q.epochAt,1)&&S(q.cid)&&N(q.generation,1);
const lineFor=r=>connections.find(l=>l.name===r?.line&&['高铁','普通铁路'].includes(l.mode)&&l.path.includes(r.from)&&l.path.includes(r.to)&&r.from!==r.to);
const readWorld=(db)=>F(db,"SELECT version,json_extract(body,'$.now') AS worldMs,json_extract(body,'$.format') AS format FROM society_world WHERE singleton=1");
async function world(db,q){const [w,e]=await Promise.all([readWorld(db),F(db,epochSQL)]);return w?.format===2&&N(w.version,1)&&N(w.worldMs)&&e?.request_id===q.epochId&&e.world_ms===q.epochAt?{version:w.version,worldMs:w.worldMs}:null}
async function row(db,q,w){return F(db,"SELECT e.body,e.revision FROM society_entities e JOIN users u ON u.id=e.entity_id WHERE e.kind='people' AND e.entity_id=? AND e.revision<=?",q.uid,w.version)}
function sameWorld(a,b){return !!a&&!!b&&a.version===b.version&&a.worldMs===b.worldMs}
async function originalReceipt(db,uid,id,w){if(!requestId(id))return null;const r=await F(db,'SELECT request_id,command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id=? AND version<=?',uid,id,w.version);const c=parse(r?.command);return r&&c?.request===id&&N(r.version,1)&&N(r.world_ms)&&r.world_ms<=w.worldMs?{...r,c}:null}
function sameHistoryBinding(h,p,scope,clock,w){return sameRailwayRole(h,p,scope)&&requestId(h.id)&&lineFor(h)&&N(h.departedAt)&&N(h.arrivedAt)&&h.departedAt<=h.arrivedAt&&h.arrivedAt<=w.worldMs&&N(h.confirmedMotion)&&h.confirmedMotion<=clock.motionMs}
async function boardReceipt(db,q,p,r,scope,w,clock){
 if(!sameRailwayRole(r,p,scope)||!lineFor(r)||!N(r.departedAt))return null;
 const receipt=await originalReceipt(db,q.uid,r.id,w);
 if(!receipt||receipt.delta!==0||receipt.world_ms!==r.departedAt||receipt.c.type!=='railLife')return null;
 if(receipt.c.op==='board'&&['line','from','to'].every(k=>receipt.c[k]===r[k]))return {receipt,transfer:false};
 if(receipt.c.op==='onward'&&requestId(receipt.c.journey)&&r.express&&N(r.express.index,1)){
   const prior=(Array.isArray(p.railHistory)?p.railHistory:[]).find(h=>h.id===receipt.c.journey);
   if(prior&&sameHistoryBinding(prior,p,scope,clock,w)&&prior.express&&prior.express.run===r.express.run&&prior.express.service===r.express.service&&prior.express.index+1===r.express.index&&prior.to===r.from&&prior.arrivedAt===r.departedAt)return {receipt,transfer:true};
 }
 return null;
}
async function arrivalReceipt(db,q,p,r,scope,w,clock){
 if(!sameHistoryBinding(r,p,scope,clock,w))return null;
 const board=await boardReceipt(db,q,p,r,scope,w,clock);if(!board)return null;
 const rows=(await Q(db,`SELECT request_id,command,delta,version,world_ms FROM society_receipts WHERE actor=? AND version>? AND version<=? AND world_ms=? AND delta=0 AND json_valid(command)
   AND json_extract(command,'$.type')='railLife' AND json_extract(command,'$.journey')=? AND ((json_extract(command,'$.op')='arrive' AND json_extract(command,'$.line')=?) OR json_extract(command,'$.op')='onward') LIMIT 2`,q.uid,board.receipt.version,w.version,r.arrivedAt,r.id,r.line).all())?.results;
 if(rows?.length!==1)return null;const a=rows[0],c=parse(a.command);
 if(c?.request!==a.request_id||!requestId(a.request_id))return null;
 return {kind:'rail',stage:'station-arrival-confirmed',line:r.line,station:r.to,arrivalWorldMs:r.arrivedAt,receiptVersion:a.version,source:'original-rail-history-and-arrive-receipt',historicalReceipt:true,subsequentStationExitUnverified:true};
}
async function workEvidence(db,q,p,w){
 const k=p.work?._careerStart;
 if(k?.schema!=='formal-career-start-v1'||!requestId(k.request)||!N(k.worldMs)||!N(k.observedWorldMs)||k.observedWorldMs>k.worldMs||k.worldMs>w.worldMs||!N(k.observedRealMs,1)||!S(k.worksite,80)||k.firm!==p.firm||k.role!==p.role||!N(p.firm)||!N(p.role)||!H(k.scope)||k.scope!==await J(['formal-career-presence-v2',q.uid,p.cid,p.generation,q.epochId,q.epochAt,p.firm,p.role]))return null;
 const r=await originalReceipt(db,q.uid,k.request,w);
 if(!r||r.delta!==0||r.world_ms!==k.worldMs||r.c.type!=='start')return null;
 const firm=await F(db,"SELECT body,revision FROM society_entities WHERE kind='firms' AND entity_id=? AND revision<=?",String(p.firm),w.version),f=parse(firm?.body);
 if(!f?.open||f.sealed||!Array.isArray(f.staff)||!f.staff.includes(q.uid))return null;
 return {kind:'ordinary-work',stage:p.work.offSite===true?'work-started-currently-offsite':'work-started',firm:p.firm,role:p.role,worksite:k.worksite,checkedInWorldMs:k.worldMs,receiptVersion:r.version,source:'original-work-start-with-server-paired-presence',currentPhysicalPresenceUnverified:true};
}
export function createActualCommuteEvidence({readClock}={},authority){
 if(authority!==actualCommuteEvidenceAuthority||typeof readClock!=='function')return null;
 return Object.freeze({
  async readPlayer(db,q,token){if(token!==actualCommuteEvidenceAuthority||!baseOK(q)||!S(q.uid))return null;try{
   const w=await world(db,q),r=w&&await row(db,q,w),p=parse(r?.body);if(!w||!role(q,p))return null;
   const clock=await readClock(),scope=await J(['xile-world63-visual-return:v1',q.epochId,q.epochAt,q.uid,q.generation]);
   let rail=null,arrival=null;
   if(clock?.protocol===railMotionProtocol&&clock.paused===false&&N(clock.motionMs)&&N(clock.worldMs)&&clock.worldMs>=w.worldMs){
    const trip=p.railJourney,l=lineFor(trip);
    if(trip&&sameRailwayRole(trip,p,scope)&&railwayPassage(trip,l,p.generation)){
     const receipt=await boardReceipt(db,q,p,trip,scope,w,clock);
     if(receipt)rail={kind:'rail',stage:clock.motionMs<trip.departMotion?'boarded-awaiting-departure':clock.motionMs<trip.arriveMotion?'in-transit':'awaiting-actual-arrival-confirmation',line:trip.line,from:trip.from,to:trip.to,receiptVersion:receipt.receipt.version,source:'original-rail-ticket-and-board-receipt',transfer:receipt.transfer,physicalPosition:null};
    }
    const last=Array.isArray(p.railHistory)?p.railHistory[0]:null;
    if(last)arrival=await arrivalReceipt(db,q,p,last,scope,w,clock);
    // Only an actually confirmed prior arrival and a later actual boarding at
    // that same station form an observed connection. This is not a planned
    // itinerary, automatic carriage or proof of walking between platforms.
    if(rail&&arrival&&trip.from===arrival.station&&trip.line!==arrival.line&&rail.receiptVersion>arrival.receiptVersion&&trip.departedAt>=arrival.arrivalWorldMs&&trip.departedAt-arrival.arrivalWorldMs<=7200000)rail.connection={stage:'observed-station-transfer',station:arrival.station,fromLine:arrival.line,toLine:trip.line,arrivalReceiptVersion:arrival.receiptVersion,boardReceiptVersion:rail.receiptVersion};
   }
   const workplace=await workEvidence(db,q,p,w),again=await world(db,q),current=again&&await row(db,q,again);
   if(!sameWorld(w,again)||current?.revision!==r.revision||current.body!==r.body)return null;
   return {contract:'actual-commute-evidence-v1',worldVersion:w.version,worldMs:w.worldMs,rail,arrival,workplace,bus:null,metro:null,privateVehiclePurpose:null,...flags};
  }catch{return null}},
  async readMember(db,q,token){if(token!==actualCommuteEvidenceAuthority||!baseOK(q)||!N(q.ordinal,1)||q.ordinal>25000000)return null;try{
   const w=await world(db,q),m=w&&await readFormalPopMember(db,q,formalPopDurableAuthority);
   if(!m?.materialized||m.registeredCid!==q.cid||m.registeredGeneration!==q.generation)return null;
   const k=m.current?.attendance,j=m.current?.occupation;
   let attendance=null;
   if(k&&j&&k.assignmentId===j.assignmentId&&S(k.assignmentId)&&S(k.siteId)&&S(k.proofReceipt)&&['on-duty','off-duty'].includes(k.duty)&&N(k.worldMs)&&k.worldMs<=w.worldMs&&N(k.revision,2)&&k.revision<=m.overlayRevision){
    const e=await F(db,`SELECT e.*,p.payload_hash AS proof_hash,p.kind AS proof_kind,p.authority_domain,p.consumed_request,p.expected_revision AS proof_expected,p.world_version AS proof_world
      FROM society_pop_events e JOIN society_pop_authority_proofs p ON p.epoch_id=e.epoch_id AND p.epoch_at=e.epoch_at AND p.proof_id=e.proof_id AND p.ordinal=e.ordinal AND p.cid=e.cid AND p.generation=e.generation
      WHERE e.epoch_id=? AND e.epoch_at=? AND e.ordinal=? AND e.cid=? AND e.generation=? AND e.proof_id=? AND e.event_type='attendance' AND e.revision=?`,q.epochId,q.epochAt,q.ordinal,q.cid,q.generation,k.proofReceipt,k.revision);
    const data=parse(e?.payload_json); // existing durable event stores canonical payload object
    const payload=data?.data??data;
    if(e&&e.proof_kind==='event'&&e.authority_domain==='formal-attendance'&&e.consumed_request==='event:'+e.request_id&&e.expected_revision===e.proof_expected&&e.world_version===e.proof_world&&e.world_version<=w.version&&e.world_ms===k.worldMs&&e.payload_hash===e.proof_hash&&payload?.assignmentId===k.assignmentId&&payload?.siteId===k.siteId&&payload?.duty===k.duty){
     const desc=await formalPopEventProofDescriptor({epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,populationReference:m.populationReference,cid:q.cid,generation:q.generation,requestId:e.request_id,proofId:e.proof_id,expectedRevision:e.expected_revision,worldMs:e.world_ms,worldVersion:e.world_version,type:'attendance',data:payload},formalPopDurableAuthority);
     if(desc?.payloadHash===e.payload_hash)attendance={stage:k.duty==='on-duty'?'attendance-on-duty':'attendance-off-duty',siteId:k.siteId,assignmentId:k.assignmentId,worldMs:k.worldMs,revision:k.revision,source:'original-formal-attendance-event-and-consumed-proof'};
    }
   }
   const again=await world(db,q),current=again&&await readFormalPopMember(db,q,formalPopDurableAuthority);
   if(!sameWorld(w,again)||current?.overlayRevision!==m.overlayRevision||current.registeredCid!==q.cid||current.registeredGeneration!==q.generation)return null;
   return {contract:'actual-commute-evidence-v1',worldVersion:w.version,worldMs:w.worldMs,attendance,rail:null,bus:null,privateVehiclePurpose:null,workplaceDoor:null,...flags};
  }catch{return null}}
 });
}
