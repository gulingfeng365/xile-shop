// Prospective original station-signed institutional employer. No new user,
// NPC, bank account, role, wallet or ledger. Receipt actor logical institution;
// authenticated station signatory stays real and distinct. No runtime mount.
export const stationInstitutionalEmployerAuthority=Symbol('private original institutional employer owner');
const K=x=>typeof x==='string'&&x.length>0&&x.length<=200&&x.trim()===x,N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])]))):x;
const enc=x=>new TextEncoder().encode(JSON.stringify(canon(x))),hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join(''),unhex=x=>typeof x==='string'&&/^(?:[0-9a-f]{2})+$/.test(x)?Uint8Array.from(x.match(/../g),b=>parseInt(b,16)):null;
const hash=async x=>hex(await crypto.subtle.digest('SHA-256',enc(x)));
const parse=x=>{try{return JSON.parse(x)}catch{return null}},eq=(a,b)=>JSON.stringify(canon(a))===JSON.stringify(canon(b)),same=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]),exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
function snap(x){
 const active=new Set();function copy(v){if(v===null||typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))return v;if(!v||typeof v!=='object'||active.has(v))throw Error('nonplain institutional source');
 active.add(v);const a=Array.isArray(v),p=Object.getPrototypeOf(v),d=Object.getOwnPropertyDescriptors(v),ks=Reflect.ownKeys(d);if(a?p!==Array.prototype:p!==Object.prototype&&p!==null)throw Error('nonplain institutional source');if(ks.some(k=>typeof k!=='string'||!Object.hasOwn(d[k],'value')||k!=='length'&&!d[k].enumerable))throw Error('live institutional source');
 let out;if(a){const n=d.length.value;if(!N(n)||ks.length!==n+1)throw Error('sparse institutional source');out=Array.from({length:n},(_,i)=>{if(!d[String(i)])throw Error('sparse institutional source');return copy(d[String(i)].value)})}else out=Object.fromEntries(ks.sort().map(k=>[k,copy(d[k].value)]));active.delete(v);return Object.freeze(out)}return copy(x)
}
const get=(db,s,...a)=>db.prepare(s).bind(...a).first();
const source='original-station-signed-institutional-employer-v1',domain='formal-system-employer-institution';
const payloadFields=['formalDatabaseHash','epochId','epochAt','firmKey','city','sector','firmIdentityHash','institutionPrincipal','stationUid','roleKeys','siteIds','maxShiftAmount','maxTotalBudget','effectiveVersion','effectiveWorldMs','expiresWorldMs','expiresRealMs','originalStationScopeApprovalId','originalStationScopeApprovalHash'];
const receiptSQL="SELECT actor,request_id requestId,command,delta,version,world_ms worldMs FROM society_receipts WHERE actor=? AND request_id=?";
export const originalInstitutionNoAccountSQL="SELECT NOT EXISTS(SELECT 1 FROM users WHERE id=?) AND NOT EXISTS(SELECT 1 FROM society_entities WHERE kind IN ('people','npcs') AND entity_id=?) AND NOT EXISTS(SELECT 1 FROM bank_accounts WHERE user_id=? OR npc_principal_key=?) AND NOT EXISTS(SELECT 1 FROM society_npc_economic_principals WHERE principal_key=?) noAccount";
const noAccountBind=p=>[p,p,p,p,p];
const noAccount=async(db,p)=>(await get(db,originalInstitutionNoAccountSQL,...noAccountBind(p)))?.noAccount===1;
const revocationSQL="SELECT 1 bad FROM society_receipts r WHERE r.actor=? AND r.delta=0 AND r.version<=? AND json_array(json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.source'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.type'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.authorityDomain'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.epochId'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.epochAt'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.institutionPrincipal'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.revokedReceipt'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.revokedPayloadHash'))=json(?) LIMIT 1";
// Renewal/transfer requires its own native cumulative budget owner. Until then, one lifetime grant per seed slot across ALL original epochs; no renewed authority until prior-epoch actual liabilities and original owner continuity are explicitly resolved.
export const originalInstitutionHistorySQL="SELECT COUNT(*) total FROM society_receipts r WHERE r.delta=0 AND json_array(json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.source'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.type'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.authorityDomain'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.payload.firmKey'))=json(?)";
const historyBind=(h,f)=>[JSON.stringify([source,'formalInstitutionalEmployerAuthorization',domain,f.firmKey])];
const historyCount=async(db,h,f)=>(await get(db,originalInstitutionHistorySQL,...historyBind(h,f)))?.total;
const revokeBind=(p,h,id,payloadHash)=>[p.stationUid,h.worldVersion,JSON.stringify(['original-station-institutional-employer-revocation-v1','formalInstitutionalEmployerRevocation',domain,p.epochId,p.epochAt,p.institutionPrincipal,id,payloadHash])];
const epochSQL="SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1";
export const originalInstitutionHeadSQL="SELECT w.version worldVersion,w.body exactWorldBody,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN ("+epochSQL+") e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2";
export const originalInstitutionFirmSQL="SELECT entity_id firmKey,revision firmRevision,body firmBody FROM society_entities WHERE kind='firms' AND entity_id=?";
const worldFence="EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=? AND body=?) AND EXISTS(SELECT 1 FROM ("+epochSQL+") e WHERE e.request_id=? AND e.world_ms=?)";
const firmFence="EXISTS(SELECT 1 FROM society_entities WHERE kind='firms' AND entity_id=? AND revision=? AND body=?)";
const sessionFence="EXISTS(SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.user_id=? AND s.expires_at=? AND s.created_at=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now'))";
const signedCommitWindow="CAST(unixepoch('subsec')*1000 AS INTEGER) BETWEEN ? AND ?";
const expiryFence="CAST(unixepoch('subsec')*1000 AS INTEGER)<?";
const receiptFence="EXISTS(SELECT 1 FROM society_receipts WHERE actor=? AND request_id=? AND command=? AND delta=? AND version=? AND world_ms=?)";
const headBind=h=>[h.worldVersion,h.exactWorldBody,h.epochId,h.epochAt],firmBind=f=>[f.firmKey,f.firmRevision,f.firmBody],receiptBind=r=>[r.actor,r.requestId,r.command,r.delta,r.version,r.worldMs];
const sessionBind=s=>[s.tokenHash,s.actor,s.expiresAt,s.createdAt];
const sourceOK=(ap,env)=>ap?.source==='original-approved-station-institution-signing-owner-v1'&&ap.verified===true&&ap.verifiedFormalDatabase===true&&H(ap.actualMountedSourceHash)&&ap.originalBaseWorkerHash==='d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b'&&ap.formalBindingName==='XILE_DB'&&ap.stationUid===env.XILE_OWNER_UID&&K(ap.stationUid)&&H(ap.formalDatabaseHash)&&K(ap.keyId)&&H(ap.publicKey)&&K(ap.signingApprovalId);
async function institutionIdentity(f,h,ap){
 const b=parse(f?.firmBody);if(!b||b.owner!=null||b.privateOwner===true||!K(b.name)||!N(b.city)||b.city>=63||!N(b.sector)||b.sector>=12||!K(f.firmKey)||!N(Number(f.firmKey))||String(Number(f.firmKey))!==f.firmKey||!N(f.firmRevision,1)||!K(h.epochId)||!N(h.epochAt,1))return null;
 if(Number(f.firmKey)!==b.city*12+b.sector||Number(f.firmKey)>=756||ap?.originalSeedSlotIdentityVerified!==true||ap?.originalSeedSlotNeverReused!==true||ap?.originalSeedSlotKey!==f.firmKey||ap?.originalSeedSlotEpochId!==h.epochId||ap?.originalSeedSlotEpochAt!==h.epochAt||!H(ap?.originalSeedSlotProofHash))return null;
 // Original canonical seed slot, not mutable name or revision; no later-created or recycled firm accepted without immutable original creation anchor.
 const firmIdentityHash=await hash(['original-system-firm-seed-slot-v2',h.epochId,h.epochAt,f.firmKey,b.city,b.sector]);
 return {city:b.city,sector:b.sector,firmIdentityHash,institutionPrincipal:'formal-institution-employer:'+await hash(['formal-institution-employer-v1',h.epochId,h.epochAt,f.firmKey,firmIdentityHash])};
}
async function verifySigned(payload,signature,keyId,ap){
 if(!exact(payload,payloadFields)||keyId!==ap.keyId||unhex(signature)?.length!==64)return false;
 const k=await crypto.subtle.importKey('raw',unhex(ap.publicKey),'Ed25519',false,['verify']);
 return crypto.subtle.verify('Ed25519',k,unhex(signature),enc(['formal-institution-employer-authorization-v1',keyId,payload]));
}
const scopeValid=(p,f,h,id,ap)=>same(p,h,['epochId','epochAt'])&&p.firmKey===f.firmKey&&same(p,id,['city','sector','firmIdentityHash','institutionPrincipal'])&&p.stationUid===ap.stationUid&&p.formalDatabaseHash===ap.formalDatabaseHash&&Array.isArray(p.roleKeys)&&p.roleKeys.length>0&&p.roleKeys.length<=5&&p.roleKeys.every(x=>typeof x==='string'&&/^base:[0-4]$/.test(x))&&new Set(p.roleKeys).size===p.roleKeys.length&&Array.isArray(p.siteIds)&&p.siteIds.length>0&&p.siteIds.length<=32&&p.siteIds.every(K)&&new Set(p.siteIds).size===p.siteIds.length&&N(p.maxShiftAmount,1)&&N(p.maxTotalBudget,p.maxShiftAmount)&&N(p.effectiveVersion,1)&&N(p.effectiveWorldMs,h.epochAt)&&N(p.expiresWorldMs,h.worldMs+1)&&N(p.expiresRealMs,Date.now()+1)&&K(p.originalStationScopeApprovalId)&&H(p.originalStationScopeApprovalHash);
const privateProofs=new WeakMap, nativeCapsules=new WeakMap;
// Actual original source supplies a complete, identity-wide, disjoint ledger-based readback, not merely a boolean or amount.
export function originalInstitutionBudgetValid(b,p,kind,amount){
 if(!b||b.originalBudgetInstitutionPrincipal!==p.institutionPrincipal||b.originalBudgetAllHistoricalGrantsVerified!==true||b.originalBudgetAllUnreleasedObligationsVerified!==true||b.originalBudgetCanonicalLiabilityContinuityVerified!==true||!H(b.originalBudgetFenceHash)||!Array.isArray(b.originalBudgetItems)||b.originalBudgetItems.length>100000||!N(b.originalNewObligationAmount)||b.originalNewObligationAmount!==(kind==='post'?amount:0))return false;
 const seen=new Set,liabilities=new Set;let paid=0,reserved=0;for(const x of b.originalBudgetItems){if(!exact(x,['id','canonicalLiabilityKey','source','amount','institutionPrincipal','receiptHash'])||!K(x.id)||seen.has(x.id)||!H(x.canonicalLiabilityKey)||liabilities.has(x.canonicalLiabilityKey)||x.institutionPrincipal!==p.institutionPrincipal||!H(x.receiptHash)||!N(x.amount,1))return false;seen.add(x.id);liabilities.add(x.canonicalLiabilityKey);if(x.source==='original-paid-wage')paid+=x.amount;else if(['original-unpaid-wage-reservation','original-unreleased-prehire-hold','original-physically-debited-escrow','original-unreleased-post-earmark'].includes(x.source))reserved+=x.amount;else return false;}
 if(kind==='reserve'&&(!K(b.originalSelectedHoldId)||!b.originalBudgetItems.some(x=>x.id===b.originalSelectedHoldId&&x.source==='original-unreleased-prehire-hold'&&x.amount===amount)))return false;
 return N(paid)&&N(reserved)&&paid===b.originalInstitutionUsedBudget&&reserved===b.originalInstitutionReservedBudget&&N(paid+reserved+b.originalNewObligationAmount)&&paid+reserved+b.originalNewObligationAmount<=p.scope.maxTotalBudget;
}
// Actual durable station receipt is mandatory. Logical institutional
// principal cannot have any personal or NPC economic account/identity.
export async function readOriginalInstitutionalEmployer(env,firm,h,authorizationId,approvedSigningSource,a){
 if(a!==stationInstitutionalEmployerAuthority||!sourceOK(approvedSigningSource,env)||!env?.XILE_DB?.prepare||!K(authorizationId))return null;
 try{
  const db=env.XILE_DB,ap=snap(approvedSigningSource),id=await institutionIdentity(firm,h,ap);if(!id||!await noAccount(db,id.institutionPrincipal)||await historyCount(db,h,firm)!==1)return null;
  const read=()=>get(db,receiptSQL,ap.stationUid,authorizationId),r=await read(),b=parse(r?.command);
  if(!r||r.delta!==0||r.version>h.worldVersion||r.worldMs>h.worldMs||b?.source!==source||b.type!=='formalInstitutionalEmployerAuthorization'||b.authorityDomain!==domain||b.approved!==true||b.request!==authorizationId||b.stationAuthorityActor!==ap.stationUid||
   !scopeValid(b.payload,firm,h,id,ap)||b.payload.effectiveVersion!==r.version||b.payload.effectiveWorldMs!==r.worldMs||b.payloadHash!==await hash(b.payload)||!await verifySigned(b.payload,b.signature,b.keyId,ap)||await get(db,revocationSQL,...revokeBind(b.payload,h,authorizationId,b.payloadHash)))return null;
  if(env.XILE_DB!==db||!eq(h,await get(db,originalInstitutionHeadSQL))||!eq(firm,await get(db,originalInstitutionFirmSQL,firm.firmKey))||!eq(r,await read())||!await noAccount(db,id.institutionPrincipal)||await historyCount(db,h,firm)!==1)return null;
  const proof=Object.freeze({source:'original-legal-institutional-employer-scope-v1',verified:true,stationUid:ap.stationUid,institutionPrincipal:id.institutionPrincipal,authorizationReceipt:authorizationId,authorizationHash:b.payloadHash,firmKey:firm.firmKey,firmRevision:firm.firmRevision,epochId:h.epochId,epochAt:h.epochAt,worldVersion:h.worldVersion,worldMs:h.worldMs,scope:Object.freeze(snap(b.payload))});
  privateProofs.set(proof,{db,env,ap,firm:snap(firm),h:snap(h),r:snap(r),body:snap(b)});return proof;
 }catch{return null}
}
// Fixed original transaction predicates for a genuinely verified authority.
// Future actual native issuer binds real A2 station session separately from
// its nonhuman original receipt actor. No new public receipt writer here.
export function originalInstitutionalReceiptFence(proof,env,a){
 if(a!==stationInstitutionalEmployerAuthority)return null;
 const p=privateProofs.get(proof);if(!p||p.env!==env||p.db!==env.XILE_DB)return null;
 return Object.freeze({institutionPrincipal:proof.institutionPrincipal,stationAuthorityActor:proof.stationUid,sql:[worldFence,firmFence,receiptFence,"("+originalInstitutionNoAccountSQL+")=1","NOT EXISTS("+revocationSQL+")","("+originalInstitutionHistorySQL+")=1",expiryFence].join(" AND "),bind:Object.freeze([...headBind(p.h),...firmBind(p.firm),...receiptBind(p.r),...noAccountBind(proof.institutionPrincipal),...revokeBind(p.body.payload,p.h,proof.authorizationReceipt,proof.authorizationHash),...historyBind(p.h,p.firm),p.body.payload.expiresRealMs]),authorizesPay:false});
}
// Native actual station authorization writer; unmounted, requires genuine
// original A2/session and actual station-signed specific approved payload.
// No policy/rate, quote, post, hold, assignment or bank change here.
export function createOriginalInstitutionalAuthorizationOwner({authorize,readOriginalAuthSessionFence,verifyOriginalStationInstitutionApproval,verifyOriginalNativeInstitutionSource},a){
 if(a!==stationInstitutionalEmployerAuthority||![authorize,readOriginalAuthSessionFence,verifyOriginalStationInstitutionApproval,verifyOriginalNativeInstitutionSource].every(f=>typeof f==='function'))throw Error('original institutional authorities required');
 async function issue(request,env,firmKey,requestId,auth){
  if(auth!==a||!K(firmKey)||typeof requestId!=='string'||!/^[-a-zA-Z0-9]{8,64}$/.test(requestId))return null;
  try{
   const db=env?.XILE_DB;if(!db?.batch||env.SOCIETY!=='enabled')return null;
   const actor=await authorize(request,env);if(actor!==env.XILE_OWNER_UID||!K(actor))return null;
   const s=snap(await readOriginalAuthSessionFence(request,env,actor,db)),h=await get(db,originalInstitutionHeadSQL),f=await get(db,originalInstitutionFirmSQL,firmKey);
   if(s?.source!=='original-A2-session-fence-v1'||s.verified!==true||s.actor!==actor||!H(s.tokenHash)||Date.parse(s.expiresAt)<=Date.now()||!h||!f||!N(h.worldVersion,1)||!N(h.worldVersion+1,1))return null;
   const ap=snap(await verifyOriginalNativeInstitutionSource(env,db));if(!sourceOK(ap,env)||ap.explicitInstitutionalAuthorizationActivationApproved!==true)return null;
   const id=await institutionIdentity(f,h,ap);if(!id||!await noAccount(db,id.institutionPrincipal)||await historyCount(db,h,f)!==0)return null;
   const grant=snap(await verifyOriginalStationInstitutionApproval(request,env,actor,firmKey,requestId,h,f,id,db));
   if(grant?.source!=='original-explicit-station-institution-scope-approval-v1'||grant.verified!==true||grant.approved!==true||grant.request!==requestId||grant.stationUid!==actor||!scopeValid(grant.payload,f,h,id,ap)||grant.payload.effectiveVersion!==h.worldVersion+1||grant.payload.effectiveWorldMs!==h.worldMs||!await verifySigned(grant.payload,grant.signature,grant.keyId,ap))return null;
   const payloadHash=await hash(grant.payload);
   const body={source,type:'formalInstitutionalEmployerAuthorization',authorityDomain:domain,approved:true,request:requestId,stationAuthorityActor:actor,keyId:grant.keyId,payload:grant.payload,payloadHash,signature:grant.signature};
   const old=await get(db,receiptSQL,actor,requestId);if(old)return Object.freeze({ok:false,requiresVerifiedOriginalReceiptReplay:true});
   if(env.XILE_DB!==db||await authorize(request,env)!==actor||!eq(h,await get(db,originalInstitutionHeadSQL))||!eq(f,await get(db,originalInstitutionFirmSQL,firmKey))||!eq(s,snap(await readOriginalAuthSessionFence(request,env,actor,db)))||!eq(ap,snap(await verifyOriginalNativeInstitutionSource(env,db)))||!eq(grant,snap(await verifyOriginalStationInstitutionApproval(request,env,actor,firmKey,requestId,h,f,id,db)))||Date.now()>=grant.payload.expiresRealMs)return null;
   const version=h.worldVersion+1,sql="INSERT INTO society_receipts VALUES(?,?,?,0,CASE WHEN "+worldFence+" AND "+firmFence+" AND "+sessionFence+" AND ("+originalInstitutionNoAccountSQL+")=1 AND ("+originalInstitutionHistorySQL+")=0 AND "+expiryFence+" THEN ? ELSE -1 END,?)";
   let ambiguous=false;try{await db.batch([db.prepare(sql).bind(actor,requestId,JSON.stringify(body),...headBind(h),...firmBind(f),...sessionBind(s),...noAccountBind(id.institutionPrincipal),...historyBind(h,f),grant.payload.expiresRealMs,version,h.worldMs),db.prepare("INSERT OR REPLACE INTO society_world VALUES(1,?,?)").bind(version,h.exactWorldBody)])}catch{ambiguous=true}
   const r=await get(db,receiptSQL,actor,requestId);
   if(!r||r.delta!==0||r.version!==version||r.worldMs!==h.worldMs||!eq(parse(r.command),body))return Object.freeze({ok:false,requiresOriginalReceiptRecheck:true});
   return Object.freeze({ok:true,replayed:ambiguous,authorizationReceipt:requestId,institutionPrincipal:id.institutionPrincipal,version,delta:0,authorizesPay:false,authorizesHire:false});
  }catch{return null}
 }
 return Object.freeze({issue});
}

