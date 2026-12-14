import {NPC_PARTY_MODEL,npcElectionPolicyWire,prepareNpcPartyScorer} from './npc-party-election-scoring.mjs';

const FORMAT='xile-npc-party-signed-package/1', H=/^[a-f0-9]{64}$/, S=/^[a-f0-9]{128}$/, ID=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/;
const UID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const roles=['custodian','auditor'], K=['parliamentary','presidential'], MS=90*86400000;
const te=new TextEncoder(), val=(r,x)=>typeof x==='string'&&r.test(x), nat=x=>Number.isSafeInteger(x)&&x>=0;
const need=(v,s)=>{if(!v)throw Error('official-npc-party:'+s);};
const asHex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('');
const bytes=x=>Uint8Array.from(x.match(/../g),v=>parseInt(v,16));
const sha=async text=>asHex(await crypto.subtle.digest('SHA-256',te.encode(text)));
const dbPrimary=db=>typeof db.withSession==='function'?db.withSession('first-primary'):db;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===keys.slice().sort().join(',');
export function npcPartyApprovalBytes(x){
 need(val(ID,x?.contestId)&&K.includes(x?.kind)&&val(H,x?.policyDigest)&&val(H,x?.rosterDigest)&&val(H,x?.ballotDigest)&&
  nat(x?.frozenWorldMs)&&roles.includes(x?.role)&&val(ID,x?.keyId),'invalid-approval-wire');
 return te.encode(JSON.stringify([FORMAT,x.contestId,x.kind,x.frozenWorldMs,x.rosterDigest,x.ballotDigest,x.policyDigest,x.role,x.keyId]));
}
const partyRowsSql=`SELECT r.party_id id, r.registered_world_ms registered,
 a.form_json form, a.manifesto manifesto, a.intent_digest questionnaire_digest,
 d.action decision, d.owner_uid approver, d.final_tags tags, d.decided_utc_ms decided
 FROM json_each(?1) q JOIN xile_chamber_active_party_registry r ON r.party_id=q.value
 LEFT JOIN xile_game_party_application a ON a.application_id=r.party_id
 LEFT JOIN xile_game_party_application_decision d ON d.application_id=r.party_id
 WHERE (r.registered_world_ms IS NULL OR r.registered_world_ms<?2)
 AND NOT EXISTS(SELECT 1 FROM xile_game_party_archive a WHERE a.party_id=r.party_id AND a.removed_world_ms<=?2)`;
