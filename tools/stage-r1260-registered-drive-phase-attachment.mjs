import{createHash}from'node:crypto';
export const prerequisite=Object.freeze({'worker.js':'d04cd303cf21fb2af9c80c2494b019ae119ab69e0187fec7960afc2878533972','world63-registered-drive-recovery-owner-r1260.mjs':'8d238fd8dce073544429c48551ecda73bb3413c97514a97e644a8c0a1c3c7c26'});
export const candidate=Object.freeze({'worker.js':'261d36ada00c59efc681f94bce77a1add8617e978da733de5b67ffae9ee5c8c2','world63-registered-drive-recovery-owner-r1260.mjs':'8fd89a5c2d71564554446016f215159179d5231c6085760b70f9862f0f195865'});
const sha=s=>createHash('sha256').update(s).digest('hex');
export const edits=Object.freeze([
  {
    "name": "worker.js",
    "before": " async function write(db,actor,c,next,detail,alias,receiptFrameSeq=null){",
    "after": " async function write(db,actor,c,next,detail,alias,receiptFrameSeq=null,receiptClock=null){\n  // Dormant optional source preparation. Current original caller supplies neither.\n  if(receiptFrameSeq!==null&&receiptClock!==null){const R=await import('./regional-registered-short-prefix-readiness-r1260.mjs'),m=R.attachOriginalRegisteredMotionPhase(detail.registeredMotion,next.seen,receiptClock);if(m)detail={...detail,registeredMotion:m}}\n"
  },
  {
    "name": "worker.js",
    "before": "let _xlRegisteredDriveRecoveryPreparation;\nasync function _xlPrepareRegisteredDriveRecoveryRead(){",
    "after": "let _xlRegisteredDriveRecoveryPreparation,_xlRegisteredRequestPhaseCapture,_xlRegisteredPrefixRegionReadiness;\nasync function _xlPrepareRegisteredDriveRecoveryRead(){"
  },
  {
    "name": "worker.js",
    "before": "const [M,P]=await Promise.all([import('./world63-registered-drive-recovery-owner-r1260.mjs'),import('./world63-registered-drive-path-recovery-plan.mjs')]);",
    "after": "const [M,P,R]=await Promise.all([import('./world63-registered-drive-recovery-owner-r1260.mjs'),import('./world63-registered-drive-path-recovery-plan.mjs'),import('./regional-registered-short-prefix-readiness-r1260.mjs')]);\n _xlRegisteredRequestPhaseCapture??=R.createOriginalRegisteredRequestPhaseCapture();"
  },
  {
    "name": "worker.js",
    "before": "takeOriginalAcceptedWrite:_xlRegisteredParkingCAS.takeOriginalAcceptedWrite\n });",
    "after": "takeOriginalAcceptedWrite:_xlRegisteredParkingCAS.takeOriginalAcceptedWrite,\n  takeOriginalRequestPhase:_xlRegisteredRequestPhaseCapture.take\n });"
  },
  {
    "name": "worker.js",
    "before": "async function _xlStageRegisteredDriveRecoveryPath(env,uid,request,protocol='v1'){\n const owner=await _xlPrepareRegisteredDriveRecoveryRead(),token=protocol==='short-raw-v2'?await owner.prepareShortRawPrefix(env,uid,request):await owner.prepareStaticPath(env,uid,request,protocol);",
    "after": "// Unmounted future original authenticated cc server r/careerClock capture.\nasync function _xlCaptureOriginalRegisteredRequestPhase(env,uid,serverSeen,careerClock){\n await _xlPrepareRegisteredDriveRecoveryRead();return _xlRegisteredRequestPhaseCapture.capture(env.XILE_DB,uid,serverSeen,careerClock)\n}\nasync function _xlStageRegisteredDriveRecoveryPath(env,uid,request,protocol='v1',originalRequestPhaseToken=null){\n const owner=await _xlPrepareRegisteredDriveRecoveryRead(),token=protocol==='short-raw-v2'?await owner.prepareShortRawPrefix(env,uid,request,originalRequestPhaseToken):await owner.prepareStaticPath(env,uid,request,protocol);"
  },
  {
    "name": "worker.js",
    "before": "return fence?Object.freeze({...token,originalCASPrepared:true,missing:fence.missing}):null\n}",
    "after": "if(!fence)return null;\n let regionReadiness=null;\n if(protocol==='short-raw-v2'&&stage.originalRequestPhase){const R=await import('./regional-registered-short-prefix-readiness-r1260.mjs');\n  _xlRegisteredPrefixRegionReadiness??=R.createRegisteredPrefixRegionReadiness({readPrivateStage:owner.readPrivateStage,\n   readProcessedClock:async e=>(await XileFormalWorldCatchup()).inspect(e),\n   readOriginalCurrentPhase:async(e,a,z)=>z.env===e&&z.uid===a?z.originalRequestPhase:null});\n  regionReadiness=await _xlRegisteredPrefixRegionReadiness.read(env,uid,token)}\n return Object.freeze({...token,originalCASPrepared:true,missing:fence.missing,...(regionReadiness?{regionReadiness}:{})})\n}"
  },
  {
    "name": "world63-registered-drive-recovery-owner-r1260.mjs",
    "before": "blockedLegal,validateEnvelope,validateRawEnvelope,takeOriginalAcceptedWrite}={})",
    "after": "blockedLegal,validateEnvelope,validateRawEnvelope,takeOriginalAcceptedWrite,takeOriginalRequestPhase}={})"
  },
  {
    "name": "world63-registered-drive-recovery-owner-r1260.mjs",
    "before": "async function prepareShortRawPrefix(env,uid,request){\n  const s=await readHead(env,uid);if(!s||typeof validateRawEnvelope!=='function')return null;\n  const now=Date.now();if(now-s.head.seen>5000)return null;",
    "after": "async function prepareShortRawPrefix(env,uid,request,originalRequestPhaseToken=null){\n  const originalRequestPhase=originalRequestPhaseToken===null?null:takeOriginalRequestPhase?.(env?.XILE_DB,uid,originalRequestPhaseToken);\n  if(originalRequestPhaseToken!==null&&!originalRequestPhase)return null;\n  const s=await readHead(env,uid);if(!s||typeof validateRawEnvelope!=='function')return null;\n  const now=originalRequestPhase?.seen??Date.now();if(now-s.head.seen>5000||Date.now()<now||originalRequestPhase&&Date.now()-now>2000)return null;"
  },
  {
    "name": "world63-registered-drive-recovery-owner-r1260.mjs",
    "before": "staged.set(token,{uid,env,s:next,envelope,segments,map});return token;",
    "after": "staged.set(token,{uid,env,s:next,envelope,segments,map,originalRequestPhase});return token;"
  }
].map(Object.freeze));
export function stageR1260RegisteredRegionPhase(modules){
 const spans=[];
 for(const[name,pin]of Object.entries(prerequisite)){
  const raw=modules[name];if(typeof raw!=='string'||sha(raw)!==pin)throw Error('wrong exact #2641 prerequisite '+name);
  const list=edits.filter(e=>e.name===name);let out=raw;
  for(const e of list){if(out.split(e.before).length!==2)throw Error('original anchor');out=out.replace(e.before,()=>e.after);const start=raw.indexOf(e.before);spans.push({name,start,end:start+e.before.length,beforeSha:sha(e.before),afterSha:sha(e.after)})}
  if(sha(out)!==candidate[name])throw Error('candidate');
  let reverse=out;for(const e of [...list].reverse()){if(reverse.split(e.after).length!==2)throw Error('reverse');reverse=reverse.replace(e.after,()=>e.before)}if(reverse!==raw)throw Error('inverse');
 }
 return Object.freeze({sourceOnly:true,readyForRelease:false,committable:false,actualRouteMounted:false,dynamicCoverageVerified:false,prerequisite,candidate,spans:Object.freeze(spans),exactInverse:true});
}
