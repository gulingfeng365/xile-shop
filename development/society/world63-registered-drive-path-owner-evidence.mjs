// Read-only evidence preparation for the original registered presence owner.
// No HTTP route, database action, writer, signature, authorization, receipt
// issuance or alternate ledger. The actual owner must first authenticate the
// actor and verify existing game/vehicle permissions and map geometry. The
// hash below is a comparison fingerprint ONLY, as is visualReturnScope.
import {parkingMotionKey} from './world63-vehicle-parking.mjs';
const HEX=/^[a-f0-9]{64}$/;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const txt=s=>typeof s==='string'&&s.length>0;
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const validPose=p=>p&&nat(p.x)&&Number.isSafeInteger(p.y)&&finite(p.angle);
const samePose=(a,b)=>validPose(a)&&validPose(b)&&a.x===b.x&&a.y===b.y&&
 Math.abs(Math.atan2(Math.sin(a.angle-b.angle),Math.cos(a.angle-b.angle)))<=1e-9;
const clonePose=p=>Object.freeze({x:p.x,y:p.y,angle:p.angle});
function parseRaw(v){
 if(typeof v!=='string')return null;
 try{return JSON.parse(v)}catch{return null}
}
async function hash(value){
 if(!globalThis.crypto?.subtle||typeof TextEncoder!=='function')return null;
 const bytes=new TextEncoder().encode(JSON.stringify(value));
 const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
}
function epoch(raw){
 const p=parseRaw(raw);
 return p&&['national-initial-world.formal.v1','national-initial-world.formal.v2'].includes(p.id)&&
  nat(p.worldMs)&&p.worldMs>0?Object.freeze({id:p.id,worldMs:p.worldMs}):null;
}
const titleKey=c=>JSON.stringify([c.city,c.model,c.purchased,c.plate,c.rentedUntil??null]);
// Exact fields of the already-existing createRegisteredParkingRegionCAS()
// snapshotSelect. Do not replace this source with scene feeds or client body.
const originalFields=['cid','generation','caravan','deskEpoch','registeredAlias','seen','registeredPriorRoom',
 'registeredPriorX','registeredPriorY','registeredPriorVehicle','registeredPriorOutfit','registeredMotion'];
