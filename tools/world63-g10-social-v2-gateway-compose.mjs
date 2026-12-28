// Source-only exact #1160 adapter; no Worker entry, binding, permission or DB
// operation. Old gateway must be the exact reviewed PR blob; changes only
// extend the existing trusted isolation owner to explicitly fenced v2,
// strengthening read/precommit checks and keeping unapproved scope closed.
import {createHash} from 'node:crypto';
export const originalGatewaySHA256='44ab7c443328ca76487e43bd193d6c153b75a2bef86eec3e80ec94ec0b6fa8dc';
const anchors=[
  [
    "import {pedestrianRoadPlace} from '../../site/city2d-streets.js';",
    "import {pedestrianRoadPlace} from '../../site/city2d-streets.js';\nimport {checkStaticMotionFence} from './world63-static-motion-release-adapter.mjs';"
  ],
  [
    "const scopeKeys=['epochId','epochAt','worldVersion','processedMs','topologyHash'];",
    "const scopeKeys=['source','epochId','epochAt','worldVersion','processedMs','topologyHash'];\nconst staticKeys=['phase','epochId','epochAt','topologyHash','staticMapRevision','revision','releaseProof'];\nconst validActiveFence=x=>plain(x)&&Object.keys(x).length===staticKeys.length&&staticKeys.every(k=>Object.hasOwn(x,k))&&x.phase==='active'&&textKey(x.epochId)&&n(x.epochAt)&&x.epochAt>0&&digest(x.topologyHash)&&digest(x.staticMapRevision)&&n(x.revision)&&x.revision>0&&digest(x.releaseProof);\nconst sameStatic=(x,y)=>x===undefined||y===undefined?x===undefined&&y===undefined:validActiveFence(x)&&validActiveFence(y)&&same(x,y,staticKeys);\nconst staticTuple=x=>x===undefined?[]:staticKeys.map(k=>x[k]);\nconst approvedStatic=s=>s.staticMotionFence===undefined||validActiveFence(s.staticMotionFence)&&s.staticMotionFence.epochId===s.epochId&&s.staticMotionFence.epochAt===s.epochAt&&s.staticMotionFence.topologyHash===s.topologyHash;\nconst currentStatic=(q,s)=>q?.source==='formal-motion-context-v1'?q.staticMotionFence===undefined&&s.staticMotionFence===undefined&&q.staticMapRevision===undefined:q?.source==='formal-motion-context-v2'&&validActiveFence(s.staticMotionFence)&&sameStatic(q.staticMotionFence,s.staticMotionFence)&&q.staticMapRevision===s.staticMotionFence.staticMapRevision&&q.topologyHash===s.staticMotionFence.topologyHash;"
  ],
  [
    "s.members[0].uid!==s.members[1].uid&&s.members[0].cid!==s.members[1].cid;",
    "s.members[0].uid!==s.members[1].uid&&s.members[0].cid!==s.members[1].cid&&approvedStatic(s);"
  ],
  [
    "return q?.source==='formal-motion-context-v1'&&q.uid===p.uid",
    "return currentStatic(q,s)&&q.uid===p.uid"
  ],
  [
    "n(obs.receiptRevision)&&textKey(obs.receiptId);",
    "n(obs.receiptRevision)&&textKey(obs.receiptId)&&sameStatic(q.staticMotionFence,obs.staticMotionFence);"
  ],
  [
    "const readKeys=['epochId','epochAt','worldVersion','processedMs','topologyHash'];",
    "const readKeys=scopeKeys;\nconst sameIsolation=(a,b)=>a.store===b.store&&same(a,b,['approvalId','isolatedDatabaseIdentity','formalDatabaseIdentity','epochId','epochAt','topologyHash'])&&sameStatic(a.staticMotionFence,b.staticMotionFence)&&JSON.stringify(a.members.map(x=>memberKeys.map(k=>x[k])).sort((x,y)=>x[0].localeCompare(y[0])))===JSON.stringify(b.members.map(x=>memberKeys.map(k=>x[k])).sort((x,y)=>x[0].localeCompare(y[0])));\n// One bounded authoritative reread for the same two roles and motion heads.\n// Only established positive observations need a second exact head/receipt\n// match. Missing observations remain missing, never become consent evidence.\nconst bothParticipantsSql=`SELECT p.entity_id uid,p.revision,p.body,h.cid,h.generation,h.seq,h.x,h.y,h.real_ms,h.topology_hash,h.last_request,\n CASE WHEN r.request_id=h.last_request AND r.cid=h.cid AND r.generation=h.generation AND r.expected_seq+1=h.seq AND r.x=h.x AND r.y=h.y AND r.real_ms=h.real_ms AND r.world_ms=h.world_ms AND r.world_version=h.world_version AND r.topology_hash=h.topology_hash THEN 1 ELSE 0 END receiptMatched\n FROM society_entities p LEFT JOIN world63_formal_motion_heads h ON h.epoch_id=? AND h.epoch_at=? AND h.subject_kind='player' AND h.subject_key=p.entity_id\n LEFT JOIN world63_formal_motion_receipts r ON (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id)=(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.last_request)\n CROSS JOIN society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) epoch\n WHERE p.kind='people' AND p.entity_id IN (?,?) AND w.singleton=1 AND w.version=? AND json_extract(w.body,'$.format')=2 AND json_extract(w.body,'$.now')=? AND epoch.request_id=? AND epoch.world_ms=?`;\nasync function finalParticipantsMatch(env,a,b,q,now){\n const v=await env.XILE_DB.prepare(bothParticipantsSql).bind(q.epochId,q.epochAt,a.subject.actorKey,b.subject.actorKey,q.worldVersion,q.processedMs,q.epochId,q.epochAt).all(),rows=v?.results;\n if(!Array.isArray(rows)||rows.length!==2)return null;\n let validUntilRealMs=Number.MAX_SAFE_INTEGER;\n for(const x of [a,b]){const row=rows.find(p=>p.uid===x.subject.actorKey),o=x.obs,i=x.subject;\n  if(!row||row.revision!==x.revision||await g10IsolatedHash(row.body)!==x.recordHash)return null;\n  if(o&&(row.receiptMatched!==1||row.cid!==i.cid||row.generation!==i.generation||row.seq!==o.receiptRevision||row.last_request!==o.receiptId||row.x!==o.position[0]||row.y!==o.position[1]||row.topology_hash!==q.topologyHash||!n(row.real_ms)||row.real_ms>now||now-row.real_ms>2000))return null;\n  if(o)validUntilRealMs=Math.min(validUntilRealMs,row.real_ms+2000);\n }\n return {validUntilRealMs};\n}"
  ],
  [
    "||!same(q,q2,scopeKeys))return null;",
    "||!same(q,q2,scopeKeys)||!sameStatic(q.staticMotionFence,q2.staticMotionFence))return null;"
  ],
  [
    "const slot=await g10IsolatedHash([rollout,s.approvalId,s.isolatedDatabaseIdentity,s.formalDatabaseIdentity,s.epochId,s.epochAt,s.topologyHash,ordered]);",
    "const slot=await g10IsolatedHash([rollout,s.approvalId,s.isolatedDatabaseIdentity,s.formalDatabaseIdentity,s.epochId,s.epochAt,s.topologyHash,ordered,...staticTuple(s.staticMotionFence)]);"
  ],
  [
    "const snapshot=await g10IsolatedHash([slot,...readKeys.map(k=>q[k]),me.uid",
    "const snapshot=await g10IsolatedHash([slot,...readKeys.map(k=>q[k]),...staticTuple(q.staticMotionFence),me.uid"
  ],
  [
    "const head=await store.read();\n  const clock={verified:true,epochId:q.epochId,epochAt:q.epochAt,worldMs:q.processedMs,realMs,paused:false};",
    "const head=await store.read();\n  if(deferToCommit){const clock={verified:true,epochId:q.epochId,epochAt:q.epochAt,worldMs:q.processedMs,realMs,paused:false};return {actor:a.subject,peer:b.subject,clock,close,slot,actorKey,snapshot,store,head,scopeProof:s,actorContext:q,peerContext:q2,actorEvidence:a,peerEvidence:b};}\n  // One isolated store cannot atomically lock a separate formal D1. Recheck\n  // original infrastructure approval, both formal identities/current scene\n  // and the existing SQL fence after the isolated read; deny rather than\n  // carry prior consent over a changed active revision or role.\n  const lastScope=await verifyIsolation(env),[lastA,lastB]=await Promise.all([readMotionContext(env,me.uid),readMotionContext(env,peer.uid)]),lastAt=now();\n  if(!n(lastAt)||!allowedScope(lastScope,env,lastAt)||!sameIsolation(s,lastScope)||!contextOK(lastA,me,s,lastAt)||!contextOK(lastB,peer,s,lastAt)||\n     !same(q,lastA,scopeKeys)||!same(q2,lastB,scopeKeys)||!sameStatic(q.staticMotionFence,lastA.staticMotionFence)||!sameStatic(q2.staticMotionFence,lastB.staticMotionFence)||\n     lastA.worldMs<q.worldMs||lastB.worldMs<q2.worldMs)return null;\n  const [proofMatch,fenceA,fenceB]=await Promise.all([finalParticipantsMatch(env,a,b,lastA,now()),checkStaticMotionFence(env.XILE_DB,lastA),checkStaticMotionFence(env.XILE_DB,lastB)]);if(!proofMatch||!fenceA||!fenceB)return null;\n  if(await authorize(request,env)!==uid)return {denied:true};\n  const finalAt=now();if(!n(finalAt)||finalAt>proofMatch.validUntilRealMs||!allowedScope(lastScope,env,finalAt)||!contextOK(lastA,me,s,finalAt)||!contextOK(lastB,peer,s,finalAt))return null;\n  const clock={verified:true,epochId:q.epochId,epochAt:q.epochAt,worldMs:q.processedMs,realMs:finalAt,paused:false};"
  ],
  [
    "// Return only the existing sanitized planner projection, plus coarse local\n   // availability. The caller cannot read other actors, rows, or receipts.\n   const publicView=safeView(result.view);",
    "// The action may be an idempotent no-write recovery; do not return its\n   // private projection to a session or static frame which changed while\n   // waiting for the isolated receipt. No retry and no new official action.\n   const current=await confirmResponseScope(request,env,loaded);\n   if(current?.denied)return fail('not-authorized',403);\n   if(!current)return fail(result.changed===true?'write-outcome-unconfirmed':'scope-changed',result.changed===true?503:409);\n   // Return only the existing sanitized planner projection, plus coarse local\n   // availability. The caller cannot read other actors, rows, or receipts.\n   const publicView=safeView(result.view);"
  ],
  [
    "return {actor:a.subject,peer:b.subject,clock,close,slot,actorKey,snapshot,store,head};\n }\n return async function fetch(request,env){",
    "return {actor:a.subject,peer:b.subject,clock,close,slot,actorKey,snapshot,store,head,scopeProof:s,actorContext:lastA,peerContext:lastB,actorEvidence:a,peerEvidence:b};\n }\n // Commit-only authoritative re-read, not another full scene/render lookup.\n // The approved physical scope, both current role records, exact existing\n // motion receipts, active static chain, isolated receipt head, and last\n // session confirmation must all still match before the isolated CAS.\n async function confirmBeforeCommit(request,env,loaded){\n  const uid=await authorize(request,env);if(uid!==loaded.actor.actorKey)return null;\n  const s=await verifyIsolation(env),at=now();if(!n(at)||!allowedScope(s,env,at)||!sameIsolation(loaded.scopeProof,s))return null;\n  const me=s.members.find(p=>p.uid===uid),peer=s.members.find(p=>p.uid!==uid);if(!me||!peer)return null;\n  const head=await loaded.store.read();if(!samePrior(priorState(head),priorState(loaded.head)))return null;\n  const finalScope=await verifyIsolation(env);if(!allowedScope(finalScope,env,now())||!sameIsolation(s,finalScope))return null;\n  const [q,q2]=await Promise.all([readMotionContext(env,me.uid),readMotionContext(env,peer.uid)]),readAt=now();\n  if(!contextOK(q,me,s,readAt)||!contextOK(q2,peer,s,readAt)||!same(q,loaded.actorContext,scopeKeys)||!same(q2,loaded.peerContext,scopeKeys)||\n    !sameStatic(q.staticMotionFence,loaded.actorContext.staticMotionFence)||!sameStatic(q2.staticMotionFence,loaded.peerContext.staticMotionFence)||\n    q.worldMs<loaded.actorContext.worldMs||q2.worldMs<loaded.peerContext.worldMs)return null;\n  const [match,fenceA,fenceB]=await Promise.all([finalParticipantsMatch(env,loaded.actorEvidence,loaded.peerEvidence,q,readAt),checkStaticMotionFence(env.XILE_DB,q),checkStaticMotionFence(env.XILE_DB,q2)]);\n  if(!match||!fenceA||!fenceB||await authorize(request,env)!==uid)return null;\n  const finalAt=now();if(finalAt>match.validUntilRealMs||!allowedScope(finalScope,env,finalAt)||!contextOK(q,me,s,finalAt)||!contextOK(q2,peer,s,finalAt))return null;\n  return {store:loaded.store,actorKey:loaded.actorKey,slot:loaded.slot,snapshot:loaded.snapshot,head,close:loaded.close,clock:{...loaded.clock,realMs:finalAt}};\n }\n // The persisted isolated receipt may have succeeded while its original\n // walking sample aged out. Do not imply failure or retry a completed\n // command for that harmless reason. Recheck the same private recipient,\n // exact approved physical scope and formal scene frame. Report nearby\n // only from fresh actual evidence, without requiring the previous receipt\n // sequence to remain current after the already-committed action.\n async function confirmResponseScope(request,env,loaded){\n  const uid=await authorize(request,env);if(uid!==loaded.actor.actorKey)return {denied:true};\n  const s=await verifyIsolation(env),at=now();if(!n(at)||!allowedScope(s,env,at)||!sameIsolation(loaded.scopeProof,s))return null;\n  const me=s.members.find(p=>p.uid===uid),peer=s.members.find(p=>p.uid!==uid);\n  if(!me||!peer)return null;\n  const latest=await verifyIsolation(env);if(!allowedScope(latest,env,now())||!sameIsolation(s,latest))return null;\n  const [q,q2]=await Promise.all([readMotionContext(env,me.uid),readMotionContext(env,peer.uid)]),readAt=now();\n  if(!contextOK(q,me,s,readAt)||!contextOK(q2,peer,s,readAt)||!same(q,loaded.actorContext,scopeKeys)||!same(q2,loaded.peerContext,scopeKeys)||\n    !sameStatic(q.staticMotionFence,loaded.actorContext.staticMotionFence)||!sameStatic(q2.staticMotionFence,loaded.peerContext.staticMotionFence)||\n    q.worldMs<loaded.actorContext.worldMs||q2.worldMs<loaded.peerContext.worldMs)return null;\n  const [a,b]=await Promise.all([participant(env,me,q,observe),participant(env,peer,q2,observe)]);if(!a||!b)return null;\n  if(!(await Promise.all([checkStaticMotionFence(env.XILE_DB,q),checkStaticMotionFence(env.XILE_DB,q2)])).every(Boolean))return null;\n  const finalAt=now();if(!allowedScope(latest,env,finalAt)||!contextOK(q,me,s,finalAt)||!contextOK(q2,peer,s,finalAt))return null;\n  if(await authorize(request,env)!==uid)return {denied:true};\n  return {close:!!(a.obs&&b.obs&&a.obs.city===b.obs.city&&finalAt-q.nowMs<=2000&&finalAt-q2.nowMs<=2000&&segmentClear(q.map,a.obs.position,b.obs.position))};\n }\n return async function fetch(request,env){"
  ],
  [
    "return reply({ok:true,isolatedOnly:true,nearby:loaded.close,code:result.code,changed:result.changed,view:publicView});",
    "return reply({ok:true,isolatedOnly:true,nearby:current.close,code:result.code,changed:result.changed,view:publicView});"
  ],
  [
    "const q=await readMotionContext(env,me.uid),q2=await readMotionContext(env,peer.uid),at=now();",
    "const [q,q2]=await Promise.all([readMotionContext(env,me.uid),readMotionContext(env,peer.uid)]),at=now();"
  ],
  [
    "const a=await participant(env,me,q,observe),b=await participant(env,peer,q2,observe),realMs=now();",
    "const [a,b]=await Promise.all([participant(env,me,q,observe),participant(env,peer,q2,observe)]),realMs=now();"
  ],
  [
    "async function loadContext(request,env){",
    "async function loadContext(request,env,{deferToCommit=false}={}){"
  ],
  [
    "const loaded=await loadContext(request,env);",
    "const loaded=await loadContext(request,env,{deferToCommit:request.method==='POST'});"
  ],
  [
    "const current=await loadContext(request,env);\n     if(!current||current.denied||current.slot!==fence.slot",
    "const current=await confirmBeforeCommit(request,env,loaded);\n     if(!current||current.denied||current.slot!==fence.slot"
  ]
];
const hash=s=>createHash('sha256').update(s).digest('hex');
export function composeIsolatedSocialGatewayV2(original){
 if(typeof original!=='string'||hash(original)!==originalGatewaySHA256)throw Error('exact #1160 gateway source required');
 let next=original;
 for(const [from,to]of anchors){if(next.split(from).length!==2||next.includes(to))throw Error('unique old anchor required');next=next.replace(from,to);}
 const inverse=source=>{let s=source;for(const [from,to]of [...anchors].reverse()){if(s.split(to).length!==2)throw Error('inverse anchor drift');s=s.replace(to,from);}return s;};
 if(inverse(next)!==original)throw Error('inverse mismatch');
 return {source:next,originalSHA256:originalGatewaySHA256,candidateSHA256:hash(next),inverse,sourceOnly:true,defaultUnmounted:true};
}
