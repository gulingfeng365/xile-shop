// Exact R1263 source-only stage; not an activation or runtime entry.
import {createHash} from 'node:crypto';
const sha=s=>createHash('sha256').update(s).digest('hex');
export const originalFormalMotionRuntime='cc510c9380202d7c427d90457927dede2185c70f4dbc49d3180b508525c40c1b';
export const candidateFormalMotionRuntime='9f312d243fcf69104fd7305dd62249d4e3762021bf5f05b7d03f98490c966e77';
const edits=[
  [
    "import {createHistoricalNpcStaticReverifyOwner,npcStaticReverifyFlag} from './xlrt-npc-static-reverify-owner.mjs';",
    "import {createHistoricalNpcStaticReverifyOwner,npcStaticReverifyFlag} from './xlrt-npc-static-reverify-owner.mjs';\nimport {createOriginalFormalMotionReceiptObserver} from './formal-motion-accepted-source-observation.mjs';"
  ],
  [
    "const getHead=(db,q,kind,id)=>get(db,headSql,q.epochId,q.epochAt,kind,id);",
    "const getHead=(db,q,kind,id)=>get(db,headSql,q.epochId,q.epochAt,kind,id);\n// Dormant private receipt observation; never a watermark or clearance.\nconst sourceObservation=createOriginalFormalMotionReceiptObserver({authority:formalMotionEncounterAuthority,readHead:(db,q,uid)=>getHead(db,q,'player',uid),readReceipt:(db,q,uid,requestId)=>get(db,receiptSql,q.epochId,q.epochAt,'player',uid,requestId),verifyLive:livePlayer});"
  ],
  [
    " try{await run(db,insertMotion,...k,p.cid,p.generation,p.requestId,p.expectedSeq,p.operation,q.worldVersion,q.worldMs,q.nowMs,q.topologyHash,...p.from,...p.to,p.sourceReceipt,fingerprint)}\n catch{/* exact replay below proves or fails closed */}\n const saved=await get(db,receiptSql,...k,p.requestId);return saved?.payload_hash===fingerprint?{ok:true,replayed:false,head:response(await getHead(db,q,p.kind,p.id))}:no('motion-CAS-conflict');",
    " let inserted=false;try{const added=await run(db,insertMotion,...k,p.cid,p.generation,p.requestId,p.expectedSeq,p.operation,q.worldVersion,q.worldMs,q.nowMs,q.topologyHash,...p.from,...p.to,p.sourceReceipt,fingerprint);inserted=added?.success===true&&added.meta?.changes===1}\n catch{/* exact replay below proves or fails closed */}\n const saved=await get(db,receiptSql,...k,p.requestId);if(saved?.payload_hash!==fingerprint)return no('motion-CAS-conflict');\n const head=await getHead(db,q,p.kind,p.id),result={ok:true,replayed:false,head:response(head)};\n // Same original successful INSERT only. A replay/ambiguous insert or\n // superseded head does not become source evidence. Preserve public result.\n try{sourceObservation.capture(db,q,p,saved,head,result,fingerprint,inserted,formalMotionEncounterAuthority)}catch{}return result;"
  ],
  [
    "return {formalMotionEncounterAuthority,readOwnEncounterRecovery,readHistoricalGeneratedSceneStatus,initializeFormalPlayerMotion,stepFormalPlayerMotion,stepExplicitFormalDirection,initializeFormalNpcScene,greetFormalNpc,readFormalScenePosition,readNearbyFormalNpcPositions,readVerifiedFormalObserver};",
    "return {formalMotionEncounterAuthority,readOwnEncounterRecovery,readHistoricalGeneratedSceneStatus,initializeFormalPlayerMotion,stepFormalPlayerMotion,stepExplicitFormalDirection,initializeFormalNpcScene,greetFormalNpc,readFormalScenePosition,readNearbyFormalNpcPositions,readVerifiedFormalObserver,takeOriginalFormalMotionSourceObservation:sourceObservation.take,takePrivateFormalMotionSourceObservation:sourceObservation.takePrivateObservation};"
  ]
];
export function stageR1263FormalMotionReceiptObservation(raw){
 if(typeof raw!=='string'||sha(raw)!==originalFormalMotionRuntime)throw Error('exact actual R1263 runtime required');
 let source=raw;for(const[a,b]of edits){if(source.split(a).length!==2)throw Error('unique original owner anchor');source=source.replace(a,()=>b)}
 let inverse=source;for(const[a,b]of edits.slice().reverse()){if(inverse.split(b).length!==2)throw Error('unique inverse anchor');inverse=inverse.replace(b,()=>a)}
 if(inverse!==raw||sha(source)!==candidateFormalMotionRuntime)throw Error('exact candidate or inverse mismatch');
 return Object.freeze({source,sourceOnly:true,historicalOnly:true,currentVerified:false,mayConsumeAsCurrent:false,mayDeploy:false,coverageComplete:false,mayPublishWatermark:false,formalWrites:0});
}