export async function readNpcPartyFacts(db,ids,frozenWorldMs){
 need(db?.prepare&&Array.isArray(ids)&&ids.length<=2048&&ids.every(x=>val(ID,x))&&nat(frozenWorldMs),'party-facts-read');
 const result=await dbPrimary(db).prepare(partyRowsSql).bind(JSON.stringify([...new Set(ids)]),frozenWorldMs).all();
 need(result?.success&&Array.isArray(result.results),'party-facts-unavailable');
 return result.results;
}
export async function approvedNpcPartyClassification(row,ownerUid){
 if(row?.decision!=='approve'||row.approver!==ownerUid||typeof ownerUid!=='string'||!ownerUid||
   !nat(row.registered)||!nat(row.decided)||row.registered+MS>Number.MAX_SAFE_INTEGER)return null;
 // Current registration path writes owner decision and party row in one batch.
 // Registry world time is the observed world timestamp, not a converted UTC.
 let tags;try{tags=JSON.parse(row.tags);}catch{return null;}
 if(!Array.isArray(tags)||tags.length>32||tags.some(x=>typeof x!=='string'))return null;
 const satire=tags.includes('讽刺型'), entertainment=tags.includes('娱乐型');
 if(satire===entertainment)return null; // absent or ambiguous has no prior.
 if(typeof row.form!=='string'||te.encode(row.form).length>18000||typeof row.manifesto!=='string'||row.manifesto.length>1200||
  !val(H,row.questionnaire_digest))return null;
 return {
  kind:satire?'satire':'entertainment',
  approvalDigest:await sha(JSON.stringify(['owner-reviewed-party/1',row.id,row.approver,row.decided,tags])),
  evidenceDigest:await sha(JSON.stringify(['submitted-party-questionnaire/1',row.id,row.questionnaire_digest,row.form,row.manifesto])),
  observedWorldMs:row.registered,expiresWorldMs:row.registered+MS
 };
}
function asChoices(x){
 const out=new Map();
 for(const q of x){
  need(val(ID,q?.id)&&!out.has(q.id)&&['party-list','independent','presidential-candidate'].includes(q.kind)&&
   (q.partyId===null||val(ID,q.partyId)),'ineligible-ballot-choice');
  out.set(q.id,{kind:q.kind,partyId:q.partyId});
 }
 return out;
}
function validateBasis(b,id,kind){
 need(b?.contestId===id&&b.kind===kind&&nat(b.frozenWorldMs)&&val(H,b.rosterDigest)&&val(H,b.ballotDigest)&&
  b.rosterDigest!==b.ballotDigest&&Array.isArray(b.choices)&&b.choices.length>=2&&b.choices.length<=2048,'unverified-frozen-ballot');
 return asChoices(b.choices);
}
// Used by the signed-packet authoring flow. A previously registered founding
// party has NULL historical registry time, represented as epoch zero here.
export async function bindNpcPolicyToOfficialChoices({policy,basis,readPartyFacts,ownerUid}={}){
 const choices=validateBasis(basis,policy?.contestId,policy?.kind);
 need(policy.frozenWorldMs===basis.frozenWorldMs&&Array.isArray(policy.choices)&&
  policy.choices.length===choices.size&&typeof readPartyFacts==='function','party-policy-ballot-mismatch');
 const ids=[...new Set([...choices.values()].flatMap(x=>x.partyId===null?[]:[x.partyId]))];
 const raw=ids.length?await readPartyFacts(ids,basis.frozenWorldMs):[];
 const party=new Map(raw.map(v=>[v.id,v]));
 need(party.size===ids.length&&ids.every(x=>party.has(x)),'party-not-active-at-freeze');
 const out=[];
 for(const c of policy.choices){
  const verified=choices.get(c.id);need(verified?.kind===c.kind&&(c.partyId??null)===verified.partyId,'party-policy-choice-mismatch');
  const facts=party.get(verified.partyId);
  const registeredWorldMs=facts?(facts.registered??0):null;
  need(!facts||nat(registeredWorldMs)&&registeredWorldMs<basis.frozenWorldMs,'late-party-registration');
  const approved=!facts?null:await approvedNpcPartyClassification(facts,ownerUid);
  // Ignore classification copies submitted by a campaign/AI. Reconstruct only
  // the enrolled record. Presidential fact linkage comes from the signed list.
  out.push({...c,partyId:verified.partyId,registeredWorldMs,classification:approved});
 }
 return JSON.parse(npcElectionPolicyWire({...policy,choices:out}));
}
function keySet(keys){
 need(Array.isArray(keys)&&keys.length===2&&roles.every(r=>keys.some(k=>k.role===r))&&
  ['officialId','keyId','publicKey'].every(field=>keys[0][field]!==keys[1][field]),'independent-keys-required');
 for(const k of keys)need(val(ID,k.keyId)&&val(ID,k.officialId)&&val(H,k.publicKey)&&nat(k.notBeforeUtcMs)&&
  nat(k.notAfterUtcMs)&&k.notBeforeUtcMs<k.notAfterUtcMs,'invalid-key');
 return keys.map(k=>Object.freeze({...k}));
}
const pinSql=`SELECT contest_id id,kind,policy_digest policyDigest,roster_digest rosterDigest,ballot_digest ballotDigest,
 frozen_world_ms frozenWorldMs,expires_utc_ms expiresAt FROM xile_npc_party_policy_pin
 WHERE contest_id=?1 AND kind=?2`;
