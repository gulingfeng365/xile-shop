// R1252 private native wage receipt owner candidate. This is executable
// original D1 transaction code, NOT mounted or authorized by this file.
// Never invoke against production until explicit native approvals and guard
// activation have been independently verified. No payroll or wallet writes.
export const originalNativeWageOwnerAuthority=Symbol('original private native wage owner');
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,K=x=>typeof x==='string'&&x.length>0&&x.length<=200,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const key=x=>typeof x==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(x);
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])]))):x;
const eq=(x,y)=>JSON.stringify(canon(x))===JSON.stringify(canon(y));
const enc=x=>new TextEncoder().encode(JSON.stringify(canon(x))),hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc(x))),b=>b.toString(16).padStart(2,'0')).join('');
const parse=x=>{try{return JSON.parse(x)}catch{return null}};
const same=(x,y,ks)=>!!x&&!!y&&ks.every(k=>x[k]===y[k]);
const freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
// Capture plain immutable original callback payloads; reject accessors,
// sparse/nonplain values and cycles. Each reread captures independent data.
function snapshot(value){
 const active=new Set();
 function copy(x){
  if(x===null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x))return x;
  if(!x||typeof x!=='object'||active.has(x))throw Error('non-plain original data');
  active.add(x);const arr=Array.isArray(x),p=Object.getPrototypeOf(x),d=Object.getOwnPropertyDescriptors(x),keys=Reflect.ownKeys(d);
  if(arr?p!==Array.prototype:p!==Object.prototype&&p!==null)throw Error('non-plain original data');
  if(keys.some(k=>typeof k!=='string'||!Object.hasOwn(d[k],'value')||k!=='length'&&!d[k].enumerable))throw Error('live original data');
  let y;if(arr){const n=d.length.value;if(!N(n)||keys.length!==n+1)throw Error('sparse original data');y=Array.from({length:n},(_,i)=>{if(!d[String(i)])throw Error('sparse original data');return copy(d[String(i)].value)});}
  else y=Object.fromEntries(keys.sort().map(k=>[k,copy(d[k].value)]));active.delete(x);return Object.freeze(y);
 }return copy(value);
}
const strictCallback=fn=>async(...args)=>snapshot(await fn(...args));
async function approvalSnapshotOK(x){if(!x||!x.signedPayload||!H(x.payloadHash))return false;const {source,verified,payloadHash,signedPayload,...operative}=x;return eq(operative,signedPayload)&&await hash(signedPayload)===payloadHash;}
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const rule='P0-PLN-0418',unit='major-v1',shiftMs=14400000;
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
export const nativeWageHeadSQL="SELECT w.version worldVersion,w.body exactWorldBody,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN ("+epochSQL+") e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2";
export const nativeWageActorSQL="SELECT p.revision personRevision,p.body personBody FROM users u JOIN society_entities p ON p.kind='people' AND p.entity_id=u.id WHERE u.id=?";
export const nativeWageFirmSQL="SELECT revision firmRevision,body firmBody FROM society_entities WHERE kind='firms' AND entity_id=?";
export const nativeWageReceiptSQL="SELECT actor,request_id requestId,command,delta,version,world_ms worldMs FROM society_receipts WHERE actor=? AND request_id=?";
const get=(db,sql,...v)=>db.prepare(sql).bind(...v).first();
const readHead=db=>get(db,nativeWageHeadSQL);
const headOK=x=>x&&N(x.worldVersion,1)&&N(x.worldMs,x.epochAt)&&K(x.epochId)&&N(x.epochAt,1)&&typeof x.exactWorldBody==='string'&&N(x.worldVersion+1,1);
const roleOK=(p)=>p&&K(p.cid)&&N(p.generation,1);
const rateRow=x=>exact(x,['city','districtId','sector','roleKey','floor','ceiling'])&&N(x.city)&&x.city<63&&K(x.districtId)&&N(x.sector)&&x.sector<12&&typeof x.roleKey==='string'&&/^base:[0-4]$/.test(x.roleKey)&&N(x.floor,1)&&N(x.ceiling,x.floor)&&x.ceiling<=10000000;
const rateId=x=>[x.city,x.districtId,x.sector,x.roleKey].join('|');
function policyRates(a){return Array.isArray(a)&&a.length>0&&a.length<=200&&a.every(rateRow)&&new Set(a.map(rateId)).size===a.length}
function readExactRequest(x,kind){
 if(!x||Object.getPrototypeOf(x)!==Object.prototype)return null;
 const d=Object.getOwnPropertyDescriptors(x);
 const wanted=kind==='policy'?['request','kind']:kind==='delegation'?['request','kind','firmKey']:(kind==='quote'||kind==='post')?['request','kind','firmKey']:kind==='reserve'?['request','kind','firmKey','holdId']:null;
 if(!wanted||Reflect.ownKeys(d).some(k=>typeof k!=='string'||!wanted.includes(k)||!Object.hasOwn(d[k],'value'))||Object.keys(d).length!==wanted.length)return null;
 const r=Object.freeze(Object.fromEntries(wanted.map(k=>[k,d[k].value])));
 return r.kind===kind&&key(r.request)&&(kind==='policy'||K(r.firmKey)&&N(Number(r.firmKey))&&String(Number(r.firmKey))===r.firmKey)&&(kind!=='reserve'||H(r.holdId))?r:null;
}
async function sealedBody(x){return freeze({...x,payloadHash:await hash(x)})}
async function verifiedReceipt(db,actor,id,source){
 const row=await get(db,nativeWageReceiptSQL,actor,id),b=parse(row?.command);
 if(!row||row.actor!==actor||row.requestId!==id||row.delta!==0||!N(row.version,1)||!N(row.worldMs)||!b||b.source!==source||b.approved!==true||b.request!==id||!H(b.payloadHash))return null;
 const {payloadHash,...rest}=b;
 return await hash(rest)===payloadHash?freeze({row,body:b}):null;
}
function livePolicy(p,h,ownerUid){
 return p?.row.actor===ownerUid&&p.body.rule===rule&&p.body.unit===unit&&same(p.body,h,['epochId','epochAt'])&&N(p.body.effectiveVersion,1)&&p.body.effectiveVersion<=h.worldVersion&&N(p.body.effectiveWorldMs,h.epochAt)&&p.body.effectiveWorldMs<=h.worldMs&&N(p.body.expiresWorldMs,h.worldMs+1)&&policyRates(p.body.approvedRateRows);
}
const receiptFence="EXISTS(SELECT 1 FROM society_receipts WHERE actor=? AND request_id=? AND command=? AND delta=? AND version=? AND world_ms=?)";
const receiptBind=r=>[r.actor,r.requestId,r.command,r.delta,r.version,r.worldMs];
const firmFence="EXISTS(SELECT 1 FROM society_entities WHERE kind='firms' AND entity_id=? AND revision=? AND body=?)";
const personFence="EXISTS(SELECT 1 FROM users u JOIN society_entities p ON p.kind='people' AND p.entity_id=u.id WHERE u.id=? AND p.revision=? AND p.body=?)";
const obligationFence="(SELECT COALESCE(SUM(amount),0) FROM world63_formal_vacancy_cash_obligations_v1 WHERE firm_key=?)=?";
const memberFence="EXISTS(SELECT 1 FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND cid=? AND generation=? AND revision=? AND current_json=? AND state_hash=?)";
const sessionFence="EXISTS(SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.user_id=? AND s.expires_at=? AND s.created_at=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now'))";
const expiryFence="CAST(unixepoch('subsec')*1000 AS INTEGER)<?";
const revokeFence="NOT EXISTS(SELECT 1 FROM society_receipts r WHERE r.actor=? AND r.delta=0 AND r.version<=? AND json_array(json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.source'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.type'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.authorityDomain'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.epochId'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.epochAt'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.revokedReceipt'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.revokedPayloadHash'))=json(?))";
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
export const nativeWageSessionSQL="SELECT s.user_id actor,s.expires_at expiresAt,s.created_at createdAt FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.user_id=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')";
const sessionBind=x=>[x.tokenHash,x.actor,x.expiresAt,x.createdAt];
async function readSession(request,env,actor,db,owner){
 const x=await owner(request,env,actor,db);
 if(x?.source!=='original-A2-session-fence-v1'||x.verified!==true||x.actor!==actor||!H(x.tokenHash)||!iso(x.expiresAt)||!iso(x.createdAt)||Date.parse(x.expiresAt)<=Date.now())return null;
 const row=await get(db,nativeWageSessionSQL,x.tokenHash,actor);return same(row,x,['actor','expiresAt','createdAt'])?x:null;
}
// Bind this factory to the EXACT original A2, Gc cookie prefix and w1
// SHA-256 routine in the native Worker. Raw cookie is never returned/logged.
export function createOriginalA2SessionFence({authorize,originalCookiePrefix,hashOriginalCookie},a){
 if(a!==originalNativeWageOwnerAuthority||typeof authorize!=='function'||typeof hashOriginalCookie!=='function'||!K(originalCookiePrefix))throw Error('original A2 session owner required');
 return async function originalA2Fence(request,env,actor,db){
  try{
   if(env?.XILE_DB!==db||await authorize(request,env)!==actor)return null;
   const raw=request.headers.get('cookie')?.split(/;\s*/).find(x=>x.startsWith(originalCookiePrefix))?.slice(originalCookiePrefix.length);
   if(!raw)return null;
   const tokenHash=await hashOriginalCookie(raw);if(!H(tokenHash))return null;
   const row=await get(db,nativeWageSessionSQL,tokenHash,actor);if(!row||row.actor!==actor)return null;
   return Object.freeze({source:'original-A2-session-fence-v1',verified:true,actor,tokenHash,expiresAt:row.expiresAt,createdAt:row.createdAt});
  }catch{return null}
 }
}
const revokeTypes=freeze({'original-system-employer-governance-revocation-v2':['formalSystemEmployerGovernanceRevocation','formal-system-employer-governance'],'original-system-employer-delegation-revocation-v1':['formalSystemEmployerDelegationRevocation','formal-system-employer-governance'],'original-wage-policy-revocation-v1':['formalWagePolicyRevocation','formal-wage-policy'],'original-employer-quote-revocation-v1':['formalEmployerWageQuoteRevocation','formal-employer-wage'],'original-signed-map-revocation-v1':['formalSignedMapReleaseRevocation','formal-official-signed-map']});
const revocationBind=(actor,h,source,receiptId,payloadHash)=>[actor,h.worldVersion,JSON.stringify([source,...revokeTypes[source],h.epochId,h.epochAt,receiptId,payloadHash])];
// Fixed prospective original native contracts. R1254 has no actual
// typed head or receipt producer. Arbitrary path/receipt is not authority.
const mapHeadKeys=['source','epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId','receiptActor','receiptId','receiptHash','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'];
async function mapHeadProof(db,h,site,nativeSource){
 const revision=site?.mapRevision??site?.currentMapRevision,head=parse(h.exactWorldBody)?.formalSignedMapAuthorityV2;
 if(!exact(head,mapHeadKeys)||head.source!=='original-official-signed-map-head-v2'||!same(head,h,['epochId','epochAt'])||head.mapRevision!==revision||!K(revision)||!H(head.manifestHash)||!H(head.bundleHash)||!K(head.releaseId)||
  !K(nativeSource?.mapAuthorityActor)||head.receiptActor!==nativeSource.mapAuthorityActor||head.receiptActor!==site.originalMapReceiptActor||head.receiptId!==site.originalMapReceiptId||head.receiptHash!==site.originalMapReceiptPayloadHash||!H(head.receiptHash)||
  site.originalMapHeadVerified!==true||!same(head,site,['manifestHash','bundleHash','releaseId'])||site.originalMapHeadPath!==undefined&&!eq(site.originalMapHeadPath,['formalSignedMapAuthorityV2'])||
  !N(head.effectiveVersion,1)||head.effectiveVersion>h.worldVersion||!N(head.effectiveWorldMs,h.epochAt)||head.effectiveWorldMs>h.worldMs||!N(head.expiresRealMs,Date.now()+1)||!N(head.expiresWorldMs,h.worldMs+1))return null;
 const receipt=await get(db,nativeWageReceiptSQL,head.receiptActor,head.receiptId),body=parse(receipt?.command);
 if(!receipt||receipt.delta!==0||receipt.version!==head.effectiveVersion||receipt.worldMs!==head.effectiveWorldMs||body?.source!=='original-official-signed-map-release-v2'||body.type!=='formalSignedMapRelease'||body.authorityDomain!=='formal-official-signed-map'||body.approved!==true||body.request!==head.receiptId||!same(body,head,['epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'])||await hash(body)!==head.receiptHash)return null;
 return {receipt,revision,payloadHash:head.receiptHash,expiresRealMs:head.expiresRealMs};
}
async function governanceProof(db,h,scope,expected,nativeSource){
 if(!K(nativeSource?.governanceAuthorityActor)||scope.originalGovernanceReceiptActor!==nativeSource.governanceAuthorityActor||!K(scope.originalGovernanceReceipt)||!H(scope.governanceReceiptPayloadHash)||!H(scope.governanceFenceHash)||!expected)return null;
 const receipt=await get(db,nativeWageReceiptSQL,scope.originalGovernanceReceiptActor,scope.originalGovernanceReceipt),body=parse(receipt?.command);
 if(!receipt||receipt.delta!==0||receipt.version>h.worldVersion||receipt.worldMs>h.worldMs||receipt.command!==scope.originalGovernanceReceiptBody||
  body?.source!=='original-system-employer-governance-receipt-v2'||body.type!=='formalSystemEmployerGovernance'||body.authorityDomain!=='formal-system-employer-governance'||body.approved!==true||body.request!==receipt.requestId||!same(body,h,['epochId','epochAt'])||
  !same(body,expected,['firmKey','city','sector','delegateUid','delegateCid','delegateGeneration','maxShiftAmount','maxTotalBudget'])||!eq(body.siteIds,expected.siteIds)||!eq(body.roleKeys,expected.roleKeys)||
  !N(body.effectiveVersion,1)||body.effectiveVersion!==receipt.version||!N(body.effectiveWorldMs,h.epochAt)||body.effectiveWorldMs!==receipt.worldMs||!N(body.expiresWorldMs,h.worldMs+1)||!N(expected.expiresWorldMs,h.worldMs+1)||body.expiresWorldMs<expected.expiresWorldMs||!N(body.expiresRealMs,Date.now()+1)||body.governanceFenceHash!==scope.governanceFenceHash||await hash(body)!==scope.governanceReceiptPayloadHash)return null;
 return receipt;
}
const worldFence="EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=? AND body=?) AND EXISTS(SELECT 1 FROM ("+epochSQL+") e WHERE e.request_id=? AND e.world_ms=?)";
const worldBind=h=>[h.worldVersion,h.exactWorldBody,h.epochId,h.epochAt];
// SAME native original receipt guard/current-world CAS as R1252:
// false exact predicate forces version=-1 -> original society_guard ABORT.
// Delta always zero; original society_post does not touch bank/firm/actor.
// Exact original head body is preserved; only version increments.
function nativeWageReceiptCAS(db,actor,request,body,h,session,expiresRealMs,extra=[],bind=[],a){
 if(a!==originalNativeWageOwnerAuthority||!db?.prepare||!K(actor)||!key(request)||!headOK(h)||!body||body.request!==request)return null;
 // Extra predicates are private fixed templates built by this module only.
 // Never accept SQL or binds from a browser/remote owner as an arbitrary string.
 const allowed=[firmFence,personFence,receiptFence,memberFence,obligationFence,revokeFence,expiryFence];
 if(!Array.isArray(extra)||extra.some(x=>!allowed.includes(x)))return null;
 const required=extra.reduce((n,x)=>n+(x===receiptFence?6:x===memberFence?8:x===obligationFence?2:x===revokeFence?3:x===expiryFence?1:3),0);
 if(!Array.isArray(bind)||bind.length!==required)return null;
 const version=h.worldVersion+1;
 return [db.prepare("INSERT INTO society_receipts VALUES(?,?,?,0,CASE WHEN "+worldFence+" AND "+sessionFence+" AND "+expiryFence+extra.map(x=>" AND "+x).join("")+" THEN ? ELSE -1 END,?)").bind(actor,request,JSON.stringify(body),...worldBind(h),...sessionBind(session),expiresRealMs,...bind,version,h.worldMs),
   db.prepare("INSERT OR REPLACE INTO society_world VALUES(1,?,?)").bind(version,h.exactWorldBody)];
}
// Actual original candidate facts, private authenticated employer only;
// no public actor lookup, no new NPC ID. Read-only until actual owner exists.
export const nativeWagePostTargetSQL="SELECT epoch_id epochId,epoch_at epochAt,ordinal,cid,generation,revision memberRevision,current_json memberBody,state_hash memberHash FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND ordinal=? AND source_kind='generated-npc' AND json_extract(current_json,'$.lifeState')='active' AND json_extract(current_json,'$.occupation') IS NULL AND json_extract(current_json,'$.age') BETWEEN 18 AND 130";
export const nativeWageDemandSQL="SELECT actor,request_id requestId,command,delta,version,world_ms worldMs FROM society_receipts WHERE request_id=? AND delta<0 AND actor<>'' AND EXISTS(SELECT 1 FROM users u WHERE u.id=society_receipts.actor) AND json_extract(CASE WHEN json_valid(command) THEN command END,'$.type')='shop' AND json_extract(CASE WHEN json_valid(command) THEN command END,'$.firm')=? LIMIT 2";
const memberBind=x=>[x.epochId,x.epochAt,x.ordinal,x.cid,x.generation,x.memberRevision,x.memberBody,x.memberHash];
export const nativeWageReserveFactsSQL=`SELECT h.hold_id holdId,h.offer_id offerId,h.scope_json holdScope,h.proofs_json holdProofs,h.world_version holdWorldVersion,h.world_ms holdWorldMs,
 j.request_id choiceId,j.epoch_id epochId,j.epoch_at epochAt,j.ordinal ordinal,j.cid cid,j.generation generation,j.firm_key firmKey,j.site_id siteId,j.role_key roleKey,j.employer_id employerId,j.shift_start shiftStart,j.shift_end shiftEnd,j.wage_quote amount,j.world_version choiceWorldVersion,j.member_revision choiceMemberRevision,j.qualification_receipt qualificationReceipt,j.worksite_receipt worksiteReceipt,j.budget_receipt budgetReceipt,j.payload_hash choiceHash,
 m.revision memberRevision,m.current_json memberBody,m.state_hash memberHash,p.principal_key principalKey,p.actor_revision principalRevision,p.actor_json principalBody,json_extract(m.current_json,'$.occupation.assignmentId') assignmentId,
 f.revision firmRevision,f.body firmBody FROM world63_formal_vacancy_hold_v1 h JOIN world63_formal_job_choice_receipts j ON j.epoch_id=h.epoch_id AND j.epoch_at=h.epoch_at AND j.post_receipt=h.offer_id AND j.ordinal=h.target_ordinal AND j.cid=h.target_cid AND j.generation=h.generation AND j.firm_key=h.firm_key AND j.site_id=h.site_id AND j.shift_start=h.shift_start AND j.shift_end=h.shift_end AND j.wage_quote=h.amount AND j.outcome='candidate-selected'
 JOIN society_pop_members m ON m.epoch_id=j.epoch_id AND m.epoch_at=j.epoch_at AND m.ordinal=j.ordinal AND m.cid=j.cid AND m.generation=j.generation
 JOIN society_npc_economic_principals p ON p.epoch_id=m.epoch_id AND p.epoch_at=m.epoch_at AND p.ordinal=m.ordinal AND p.cid=m.cid AND p.generation=m.generation
 JOIN society_entities f ON f.kind='firms' AND f.entity_id=j.firm_key
 WHERE h.hold_id=? AND h.firm_key=? AND m.source_kind='generated-npc' AND json_extract(m.current_json,'$.lifeState')='active' AND json_extract(m.current_json,'$.occupation.employerId')=j.employer_id AND json_extract(m.current_json,'$.occupation.roleKey')=j.role_key
 AND NOT EXISTS(SELECT 1 FROM world63_formal_vacancy_hold_revocation_v1 z WHERE z.hold_id=h.hold_id) AND NOT EXISTS(SELECT 1 FROM world63_formal_vacancy_hold_release_v1 z WHERE z.hold_id=h.hold_id)`;
