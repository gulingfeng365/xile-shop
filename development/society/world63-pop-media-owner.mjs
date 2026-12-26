import {readMultiSceneConfig} from './world63-occupation-pilot-scene-v2.mjs';
// Native D1 read adapter for private occupational service owners. No new
// identity, economy or location schema; the existing scene/economy writers own
// invalidation of the versioned duty head. Only one request uses these frames.
import {readPilotLocalIdentity} from './world63-occupation-pilot-identity-d1.mjs';
import {createD1OccupationEconomy} from './world63-occupation-economy-d1.mjs';
import {occupationEconomyScope} from './world63-occupation-economy-contract.mjs';
import {scheduleIntent} from './world63-occupation-duty-scene.mjs';
import {pilotSceneMap} from './world63-occupation-pilot-scene.mjs';
import {sectorSceneActions} from './world63-pop-media-bootstrap.mjs';
import {openMediaDesk,MEDIA_SCOPE,mediaEmployer} from './world63-pop-media-desk.mjs';
const fail=()=>({ok:false,formal:false,reason:'bound-duty-unavailable'});
const local=x=>typeof x==='string'&&x.startsWith('local-');
const norm=h=>h&&Number.isSafeInteger(h.worldVersion)&&Number.isSafeInteger(h.sceneRevision)&&Number.isSafeInteger(h.worldMs);
export async function createBoundServiceReaders(db,scope,employer,roles){
 const {pilotId,epoch,mode}=scope;
 if(!db?.prepare||!db?.batch||mode!=='isolated-nonplayer-v1'||!epoch.startsWith('synthetic.')||!Array.isArray(roles)||new Set(roles).size!==roles.length||roles.some(v=>!Number.isInteger(v)||v<0||v>4))return null;
 const one=(s,...v)=>db.prepare(s).bind(...v).first(),all=async(s,...v)=>(await db.prepare(s).bind(...v).all()).results;
 const safe="(SELECT count(*) FROM pop_pilot_meta)=1 AND EXISTS (SELECT 1 FROM pop_pilot_meta WHERE pilot_id=? AND epoch=? AND mode='isolated-nonplayer-v1') AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND lower(name) IN ('society_world','society_entities','society_receipts','users','bank_accounts','sessions'))";
 const args=[pilotId,epoch];
 const readHead=()=>one("SELECT epoch_id AS epochId,world_version AS worldVersion,scene_rev AS sceneRevision,world_ms AS worldMs,motion_ms AS motionMs FROM pop_pilot_duty_head WHERE epoch_id=? AND scope='private-pop-duty-d1-v1' AND "+safe,epoch,...args);
 try{
 const head=await readHead();if(!norm(head))return null;
 const records=await all('SELECT * FROM pop_pilot_duty_binding WHERE epoch_id=? AND employer_id=? AND '+safe,epoch,employer,...args);
 const chosen={};for(const r of roles){const selected=records.filter(b=>b.role_key==='base:'+r);if(selected.length!==1||!local(selected[0].actor_id))return null;chosen[r]=selected[0]}
 const economy=createD1OccupationEconomy(db,{requestedScope:occupationEconomyScope,pilotId,epoch,serverPrincipal:'private-sector-service-read'});
 const frames=new Map(),names=Object.values(chosen);
 async function load(index){
  if(frames.has(index))return frames.get(index);const b=names.find(b=>b.actor_index===index);if(!b)return null;
  const h=await readHead();if(!norm(h)||h.worldVersion!==head.worldVersion||h.sceneRevision!==head.sceneRevision||h.worldMs!==head.worldMs)return null;
  const id=await readPilotLocalIdentity(db,{...scope,localId:b.actor_id});
  if(!id?.ok||!id.synthetic||id.formal!==false||id.cid!==b.cid||id.generation!==b.generation||id.revision!==b.identity_rev||id.actorIndex!==b.actor_index)return null;
  const a=await economy.readAssignmentForSubject({localId:id.localId,cid:id.cid,generation:id.generation,identityRevision:id.revision});
  if(!a?.active||a.formal!==false||a.employerId!==employer||a.assignmentId!==b.assignment_id||a.assignmentRevision!==b.assignment_rev||a.employerContractRevision!==b.employer_rev||a.roleKey!==b.role_key||a.shiftGroup!==b.shift_group)return null;
  const row=await one('SELECT * FROM pop_pilot_scene_state WHERE pilot_id=? AND epoch=? AND local_id=? AND '+safe,...args,id.localId,...args);
  if(!row||row.cid!==id.cid||row.actor_index!==index||row.generation!==id.generation)return null;
  const v=JSON.parse(row.body);
  if(v.localId!==id.localId||v.cid!==id.cid||v.generation!==id.generation||v.actorIndex!==index||v.identityRevision!==id.revision||v.assignmentId!==a.assignmentId||v.assignmentRevision!==a.assignmentRevision||v.employerId!==employer||v.employerRevision!==b.employer_rev||v.roleKey!==a.roleKey||v.seq!==row.seq||v.city!==a.city||!Array.isArray(v.position)||v.position.length!==2||!v.position.every(Number.isFinite))return null;
  const s=scheduleIntent(a.shifts,a.shiftGroup,h.worldMs,a.calendar);
  const c=s?.scheduled&&await one("SELECT * FROM pop_pilot_duty_receipt WHERE epoch_id=? AND actor_index=? AND cid=? AND generation=? AND assignment_id=? AND assignment_rev=? AND employer_id=? AND employer_rev=? AND role_key=? AND shift_start=? AND kind='checkin' AND "+safe,epoch,index,id.cid,id.generation,a.assignmentId,a.assignmentRevision,employer,b.employer_rev,a.roleKey,s.shiftStart,...args);
  const f={h,id,a,b,v,c};frames.set(index,f);return f;
 }
 const toStamp=f=>({epochId:epoch,worldVersion:f.h.worldVersion,id:f.id.id,cid:f.id.cid,generation:f.id.generation});
 const result={readHead,
  readIdentity:async index=>{const f=await load(index);return f&&{...f.id,...toStamp(f),ok:true,index,blocked:false}},
  readAssignment:async id=>{const f=await load(id.index);return f&&{...f.a,...toStamp(f),revision:f.a.assignmentRevision,employerRevision:f.b.employer_rev,confirmed:true,active:true}},
  readEmployer:async id=>{if(id!==employer)return null;const f=await load(names[0].actor_index);return f&&{...f.a,...toStamp(f),id:employer,revision:f.b.employer_rev,open:true,roles:roles.map(r=>'base:'+r)}},
  readPresence:async id=>{const f=await load(id.index);return f&&{...toStamp(f),source:'authoritative-scene',sceneRevision:f.h.sceneRevision,sampleWorldMs:f.h.worldMs,city:f.v.city,room:f.v.room,position:f.v.position}},
  readAttendance:async id=>{const f=await load(id.index),c=f?.c;return c&&{...toStamp(f),source:'employer-attendance',active:true,assignmentRevision:c.assignment_rev,employerRevision:c.employer_rev,employerId:c.employer_id,shiftStart:c.shift_start,checkedInAt:c.performed_at}}
 };
 return {readers:result,roleIndices:Object.fromEntries(roles.map(r=>[r,chosen[r].actor_index])),map:pilotSceneMap()};
 }catch{return null}
}
export function createMediaServiceOwner(db){
 async function desk(){const b=await createBoundServiceReaders(db,MEDIA_SCOPE,mediaEmployer,[0,1]);return b&&openMediaDesk({db,scope:MEDIA_SCOPE,...b,roleIndices:[b.roleIndices[0],b.roleIndices[1]]})}
 const motion=sectorSceneActions(db,11);
 return {
  async get(role){
   if(!['reader','reporter','editor'].includes(role))return fail();
   const d=await desk(),scene=await motion.get(role);
   if(d||scene)return {ok:true,formal:false,published:d?await d.latest():null,...(scene?{scene:scene.scene}:{})};
   // Before the newsroom has its first live duty rows, an authenticated reader
   // can legitimately see an *empty* bulletin in the initialized private realm.
   // Never manufacture an empty result over a real publication or on a foreign DB.
   if(role!=='reader')return fail();
   try{
    const cfg=await readMultiSceneConfig(db,MEDIA_SCOPE);if(cfg?.employerId!==mediaEmployer)return fail();
    const opened=await db.prepare(`SELECT 1 AS ready FROM pop_pilot_economy_head e WHERE e.pilot_id=? AND e.epoch=? AND e.revision>=1
     AND (SELECT count(*) FROM pop_pilot_economy_receipts r WHERE r.pilot_id=e.pilot_id AND r.epoch=e.epoch AND r.principal='server:'||e.pilot_id AND r.request_id IN (e.pilot_id||':hire:0',e.pilot_id||':hire:1'))=2
     AND (SELECT count(*) FROM sqlite_schema WHERE type='table' AND name IN ('pop_media_sheet','pop_media_tape'))=2
     AND NOT EXISTS(SELECT 1 FROM sqlite_schema WHERE type='table' AND (lower(name) GLOB 'pop_logistics_*' OR lower(name) GLOB 'pop_pilot_retail_*' OR lower(name) GLOB 'pop_pilot_clinic_*' OR lower(name) GLOB 'pop_pilot_cleaning_*' OR lower(name) GLOB 'pop_pilot_academic_*'))
     AND NOT EXISTS(SELECT 1 FROM pop_media_sheet WHERE epoch=e.epoch AND city=1 AND state='published')`).bind(MEDIA_SCOPE.pilotId,MEDIA_SCOPE.epoch).first();
    return opened?.ready===1?{ok:true,formal:false,published:null}:fail();
   }catch{return fail()}
  },
  async action(input,role){
   if(['start-commute','advance-commute','check-in','wait-for-shift','service-task'].includes(input?.action))return await motion.action(input,role)??fail();
   const d=await desk();if(!d)return fail();if(role==='reporter'&&input?.action==='listen')return d.source();if(role==='reporter'&&input?.action==='file')return d.file(input.category);if(role==='editor'&&input?.action==='review')return d.review();return fail()}
 };
}
