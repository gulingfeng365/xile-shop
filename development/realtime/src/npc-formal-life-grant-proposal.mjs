// Private, read-only proposal for one original nonoverlay generated NPC anchor.
// Never creates a grant, authority, position, occupancy, wage or attendance.
import {formalRoutineBehaviorAuthority} from '../../society/world63-formal-routine-behavior.mjs';
export const npcRoutineGrantProposalAuthority=Symbol('private original anchored NPC routine grant proposal');
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200,N=(x,m=0,M=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=m&&x<=M,eq=(a,b,ks)=>ks.every(k=>a?.[k]===b?.[k]),xy=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isSafeInteger);
const pins=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId','originDistrict'];
const deny=code=>({ok:false,code,candidateOnly:true,authorizesMovement:false,authorizesAttendance:false,authorizesAnyWrite:false,writes:0});
export const originalGeneratedAnchorReceiptSQL=`SELECT h.cid,h.generation,h.seq,h.world_version worldVersion,h.world_ms worldMs,h.real_ms realMs,h.topology_hash topologyHash,h.x,h.y,h.last_request lastRequest,r.payload_hash payloadHash,r.source_receipt sourceReceipt,r.kind
 FROM world63_formal_motion_heads h JOIN world63_formal_motion_receipts r
 ON (r.epoch_id,r.epoch_at,r.subject_kind,r.subject_key,r.request_id,r.cid,r.generation,r.expected_seq+1,r.world_version,r.world_ms,r.real_ms,r.topology_hash,r.x,r.y)=(h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.last_request,h.cid,h.generation,h.seq,h.world_version,h.world_ms,h.real_ms,h.topology_hash,h.x,h.y)
 WHERE h.epoch_id=?1 AND h.epoch_at=?2 AND h.subject_kind='generated-npc' AND h.subject_key=CAST(?3 AS TEXT) AND h.cid=?4 AND h.generation=?5 AND h.topology_hash=?6 AND h.seq=0 AND r.expected_seq=-1 AND r.kind='generated-scene-anchor' AND r.x0=r.x AND r.y0=r.y AND r.source_receipt LIKE 'candidate:%'
 AND NOT EXISTS(SELECT 1 FROM society_pop_members m WHERE m.epoch_id=h.epoch_id AND m.epoch_at=h.epoch_at AND (m.ordinal=?3 OR m.cid=h.cid))
 AND NOT EXISTS(SELECT 1 FROM society_pop_legacy_identity l WHERE l.epoch_id=h.epoch_id AND l.epoch_at=h.epoch_at AND l.cid=h.cid)`;
