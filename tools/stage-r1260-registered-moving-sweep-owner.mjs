import{createHash}from'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const prerequisite='261d36ada00c59efc681f94bce77a1add8617e978da733de5b67ffae9ee5c8c2',candidate='db1ad263ffb36a3e11d149f6c6a0ce6efa1c9bea564c8e7313496ccb1cd1edd7';
export const edits=Object.freeze([
  {
    "name": "worker.js",
    "before": " async function write(db,actor,c,next,detail,alias,receiptFrameSeq=null,receiptClock=null){",
    "after": " async function write(db,actor,c,next,detail,alias,receiptFrameSeq=null,receiptClock=null,acceptedSweepToken=null){"
  },
  {
    "name": "worker.js",
    "before": "if(receiptFrameSeq!==null&&receiptClock!==null){const R=await import('./regional-registered-short-prefix-readiness-r1260.mjs'),m=R.attachOriginalRegisteredMotionPhase(detail.registeredMotion,next.seen,receiptClock);if(m)detail={...detail,registeredMotion:m}}",
    "after": "if(receiptClock!==null)try{const R=await import('./regional-registered-short-prefix-readiness-r1260.mjs'),m=R.attachOriginalRegisteredMotionPhase(detail.registeredMotion,next.seen,receiptClock);if(m)detail={...detail,registeredMotion:m}}catch{}\n  let sweep=null;try{if(acceptedSweepToken!==null)sweep=_xlRegisteredMovingSweepOwner?.take(db,actor,c,next,detail,acceptedSweepToken)??null}catch{}\n  const plainDetail=JSON.stringify(detail);\n  // Optional original evidence only; a false original signed/person/alias\n  // fence keeps the unchanged native detail and never refuses position.\n  const outfit=sweep?db.prepare(\"INSERT INTO society_outfits VALUES(?,CASE WHEN \"+sweep.fence.sql+\" THEN json_set(?, '$.registeredMotion.acceptedSweep',json(?)) ELSE ? END) ON CONFLICT(actor) DO UPDATE SET detail=excluded.detail WHERE detail<>excluded.detail\").bind(actor,...sweep.fence.bind,plainDetail,JSON.stringify(sweep.sweep),plainDetail):db.prepare('INSERT INTO society_outfits VALUES(?,?) ON CONFLICT(actor) DO UPDATE SET detail=excluded.detail WHERE detail<>excluded.detail').bind(actor,plainDetail);"
  },
  {
    "name": "worker.js",
    "before": "db.prepare('INSERT INTO society_outfits VALUES(?,?) ON CONFLICT(actor) DO UPDATE SET detail=excluded.detail WHERE detail<>excluded.detail').bind(actor,JSON.stringify(detail)),",
    "after": "outfit,"
  },
  {
    "name": "worker.js",
    "before": "// Unmounted future original authenticated cc server r/careerClock capture.",
    "after": "// Dormant original private moving-source preparation; future caller only\n// inside authenticated cc with original r/careerClock and actual accepted Fo.\nlet _xlRegisteredMovingSweepOwner;\nasync function _xlPrepareOriginalRegisteredMovingSweep(env,uid,c,next,detail,careerClock,worldMs){\n try{\n  if(!_xlRegisteredMovingSweepOwner){const R=await import('./regional-registered-moving-sweep-r1260.mjs');\n   _xlRegisteredMovingSweepOwner=R.createOriginalAcceptedMovingSweepPreparation({readOwnRow:_xlRegisteredParkingCAS.readRecoveryOwnRow,\n    readMapOwner:__xlMapPark.readRegisteredDriveRecoveryContext,readSignedMap:__xlWaterMap.readRegisteredDriveRecoveryMap,readParking:_xilePrepareParking,blockedLegal:E4})}\n  return _xlRegisteredMovingSweepOwner.prepare(env,uid,c,next,detail,careerClock,worldMs)\n }catch{return null}\n}\nconst _xlOriginalMovingReviewTokens=new WeakMap();\nasync function _xlReadOriginalRegisteredMovingSourceForStage(env,uid,staticToken){\n try{\n  const O=await _xlPrepareRegisteredDriveRecoveryRead(),R=await import('./regional-registered-moving-sweep-r1260.mjs');\n  const owner=R.createOriginalRegisteredMovingSourceReview({readPrivateStage:O.readPrivateStage,\n   readProcessedClock:async e=>(await XileFormalWorldCatchup()).inspect(e),readMapOwner:__xlMapPark.readRegisteredDriveRecoveryContext,\n   readSignedMap:__xlWaterMap.readRegisteredDriveRecoveryMap,readParking:_xilePrepareParking});\n  const r=await owner.read(env,uid,staticToken),proof=owner.take(r);\n  const token=Object.freeze({...r,source:'original-private-registered-moving-comparison-v1'});\n  if(proof)_xlOriginalMovingReviewTokens.set(token,{db:env.XILE_DB,uid,proof});return token;\n }catch{return null}\n}\nfunction _xlTakeOriginalMovingReview(env,uid,token){const p=_xlOriginalMovingReviewTokens.get(token);_xlOriginalMovingReviewTokens.delete(token);return p&&p.db===env.XILE_DB&&p.uid===uid?p.proof:null}\n// Unmounted future original authenticated cc server r/careerClock capture."
  }
].map(Object.freeze));
export function stageR1260RegisteredMovingSweepOwner(worker){
 if(typeof worker!=='string'||sha(worker)!==prerequisite)throw Error('wrong exact #2647 prerequisite');
 let out=worker;const spans=[];
 for(const e of edits){if(out.split(e.before).length!==2)throw Error('source anchor');out=out.replace(e.before,()=>e.after);const start=worker.indexOf(e.before);spans.push({start,end:start+e.before.length,beforeSha:sha(e.before),afterSha:sha(e.after)})}
 if(sha(out)!==candidate)throw Error('candidate');
 let reverse=out;for(const e of [...edits].reverse()){if(reverse.split(e.after).length!==2)throw Error('inverse anchor');reverse=reverse.replace(e.after,()=>e.before)}
 if(reverse!==worker)throw Error('inverse');
 return Object.freeze({sourceOnly:true,readyForRelease:false,complete:false,committable:false,actualCallerMounted:false,prerequisite,candidate,spans:Object.freeze(spans),exactInverse:true});
}