const revokedSql=`SELECT 1 revoked FROM xile_npc_party_policy_revocation WHERE contest_id=?1 AND kind=?2`;
export function createNpcPartyPolicyAuthority({db,keys,ownerUid,readCurrentUtcMs,readFrozenBasis,readPrivatePackage,
 readPartyFacts=(ids,freeze)=>readNpcPartyFacts(db,ids,freeze)}={}){
 const trust=keySet(keys);
 need(db?.prepare&&[readCurrentUtcMs,readFrozenBasis,readPrivatePackage,readPartyFacts].every(f=>typeof f==='function'),'authority-unbound');
 const one=(sql,...v)=>dbPrimary(db).prepare(sql).bind(...v).first();
 return Object.freeze({
  async read(contestId,kind='parliamentary'){
   need(val(ID,contestId)&&K.includes(kind),'contest-id');
   const pin=await one(pinSql,contestId,kind);
   if(!pin)return null; // Existing historical lane left exactly as shipped.
   async function active(){
    const now=await readCurrentUtcMs();
    need(nat(now)&&nat(pin.expiresAt)&&now<pin.expiresAt&&!await one(revokedSql,contestId,kind)&&
      trust.every(k=>k.notBeforeUtcMs<=now&&now<k.notAfterUtcMs),'policy-expired-or-revoked');
   }
   await active();
   const basis=await readFrozenBasis(contestId,kind);
   validateBasis(basis,contestId,kind);
   need(pin.id===contestId&&pin.kind===kind&&pin.frozenWorldMs===basis.frozenWorldMs&&pin.rosterDigest===basis.rosterDigest&&
     pin.ballotDigest===basis.ballotDigest&&val(H,pin.policyDigest),'packet-does-not-match-pinned-contest');
   const pkg=await readPrivatePackage({contestId,kind:'npc-party-'+kind,digest:pin.policyDigest,maxBytes:1_800_000});
   need(typeof pkg?.json==='string'&&te.encode(pkg.json).length<=1_800_000&&await sha(pkg.json)===pin.policyDigest&&
    Array.isArray(pkg.signatures)&&pkg.signatures.length===roles.length,'packet-hash-or-length');
   for(const k of trust){
    const signature=pkg.signatures.find(s=>s?.keyId===k.keyId)?.signature;
    need(val(S,signature)&&await crypto.subtle.verify('Ed25519',await crypto.subtle.importKey('raw',bytes(k.publicKey),'Ed25519',false,['verify']),
     bytes(signature),npcPartyApprovalBytes({...pin,contestId,role:k.role,keyId:k.keyId})),'unverified-policy-signature');
   }
   const policy=JSON.parse(pkg.json);
   const pinned=await bindNpcPolicyToOfficialChoices({policy,basis,readPartyFacts,ownerUid});
   need(npcElectionPolicyWire(pinned)===pkg.json,'untrusted-choice-or-classification');
   await active();
   const scorer=await prepareNpcPartyScorer({policy:pinned, verifyFrozenPolicy:async x=>x.model===NPC_PARTY_MODEL&&x.wire===pkg.json});
   return Object.freeze({contestId,kind,freeze:basis.frozenWorldMs,rosterDigest:basis.rosterDigest,digest:pin.policyDigest,scorer,assertActive:active});
  }
 });
}
export async function scoreVerifiedNpcQueueChoice({authority,job,session,readFrozenProfile}={}){
 need(authority&&val(ID,job?.jobId)&&val(UID,job.requestId??job.ballot?.requestId)&&session&&typeof readFrozenProfile==='function','unverified-scoring-job');
 await authority.assertActive();
 const zone=await readFrozenProfile({contestId:authority.contestId,kind:authority.kind,frozenWorldMs:authority.freeze,
  rosterDigest:authority.rosterDigest,jobId:job.jobId,npcSession:session});
 need(exact(zone,['contestId','kind','frozenWorldMs','rosterDigest','ordinal','profile'])&&zone.contestId===authority.contestId&&
  zone.kind===authority.kind&&zone.frozenWorldMs===authority.freeze&&zone.rosterDigest===authority.rosterDigest&&
  Number.isInteger(zone.ordinal)&&zone.ordinal>=1&&zone.ordinal<=200000000,'npc-profile-scope');
 const derived=authority.scorer.pick(zone.profile,zone.ordinal);
 return {ballot:{...derived.ballot,requestId:job.requestId??job.ballot.requestId},turnoutBp:derived.turnoutBp};
}
