// Source-only compatibility result guard for the original authenticated map
// migration owner. Never executes or replaces that owner. A successful
// comparison is a necessary geometry/save-continuity review, not approval
// of an owner, position, access, signed map, or activation.
import {isDeepStrictEqual as same} from'node:util';
const id=x=>typeof x==='string'&&x.length>0&&x.length<=256&&x.trim()===x&&!/[\u0000-\u001f\u007f]/.test(x);
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const pin=x=>x&&x.world==='YD'&&x.major===1&&x.minor===0&&x.frame==='XL-KM-SE-1'&&x.unitsPerMetre===24&&id(x.revision)&&hex(x.manifestDigest);
const matches=(a,b)=>pin(a)&&pin(b)&&a.revision===b.revision&&a.manifestDigest===b.manifestDigest;
const flags=Object.freeze({sourceOnly:true,authorizesWrite:false,authorizesNewAccess:false,mayActivate:false,releaseMayProceed:false,mayRejectPositionSave:false,mayFreezeMovement:false,mayRelocate:false,keepOriginalSaveRecords:true,normalPositionSyncMustRemainNonBlocking:true,requiresAuthenticatedOriginalOwner:true,actualPrivateOwnerApproval:null});
const empty=()=>({coordinatesChanged:0,sceneChanged:0,outerAnchorChanged:0,otherStateChanged:0,sourceOrTargetRevisionUnverified:0,invalidPoseOrIdentity:0,allCoordinateAndStatePreserved:0});
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v);
const own=(x,k)=>Object.hasOwn(x,k);
const sameKeys=(a,b,keys)=>keys.every(k=>own(a,k)===own(b,k)&&same(a[k],b[k]));
const coord=(p)=>obj(p)&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<=Number.MAX_SAFE_INTEGER&&p.y<=Number.MAX_SAFE_INTEGER&&id(p.mode)&&id(p.scene);
const ignored=new Set(['version','mapRevision','mapManifestDigest','x','y','scene','mode','locationId','floor','kind','streetX','streetY']);
const other=p=>Object.fromEntries(Object.entries(p).filter(([k])=>!ignored.has(k)));
const unavailable=reason=>({...flags,reviewShapeVerified:false,coordinatePreservationObserved:false,coordinateReviewReady:false,deferCandidateGeometry:true,reason,counts:null});
export function reviewRevisionOwnerPositionContinuity({plan,sourcePin,targetPin}={}){
 if(!pin(sourcePin)||!pin(targetPin)||matches(sourcePin,targetPin)||sourcePin.revision===targetPin.revision)return unavailable('two-exact-revision-pins-required');
 if(!obj(plan)||plan.ok!==true||plan.writes!==0||plan.authorizesWrite!==false||!matches(plan.pin,targetPin)||plan.sourceRevision!==sourcePin.revision)return unavailable('original-owner-plan-unavailable');
 const rollback=plan.rollback;if(!obj(rollback)||rollback.kind!=='batch'||!matches(rollback.pin,targetPin)||!matches(rollback.sourcePin,sourcePin)||rollback.sourceRevision!==sourcePin.revision||rollback.original?.sourceRevision!==sourcePin.revision)return unavailable('original-owner-rollback-snapshot-unverified');
 const before=rollback.original.actors,after=plan.actors;
 if(!Array.isArray(before)||!Array.isArray(after)||before.length!==after.length||before.length>100000||new Set(before.map(x=>x?.id)).size!==before.length||new Set(after.map(x=>x?.id)).size!==after.length||!before.every(x=>id(x?.id))||!after.every(x=>id(x?.id)))return unavailable('owner-record-set-unverified');
 if(before.length===0)return {...flags,reviewShapeVerified:true,coordinatePreservationObserved:null,coordinateReviewReady:false,deferCandidateGeometry:true,reason:'empty-owner-supplied-set-not-complete',counts:{...empty(),recordsInspected:0,recordsRequiringOriginalOwnerResolution:0}};
 const by=new Map(after.map(r=>[r.id,r])),counts=empty();let affected=0;
 for(const r of before){const x=by.get(r.id);if(!x)return unavailable('owner-record-identity-set-changed');const a=r.pose,b=x.pose;let changed=false;
  if(!coord(a)||!coord(b)||a.mode!=='national-63'||b.mode!=='national-63'||![1,2].includes(a.version)||b.version!==2||!['street','auto','drive','indoor'].includes(a.scene)||!['street','auto','drive','indoor'].includes(b.scene)){counts.invalidPoseOrIdentity++;changed=true;}
  else {
   if(a.mapRevision!==sourcePin.revision||a.mapManifestDigest!==sourcePin.manifestDigest||b.mapRevision!==targetPin.revision||b.mapManifestDigest!==targetPin.manifestDigest){counts.sourceOrTargetRevisionUnverified++;changed=true;}
   if(!sameKeys(a,b,['x','y'])){counts.coordinatesChanged++;changed=true;}
   if(!sameKeys(a,b,['scene','mode','locationId','floor','kind'])){counts.sceneChanged++;changed=true;}
   if(!sameKeys(a,b,['streetX','streetY'])){counts.outerAnchorChanged++;changed=true;}
   if(!same(other(a),other(b))){counts.otherStateChanged++;changed=true;}
  }
  if(changed)affected++;else counts.allCoordinateAndStatePreserved++;
 }
 // Do NOT reveal private actor keys or original/proposed coordinates. No
 // approval is inferred even if every source pose passes this comparison.
 return {...flags,reviewShapeVerified:true,coordinatePreservationObserved:affected===0,coordinateReviewReady:affected===0,reason:affected===0?'proposal-preserves-exact-coordinate-scene-anchor-state':'revision-proposal-would-change-held-position-or-state',deferCandidateGeometry:affected!==0,counts:{...counts,recordsInspected:before.length,recordsRequiringOriginalOwnerResolution:affected}};
}
