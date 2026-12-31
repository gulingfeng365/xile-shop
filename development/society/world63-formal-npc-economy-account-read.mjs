// Server-only read of current formal NPC identity vs original market/bank
// actors. Does not create users, accounts, balances, wages, rent or receipts.
import {readFormalPopMember,formalPopDurableAuthority} from './world63-pop-formal-durable.mjs';
export const formalNpcEconomyAccountReadAuthority=Symbol('formal economy owner read only');
const K=s=>typeof s==='string'&&s.length>0&&s.length<=200&&s.trim()===s,N=n=>Number.isSafeInteger(n)&&n>=0;
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(x)))),n=>n.toString(16).padStart(2,'0')).join('');
const first=(db,s,...a)=>db.prepare(s).bind(...a).first(),blocked=code=>({ok:false,code,nativeMarketAccount:null,authorizesRent:false,authorizesPay:false,writes:0});
const epochSQL="SELECT request_id epoch_id,world_ms epoch_at FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
// Existing bank_accounts references users(id), not a formal-pop ordinal.
// A raw legacy NPC daybook funds field is not a native market account.
export async function readFormalNpcEconomyCoverage(db,authority){
 if(authority!==formalNpcEconomyAccountReadAuthority||!db?.prepare)return blocked('economy-account-read-authority');
 try{
  const row=await first(db,`WITH e AS(${epochSQL}),g AS(SELECT m.* FROM society_pop_members m JOIN e USING(epoch_id,epoch_at) WHERE m.source_kind='generated-npc'),legacy AS(SELECT m.* FROM society_pop_members m JOIN e USING(epoch_id,epoch_at) WHERE m.source_kind='legacy-npc'),n AS(SELECT entity_id,body FROM society_entities WHERE kind='npcs'),ppl AS(SELECT entity_id,body FROM society_entities WHERE kind='people'),w AS(SELECT version,json_extract(body,'$.now') now FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2)
 SELECT w.version,w.now,e.epoch_id,e.epoch_at,
 (SELECT COUNT(*) FROM g) generatedMembers,
 (SELECT COUNT(*) FROM g WHERE json_extract(current_json,'$.lifeState')='active') activeGenerated,
 (SELECT COUNT(*) FROM g WHERE json_extract(current_json,'$.occupation.assignmentId') IS NOT NULL) assignedGenerated,
 (SELECT COUNT(*) FROM g WHERE EXISTS(SELECT 1 FROM ppl p JOIN bank_accounts b ON b.user_id=p.entity_id JOIN users u ON u.id=p.entity_id WHERE json_extract(p.body,'$.cid')=g.cid AND json_extract(p.body,'$.generation')=g.generation)) generatedExactPersonBankCandidateLinks,
 (SELECT COUNT(*) FROM g WHERE EXISTS(SELECT 1 FROM users u WHERE u.id=g.cid OR u.id=g.source_key)) generatedDirectUidCollisions,
 (SELECT COUNT(*) FROM g WHERE EXISTS(SELECT 1 FROM n WHERE json_extract(n.body,'$.cid')=g.cid AND json_extract(n.body,'$.generation')=g.generation)) generatedLegacySourceCollisions,
 (SELECT COUNT(*) FROM g WHERE EXISTS(SELECT 1 FROM society_receipts r WHERE (r.actor=g.cid OR r.actor=g.source_key) AND r.delta<>0)) generatedDirectNonzeroLedgerActors,
 (SELECT COUNT(*) FROM n) legacyNpcRows,
 (SELECT COUNT(*) FROM n WHERE json_type(body,'$.funds')='integer' AND json_extract(body,'$.funds')>=0) legacyNpcFundsRows,
 (SELECT COUNT(*) FROM n WHERE json_type(body,'$.cid')='text' AND json_type(body,'$.generation')='integer' AND json_extract(body,'$.generation')>0) legacyNpcExplicitIdentityRows,
 (SELECT COUNT(*) FROM legacy) formalLinkedLegacyMembers,
 (SELECT COUNT(*) FROM legacy l WHERE EXISTS(SELECT 1 FROM n JOIN ppl p ON json_extract(p.body,'$.cid')=l.cid AND json_extract(p.body,'$.generation')=l.generation JOIN bank_accounts b ON b.user_id=p.entity_id JOIN users u ON u.id=p.entity_id WHERE n.entity_id=l.source_key AND json_extract(n.body,'$.cid')=l.cid AND json_extract(n.body,'$.generation')=l.generation)) legacyExactPersonBankCandidateLinks FROM w CROSS JOIN e`);
  if(!row||!N(row.version)||!N(row.now))return blocked('economy-world-unverified');
  return {ok:true,worldVersion:row.version,worldMs:row.now,epochId:row.epoch_id,epochAt:row.epoch_at,generatedMembers:row.generatedMembers,activeGenerated:row.activeGenerated,assignedGenerated:row.assignedGenerated,generatedExactPersonBankCandidateLinks:row.generatedExactPersonBankCandidateLinks,generatedDirectUidCollisions:row.generatedDirectUidCollisions,generatedLegacySourceCollisions:row.generatedLegacySourceCollisions,generatedDirectNonzeroLedgerActors:row.generatedDirectNonzeroLedgerActors,legacyNpcRows:row.legacyNpcRows,legacyNpcFundsRows:row.legacyNpcFundsRows,legacyNpcExplicitIdentityRows:row.legacyNpcExplicitIdentityRows,formalLinkedLegacyMembers:row.formalLinkedLegacyMembers,legacyExactPersonBankCandidateLinks:row.legacyExactPersonBankCandidateLinks,verifiedNonloginEconomicPrincipalLinks:null,existingNativeNpcMarketAccountLawful:false,source:'formal-existing-bank-and-daybook-evidence',authorizesRent:false,authorizesPay:false,writes:0}
 }catch{return blocked('economy-account-coverage-unavailable')}
}
export async function readFormalNpcEconomyAccountStatus(db,q,authority){
 if(authority!==formalNpcEconomyAccountReadAuthority||!db?.prepare||!K(q?.epochId)||!N(q.epochAt)||!N(q.ordinal)||q.ordinal<1||q.ordinal>25000000)return blocked('economy-account-read-authority');
 try{
  const member=await readFormalPopMember(db,q,formalPopDurableAuthority);if(!member?.materialized)return blocked('formal-identity-unverified');
  if(!['generated-npc','legacy-npc'].includes(member.sourceKind))return blocked('not-an-npc-identity');
  const r=await first(db,`WITH e AS(${epochSQL}),w AS(SELECT version,json_extract(body,'$.now') now FROM society_world WHERE singleton=1 AND json_extract(body,'$.format')=2)
 SELECT w.version,w.now,m.ordinal,m.cid,m.generation,m.source_kind,m.source_key,m.revision,m.current_json,m.state_hash,
 EXISTS(SELECT 1 FROM users u WHERE u.id=m.cid OR u.id=m.source_key) direct_uid_collision,
 (SELECT COUNT(*) FROM society_entities p JOIN users u ON u.id=p.entity_id JOIN bank_accounts b ON b.user_id=p.entity_id WHERE p.kind='people' AND json_extract(p.body,'$.cid')=m.cid AND json_extract(p.body,'$.generation')=m.generation) person_bank_candidate,
 EXISTS(SELECT 1 FROM society_receipts r WHERE (r.actor=m.cid OR r.actor=m.source_key) AND r.delta<>0) legacy_actor_nonzero_history,
 EXISTS(SELECT 1 FROM society_entities n WHERE n.kind='npcs' AND n.entity_id=m.source_key AND json_extract(n.body,'$.cid')=m.cid AND json_extract(n.body,'$.generation')=m.generation AND json_type(n.body,'$.funds')='integer' AND json_extract(n.body,'$.funds')>=0) exact_legacy_funds_source,
 EXISTS(SELECT 1 FROM society_pop_events a WHERE a.epoch_id=m.epoch_id AND a.epoch_at=m.epoch_at AND a.ordinal=m.ordinal AND a.cid=m.cid AND a.generation=m.generation AND a.event_type='appointment' AND json_extract(a.next_state_json,'$.occupation.assignmentId')=json_extract(m.current_json,'$.occupation.assignmentId')) exact_appointment,
 EXISTS(SELECT 1 FROM society_pop_events a WHERE a.epoch_id=m.epoch_id AND a.epoch_at=m.epoch_at AND a.ordinal=m.ordinal AND a.cid=m.cid AND a.generation=m.generation AND a.event_type='attendance' AND json_type(m.current_json,'$.attendance')='object' AND json_extract(a.next_state_json,'$.attendance.assignmentId')=json_extract(m.current_json,'$.attendance.assignmentId')) exact_attendance
 FROM w CROSS JOIN e JOIN society_pop_members m ON m.epoch_id=e.epoch_id AND m.epoch_at=e.epoch_at WHERE m.epoch_id=? AND m.epoch_at=? AND m.ordinal=? AND m.world_version<=w.version`,q.epochId,q.epochAt,q.ordinal);
  if(!r||!N(r.version)||!N(r.now)||r.cid!==member.registeredCid||r.generation!==member.registeredGeneration||r.source_kind!==member.sourceKind||r.revision!==member.overlayRevision||r.current_json!==canonical(member.current)||r.state_hash!==await hash(member.current))return blocked('formal-identity-changed');
  const suspicious=r.direct_uid_collision===1||r.person_bank_candidate!==0||r.legacy_actor_nonzero_history===1;
  // Schema currently defines no approved typed non-login economic principal.
  // Even an accidental matching person/user key is a collision, NOT consent or
  // proof of the NPC's legal account. Never return someone else's balance.
  const code=suspicious?'formal-economy-account-unverified':r.source_kind==='legacy-npc'&&r.exact_legacy_funds_source===1?'legacy-daybook-funds-only':'formal-economy-account-missing';
  const projection={ok:true,status:code,epochId:q.epochId,epochAt:q.epochAt,worldVersion:r.version,worldMs:r.now,memberRevision:r.revision,sourceKind:r.source_kind,lifeState:member.current?.lifeState??null,nativeMarketAccount:suspicious?null:false,typedNonloginPrincipalVerified:false,exactLegacyFundsEvidence:r.exact_legacy_funds_source===1,exactAppointment:r.exact_appointment===1,verifiedAttendanceEvidence:r.exact_attendance===1,actualSettledNpcIncome:null,bankDeposit:null,nativePersonKey:null,missingPrerequisite:'authorized-nonlogin-economic-principal-in-original-market-and-bank-ledger',authorizesRent:false,authorizesPay:false,writes:0};
  return {...projection,receipt:await hash([projection,r.state_hash])}
 }catch{return blocked('economy-account-source-unavailable')}
}
