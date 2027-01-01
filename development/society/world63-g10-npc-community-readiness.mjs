// Internal, read-only preparation for #1081. A current routine and a committed
// scene position establish a potential meeting, NOT anyone's social decision.
import {formalPopulationActivityAuthority} from './world63-pop-national-daily-activity.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {inCustody} from '../../site/city2d-law.js';
import {intentReaderNames,intentRequestOK,npcIntentPreviewResult,planNpcIntentPreview} from './world63-g10-npc-intent-preview.mjs';

export const npcCommunityReadinessAuthority=Symbol('g10 formal npc community read readiness');
const maxPresenceAge=3500,maxMeetingDistance=155;
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'];
const plain=o=>o&&Object.getPrototypeOf(o)===Object.prototype;
const k=x=>typeof x==='string'&&/^[A-Za-z0-9_.:@/-]{1,128}$/.test(x);
const h=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const n=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const eq=(a,b,fields)=>fields.every(f=>a?.[f]===b?.[f]);
const exact=(o,fields)=>plain(o)&&Object.keys(o).length===fields.length&&fields.every(f=>Object.hasOwn(o,f));
const one=(db,sql,...args)=>db.prepare(sql).bind(...args).first();
const worldFields=['epochId','epochAt','worldMs','worldVersion','topologyHash'];
const worldSQL=`SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2`;
// Same durable movement-head / immutable receipt tie used by the routine
// owner. No society_presence, client-supplied scene positions or preview model.
const positionSQL=`SELECT m.cid,m.generation,m.seq,m.world_version,m.world_ms,m.real_ms,m.x,m.y,m.last_request,r.kind,r.payload_hash FROM world63_formal_motion_heads m JOIN world63_formal_motion_receipts r ON r.epoch_id=m.epoch_id AND r.epoch_at=m.epoch_at AND r.subject_kind=m.subject_kind AND r.subject_key=m.subject_key AND r.request_id=m.last_request AND r.expected_seq+1=m.seq AND r.cid=m.cid AND r.generation=m.generation AND r.x=m.x AND r.y=m.y AND r.topology_hash=m.topology_hash AND r.world_ms=m.world_ms AND r.real_ms=m.real_ms AND r.world_version=m.world_version WHERE m.epoch_id=? AND m.epoch_at=? AND m.subject_kind=? AND m.subject_key=? AND m.topology_hash=?`;
const playerSQL=`SELECT e.body FROM users u JOIN society_entities e ON e.kind='people' AND e.entity_id=u.id WHERE u.id=?`;
const activeManifestSQL=`SELECT 1 ok FROM world63_c38_allocation_manifest m WHERE m.manifest_id=? AND m.epoch_id=? AND m.epoch_at=? AND NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=m.manifest_id)`;
// Even accidental JSON serialization cannot leak a participant's identity,
// exact coordinates, timetable, role, movement receipts or raw private fields.
const result=(code,contactVerified=false)=>Object.freeze({ok:false,
 code,contactVerified,npcDecisionVerified:false,canCreateOffer:false,canAnswerOffer:false,
 canConfirmOffer:false,writes:0});
