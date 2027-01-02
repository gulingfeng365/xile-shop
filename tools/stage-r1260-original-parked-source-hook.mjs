import{createHash}from'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const prerequisite='261d36ada00c59efc681f94bce77a1add8617e978da733de5b67ffae9ee5c8c2',candidate='784aec82c982383c4466ebb6d7fe22ca5043568c66093c3f8095c5aa6d094ce6';
export const edit=Object.freeze({
  "name": "worker.js",
  "before": "const _xlCareerPresenceV1=(function createCareerPresenceEvidence(digest){",
  "after": "// Dormant source-only original parked positive source. No current caller,\n// no watermark write, no public route. Select one real signed native cell\n// derived from the current original private path; never from request IDs.\nconst _xlOriginalParkedSourceTokens=new WeakMap();\nasync function _xlReadOriginalRegisteredParkedCellForStage(env,uid,staticToken,cellIndex){\n try{\n  if(!Number.isSafeInteger(cellIndex)||cellIndex<0||cellIndex>8)return null;\n  const owner=await _xlPrepareRegisteredDriveRecoveryRead(),R=await import('./regional-registered-parked-source-review-r1260.mjs');\n  const selector=R.createOriginalSignedParkedCellSelector({readPrivateStage:owner.readPrivateStage}),tokens=await selector.select(env,uid,staticToken);\n  if(!tokens||cellIndex>=tokens.length)return null;\n  const source=R.createOriginalRegisteredParkedSourceReview({readProcessedClock:async e=>(await XileFormalWorldCatchup()).inspect(e),\n   readSignedMap:__xlWaterMap.readRegisteredDriveRecoveryMap,readParking:_xilePrepareParking,readOriginalSignedCells:selector.read});\n  const result=await source.read(env,uid,tokens[cellIndex]),privateProof=source.takePrivateSource(result);\n  const opaque=Object.freeze({...result,source:'original-registered-parked-cell-comparison-v1'});\n  if(privateProof)_xlOriginalParkedSourceTokens.set(opaque,{db:env.XILE_DB,uid,proof:privateProof});\n  return opaque;\n }catch{return null}\n}\nfunction _xlTakeOriginalRegisteredParkedSource(env,uid,token){\n const p=_xlOriginalParkedSourceTokens.get(token);_xlOriginalParkedSourceTokens.delete(token);\n return p&&p.db===env.XILE_DB&&p.uid===uid?p.proof:null;\n}\nconst _xlCareerPresenceV1=(function createCareerPresenceEvidence(digest){"
});
export function stageR1260OriginalParkedSourceHook(worker){
 if(typeof worker!=='string'||sha(worker)!==prerequisite||worker.split(edit.before).length!==2)throw Error('wrong actual #2647 private stage source');
 const start=worker.indexOf(edit.before),out=worker.replace(edit.before,()=>edit.after);
 if(sha(out)!==candidate||out.replace(edit.after,()=>edit.before)!==worker)throw Error('candidate or inverse');
 return Object.freeze({sourceOnly:true,readyForRelease:false,committable:false,complete:false,actualCallerMounted:false,prerequisite,candidate,
  span:Object.freeze([start,start+edit.before.length]),edit,exactInverse:true});
}