function readPairedRow(snapshot){
 if(!snapshot||!originalFields.every(k=>Object.hasOwn(snapshot,k)))return null;
 const row=Object.freeze(Object.fromEntries(originalFields.map(k=>[k,snapshot[k]])));
 const ep=epoch(row.deskEpoch),car=parseRaw(row.caravan),outfit=parseRaw(row.registeredPriorOutfit),motion=parseRaw(row.registeredMotion);
 if(!ep||!txt(row.cid)||!nat(row.generation)||row.generation<1||!txt(row.registeredAlias)||
   !nat(row.seen)||row.seen<1||row.registeredPriorRoom!=='street'||row.registeredPriorVehicle!==1||
   !nat(row.registeredPriorX)||!Number.isSafeInteger(row.registeredPriorY)||!car||!outfit||!motion||
   car.vehicleParking?.status!=='driving'||!nat(car.vehicleParking.revision)||car.vehicleParking.revision<1||
   !nat(car.vehicleParking.at)||!txt(car.plate)||!nat(car.model)||!nat(car.city)||!nat(car.purchased)||
   motion.key!==parkingMotionKey(car,{cid:row.cid,generation:row.generation})||motion.seen!==row.seen||
   !validPose(motion.pose)||!samePose(motion.pose,{x:row.registeredPriorX,y:row.registeredPriorY,angle:outfit.angle})||
   JSON.stringify(outfit.registeredMotion)!==JSON.stringify(motion)||!txt(outfit.style))return null;
 // Existing leave() may have retired seen=0, or a departure may still lack
 // registeredMotion. Neither is a current persisted driving head. Only the
 // original owner can establish a new lawful same-position anchor.
 return {row,ep,car,outfit,motion};
}
// verifyOriginalOwner must come from the original authenticated owner, not
// client inputs. It must verify actual eligible current ordinary title,
// permissions, same alive life, no other transit/rescue/custody, exact
// original geometry and actual model value. This layer deliberately does
// not fabricate those capabilities or derive a permission from a hash.
export async function prepareRegisteredDriveHeadEvidence(actor,snapshot,verifyOriginalOwner){
 if(!txt(actor)||typeof verifyOriginalOwner!=='function')return null;
 try{
  const paired=readPairedRow(snapshot);if(!paired)return null;
  const {row,ep,car,outfit,motion}=paired;
  // Byte-for-byte original H3 visual return domain, epoch, actor and generation.
  const scope=await hash(['xile-world63-visual-return:v1',ep.id,ep.worldMs,actor,row.generation]);
  if(!scope)return null;
  const expected=Object.freeze({actor,cid:row.cid,generation:row.generation,scope,
   titleKey:titleKey(car),motionKey:motion.key,revision:car.vehicleParking.revision,
   epochId:ep.id,epochWorldMs:ep.worldMs,seen:row.seen,pose:clonePose(motion.pose),style:outfit.style});
  const proof=await verifyOriginalOwner(expected,row);
  // This is a trusted original owner integration prerequisite, not an
  // externally accessible verification service. Structural matches alone do
  // not establish authority, and this function never returns an anchorRef.
  if(!proof||proof.source!=='original-registered-owner-read'||proof.verified!==true||
    !['actor','cid','generation','scope','titleKey','motionKey','revision','epochId','epochWorldMs','seen','style']
      .every(k=>proof[k]===expected[k])||!samePose(proof.pose,expected.pose)||
    !HEX.test(proof.geometryPin??'')||!finite(proof.topSpeed)||proof.topSpeed<=0)return null;
  // Use the raw paired CAS fields (including raw title and outfit JSON,
  // exact timestamp, role, epoch, coordinates and style) rather than a
  // canonicalized copy alone. This is evidence only — NOT a signed token.
  const geometryPin=proof.geometryPin,topSpeed=proof.topSpeed;
  const priorRowHash=await hash(['registered-drive-paired-head-evidence-v1',actor,scope,geometryPin,
   ...originalFields.map(k=>row[k])]);
  if(!priorRowHash)return null;
  const {actor:privateActor,style:privateStyle,...head}=expected;
  return Object.freeze({status:'head-evidence-only',head:Object.freeze({...head,priorRowHash,
   geometryPin,topSpeed}),readyForRelease:false,
   blockedBy:'original-owner-signed-anchor-and-atomic-replay-receipt-missing'});
 }catch{return null}
}
// Original #1490 / R1244 regionFence and regionWrites currently take one
// padded AABB from only the prior and next pose (+/-1536 game units). If an
// already reviewed recovery path turns outside that endpoint rectangle, it
// would miss traversed leases/frame invalidations. Build the conservative
// full-path rectangle in the same exact bind order, not a new geometry law.
// The owner still must use its actual transaction-wide original fence,
// current region frame/lease/epoch and actual collision authority.
export function prepareRegisteredDriveFullPathRegion(evidence,plan){
 const h=evidence?.head,p=plan?.head;
 if(evidence?.status!=='head-evidence-only'||evidence.readyForRelease!==false||
   plan?.status!=='prospective-review-only'||plan.readyForRelease!==false||!h||!p||
   !['priorRowHash','cid','generation','scope','titleKey','motionKey','revision','epochId','epochWorldMs','seen','geometryPin']
    .every(k=>h[k]===p[k])||h.topSpeed!==p.topSpeed||!samePose(h.pose,p.pose)||
   !Array.isArray(plan.steps)||plan.steps.length<1||plan.steps.length>64||
   !Array.isArray(plan.regionKeys)||!plan.regionKeys.length||plan.regionKeys.length>1024||
   !plan.regionKeys.every(txt)||new Set(plan.regionKeys).size!==plan.regionKeys.length)return null;
 let prior=h.pose,minX=prior.x,maxX=prior.x,minY=prior.y,maxY=prior.y;
 for(let i=0;i<plan.steps.length;i++){
  const s=plan.steps[i];
  if(s?.seq!==i+1||!samePose(s.from,prior)||!validPose(s.to)||
    !nat(s.durationMs)||s.durationMs<100||s.durationMs>5000)return null;
  prior=s.to;minX=Math.min(minX,prior.x);maxX=Math.max(maxX,prior.x);
  minY=Math.min(minY,prior.y);maxY=Math.max(maxY,prior.y);
 }
 if(!samePose(prior,plan.proposedPose))return null;
 const bounds=[minX-1536,maxX+1536,minY-1536,maxY+1536];
 if(!bounds.every(Number.isSafeInteger))return null;
 return Object.freeze({status:'region-evidence-only',
  epoch:Object.freeze({id:h.epochId,worldMs:h.epochWorldMs}),
  bounds:Object.freeze(bounds),regionKeys:Object.freeze([...plan.regionKeys].sort()),
  priorRowHash:h.priorRowHash,readyForRelease:false,
  commitRequires:Object.freeze(['original-paired-row-fence','original-current-epoch-fence',
   'original-lease-fence-over-full-bounds','original-regional-invalidation-over-full-bounds',
   'original-current-collision-authority','exact-idempotency-and-signed-commit-readback'])});
}