const originalObligationTotalSQL="SELECT COALESCE(SUM(amount),0) outstanding FROM world63_formal_vacancy_cash_obligations_v1 WHERE firm_key=?";
const reserveFactFields=['holdId','offerId','holdScope','holdProofs','holdWorldVersion','holdWorldMs','choiceId','epochId','epochAt','ordinal','cid','generation','firmKey','siteId','roleKey','employerId','shiftStart','shiftEnd','amount','choiceWorldVersion','choiceMemberRevision','qualificationReceipt','worksiteReceipt','budgetReceipt','choiceHash','memberRevision','memberBody','memberHash','principalKey','principalRevision','principalBody','assignmentId','firmRevision','firmBody'];
const reserveFactsFence="EXISTS(SELECT 1 FROM ("+nativeWageReserveFactsSQL+") v WHERE json_array("+reserveFactFields.map(k=>"v."+k).join(",")+")=json(?))";
function employerScopeOK(s,actor,firm,h){
 return s?.source==='original-legal-employer-scope-v2'&&s.verified===true&&s.actor===actor&&same(s,firm,['firmKey','firmRevision','firmBody'])&&same(s,h,['epochId','epochAt','worldVersion','worldMs','exactWorldBody'])&&K(s.cid)&&N(s.generation,1)&&H(s.governanceFenceHash)&&['private-owner','system-delegate'].includes(s.kind);
}
const originalFields=['reservationId','principalKey','epochId','epochAt','ordinal','cid','generation','choiceId','assignmentId','firmKey','siteId','shiftStart','shiftEnd','amount','approvalId','worldVersion','worldMs','firmRevision'];
const originalColumns=['reservation_id','principal_key','epoch_id','epoch_at','ordinal','cid','generation','choice_id','assignment_id','firm_key','site_id','shift_start','shift_end','amount','owner_approval_id','world_version','world_ms','firm_revision'];
// Original private factory: authorize is the exact native A2(session) owner,
// not a user-supplied UID. The other callbacks MUST be actual original
// approved authorities; currently nonexistent. No route or binding added.
export function createNativeWageReceiptOwner({authorize,readOriginalAuthSessionFence,verifyOriginalWageApproval,verifySystemEmployerGovernance,verifyCurrentWorksite,verifyOriginalPostEvidence,verifyOriginalReserveEvidence,verifyCurrentApprovedPolicyQuote,verifyOriginalNativeSource,createOriginalSelectedHoldConversion,conversionAuthority,readApprovedHistoricalHoldKeys,verifyCurrentDemandAndWorksite,verifyOriginalApprovedReserveReceipt,readOriginalAuthorityScope},a){
 if(a!==originalNativeWageOwnerAuthority||![authorize,readOriginalAuthSessionFence,verifyOriginalWageApproval,verifySystemEmployerGovernance,verifyCurrentWorksite,verifyOriginalPostEvidence,verifyOriginalReserveEvidence,verifyCurrentApprovedPolicyQuote,verifyOriginalNativeSource,createOriginalSelectedHoldConversion,readApprovedHistoricalHoldKeys,verifyCurrentDemandAndWorksite,verifyOriginalApprovedReserveReceipt,readOriginalAuthorityScope].every(x=>typeof x==='function')||!conversionAuthority)throw Error('original authenticated native owners required');
 [readOriginalAuthSessionFence,verifyOriginalWageApproval,verifySystemEmployerGovernance,verifyCurrentWorksite,verifyOriginalPostEvidence,verifyOriginalReserveEvidence,verifyCurrentApprovedPolicyQuote,verifyOriginalNativeSource,readApprovedHistoricalHoldKeys,verifyCurrentDemandAndWorksite,verifyOriginalApprovedReserveReceipt,readOriginalAuthorityScope]=[readOriginalAuthSessionFence,verifyOriginalWageApproval,verifySystemEmployerGovernance,verifyCurrentWorksite,verifyOriginalPostEvidence,verifyOriginalReserveEvidence,verifyCurrentApprovedPolicyQuote,verifyOriginalNativeSource,readApprovedHistoricalHoldKeys,verifyCurrentDemandAndWorksite,verifyOriginalApprovedReserveReceipt,readOriginalAuthorityScope].map(strictCallback);
 async function issue(request,env,input,kind,auth){
  if(auth!==a)return null;
  try{
   const cmd=readExactRequest(input,kind),db=env?.XILE_DB;if(!cmd||!db?.batch||env.SOCIETY!=='enabled'||!K(env.XILE_OWNER_UID))return null;
   const actor=await authorize(request,env);if(!K(actor)||env.XILE_DB!==db)return null;const session=await readSession(request,env,actor,db,readOriginalAuthSessionFence);if(!session)return null;
   const station=actor===env.XILE_OWNER_UID,h=snapshot(await readHead(db));if(!headOK(h))return null;
   // Original station approval is distinct from shop-admin status; all
   // amounts/rates/delegates below come from this exact private authority,
   // never the raw browser input or a planning/reference model.
   const approval=await verifyOriginalWageApproval(request,env,actor,cmd,h,db);if(!await approvalSnapshotOK(approval))return null;
   if(approval?.source!=='original-explicit-wage-owner-approval-v2'||approval.verified!==true||approval.approved!==true||approval.actor!==actor||approval.kind!==kind||approval.request!==cmd.request||!K(approval.approvalId)||!H(approval.payloadHash)||!same(approval,h,['epochId','epochAt','worldVersion','worldMs','exactWorldBody'])||!N(approval.expiresRealMs,Date.now()+1)||approval.unit!==unit||approval.rule!==rule||((kind==='policy'||kind==='delegation')?approval.approvalKind!=='explicit-station-owner-scope':approval.approvalKind!=='explicit-original-employer-scope')||(kind!=='policy'&&approval.firmKey!==cmd.firmKey))return null;
   const nativeSource=await verifyOriginalNativeSource(env,db);if(nativeSource?.source!=='verified-native-wage-owner-source-r1252'||nativeSource.verified!==true||nativeSource.verifiedFormalDatabase!==true||nativeSource.explicitNativeWageActivationApproved!==true||!H(nativeSource.actualMountedWorkerHash)||nativeSource.formalBindingName!=='XILE_DB'||nativeSource.originalBaseWorkerHash!=='d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b'||nativeSource.conversionModuleBlob!=='ed903ecc247c324a540540c79ae78bc7dd2de334'||!H(nativeSource.formalDatabaseHash))return null;
   const old=await get(db,nativeWageReceiptSQL,actor,cmd.request);
   if(old){
    const src={policy:'original-approved-wage-policy-v1',delegation:'original-system-employer-delegation-v1',quote:'original-employer-approved-wage-v1',post:'original-employer-approved-post-v2',reserve:'original-employer-approved-reserve-receipt-v2'}[kind],prior=await verifiedReceipt(db,actor,cmd.request,src);
    if(!prior||prior.body.originalApprovalId!==approval.approvalId||prior.body.originalApprovalHash!==approval.payloadHash||prior.body.rule!==rule||prior.body.unit!==unit||(kind!=='policy'&&String(prior.body.firmKey??prior.body.firm)!==cmd.firmKey)||(kind==='reserve'&&prior.body.holdId!==cmd.holdId))return Object.freeze({ok:false,replayRequiresOriginalReceiptVerification:true,writes:0});
    if(kind==='post'){const f=parse((await get(db,nativeWageFirmSQL,cmd.firmKey))?.firmBody);if(!Array.isArray(f?.formalPopPosts)||f.formalPopPosts.filter(x=>x.requestId===cmd.request&&x.employerUid===actor&&x.budgetPlan?.quoteReceipt===prior.body.quoteReceipt&&x.budgetPlan?.policyReceipt===prior.body.policyReceipt).length!==1)return Object.freeze({ok:false,replayRequiresOriginalReceiptVerification:true,writes:0});}
    return Object.freeze({ok:true,replayed:true,receiptId:cmd.request,version:prior.row.version,worldMs:prior.row.worldMs,delta:0,authorizesHire:false,authorizesPay:false});
   }
   let firm=null,person=null,delegation=null,policy=null,quote=null,site=null,mapProof=null,reserve=null,postCommit=null,scope=null,body,extra=[],bind=[];
   const add=(f,b)=>{extra.push(f);bind.push(...b)};
   if(kind==='policy'){
    if(!station||!policyRates(approval.approvedRateRows)||!N(approval.expiresWorldMs,h.worldMs+1))return null;
    body=await sealedBody({source:'original-approved-wage-policy-v1',approved:true,request:cmd.request,rule,unit,epochId:h.epochId,epochAt:h.epochAt,effectiveVersion:h.worldVersion+1,effectiveWorldMs:h.worldMs,expiresWorldMs:approval.expiresWorldMs,approvedRateRows:approval.approvedRateRows,originalApprovalId:approval.approvalId,originalApprovalHash:approval.payloadHash,originalApprovalExpiresRealMs:approval.expiresRealMs});
   }else{
    const r=await get(db,nativeWageFirmSQL,cmd.firmKey),f=parse(r?.firmBody);if(!r||!f||!N(r.firmRevision,1)||r.firmRevision>h.worldVersion||f.open!==true||f.sealed||!N(f.cash))return null;
    firm=freeze({...r,firmKey:cmd.firmKey});add(firmFence,[cmd.firmKey,r.firmRevision,r.firmBody]);
    if(kind==='delegation'){
     if(!station||f.owner!=null||f.privateOwner===true||!K(approval.delegateUid)||approval.delegateUid===actor||!K(approval.delegateCid)||!N(approval.delegateGeneration,1)||!Array.isArray(approval.siteIds)||!approval.siteIds.length||approval.siteIds.length>32||!approval.siteIds.every(K)||new Set(approval.siteIds).size!==approval.siteIds.length||!Array.isArray(approval.roleKeys)||!approval.roleKeys.length||!approval.roleKeys.every(x=>typeof x==='string'&&/^base:[0-4]$/.test(x))||new Set(approval.roleKeys).size!==approval.roleKeys.length||!N(approval.maxShiftAmount,1)||!N(approval.maxTotalBudget,approval.maxShiftAmount)||!N(approval.expiresWorldMs,h.worldMs+1))return null;
     // Existing government/legal organization owner MUST verify genuine
     // system employer authority, not flag/cash/ordinary station access.
     scope=await verifySystemEmployerGovernance(request,env,actor,firm,approval,h,db);
     if(scope?.source!=='original-system-employer-governance-v2'||scope.verified!==true||!same(scope,firm,['firmKey','firmRevision','firmBody'])||!same(scope,h,['epochId','epochAt','worldVersion','worldMs','exactWorldBody'])||!K(scope.originalGovernanceReceiptActor)||!K(scope.originalGovernanceReceipt)||!H(scope.governanceFenceHash))return null;
     const gov=await governanceProof(db,h,scope,{...approval,firmKey:cmd.firmKey,city:f.city,sector:f.sector},nativeSource);if(!gov)return null;add(receiptFence,receiptBind(gov));add(expiryFence,[parse(gov.command).expiresRealMs]);add(revokeFence,revocationBind(gov.actor,h,'original-system-employer-governance-revocation-v2',gov.requestId,scope.governanceReceiptPayloadHash));scope=freeze({...scope,gov});
     person=await get(db,nativeWageActorSQL,approval.delegateUid);const p=parse(person?.personBody);
     if(!roleOK(p)||p.cid!==approval.delegateCid||p.generation!==approval.delegateGeneration||person.personRevision>h.worldVersion)return null;add(personFence,[approval.delegateUid,person.personRevision,person.personBody]);
     body=await sealedBody({source:'original-system-employer-delegation-v1',approved:true,request:cmd.request,rule,unit,epochId:h.epochId,epochAt:h.epochAt,firmKey:cmd.firmKey,city:f.city,sector:f.sector,delegateUid:approval.delegateUid,delegateCid:p.cid,delegateGeneration:p.generation,siteIds:approval.siteIds,roleKeys:approval.roleKeys,maxShiftAmount:approval.maxShiftAmount,maxTotalBudget:approval.maxTotalBudget,effectiveVersion:h.worldVersion+1,effectiveWorldMs:h.worldMs,expiresWorldMs:approval.expiresWorldMs,originalApprovalId:approval.approvalId,originalApprovalHash:approval.payloadHash,originalApprovalExpiresRealMs:approval.expiresRealMs,governanceReceiptActor:gov.actor,governanceReceipt:gov.requestId,governanceFenceHash:scope.governanceFenceHash,governanceReceiptPayloadHash:scope.governanceReceiptPayloadHash});
    }else{
     person=await get(db,nativeWageActorSQL,actor);const p=parse(person?.personBody);if(!roleOK(p)||person.personRevision>h.worldVersion)return null;add(personFence,[actor,person.personRevision,person.personBody]);
     if(f.owner===actor&&f.privateOwner===true&&!f.publicOffice){scope=freeze({source:'original-legal-employer-scope-v2',verified:true,actor,kind:'private-owner',cid:p.cid,generation:p.generation,...firm,...h,governanceFenceHash:await hash([actor,p.cid,p.generation,firm,h])})}
     else{
      if(f.owner!=null||f.privateOwner===true||!K(approval.delegationReceipt))return null;
      delegation=await verifiedReceipt(db,env.XILE_OWNER_UID,approval.delegationReceipt,'original-system-employer-delegation-v1');
      const d=delegation?.body;
      if(!d||d.firmKey!==cmd.firmKey||d.city!==f.city||d.sector!==f.sector||d.delegateUid!==actor||d.delegateCid!==p.cid||d.delegateGeneration!==p.generation||!same(d,h,['epochId','epochAt'])||!N(d.expiresWorldMs,h.worldMs+1)||d.effectiveVersion>h.worldVersion||d.effectiveWorldMs>h.worldMs)return null;
      scope=await verifySystemEmployerGovernance(request,env,actor,firm,{...approval,delegation},h,db);
      if(!employerScopeOK(scope,actor,firm,h)||scope.kind!=='system-delegate'||scope.cid!==p.cid||scope.generation!==p.generation||scope.delegationReceipt!==delegation.row.requestId||scope.delegationHash!==d.payloadHash||scope.currentDelegationValid!==true||scope.delegationNotRevoked!==true||!N(scope.delegationUsedBudget)||!N(scope.delegationReservedBudget)||!N(scope.delegationUsedBudget+scope.delegationReservedBudget)||!H(scope.delegationBudgetFenceHash))return null;
      add(receiptFence,receiptBind(delegation.row));add(revokeFence,revocationBind(delegation.row.actor,h,'original-system-employer-delegation-revocation-v1',delegation.row.requestId,d.payloadHash));
      const gov=await governanceProof(db,h,scope,d,nativeSource);if(!gov||gov.actor!==d.governanceReceiptActor||gov.requestId!==d.governanceReceipt||scope.governanceReceiptPayloadHash!==d.governanceReceiptPayloadHash)return null;add(receiptFence,receiptBind(gov));add(expiryFence,[parse(gov.command).expiresRealMs]);add(revokeFence,revocationBind(gov.actor,h,'original-system-employer-governance-revocation-v2',gov.requestId,d.governanceReceiptPayloadHash));
     }
     if(!K(approval.policyReceipt)||!N(approval.amount,1)||approval.amount>10000000||!K(approval.roleKey)||!K(approval.siteId)||!K(approval.districtId)||!N(approval.shiftStart,h.worldMs+1)||!N(approval.shiftStart+shiftMs)||f.hiring!==true||f.cash<approval.amount)return null;
     policy=await verifiedReceipt(db,env.XILE_OWNER_UID,approval.policyReceipt,'original-approved-wage-policy-v1');
     if(!livePolicy(policy,h,env.XILE_OWNER_UID))return null;add(receiptFence,receiptBind(policy.row));add(revokeFence,revocationBind(policy.row.actor,h,'original-wage-policy-revocation-v1',policy.row.requestId,policy.body.payloadHash));
     const rate=policy.body.approvedRateRows.find(x=>rateId(x)===rateId({city:f.city,districtId:approval.districtId,sector:f.sector,roleKey:approval.roleKey}));
     if(!rate||approval.amount<rate.floor||approval.amount>rate.ceiling||approval.shiftStart+shiftMs>policy.body.expiresWorldMs)return null;
     if(delegation&&(!Array.isArray(delegation.body.siteIds)||!Array.isArray(delegation.body.roleKeys)||!delegation.body.siteIds.includes(approval.siteId)||!delegation.body.roleKeys.includes(approval.roleKey)||approval.amount>delegation.body.maxShiftAmount||approval.shiftStart+shiftMs>delegation.body.expiresWorldMs||scope.delegationUsedBudget+scope.delegationReservedBudget+(kind==='reserve'?0:approval.amount)>delegation.body.maxTotalBudget))return null;
     site=await verifyCurrentWorksite(request,env,scope,approval,h,db);
     if(site?.source!=='original-current-signed-worksite-owner-v2'||site.verified!==true||site.currentMap!==true||site.signedMapVerified!==true||!N(site.capacity,1)||!same(site,firm,['firmKey','firmRevision','firmBody'])||!same(site,h,['epochId','epochAt','worldVersion','worldMs','exactWorldBody'])||site.siteId!==approval.siteId||site.roleKey!==approval.roleKey||site.districtId!==approval.districtId||!K(site.mapRevision)||!H(site.worksiteFenceHash))return null;
     mapProof=await mapHeadProof(db,h,site,nativeSource);if(!mapProof)return null;add(receiptFence,receiptBind(mapProof.receipt));add(expiryFence,[mapProof.expiresRealMs]);add(revokeFence,revocationBind(mapProof.receipt.actor,h,'original-signed-map-revocation-v1',mapProof.receipt.requestId,mapProof.payloadHash));
     if(kind==='quote'){
      const outstanding=(await get(db,originalObligationTotalSQL,cmd.firmKey))?.outstanding;if(!N(outstanding)||!N(outstanding+approval.amount)||outstanding+approval.amount>f.cash)return null;add(obligationFence,[cmd.firmKey,outstanding]);
      body=await sealedBody({source:'original-employer-approved-wage-v1',approved:true,request:cmd.request,rule,unit,epochId:h.epochId,epochAt:h.epochAt,firmKey:cmd.firmKey,city:f.city,districtId:approval.districtId,sector:f.sector,roleKey:approval.roleKey,siteId:approval.siteId,shiftStart:approval.shiftStart,shiftMs,amount:approval.amount,effectiveVersion:h.worldVersion+1,effectiveWorldMs:h.worldMs,policyReceipt:policy.row.requestId,policyHash:policy.body.payloadHash,employerUid:actor,employerCid:p.cid,employerGeneration:p.generation,delegationReceipt:delegation?.row.requestId??null,originalApprovalId:approval.approvalId,originalApprovalHash:approval.payloadHash,originalApprovalExpiresRealMs:approval.expiresRealMs,mapRevision:site.mapRevision,worksiteFenceHash:site.worksiteFenceHash});
     }else{
      quote=await verifiedReceipt(db,actor,approval.quoteReceipt,'original-employer-approved-wage-v1');
      if(!quote||!same(quote.body,h,['epochId','epochAt'])||quote.body.rule!==rule||quote.body.unit!==unit||quote.body.firmKey!==cmd.firmKey||quote.body.siteId!==approval.siteId||quote.body.roleKey!==approval.roleKey||quote.body.shiftStart!==approval.shiftStart||quote.body.shiftMs!==shiftMs||quote.body.amount!==approval.amount||quote.body.policyReceipt!==policy.row.requestId||quote.body.policyHash!==policy.body.payloadHash||quote.body.employerCid!==p.cid||quote.body.employerGeneration!==p.generation||quote.body.delegationReceipt!==(delegation?.row.requestId??null)||!N(quote.body.effectiveVersion,policy.body.effectiveVersion)||quote.body.effectiveVersion>h.worldVersion||!N(quote.body.effectiveWorldMs,policy.body.effectiveWorldMs)||quote.body.effectiveWorldMs>h.worldMs)return null;
      add(receiptFence,receiptBind(quote.row));add(revokeFence,revocationBind(quote.row.actor,h,'original-employer-quote-revocation-v1',quote.row.requestId,quote.body.payloadHash));
      if(kind==='post'){
       if(!N(approval.targetOrdinal,1)||approval.targetOrdinal>25000000||!K(approval.rangeApprovalId)||!K(approval.demandReceiptId)||!H(approval.scopeHash)||!N(f.stock,1)||!Array.isArray(f.staff)||!Array.isArray(f.formalPopPosts??[])||(f.formalPopPosts??[]).length>=128)return null;
       const target=snapshot(await get(db,nativeWagePostTargetSQL,h.epochId,h.epochAt,approval.targetOrdinal));
       if(!target||!K(target.cid)||target.generation!==1||!N(target.memberRevision,1)||!H(target.memberHash))return null;add(memberFence,memberBind(target));
       const demands=(await db.prepare(nativeWageDemandSQL).bind(approval.demandReceiptId,Number(cmd.firmKey)).all()).results,demand=demands.length===1?snapshot(demands[0]):null,dc=parse(demand?.command);
       if(!demand||!dc||dc.request!==approval.demandReceiptId||!N(dc.price,1)||demand.delta!==-dc.price||demand.version>h.worldVersion||demand.worldMs>h.worldMs||h.worldMs-demand.worldMs>86400000)return null;add(receiptFence,receiptBind(demand));
       const posts=f.formalPopPosts??[];
       if(posts.some(x=>!N(x.shiftEnd)||!N(x.shiftStart)||!N(x.budgetPlan?.amount,1)||x.requestId===cmd.request||x.shiftEnd>h.worldMs&&(x.ordinal===approval.targetOrdinal||x.siteId===approval.siteId&&x.shiftStart<approval.shiftStart+shiftMs&&approval.shiftStart<x.shiftEnd)))return null;
       const obligationTotal=(await get(db,originalObligationTotalSQL,cmd.firmKey))?.outstanding;if(!N(obligationTotal))return null;add(obligationFence,[cmd.firmKey,obligationTotal]);
       const actual=await verifyOriginalPostEvidence(request,env,scope,target,policy,quote,site,demand,approval,h,db);
       if(actual?.source!=='original-current-formal-targeted-post-owner-v2'||actual.verified!==true||!same(actual,target,['epochId','epochAt','ordinal','cid','generation','memberRevision','memberBody','memberHash'])||actual.rangeApprovalId!==approval.rangeApprovalId||actual.actualDemandReceipt!==demand.requestId||actual.scopeHash!==approval.scopeHash||!K(actual.qualificationReceipt)||actual.actualDemandVerified!==true||actual.actualWorksiteVerified!==true||actual.actualAdmissionVerified!==true||actual.actualQualificationVerified!==true||actual.roleAndStaffFree!==true||actual.actualOutstanding!==obligationTotal||actual.conditionalPostsNotDoubleCounted!==true||!H(actual.exactObligationsFenceHash)||!N(actual.outstandingIncludingConditionalPosts,obligationTotal)||!N(actual.outstandingIncludingConditionalPosts+approval.amount)||actual.outstandingIncludingConditionalPosts+approval.amount>f.cash||!H(actual.postFenceHash))return null;
       const demandProof={source:'player-shop-ledger-v1',reference:demand.requestId,at:demand.worldMs,price:dc.price};
       const roleIndex=Number(approval.roleKey.slice(5));if(!/^base:[0-4]$/.test(approval.roleKey)||!N(roleIndex)||roleIndex>=5)return null;
       const post={requestId:cmd.request,employerUid:actor,ordinal:target.ordinal,rangeApprovalId:approval.rangeApprovalId,roleKey:approval.roleKey,baseRole:roleIndex,siteId:approval.siteId,shiftStart:approval.shiftStart,shiftEnd:approval.shiftStart+shiftMs,issuedAt:h.worldMs,
        budgetPlan:{amount:approval.amount,scopeHash:approval.scopeHash,kind:'conditional-entry-earmark-no-wage-claim',policyReceipt:policy.row.requestId,policyHash:policy.body.payloadHash,quoteReceipt:quote.row.requestId,quoteHash:quote.body.payloadHash,unit,rule},source:'original-employer-approved-post-v2',demandProof};
       postCommit={target,demand,actual,obligationTotal,post,nextFirmBody:JSON.stringify({...f,formalPopPosts:[...posts,post]})};
       body=await sealedBody({type:'works',op:'formal-post-generated',source:'original-employer-approved-post-v2',approved:true,request:cmd.request,firm:Number(cmd.firmKey),roleIndex,ordinal:target.ordinal,city:f.city,roleKey:approval.roleKey,rangeApprovalId:approval.rangeApprovalId,shiftStart:approval.shiftStart,shiftEnd:approval.shiftStart+shiftMs,scopeHash:approval.scopeHash,demandReceiptId:demand.requestId,demandSource:demandProof.source,demandProof,budgetMax:approval.amount,policyReceipt:policy.row.requestId,policyHash:policy.body.payloadHash,quoteReceipt:quote.row.requestId,quoteHash:quote.body.payloadHash,rule,unit,originalApprovalId:approval.approvalId,originalApprovalHash:approval.payloadHash,originalApprovalExpiresRealMs:approval.expiresRealMs,postFenceHash:actual.postFenceHash});
      }else{
      const rows=(await db.prepare(nativeWageReserveFactsSQL).bind(cmd.holdId,cmd.firmKey).all()).results;
      if(rows.length!==1)return null;reserve=snapshot(rows[0]);
      if(!same(reserve,h,['epochId','epochAt'])||!same(reserve,firm,['firmKey','firmRevision','firmBody'])||reserve.siteId!==approval.siteId||reserve.roleKey!==approval.roleKey||reserve.shiftStart!==approval.shiftStart||reserve.shiftEnd!==approval.shiftStart+shiftMs||reserve.amount!==approval.amount||!K(reserve.qualificationReceipt)||!K(reserve.worksiteReceipt)||!K(reserve.budgetReceipt)||!K(reserve.assignmentId)||reserve.generation!==1)return null;
      const obligationTotal=(await get(db,originalObligationTotalSQL,cmd.firmKey))?.outstanding;if(!N(obligationTotal,reserve.amount))return null;add(obligationFence,[cmd.firmKey,obligationTotal]);
      const actual=await verifyOriginalReserveEvidence(request,env,scope,reserve,policy,quote,site,approval,h,db);
      if(actual?.source!=='original-real-selected-hold-reserve-evidence-v2'||actual.verified!==true||!same(actual,reserve,reserveFactFields)||actual.actualDemandVerified!==true||actual.actualWorksiteVerified!==true||actual.threeOriginalOwnersVerified!==true||actual.newQuoteVerified!==true||actual.currentPolicyVerified!==true||!H(actual.reserveFenceHash)||actual.totalOutstanding!==obligationTotal||!H(actual.exactObligationsFenceHash)||actual.totalOutstanding>f.cash||actual.selectedHoldAlreadyCounted!==true||actual.nativeGuardSchemaAuthorized!==true||!H(actual.nativeGuardSchemaHash)||delegation&&(!N(actual.delegationTotalOutstanding,approval.amount)||actual.delegationTotalOutstanding>delegation.body.maxTotalBudget))return null;
      const reservationId='npc-wage-reservation:'+await (async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)))),b=>b.toString(16).padStart(2,'0')).join(''))([reserve.epochId,reserve.epochAt,reserve.choiceId,reserve.cid,reserve.generation,reserve.assignmentId]);
      body=await sealedBody({type:'formalNpcWageReserve',source:'original-employer-approved-reserve-receipt-v2',approved:true,request:cmd.request,rule,unit,epochId:h.epochId,epochAt:h.epochAt,holdId:reserve.holdId,choiceId:reserve.choiceId,ordinal:reserve.ordinal,cid:reserve.cid,generation:reserve.generation,principalKey:reserve.principalKey,assignmentId:reserve.assignmentId,firmKey:cmd.firmKey,firmRevision:r.firmRevision,memberRevision:reserve.memberRevision,worldVersion:h.worldVersion+1,worldMs:h.worldMs,siteId:reserve.siteId,roleKey:reserve.roleKey,shiftStart:reserve.shiftStart,shiftEnd:reserve.shiftEnd,amount:reserve.amount,qualificationReceipt:reserve.qualificationReceipt,worksiteReceipt:reserve.worksiteReceipt,budgetReceipt:reserve.budgetReceipt,policyActor:policy.row.actor,policyReceipt:policy.row.requestId,policyHash:policy.body.payloadHash,quoteReceipt:quote.row.requestId,quoteHash:quote.body.payloadHash,reservationId,originalApprovalId:approval.approvalId,originalApprovalHash:approval.payloadHash,originalApprovalExpiresRealMs:approval.expiresRealMs,reserveFenceHash:actual.reserveFenceHash});
      reserve={row:reserve,actual,obligationTotal};
      }
     }
    }
   }
   // Reverify actual policy/quote approval and native source before original CAS.
   if(env.XILE_DB!==db||await authorize(request,env)!==actor||!eq(h,await readHead(db))||!eq(approval,await verifyOriginalWageApproval(request,env,actor,cmd,h,db))||station!== (actor===env.XILE_OWNER_UID)||Date.now()>=approval.expiresRealMs)return null;
   if(firm&&!eq({firmRevision:firm.firmRevision,firmBody:firm.firmBody},await get(db,nativeWageFirmSQL,firm.firmKey)))return null;
   if(person&&!eq(person,await get(db,nativeWageActorSQL,kind==='delegation'?approval.delegateUid:actor)))return null;
   if(policy&&!eq(policy,await verifiedReceipt(db,policy.row.actor,policy.row.requestId,policy.body.source))||quote&&!eq(quote,await verifiedReceipt(db,quote.row.actor,quote.row.requestId,quote.body.source))||delegation&&!eq(delegation,await verifiedReceipt(db,delegation.row.actor,delegation.row.requestId,delegation.body.source)))return null;
   if(site&&!eq(site,await verifyCurrentWorksite(request,env,scope,approval,h,db)))return null;
   if(kind==='delegation'&&!eq({...scope,gov:undefined},{...await verifySystemEmployerGovernance(request,env,actor,firm,approval,h,db),gov:undefined}))return null;
   if(delegation&&!eq(scope,await verifySystemEmployerGovernance(request,env,actor,firm,{...approval,delegation},h,db)))return null;
   if(policy||quote){
    const approved=await verifyCurrentApprovedPolicyQuote(request,env,scope,policy,quote,approval,h,db);
    if(approved?.source!=='original-current-approved-wage-policy-quote-v2'||approved.verified!==true||approved.currentPolicyReceipt!==policy.row.requestId||approved.currentPolicyHash!==policy.body.payloadHash||approved.currentQuoteReceipt!==(quote?.row.requestId??null)||approved.currentQuoteHash!==(quote?.body.payloadHash??null)||!same(approved,h,['epochId','epochAt','worldVersion','worldMs','exactWorldBody'])||approved.revoked!==false||!H(approved.currentApprovalFenceHash))return null;
    if(!eq(approved,await verifyCurrentApprovedPolicyQuote(request,env,scope,policy,quote,approval,h,db)))return null;
   }
   if(postCommit){
    if((await get(db,originalObligationTotalSQL,cmd.firmKey))?.outstanding!==postCommit.obligationTotal||!eq(postCommit.target,await get(db,nativeWagePostTargetSQL,h.epochId,h.epochAt,approval.targetOrdinal))||!eq(postCommit.demand,await get(db,nativeWageReceiptSQL,postCommit.demand.actor,postCommit.demand.requestId))||
     !eq(postCommit.actual,await verifyOriginalPostEvidence(request,env,scope,postCommit.target,policy,quote,site,postCommit.demand,approval,h,db)))return null;
   }
   if(reserve){
    const rows=(await db.prepare(nativeWageReserveFactsSQL).bind(cmd.holdId,cmd.firmKey).all()).results;
    if((await get(db,originalObligationTotalSQL,cmd.firmKey))?.outstanding!==reserve.obligationTotal||rows.length!==1||!eq(reserve.row,rows[0])||!eq(reserve.actual,await verifyOriginalReserveEvidence(request,env,scope,reserve.row,policy,quote,site,approval,h,db)))return null;
   }
   if(env.XILE_DB!==db||Date.now()>=approval.expiresRealMs||!eq(nativeSource,await verifyOriginalNativeSource(env,db))||!eq(session,await readSession(request,env,actor,db,readOriginalAuthSessionFence))||mapProof&&!eq(mapProof,await mapHeadProof(db,h,site,nativeSource)))return null;
   // The actual write is express, original native transaction only.
   // Currently no caller may reach it. Reserve evidence is added to the
   // same receipt version predicate, not a subsequent unchecked SELECT.
   let statements;
   if(reserve){
    const ver=h.worldVersion+1;
    statements=[db.prepare("INSERT INTO society_receipts VALUES(?,?,?,0,CASE WHEN "+worldFence+" AND "+sessionFence+" AND "+expiryFence+extra.map(x=>" AND "+x).join("")+" AND "+reserveFactsFence+" THEN ? ELSE -1 END,?)").bind(actor,cmd.request,JSON.stringify(body),...worldBind(h),...sessionBind(session),approval.expiresRealMs,...bind,cmd.holdId,cmd.firmKey,JSON.stringify(reserveFactFields.map(k=>reserve.row[k])),ver,h.worldMs),db.prepare("INSERT OR REPLACE INTO society_world VALUES(1,?,?)").bind(ver,h.exactWorldBody)];
   }else statements=nativeWageReceiptCAS(db,actor,cmd.request,body,h,session,approval.expiresRealMs,extra,bind,a);
   if(!statements)return null;
   if(postCommit)statements.splice(1,0,db.prepare("UPDATE society_entities SET body=?,revision=? WHERE kind='firms' AND entity_id=? AND revision=? AND body=? AND EXISTS(SELECT 1 FROM society_receipts WHERE actor=? AND request_id=? AND version=?)").bind(postCommit.nextFirmBody,h.worldVersion+1,firm.firmKey,firm.firmRevision,firm.firmBody,actor,cmd.request,h.worldVersion+1));
   let commitUncertain=false;try{await db.batch(statements)}catch{commitUncertain=true}
   const receipt=await verifiedReceipt(db,actor,cmd.request,body.source);
   if(!receipt||!eq(receipt.body,body)||receipt.row.version!==h.worldVersion+1||receipt.row.worldMs!==h.worldMs)return Object.freeze({ok:false,requiresOriginalReceiptRecheck:true,authorizesPay:false});
   if(postCommit){const latest=parse((await get(db,nativeWageFirmSQL,firm.firmKey))?.firmBody);if(!Array.isArray(latest?.formalPopPosts)||latest.formalPopPosts.filter(x=>x.requestId===cmd.request&&eq(x,postCommit.post)).length!==1)return Object.freeze({ok:false,requiresOriginalReceiptRecheck:true,authorizesPay:false});}
   return Object.freeze({ok:true,replayed:commitUncertain,receiptId:cmd.request,version:receipt.row.version,worldMs:receipt.row.worldMs,delta:0,authorizesHire:false,authorizesPay:false});
  }catch{return null}
 }
 // Read-only native replay of an already committed exact pair. Does not
 // create/resurrect a reservation or treat a lone receipt as conversion.
 async function readConvertedPair(db,actor,holdId,approvalId){
  const prior=await verifiedReceipt(db,actor,approvalId,'original-employer-approved-reserve-receipt-v2');
  if(!prior||prior.body.type!=='formalNpcWageReserve'||prior.body.holdId!==holdId||prior.body.rule!==rule||prior.body.unit!==unit||prior.row.version!==prior.body.worldVersion||prior.row.worldMs!==prior.body.worldMs||!K(prior.body.reservationId))return null;
  const row={...prior.body,approvalId};
  const pair=await get(db,"SELECT "+originalColumns.map((k,i)=>"r."+k+" "+originalFields[i]).join(",")+",z.hold_id releasedHold,z.approval_receipt releaseApproval,z.world_version releaseVersion,z.world_ms releaseWorldMs FROM world63_npc_wage_reservations r JOIN world63_formal_vacancy_hold_release_v1 z ON z.hold_id=? WHERE r.reservation_id=?",holdId,row.reservationId);
  if(!same(pair,row,originalFields)||pair.releasedHold!==holdId||pair.releaseApproval!==approvalId||pair.releaseVersion!==row.worldVersion||pair.releaseWorldMs!==row.worldMs)return null;
  return Object.freeze({ok:true,replayed:true,reservationId:row.reservationId,holdReleased:true,amount:row.amount,bankDelta:0,authorizesHire:false,authorizesPay:false});
 }
 // Native selected conversion is connected to the exact #2419 reviewed
 // factory with original owner callbacks, no separate release or new ledger.
 // Only genuine selected holds are supported. New no-hold reserve paths
 // remain closed until an independently authorized original owner and
 // new quote/qualification/native proof are implemented; universal guard
 // from #2419 is still mandatory. Historical existing pay/release unchanged.
 async function convert(request,env,holdId,approvalId,auth){
  if(auth!==a||!H(holdId)||!K(approvalId))return null;
  try{
   const db=env?.XILE_DB;if(!db?.batch||env.SOCIETY!=='enabled')return null;
   const actor=await authorize(request,env);if(!K(actor))return null;const session=await readSession(request,env,actor,db,readOriginalAuthSessionFence);if(!session)return null;
   const nativeSource=await verifyOriginalNativeSource(env,db);if(nativeSource?.source!=='verified-native-wage-owner-source-r1252'||nativeSource.verified!==true||nativeSource.verifiedFormalDatabase!==true||nativeSource.explicitNativeWageActivationApproved!==true||!H(nativeSource.actualMountedWorkerHash)||nativeSource.formalBindingName!=='XILE_DB'||nativeSource.originalBaseWorkerHash!=='d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b'||nativeSource.conversionModuleBlob!=='ed903ecc247c324a540540c79ae78bc7dd2de334'||!H(nativeSource.formalDatabaseHash))return null;
   const tx=Object.freeze({}),transactions=new WeakMap;transactions.set(tx,{db,actor,holdId,approvalId});
   const core=createOriginalSelectedHoldConversion({
    readOriginalAuthorityScope:async(e,h,id,d)=>{
     if(e!==env||d!==db||h!==holdId||id!==approvalId||await authorize(request,e)!==actor)return null;
     const s=await readOriginalAuthorityScope(request,e,h,id,d);
     return s?.ownerUid===actor&&s.formalDatabaseHash===nativeSource.formalDatabaseHash?s:null;
    },
    readApprovedHistoricalHoldKeys,verifyCurrentDemandAndWorksite,verifyOriginalApprovedReserveReceipt,
    verifyNativeConversionCAS:async(e,t,plan,d)=>{
     const q=transactions.get(t);if(e!==env||d!==db||!q||q.db!==db||q.actor!==actor||plan.row.ownerUid!==actor||plan.row.holdId!==holdId||plan.row.approvalId!==approvalId||await authorize(request,e)!==actor||e.XILE_DB!==d)return null;
     return {source:'original-reservation-hold-atomic-cas-v2',verified:true,transaction:t,db:d,plan,casFenceHash:await hash([plan.row,plan.newApproval,plan.reservationValues]),sameOriginalReservationInsertAndRelease:true};
    }
   },conversionAuthority);
   const token=await core.prepare(env,holdId,approvalId,conversionAuthority);if(!token)return await readConvertedPair(db,actor,holdId,approvalId);
   const result=await core.consume(token,env,tx,conversionAuthority);transactions.delete(tx);
   if(!result||result.schema!=='original-selected-hold-conversion-required-cas-v2'||await authorize(request,env)!==actor||env.XILE_DB!==db||!eq(nativeSource,await verifyOriginalNativeSource(env,db)))return null;
   const p=result.plan,row=p.row,v=p.reservationValues;
   if(!Array.isArray(v)||v.length!==18||!eq(v,originalFields.map(k=>row[k]))||row.ownerUid!==actor)return null;
   // Original #915 INSERT with exact source recheck in same statement. The
   // reviewed #2419 AFTER trigger inserts corresponding original hold release
   // atomically. No direct release INSERT here, no bank or cash mutation.
   const h=freeze({worldVersion:row.worldVersion,worldMs:row.worldMs,epochId:row.epochId,epochAt:row.epochAt,exactWorldBody:row.exactWorldBody}),approvalBody=parse(row.approvalBody);
   if(!headOK(h)||!N(approvalBody?.originalApprovalExpiresRealMs,Date.now()+1)||!eq(h,await readHead(db))||!eq(session,await readSession(request,env,actor,db,readOriginalAuthSessionFence)))return null;
   const map=await mapHeadProof(db,h,p.current,nativeSource);if(!map)return null;
   const quoteBody=parse(p.newApproval.quoteBody),person=snapshot(await get(db,nativeWageActorSQL,actor)),identity=parse(person?.personBody),f=parse(row.firmBody);
   if(!f||!roleOK(identity)||identity.cid!==quoteBody?.employerCid||identity.generation!==quoteBody?.employerGeneration)return null;
   const policy=await verifiedReceipt(db,p.newApproval.policyActor,row.policyReceipt,'original-approved-wage-policy-v1'),quote=await verifiedReceipt(db,actor,row.quoteReceipt,'original-employer-approved-wage-v1');
   if(!policy||!quote||policy.row.command!==p.newApproval.policyBody||quote.row.command!==p.newApproval.quoteBody||policy.body.payloadHash!==row.policyHash||quote.body.payloadHash!==row.quoteHash)return null;
   const nativePredicates=[worldFence,sessionFence,expiryFence,personFence,receiptFence,expiryFence,revokeFence,receiptFence,revokeFence,receiptFence,revokeFence],nativeBinds=[...worldBind(h),...sessionBind(session),approvalBody.originalApprovalExpiresRealMs,actor,person.personRevision,person.personBody,...receiptBind(map.receipt),map.expiresRealMs,...revocationBind(map.receipt.actor,h,'original-signed-map-revocation-v1',map.receipt.requestId,map.payloadHash),...receiptBind(policy.row),...revocationBind(policy.row.actor,h,'original-wage-policy-revocation-v1',policy.row.requestId,policy.body.payloadHash),...receiptBind(quote.row),...revocationBind(quote.row.actor,h,'original-employer-quote-revocation-v1',quote.row.requestId,quote.body.payloadHash)];
   if(f.owner!==actor||f.privateOwner!==true||f.publicOffice){
    if(f.owner!=null||f.privateOwner===true||!K(quoteBody.delegationReceipt))return null;
    const d=await verifiedReceipt(db,env.XILE_OWNER_UID,quoteBody.delegationReceipt,'original-system-employer-delegation-v1'),v=d?.body;
    if(!v||v.delegateUid!==actor||v.delegateCid!==identity.cid||v.delegateGeneration!==identity.generation||v.firmKey!==row.firmKey||!same(v,h,['epochId','epochAt'])||!N(v.expiresWorldMs,h.worldMs+1)||!Array.isArray(v.siteIds)||!v.siteIds.includes(row.siteId)||!Array.isArray(v.roleKeys)||!v.roleKeys.includes(row.roleKey)||row.amount>v.maxShiftAmount||p.authority.currentDelegationValid!==true||p.authority.delegationNotRevoked!==true||p.authority.delegationReceipt!==d.row.requestId||p.authority.delegationHash!==v.payloadHash)return null;
    const gov=await governanceProof(db,h,p.authority,v,nativeSource);if(!gov||gov.actor!==v.governanceReceiptActor||gov.requestId!==v.governanceReceipt||p.authority.governanceReceiptPayloadHash!==v.governanceReceiptPayloadHash)return null;
    nativePredicates.push(receiptFence,revokeFence,receiptFence,expiryFence,revokeFence);nativeBinds.push(...receiptBind(d.row),...revocationBind(d.row.actor,h,'original-system-employer-delegation-revocation-v1',d.row.requestId,v.payloadHash),...receiptBind(gov),parse(gov.command).expiresRealMs,...revocationBind(gov.actor,h,'original-system-employer-governance-revocation-v2',gov.requestId,v.governanceReceiptPayloadHash));
   }
   if(env.XILE_DB!==db||!eq(session,await readSession(request,env,actor,db,readOriginalAuthSessionFence))||!eq(map,await mapHeadProof(db,h,p.current,nativeSource)))return null;
   const selectedFields=[...originalFields,'holdId','holdScope','holdProofs','memberBody','memberRevision','firmBody','exactWorldBody','approvalBody','quoteHash','policyHash'];
   const generalFields=[...originalFields,'holdId','approvalBody','policyActor','policyBody','quoteBody','qualificationReceipt','worksiteReceipt','budgetReceipt'];
   const condition=nativePredicates.join(" AND ")+" AND EXISTS(SELECT 1 FROM world63_selected_hold_conversion_source_v2 WHERE json_array("+selectedFields.join(",")+")=json(?)) AND EXISTS(SELECT 1 FROM world63_original_new_wage_approval_v2 WHERE json_array("+generalFields.join(",")+")=json(?))";
   const marks=v.map((_,i)=>i===15?"CASE WHEN "+condition+" THEN ? ELSE -1 END":"?").join(",");
   const args=[...v.slice(0,15),...nativeBinds,JSON.stringify(selectedFields.map(k=>row[k])),JSON.stringify(generalFields.map(k=>p.newApproval[k])),...v.slice(15)];
   let uncertain=false;try{await db.batch([db.prepare("INSERT INTO world63_npc_wage_reservations("+originalColumns.join(",")+") VALUES("+marks+")").bind(...args)])}catch{uncertain=true}
   const pair=await get(db,"SELECT "+originalColumns.map((k,i)=>"r."+k+" "+originalFields[i]).join(",")+",z.hold_id releasedHold,z.approval_receipt releaseApproval,z.world_version releaseVersion,z.world_ms releaseWorldMs FROM world63_npc_wage_reservations r JOIN world63_formal_vacancy_hold_release_v1 z ON z.hold_id=? WHERE r.reservation_id=?",holdId,row.reservationId);
   if(!same(pair,row,originalFields)||pair.releasedHold!==holdId||pair.releaseApproval!==approvalId||pair.releaseVersion!==row.worldVersion||pair.releaseWorldMs!==row.worldMs)return Object.freeze({ok:false,requiresExactOriginalPairRecheck:true,authorizesPay:false});
   return Object.freeze({ok:true,replayed:uncertain,reservationId:row.reservationId,holdReleased:true,amount:row.amount,bankDelta:0,authorizesHire:false,authorizesPay:false});
  }catch{return null}
 }
 return Object.freeze({issue,convert});
}