const operationFields=['institutionPrincipal','authorizationReceipt','authorizationHash','stationUid','requestId','kind','epochId','epochAt','worldVersion','worldMs','firmKey','firmRevision','firmBodyHash','receiptBodyHash','nextFirmBodyHash','siteId','roleKey','shiftStart','shiftEnd','amount','policyReceipt','policyHash','quoteReceipt','quoteHash','expiresRealMs'];
async function typedReceipt(db,actor,id,src){
 const r=await get(db,receiptSQL,actor,id),b=parse(r?.command);if(!r||r.delta!==0||b?.source!==src||b.approved!==true||b.request!==id||!H(b.payloadHash))return null;const {payloadHash,...rest}=b;return await hash(rest)===payloadHash?{r,b}:null;
}
async function verifyInstitutionOperation(p,signature,keyId,ap){
 if(!exact(p,operationFields)||keyId!==ap.keyId||unhex(signature)?.length!==64)return false;
 const key=await crypto.subtle.importKey('raw',unhex(ap.publicKey),'Ed25519',false,['verify']);return crypto.subtle.verify('Ed25519',key,unhex(signature),enc(['formal-institution-employer-operation-v1',keyId,p]));
}
async function operationalBodyHash(b){const {payloadHash,institutionOperationApprovalHash,institutionOperationPayload,institutionOperationSignature,institutionOperationKeyId,...operative}=b;return hash(operative)}
export async function verifyInstitutionalWageReceiptOperation(receipt,body,proof,approvedSigningSource,a){
 const p=privateProofs.get(proof);
 if(a!==stationInstitutionalEmployerAuthority||!p||p.env.XILE_DB!==p.db)return false;
 try{
 const ap=snap(approvedSigningSource),r=snap(receipt),b=snap(body),op=b.institutionOperationPayload,g=proof.scope;
 if(!eq(ap,p.ap)||!sourceOK(ap,p.env)||r.actor!==proof.institutionPrincipal||r.delta!==0||!K(r.requestId)||b.institutionPrincipal!==proof.institutionPrincipal||b.stationAuthorityActor!==proof.stationUid||b.institutionAuthorizationReceipt!==proof.authorizationReceipt||b.institutionAuthorizationHash!==proof.authorizationHash||b.request!==r.requestId||b.approved!==true||b.rule!=='P0-PLN-0418'||b.unit!=='major-v1')return false;
 if(!await verifyInstitutionOperation(op,b.institutionOperationSignature,b.institutionOperationKeyId,p.ap)||b.institutionOperationApprovalHash!==await hash(op)||op.receiptBodyHash!==await operationalBodyHash(b)||op.institutionPrincipal!==proof.institutionPrincipal||op.authorizationReceipt!==proof.authorizationReceipt||op.authorizationHash!==proof.authorizationHash||op.stationUid!==proof.stationUid||op.requestId!==r.requestId||!N(op.worldVersion,g.effectiveVersion)||r.version!==op.worldVersion+1||r.version>proof.worldVersion||!N(op.worldMs,g.effectiveWorldMs)||r.worldMs!==op.worldMs||r.worldMs>proof.worldMs||!same(op,g,['epochId','epochAt','firmKey'])||!g.roleKeys.includes(op.roleKey)||!g.siteIds.includes(op.siteId)||!N(op.amount,1)||op.amount>g.maxShiftAmount||!N(op.shiftStart,op.worldMs+1)||!N(op.shiftEnd,op.shiftStart+1)||op.shiftEnd-op.shiftStart!==14400000||op.shiftEnd>g.expiresWorldMs||!N(op.expiresRealMs,1)||op.expiresRealMs>g.expiresRealMs||!H(op.firmBodyHash)||!N(op.firmRevision,1)||!K(op.policyReceipt)||!H(op.policyHash))return false;
 const expected={quote:'original-employer-approved-wage-v1',post:'original-employer-approved-post-v2',reserve:'original-employer-approved-reserve-receipt-v2'}[op.kind];if(!expected||b.source!==expected)return false;
 if(op.kind==='quote'?(op.quoteReceipt!==null||op.quoteHash!==null||op.nextFirmBodyHash!==null):(!K(op.quoteReceipt)||!H(op.quoteHash)||op.kind==='post'&&!H(op.nextFirmBodyHash)||op.kind==='reserve'&&op.nextFirmBodyHash!==null))return false;
 const {payloadHash,...rest}=b;if(!H(payloadHash)||await hash(rest)!==payloadHash)return false;
 const persisted=await get(p.db,receiptSQL,r.actor,r.requestId);
 if(!persisted||persisted.delta!==0||persisted.version!==r.version||persisted.worldMs!==r.worldMs||!eq(parse(persisted.command),b)||!N(b.institutionRealCommittedMs,1)||b.institutionRealCommittedMs>op.expiresRealMs||b.institutionRealCommittedMs>g.expiresRealMs)return false;
 return p.env.XILE_DB===p.db;
 }catch{return false}
}
const nativeRevocations={policy:['original-wage-policy-revocation-v1','formalWagePolicyRevocation','formal-wage-policy'],quote:['original-employer-quote-revocation-v1','formalEmployerWageQuoteRevocation','formal-employer-wage'],map:['original-signed-map-revocation-v1','formalSignedMapReleaseRevocation','formal-official-signed-map']};
const nativeReceiptNoRevokeSQL="NOT EXISTS(SELECT 1 FROM society_receipts r WHERE r.actor=? AND r.delta=0 AND r.version<=? AND json_array(json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.source'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.type'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.authorityDomain'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.epochId'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.epochAt'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.revokedReceipt'),json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.revokedPayloadHash'))=json(?))";
const nativeNoRevokeBind=(r,h,kind,hash)=>[r.actor,h.worldVersion,JSON.stringify([...nativeRevocations[kind],h.epochId,h.epochAt,r.requestId,hash])];
// Receipt actor is the lawful, stable nonhuman institution. Real station
// session/approval is separately checked in the SAME native D1 transaction.
// A trusted original native wage plan producer is still required; this
// adapter does not replace its signed worksite/demand/hold/qualification.
// No current native institutional plan source is mounted.
export function createInstitutionalNativeWageReceiptAdapter({authorize,readOriginalAuthSessionFence,verifyOriginalNativeInstitutionSource,prepareVerifiedOriginalInstitutionalWagePlan,verifyOriginalInstitutionalWageCAS},a){
 if(a!==stationInstitutionalEmployerAuthority||![authorize,readOriginalAuthSessionFence,verifyOriginalNativeInstitutionSource,prepareVerifiedOriginalInstitutionalWagePlan,verifyOriginalInstitutionalWageCAS].every(f=>typeof f==='function'))throw Error('actual original native institutional owner required');
 async function issue(request,env,firmKey,authorizationId,requestId,kind,auth){
  if(auth!==a||!K(firmKey)||!K(authorizationId)||!K(requestId)||!['quote','post','reserve'].includes(kind))return null;
  try{
   const db=env?.XILE_DB;if(!db?.batch||env.SOCIETY!=='enabled')return null;
   const station=await authorize(request,env);if(!K(station)||station!==env.XILE_OWNER_UID)return null;
   const session=snap(await readOriginalAuthSessionFence(request,env,station,db)),ap=snap(await verifyOriginalNativeInstitutionSource(env,db));
   if(session?.source!=='original-A2-session-fence-v1'||session.verified!==true||session.actor!==station||!H(session.tokenHash)||Date.parse(session.expiresAt)<=Date.now()||!sourceOK(ap,env)||ap.explicitInstitutionalNativeWageActivationApproved!==true||!H(ap.approvedNativeWagePlanSourceHash)||!K(ap.mapAuthorityActor))return null;
   const h=snap(await get(db,originalInstitutionHeadSQL)),f=snap(await get(db,originalInstitutionFirmSQL,firmKey));
   const proof=await readOriginalInstitutionalEmployer(env,f,h,authorizationId,ap,a);if(!proof)return null;
   const plan=snap(await prepareVerifiedOriginalInstitutionalWagePlan(request,env,proof,requestId,kind,h,f,db));
   if(plan?.source!=='original-verified-institutional-native-wage-plan-v1'||plan.verified!==true||plan.nativeSourceHash!==ap.approvedNativeWagePlanSourceHash||plan.originalPolicyQuoteWorksiteVerified!==true||plan.originalBudgetScopeVerified!==true||!same(plan,h,['epochId','epochAt','worldVersion','worldMs','exactWorldBody'])||!same(plan,f,['firmKey','firmRevision','firmBody'])||plan.requestId!==requestId||plan.kind!==kind||!H(plan.nativeProofFenceHash))return null;
   const op=plan.stationOperationPayload,b=plan.receiptBody,p=proof.scope;
   if(!await verifyInstitutionOperation(op,plan.stationOperationSignature,plan.stationOperationKeyId,ap)||!same(op,h,['epochId','epochAt','worldVersion','worldMs'])||!same(op,f,['firmKey','firmRevision'])||op.institutionPrincipal!==proof.institutionPrincipal||op.stationUid!==station||op.authorizationReceipt!==proof.authorizationReceipt||op.authorizationHash!==proof.authorizationHash||op.requestId!==requestId||op.kind!==kind||op.firmBodyHash!==await hash(f.firmBody)||op.receiptBodyHash!==await operationalBodyHash(b)||!eq(b.institutionOperationPayload,op)||b.institutionOperationApprovalHash!==await hash(op)||b.institutionOperationKeyId!==plan.stationOperationKeyId||b.institutionOperationSignature!==plan.stationOperationSignature||!N(op.expiresRealMs,Date.now()+1)||op.expiresRealMs>p.expiresRealMs||
    !K(op.siteId)||!p.siteIds.includes(op.siteId)||!p.roleKeys.includes(op.roleKey)||!N(op.shiftStart,h.worldMs+1)||op.shiftEnd-op.shiftStart!==14400000||op.shiftEnd>p.expiresWorldMs||!N(op.amount,1)||op.amount>p.maxShiftAmount||!originalInstitutionBudgetValid(plan,proof,kind,op.amount))return null;
   if(!N(b?.institutionRealCommittedMs,1)||b.institutionRealCommittedMs>Date.now()||b.institutionRealCommittedMs>op.expiresRealMs||b?.approved!==true||b.request!==requestId||b.rule!=='P0-PLN-0418'||b.unit!=='major-v1'||b.institutionPrincipal!==proof.institutionPrincipal||b.stationAuthorityActor!==station||b.institutionAuthorizationReceipt!==authorizationId||b.institutionAuthorizationHash!==proof.authorizationHash||!H(b.payloadHash))return null;
   const {payloadHash,...rest}=b;if(await hash(rest)!==payloadHash)return null;
   const pol=await typedReceipt(db,station,op.policyReceipt,'original-approved-wage-policy-v1');
   if(!pol||pol.b.payloadHash!==op.policyHash||pol.b.rule!==b.rule||pol.b.unit!==b.unit||!same(pol.b,h,['epochId','epochAt'])||pol.r.version>h.worldVersion||pol.b.effectiveVersion!==pol.r.version||pol.b.effectiveWorldMs!==pol.r.worldMs||!N(pol.b.expiresWorldMs,op.shiftEnd)||!Array.isArray(pol.b.approvedRateRows)||b.policyReceipt!==op.policyReceipt||b.policyHash!==op.policyHash)return null;
   const rates=pol.b.approvedRateRows.filter(x=>x.city===p.city&&x.sector===p.sector&&x.districtId===plan.districtId&&x.roleKey===op.roleKey);if(rates.length!==1||!N(rates[0].floor,1)||!N(rates[0].ceiling,rates[0].floor)||op.amount<rates[0].floor||op.amount>rates[0].ceiling)return null;
   let quote=null;
   if(kind==='quote'){
    if(b.source!=='original-employer-approved-wage-v1'||b.employerUid!==proof.institutionPrincipal||b.employerPrincipal!==proof.institutionPrincipal||b.employerCid!=null||b.employerGeneration!=null||!same(b,op,['firmKey','siteId','roleKey','shiftStart','amount'])||b.shiftMs!==14400000||op.quoteReceipt!==null||op.quoteHash!==null||op.nextFirmBodyHash!==null)return null;
   }else{
    quote=await typedReceipt(db,proof.institutionPrincipal,op.quoteReceipt,'original-employer-approved-wage-v1');
    if(!quote||!await verifyInstitutionalWageReceiptOperation(quote.r,quote.b,proof,ap,a)||quote.b.payloadHash!==op.quoteHash||quote.b.institutionAuthorizationReceipt!==authorizationId||quote.b.institutionAuthorizationHash!==proof.authorizationHash||!same(quote.b,op,['firmKey','siteId','roleKey','shiftStart','amount','policyReceipt','policyHash'])||quote.b.shiftMs!==14400000||quote.r.version>h.worldVersion||quote.b.effectiveVersion!==quote.r.version||quote.b.effectiveWorldMs!==quote.r.worldMs||b.quoteReceipt!==op.quoteReceipt||b.quoteHash!==op.quoteHash)return null;
    if(kind==='post'){
     if(b.source!=='original-employer-approved-post-v2'||b.type!=='works'||b.op!=='formal-post-generated'||String(b.firm)!==firmKey||b.roleKey!==op.roleKey||b.shiftStart!==op.shiftStart||b.shiftEnd!==op.shiftEnd||b.budgetMax!==op.amount||!K(b.demandReceiptId)||!N(b.ordinal,1)||plan.originalActualDemandAdmissionQualificationVerified!==true||!H(plan.originalPostFactsHash))return null;
     const before=parse(f.firmBody),after=parse(plan.nextFirmBody);if(!before||!after||op.nextFirmBodyHash!==await hash(plan.nextFirmBody))return null;
     const {formalPopPosts:oldPosts=[],...oldRest}=before,{formalPopPosts:newPosts,...newRest}=after;
     if(!eq(oldRest,newRest)||!Array.isArray(oldPosts)||!Array.isArray(newPosts)||newPosts.length!==oldPosts.length+1||!eq(oldPosts,newPosts.slice(0,-1)))return null;
     const posted=newPosts.at(-1);if(posted?.requestId!==requestId||posted.employerUid!==proof.institutionPrincipal||posted.source!==b.source||posted.ordinal!==b.ordinal||posted.siteId!==op.siteId||posted.roleKey!==op.roleKey||posted.shiftStart!==op.shiftStart||posted.shiftEnd!==op.shiftEnd||posted.budgetPlan?.amount!==op.amount||posted.budgetPlan?.quoteReceipt!==op.quoteReceipt||posted.budgetPlan?.quoteHash!==op.quoteHash||posted.budgetPlan?.policyReceipt!==op.policyReceipt||posted.budgetPlan?.policyHash!==op.policyHash||posted.demandProof?.reference!==b.demandReceiptId)return null;
    }else if(b.source!=='original-employer-approved-reserve-receipt-v2'||b.type!=='formalNpcWageReserve'||!same(b,op,['firmKey','siteId','roleKey','shiftStart','shiftEnd','amount'])||!H(b.holdId)||b.holdId!==plan.originalSelectedHoldId||!K(b.choiceId)||!K(b.qualificationReceipt)||!K(b.worksiteReceipt)||!K(b.budgetReceipt)||plan.originalSelectedHoldThreeOwnerEvidenceVerified!==true||!H(plan.originalSelectedHoldFenceHash)||op.nextFirmBodyHash!==null)return null;
   }
   const mh=parse(h.exactWorldBody)?.formalSignedMapAuthorityV2;
   if(!mh||mh.source!=='original-official-signed-map-head-v2'||!same(mh,h,['epochId','epochAt'])||mh.receiptActor!==ap.mapAuthorityActor||!K(mh.mapRevision)||!H(mh.manifestHash)||!H(mh.bundleHash)||!K(mh.releaseId)||!H(mh.receiptHash)||!N(mh.expiresRealMs,Date.now()+1)||!N(mh.expiresWorldMs,h.worldMs+1)||!same(plan,mh,['mapRevision','manifestHash','bundleHash','releaseId']))return null;
   const mr=await get(db,receiptSQL,mh.receiptActor,mh.receiptId),mb=parse(mr?.command);
   if(!mr||mr.delta!==0||mr.version!==mh.effectiveVersion||mr.worldMs!==mh.effectiveWorldMs||mb?.source!=='original-official-signed-map-release-v2'||mb.type!=='formalSignedMapRelease'||mb.authorityDomain!=='formal-official-signed-map'||mb.approved!==true||!same(mb,mh,['epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId','expiresRealMs','expiresWorldMs'])||await hash(mb)!==mh.receiptHash)return null;
   // The trusted native original producer must provide its own fixed
   // role/post/hold/data CAS predicates. No arbitrary SQL from plan input.
   // This adapter closes only institutional actor/session/authority fence;
   // activation requires the native owner to consume the returned capsule
   // with its exact original business predicates and original D1 batch.
   const fence=originalInstitutionalReceiptFence(proof,env,a);if(!fence||env.XILE_DB!==db||await authorize(request,env)!==station||Date.now()>=op.expiresRealMs||!eq(plan,snap(await prepareVerifiedOriginalInstitutionalWagePlan(request,env,proof,requestId,kind,h,f,db))))return null;
   const sealed=Object.freeze({source:'original-institutional-native-wage-receipt-cas-adapter-v1',receiptActor:proof.institutionPrincipal,stationAuthorityActor:station,privateRequiredPredicates:[fence.sql,sessionFence,expiryFence,signedCommitWindow,receiptFence,nativeReceiptNoRevokeSQL,receiptFence,expiryFence,nativeReceiptNoRevokeSQL,...(quote?[receiptFence,nativeReceiptNoRevokeSQL]:[])].join(" AND "),privateBinds:Object.freeze([...fence.bind,...sessionBind(session),op.expiresRealMs,b.institutionRealCommittedMs,b.institutionRealCommittedMs+2000,...receiptBind(pol.r),...nativeNoRevokeBind(pol.r,h,'policy',pol.b.payloadHash),...receiptBind(mr),mh.expiresRealMs,...nativeNoRevokeBind(mr,h,'map',mh.receiptHash),...(quote?[...receiptBind(quote.r),...nativeNoRevokeBind(quote.r,h,'quote',quote.b.payloadHash)]:[])]),exactReceiptBody:b,expectedReceiptVersion:h.worldVersion+1,expectedWorldMs:h.worldMs,exactOriginalWorldBody:h.exactWorldBody,nativeBusinessPlan:plan,requiresOriginalBusinessCAS:true,authorizesPay:false,authorizesHire:false,readyForRelease:false,writes:0});
   const capsule=Object.freeze({source:'opaque-original-institutional-native-cas-v2',requiresOriginalBusinessCAS:true,readyForRelease:false,writes:0});
   nativeCapsules.set(capsule,{sealed,db,env,owner:issue,proof,ap,plan,request,station,session,h,f,requestId,kind});return capsule;
  }catch{return null}
 }
 // Owner-only opaque proof; consumes before awaits. Actual native transaction must bind this guard and the full original budget/business CAS to the same DB, actor and row revisions.
 async function consume(capsule,env,transaction,auth){
  if(auth!==a||!transaction||typeof transaction!=='object')return null;
  const t=nativeCapsules.get(capsule);if(!t||t.owner!==issue||t.env!==env||t.db!==env.XILE_DB)return null;
  nativeCapsules.delete(capsule);
  try{
   const {db,proof,ap,plan,request,station,session,h,f,requestId,kind,sealed}=t;
   if(await authorize(request,env)!==station||!eq(session,snap(await readOriginalAuthSessionFence(request,env,station,db)))||!eq(ap,snap(await verifyOriginalNativeInstitutionSource(env,db)))||!eq(h,await get(db,originalInstitutionHeadSQL))||!eq(f,await get(db,originalInstitutionFirmSQL,f.firmKey))||!eq(plan,snap(await prepareVerifiedOriginalInstitutionalWagePlan(request,env,proof,requestId,kind,h,f,db)))||env.XILE_DB!==db||Date.now()>=plan.stationOperationPayload.expiresRealMs)return null;
   const current=await readOriginalInstitutionalEmployer(env,f,h,proof.authorizationReceipt,ap,a);
   if(!current||!eq(current,proof))return null;
   // This verifier is only the trusted existing native transaction owner. It must independently authenticate its own transaction object/DB, compare full original row/head and budget locks including native receipt idempotence, and consume only in that exact final batch. No actual caller exists here.
   const guard=snap(await verifyOriginalInstitutionalWageCAS(env,db,transaction,sealed));
   if(guard?.source!=='original-institutional-native-transaction-cas-v2'||guard.verified!==true||guard.nativeSourceHash!==ap.approvedNativeWagePlanSourceHash||guard.originalBudgetFenceHash!==plan.originalBudgetFenceHash||guard.nativeProofFenceHash!==plan.nativeProofFenceHash||guard.exactPredicate!==sealed.privateRequiredPredicates||!eq(guard.exactBinds,sealed.privateBinds)||!eq(guard.exactReceiptBody,sealed.exactReceiptBody)||guard.expectedReceiptVersion!==sealed.expectedReceiptVersion||guard.exactOriginalWorldBody!==sealed.exactOriginalWorldBody||guard.stationAuthorityActor!==station||guard.receiptActor!==proof.institutionPrincipal||env.XILE_DB!==db)return null;
   return sealed;
  }catch{return null}
 }
 return Object.freeze({issue,consume});
}