function scopeOK(q){
 return plain(q)&&k(q.epochId)&&n(q.epochAt,1)&&n(q.worldVersion,1)&&n(q.worldMs,q.epochAt)&&
 n(q.realMs,1)&&h(q.topologyHash)&&q.paused===false&&q.readyForActualActivities===true&&typeof q.map?.at==='function';
}
function subjectOK(s){
 if(!k(s?.cid)||!n(s?.generation,1))return false;
 if(s.kind==='player')return exact(s,['kind','key','cid','generation'])&&k(s.key);
 if(s.kind!=='generated-npc'||!exact(s,['kind','ordinal','cid','generation','routine'])||
    !n(s.ordinal,1)||s.ordinal>25000000||s.generation!==1)return false;
 return exact(s.routine,[...pins,'receiptId'])&&k(s.routine.epochId)&&n(s.routine.epochAt,1)&&
    pins.slice(2).every(f=>h(s.routine[f]))&&h(s.routine.receiptId);
}
function activePlayer(r,s,q){
 try{
  const p=JSON.parse(r?.body);
  return p?.cid===s.cid&&p.generation===s.generation&&!p.deceased&&!p.suspended&&
   !['deceased','incapacitated'].includes(p.lifeStatus)&&p.health!==0&&!p.incident&&!p.tram&&!p.railJourney&&
   !(p.knockedOutUntil>q.worldMs)&&!inCustody(p.armory?.case);
 }catch{return false}
}
const keyOf=s=>s.kind==='player'?s.key:String(s.ordinal);
const headFields=['cid','generation','seq','world_version','world_ms','real_ms','x','y','last_request','kind','payload_hash'];
function fresh(p,s,q){
 return p?.cid===s.cid&&p.generation===s.generation&&n(p.seq)&&n(p.world_version,1)&&
 p.world_version<=q.worldVersion&&n(p.world_ms,q.epochAt)&&p.world_ms<=q.worldMs&&
 n(p.real_ms,1)&&p.real_ms<=q.realMs&&q.realMs-p.real_ms<=maxPresenceAge&&
 Number.isSafeInteger(p.x)&&Number.isSafeInteger(p.y)&&k(p.last_request)&&h(p.payload_hash)&&
 ['verified-arrival-anchor','generated-scene-anchor','walk','hold'].includes(p.kind);
}
function pathClear(q,a,b){
 if(Math.hypot(a.x-b.x,a.y-b.y)>maxMeetingDistance)return false;
 // Only the existing formal street-foot lane. Indoor/vehicle/private rooms
 // require their own authoritative owner; no straight-line through a wall.
 try{
  const count=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)/2));
  for(let i=0;i<=count;i++){
   const x=Math.round(a.x+(b.x-a.x)*i/count),y=Math.round(a.y+(b.y-a.y)*i/count);
   const t=q.map.at(x,y);
   if(!t||t.lake||t.water||t.network?.tunnel||blocker('street',x,y,q.map,true)||pedestrianRoadPlace(t,x,y)==='road')return false;
  }
  return true;
 }catch{return false}
}
const sameRoutine=(a,b)=>eq(a,b,[...pins,'ordinal','receiptId','cid','generation','stateId','tickHash','activity','worldMs','sinceWorldMs','untilWorldMs','committedThroughWorldMs']);
function currentRoutine(a,s,q){
 return a?.ok===true&&a.contract==='formal-population-committed-daily-activity-v1'&&
  a.rightsAuthority===false&&a.formalPresence===false&&eq(a,s.routine,[...pins,'receiptId'])&&
  a.ordinal===s.ordinal&&a.cid===s.cid&&a.generation===s.generation&&a.worldMs===q.worldMs&&
  n(a.sinceWorldMs)&&a.sinceWorldMs<=q.worldMs&&n(a.untilWorldMs,q.worldMs+1)&&
  n(a.committedThroughWorldMs,q.worldMs)&&h(a.stateId)&&h(a.tickHash);
}
async function observe(db,env,s,q,activityScheduler){
 let activity=null;
 if(s.kind==='generated-npc'){
  if(!eq(s.routine,q,['epochId','epochAt'])||
     !(await one(db,activeManifestSQL,s.routine.manifestId,q.epochId,q.epochAt))?.ok)return null;
  activity=await activityScheduler.readIndividualActivity(env,{...s.routine,ordinal:s.ordinal,worldMs:q.worldMs},formalPopulationActivityAuthority);
  if(!currentRoutine(activity,s,q))return null;
 }else if(!activePlayer(await one(db,playerSQL,s.key),s,q))return null;
 const head=await one(db,positionSQL,q.epochId,q.epochAt,s.kind,keyOf(s),q.topologyHash);
 return fresh(head,s,q)?{head,activity}:null;
}
/**
 * Trusted server-only lookup. The owner resolves the two exact participants
 * (CID/generation, NPC partition pins and player UID); these are never request
 * body fields or an actor authorization. readScope obtains the exact current
 * processed clock and trusted topology from the existing owner; no DB writes.
 * Without an actual per-NPC, per-peer, per-action decision source, every path
 * intentionally reports canCreateOffer/canAnswerOffer/canConfirmOffer=false.
 */