const readAnchor=(db,q,i)=>db.prepare(originalGeneratedAnchorReceiptSQL).bind(q.epochId,q.epochAt,q.ordinal,i.cid,i.generation,q.topologyHash).first();
const contextOK=(c,q,now)=>c?.verified===true&&c.source==='formal-npc-live-motion-context-v1'&&eq(c,q,pins)&&N(c.worldVersion,1)&&N(c.worldMs,c.epochAt)&&H(c.topologyHash)&&c.map?.at&&c.clock?.source==='formal-committed-processed-clock-v1'&&c.clock.ok===true&&c.clock.readyForActualActivities===true&&c.clock.paused===false&&eq(c.clock,c,['epochId','epochAt','worldVersion'])&&c.clock.processedWorldMs===c.worldMs&&N(c.clock.authoritativeWorldMs,c.worldMs)&&c.clock.authoritativeWorldMs-c.worldMs<=300000&&c.clock.lagMs===c.clock.authoritativeWorldMs-c.worldMs&&N(c.clock.clockRevision)&&N(c.observedRealMs)&&now>=c.observedRealMs&&now-c.observedRealMs<=2000;
const identityOK=(i,q)=>i?.verified===true&&i.source==='formal-generated-motion-identity-v1'&&i.active===true&&i.canonicalOverlay===false&&eq(i,q,['epochId','epochAt','originDistrict','receiptId','stateId','ordinal'])&&K(i.cid)&&i.generation===1;
const anchorOK=(h,i,c,now)=>h&&h.cid===i.cid&&h.generation===1&&h.seq===0&&h.topologyHash===c.topologyHash&&N(h.worldVersion,1,c.worldVersion)&&N(h.worldMs,c.epochAt,c.worldMs)&&N(h.realMs,0,now)&&xy([h.x,h.y])&&K(h.lastRequest)&&H(h.payloadHash)&&K(h.sourceReceipt)&&h.sourceReceipt.startsWith('candidate:')&&h.kind==='generated-scene-anchor';
const anchorFields=['cid','generation','seq','worldVersion','worldMs','realMs','topologyHash','x','y','lastRequest','payloadHash','sourceReceipt','kind'];
export function createNpcRoutineGrantProposal({readCurrentContext,readVerifiedIdentity,behavior,now=Date.now}={}){
 const issued=new WeakMap();
 return Object.freeze({async read(env,q,authority){
  if(authority!==npcRoutineGrantProposalAuthority||!env?.XILE_DB?.prepare||typeof readCurrentContext!=='function'||typeof readVerifiedIdentity!=='function'||typeof behavior?.read!=='function'||!K(q?.epochId)||!N(q.epochAt,1)||pins.slice(2,-1).some(k=>!H(q[k]))||!K(q.originDistrict)||!N(q.ordinal,1,25000000)||!H(q.receiptId)||!H(q.stateId))return deny('proposal-scope-required');
  try{
   const c=await readCurrentContext(env,q),time=now();if(!contextOK(c,q,time))return deny('current-live-clock-or-topology-unavailable');
   const i=await readVerifiedIdentity(env,{...q,worldVersion:c.worldVersion});if(!identityOK(i,q))return deny('original-nonoverlay-identity-unavailable');
   const h=await readAnchor(env.XILE_DB,{...q,topologyHash:c.topologyHash},i);if(!anchorOK(h,i,c,now()))return deny('original-generated-scene-anchor-required');
   const p=await behavior.read(env,{...q,map:c.map,worldVersion:c.worldVersion,worldMs:c.worldMs,topologyHash:c.topologyHash},formalRoutineBehaviorAuthority);
   if(p?.ok!==true||p.source!=='formal-committed-routine-motion-plan-v1'||!eq(p,q,[...pins.slice(0,-1),'ordinal','receiptId','stateId'])||!eq(p,i,['cid','generation'])||!eq(p,c,['worldVersion','worldMs','topologyHash'])||!H(p.tickHash)||!N(p.untilWorldMs,c.worldMs+1)||p.head?.receiptId!==h.lastRequest||p.head?.seq!==0||!xy(p.head?.position)||p.head.position[0]!==h.x||p.head.position[1]!==h.y||!Array.isArray(p.route)||p.route.length<2||!K(p.target?.mapReceipt)||p.authorizesEmployment!==false||p.authorizesProperty!==false||p.authorizesPurchase!==false)return deny('current-committed-routine-and-legal-target-required');
   const latest=await readCurrentContext(env,q),nextId=await readVerifiedIdentity(env,{...q,worldVersion:latest?.worldVersion}),nextAnchor=await readAnchor(env.XILE_DB,{...q,topologyHash:c.topologyHash},i),at=now();
   if(!contextOK(latest,q,at)||!eq(latest,c,['worldVersion','worldMs','topologyHash'])||latest.clock.clockRevision!==c.clock.clockRevision||!identityOK(nextId,q)||!eq(nextId,i,['cid','generation','stateId','receiptId'])||!anchorOK(nextAnchor,i,c,at)||!eq(nextAnchor,h,anchorFields))return deny('proposal-evidence-changed');
   // This proposal contains no verified grantId, approval or granted authority.
   // Root must obtain explicit scope and current committed activity verification
   // again at actual authorized issuance, never persist the proposal blindly.
   const privateEvidence=Object.freeze({epochId:q.epochId,epochAt:q.epochAt,ordinal:q.ordinal,cid:i.cid,generation:i.generation,topologyHash:c.topologyHash,activityReceipt:q.receiptId,stateId:q.stateId,tickHash:p.tickHash,worldVersion:c.worldVersion,startWorldMs:c.worldMs,latestPermittedWorldMs:p.untilWorldMs-1,anchorReceipt:h.lastRequest,anchorHash:h.payloadHash,observedRealMs:at,expiresRealMs:at+2000});
   const result=Object.freeze({ok:true,code:'original-anchor-current-routine-proposal-only',candidateOnly:true,authorizesMovement:false,authorizesAttendance:false,authorizesAnyWrite:false,writes:0,privateEvidence});issued.set(result,privateEvidence);return result;
  }catch{return deny('proposal-source-unavailable')}
 },isPrivateFreshProposal(v,authority){return authority===npcRoutineGrantProposalAuthority&&issued.get(v)===v?.privateEvidence&&now()>=v.privateEvidence.observedRealMs&&now()<=v.privateEvidence.expiresRealMs}});
}
