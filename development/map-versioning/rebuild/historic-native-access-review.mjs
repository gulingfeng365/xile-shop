// Server-only read-only precondition for ORIGINAL historic doorway/room
// access. The signed geometry sidecar is not a property registry. No
// callback in this module performs a move, creates a lease or writes state.
import {expectRevision} from '../../../site/city2d-map-contract.js';
import {verifiedHistoricNativeSidecar} from '../../../site/city2d-historic-native-sidecar.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
export const historicNativeReviewAuthority=Symbol('internal original historic owner review');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const id=v=>typeof v==='string'&&v.length>0;
const denied=reason=>Object.freeze({ok:false,reason,preserveOriginalPose:true,authorizesWrite:false,writes:0});
const geometryRect=r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[2]>0&&r[3]>0;
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
const actorMatches=(a,scope)=>!!a&&a.uid===scope.uid&&a.cid===scope.cid&&a.generation===scope.generation&&
 a.scope===scope.scope&&positive(a.seq)&&point(a.point)&&positive(a.revision);
const actorStamp=a=>({scope:a.scope,uid:a.uid,cid:a.cid,generation:a.generation,seq:a.seq,point:a.point,
 scene:a.scene,door:a.door??null,floor:a.floor??null,room:a.room??null,revision:a.revision});
function rightMatches(r,scope,a,request,ref){
 return !!r&&r.scope===scope.scope&&r.uid===scope.uid&&r.cid===scope.cid&&r.generation===scope.generation&&
  r.door===request.door&&r.floor===request.floor&&r.room===request.room&&positive(r.revision)&&
  r.planSourceDigest===ref.originalSourceDigest&&
  (request.action==='enter'?r.status==='active'&&r.originalAuthorization===true:
   r.originalEntryVerified===true&&positive(r.entrySeq)&&r.entrySeq<=a.seq);
}
function planMatches(plan,request,ref){
 return !!plan&&plan.format==='historic-native-interior-v1'&&plan.door===request.door&&plan.floor===request.floor&&
  plan.room===request.room&&plan.originalSourceDigest===ref.originalSourceDigest&&positive(plan.frontage)&&positive(plan.depth)&&
  point(plan.entry)&&point(plan.exit)&&Array.isArray(plan.walls)&&plan.walls.every(geometryRect)&&
  Array.isArray(plan.fixtures)&&plan.fixtures.every(f=>geometryRect(f?.rect))&&
  floorClear(plan,plan,plan.entry)&&floorClear(plan,plan,plan.exit);
}
export async function reviewHistoricNativeAccess({index,scope,request,readPin,readActor,readOriginalRight,readOriginalPlan,readOriginalExitPath}={},authority){
 if(authority!==historicNativeReviewAuthority||!verifiedHistoricNativeSidecar(index))return denied('historic-owner-required');
 try{
  const pin=index.pin;expectRevision(readPin(),pin);
  if(!scope||!(/^[a-f0-9]{64}$/.test(scope.scope??''))||![scope.uid,scope.cid].every(id)||!positive(scope.generation)||
    !['enter','exit'].includes(request?.action)||!id(request.door)||!positive(request.floor)||!id(request.room))
   return denied('historic-owner-context-invalid');
  const row=index.read(request.door);
  if(!row||row.state!=='preserved-native')return denied('historic-geometry-not-available');
  if(request.floor!==1)return denied('original-level-transfer-proof-required');
  // A room key must be the exact historical key. The known archive contains
  // no actual plans or registered rights, so every current old room stops
  // here without querying a player's private records.
  const ref=row.originalPlans.find(p=>p.floor===request.floor&&p.room===request.room);
  if(!ref)return denied('original-indoor-plan-proof-missing');
  const actor=await readActor(scope,pin);
  if(!actorMatches(actor,scope))return denied('original-role-changed');
  if(request.action==='enter'&&(actor.scene!=='street'||!same(actor.point,row.point)))
   return denied('original-door-not-reached');
  if(request.action==='exit'&&(actor.scene!=='indoor'||actor.door!==row.id||
    actor.floor!==request.floor||actor.room!==request.room))return denied('original-saved-room-changed');
  const right=await readOriginalRight(scope,request,pin);
  if(!rightMatches(right,scope,actor,request,ref))return denied('original-right-unavailable');
  const raw=await readOriginalPlan(ref.path,pin);
  if(!(raw instanceof Uint8Array||raw instanceof ArrayBuffer)||raw.byteLength!==ref.bytes||
    await hash(raw)!==ref.digest)return denied('original-indoor-plan-digest-mismatch');
  const plan=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
  if(!planMatches(plan,request,ref))return denied('original-indoor-plan-unverified');
  if(request.action==='exit'){
   const path=await readOriginalExitPath(scope,request,actorStamp(actor),pin);
   if(!Array.isArray(path)||path.length<1||path.length>512||!path.every(point)||
     !same(path[0],actor.point)||!same(path.at(-1),plan.exit)||
     !path.every((p,i)=>!i||floorClear(plan,plan,path[i-1],p)))return denied('original-indoor-exit-not-reached');
   // Route proof alone is not arrival. The ordinary original owner must
   // record and verify the actor at the original exit before cross-scene CAS.
   if(!same(actor.point,plan.exit))return denied('complete-original-indoor-walk-first');
  }
  const actor2=await readActor(scope,pin),right2=await readOriginalRight(scope,request,pin);
  if(!actorMatches(actor2,scope)||!same(actorStamp(actor),actorStamp(actor2))||!same(right,right2))
   return denied('original-role-or-right-changed');
  expectRevision(readPin(),pin);
  // Private read-only evidence for the existing owner/CAS. No teleport,
  // no new title, no scene placement or permission expansion here.
  return Object.freeze({ok:true,status:'original-owner-may-review-transition',action:request.action,
    door:row.id,floor:request.floor,room:request.room,oldPoint:[...actor.point],
    originalThreshold:[...row.point],originalInteriorMarker:[...(request.action==='enter'?plan.entry:plan.exit)],
    expectedSeq:actor.seq,expectedRoleRevision:actor.revision,expectedRightRevision:right.revision,
    preserveOriginalPose:true,authorizesWrite:false,writes:0});
 }catch{return denied('historic-source-unavailable')}
}