export function createNpcCommunityReadiness({activityScheduler,readScope,intentOwners=null}={}){
 if(typeof activityScheduler?.readIndividualActivity!=='function'||typeof readScope!=='function')throw new TypeError('current activity and clock/topology owners required');
 const issued=new WeakMap();
 async function inspect(env,{from,to}={},authority){
   if(authority!==npcCommunityReadinessAuthority)return result('authority-required');
   if(!env?.XILE_DB?.prepare||!subjectOK(from)||!subjectOK(to)||
      from.cid===to.cid||(from.kind===to.kind&&keyOf(from)===keyOf(to))||
      (from.kind!=='generated-npc'&&to.kind!=='generated-npc'))return result('identities-unverified');
   try{
    const db=env.XILE_DB,q=await readScope(env);
    if(!scopeOK(q)||!eq(await one(db,worldSQL),q,worldFields.slice(0,4)))return result('current-world-unverified');
    const a=await observe(db,env,from,q,activityScheduler),b=await observe(db,env,to,q,activityScheduler);
    if(!a||!b)return result('current-identity-routine-or-presence-unverified');
    if(!pathClear(q,a.head,b.head))return result('actual-nearby-contact-unverified');
    // A second exact read protects the diagnostic against a role replacement,
    // overlay, moved head, routine-boundary or map/clock change during lookup.
    const end=await readScope(env);
    if(!scopeOK(end)||!eq(end,q,worldFields)||end.realMs<q.realMs||
       !eq(await one(db,worldSQL),end,worldFields.slice(0,4)))return result('contact-scope-changed');
    const aa=await observe(db,env,from,end,activityScheduler),bb=await observe(db,env,to,end,activityScheduler);
    if(!aa||!bb||!eq(a.head,aa.head,headFields)||!eq(b.head,bb.head,headFields)||
       (a.activity&&!sameRoutine(a.activity,aa.activity))||(b.activity&&!sameRoutine(b.activity,bb.activity))||
       !pathClear(end,aa.head,bb.head))return result('contact-scope-changed');
    if(!eq(await one(db,worldSQL),end,worldFields.slice(0,4)))return result('contact-scope-changed');
    // Specific intentions and consent never follow from a social/leisure
    // category, co-presence, prior greeting, job title or human's request.
    const diagnostic=result('specific-npc-intent-owner-unavailable',true);
    issued.set(diagnostic,{a:aa,b:bb,q:end});
    return diagnostic;
   }catch{return result('contact-source-unavailable')}
 }
 // Default off. A dedicated, non-authorizing preview with exact trusted input
 // only; unavailable owner functions give unknown, never a guessed decision.
 async function preview(env,{from,to,operation,kind,offerId=null}={},authority){
  const unknown=code=>npcIntentPreviewResult('unknown',code);
  if(authority!==npcCommunityReadinessAuthority||!subjectOK(from)||from.kind!=='generated-npc'||!subjectOK(to)||
     !intentRequestOK(operation,kind,offerId))return unknown('invalid-npc-preview-scope');
  if(!intentOwners||!intentReaderNames.every(name=>typeof intentOwners[name]==='function'))return unknown('specific-owner-evidence-unavailable');
  try{
   const pair={from:structuredClone(from),to:structuredClone(to)};
   const before=issued.get(await inspect(env,pair,authority));
   if(!before)return unknown('current-contact-unverified');
   if(before.a.activity?.activity!=='social'||before.b.activity&&before.b.activity.activity!=='social')return unknown('current-social-window-required');
   const {q}=before,readContext=Object.freeze({...Object.fromEntries(worldFields.map(f=>[f,q[f]])),realMs:q.realMs,
    actorCid:pair.from.cid,actorGeneration:pair.from.generation,peerCid:pair.to.cid,peerGeneration:pair.to.generation,
    operation,kind,offerId});
   const [relationship,need,availability,offer]=await Promise.all(intentReaderNames.map(name=>intentOwners[name](env,readContext)));
   const after=issued.get(await inspect(env,pair,authority));
   if(!after||!eq(before.q,after.q,worldFields)||after.q.realMs<q.realMs||
      !eq(before.a.head,after.a.head,headFields)||!eq(before.b.head,after.b.head,headFields)||
      !sameRoutine(before.a.activity,after.a.activity)||before.b.activity&&!sameRoutine(before.b.activity,after.b.activity))
    return unknown('npc-preview-context-changed');
   // Deliberately no verified=true, command/consumption proof, private identity
   // or contact details in the public shape. Further authorization is needed.
   return planNpcIntentPreview({...readContext,realMs:after.q.realMs,actorSocialUntil:after.a.activity.untilWorldMs},
    {relationship,need,availability,offer});
  }catch{return unknown('npc-preview-source-unavailable')}
 }
 return Object.freeze({inspect,preview});
}
