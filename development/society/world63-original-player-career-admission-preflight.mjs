// Private source preparation ONLY for original player application owner.
// A quote alone is not an appointment, approval, or payroll authority.
import {currentPrivateWageQuoteSQL} from './world63-private-current-wage-quote-read.mjs';
export const originalPlayerCareerAdmissionAuthority=Symbol('private existing original player career admission owner');
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200,N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const ISO=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])]))):x;
const eq=(x,y)=>JSON.stringify(canon(x))===JSON.stringify(canon(y));
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canon(x))))),b=>b.toString(16).padStart(2,'0')).join('');
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const same=(x,y,ks)=>!!x&&!!y&&ks.every(k=>x[k]===y[k]);
function exact(x,ks){if(!x||Object.getPrototypeOf(x)!==Object.prototype)return null;const d=Object.getOwnPropertyDescriptors(x);
 if(Reflect.ownKeys(d).length!==ks.length||!ks.every(k=>Object.hasOwn(d,k)&&Object.hasOwn(d[k],'value')))return null;
 return Object.freeze(Object.fromEntries(ks.map(k=>[k,d[k].value])))}
const rule='P0-PLN-0418',unit='major-v1',shiftMs=14400000;
// This is a source taxonomy, not runtime access control. Existing actions
// must remain under the original native owner and their original guards.
export function originalCareerActionDisposition(type){
 switch(type){
  case 'registry':return 'new-model-unit-funding-and-auto-application-requires-separate-original-real-unit-and-budget-first';
  case 'apply':return 'new-appointment-requires-original-approved-quote-and-consent-atomic-contract';
  case 'exam':return 'original-qualification-exam-only-preserve';
  case 'found':return 'original-business-incorporation-not-employment-preserve';
  case 'contract':return 'original-supply-contract-not-employment-preserve';
  case 'start':return 'original-existing-appointment-or-new-immutable-start-proof';
  case 'backup':case 'duty':return 'original-actual-work-escrow-new-contract-lock-rate-existing-escrow-preserve';
  case 'pay':case 'quit':case 'handover':case 'cancel':case 'dutyPay':case 'cancelDuty':return 'original-historical-existing-escrow-settlement-preserve';
  case 'reportIn':return 'original-public-duty-allowance-separate-policy-preserve';
  default:return 'original-other-action-unchanged';
 }
}
const commandKeys=['type','firm','role','request','acceptedQuoteReceipt','acceptedQuoteHash','acceptedAmount','acceptedUnit'];
function originalNewApplyCommand(c){
 const v=exact(c,commandKeys);
 return v?.type==='apply'&&N(v.firm)&&N(v.role,0,4)&&typeof v.request==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(v.request)&&K(v.acceptedQuoteReceipt)&&H(v.acceptedQuoteHash)&&N(v.acceptedAmount,1,10000000)&&v.acceptedUnit===unit?v:null;
}
const scopeKeys=['source','verified','db','transaction','uid','cid','generation','sessionTokenHash','sessionExpiresAt','sessionCreatedAt','expiresRealMs','request','firmKey','roleKey','siteId','shiftStart','quoteActor','quoteId','policyId','mapAuthorityActor','mapRevision','manifestHash','worksiteFenceHash'];
function scopeOf(v,db,transaction,c){
 const s=exact(v,scopeKeys);
 if(!s||s.db!==db||s.transaction!==transaction||s.source!=='original-authenticated-player-application-scope-v1'||s.verified!==true||!K(s.uid)||!K(s.cid)||!N(s.generation,1)||
 !H(s.sessionTokenHash)||!ISO(s.sessionExpiresAt)||!ISO(s.sessionCreatedAt)||Date.parse(s.sessionExpiresAt)<=Date.now()||!N(s.expiresRealMs,Date.now()+1,Date.parse(s.sessionExpiresAt))||
 s.request!==c.request||s.firmKey!==String(c.firm)||s.roleKey!=='base:'+c.role||s.quoteId!==c.acceptedQuoteReceipt||!K(s.siteId)||!N(s.shiftStart,1)||!K(s.quoteActor)||!K(s.policyId)||!K(s.mapAuthorityActor)||!K(s.mapRevision)||!H(s.manifestHash)||!H(s.worksiteFenceHash))return null;
 const {db:_,transaction:__,...privateFields}=s;return Object.freeze(privateFields);
}
async function sealed(raw,source,id){
 const b=parse(raw);if(b?.source!==source||b.approved!==true||b.request!==id||!H(b.payloadHash))return null;
 const {payloadHash,...rest}=b;return await hash(rest)===payloadHash?b:null;
}
const rowKeys=['worldVersion','worldMs','epochId','epochAt','exactWorldBody','firmRevision','firmBody','policyActor','policyId','policyBody','policyDelta','policyVersion','policyWorldMs','quoteActor','quoteId','quoteBody','quoteDelta','quoteVersion','quoteWorldMs','postActor','postId','postBody','postDelta','postVersion','postWorldMs','mapActor','mapReceiptId','mapBody','mapDelta','mapVersion','mapWorldMs','viewerActor','viewerRevision','viewerCid','viewerGeneration','viewerSessionExpires','viewerSessionCreated'];
const read=async(db,station,s,expiry=s.expiresRealMs)=>exact(await db.prepare(currentPrivateWageQuoteSQL).bind(s.firmKey,station,s.policyId,s.quoteActor,s.quoteId,null,s.mapAuthorityActor,s.sessionTokenHash,s.uid,s.sessionExpiresAt,s.sessionCreatedAt,s.cid,s.generation,expiry).first(),rowKeys);
async function quoteFacts(row,s,c,station){
 if(!row||!N(row.worldVersion,1)||!N(row.epochAt,1)||!N(row.worldMs,row.epochAt)||!K(row.epochId)||row.viewerActor!==s.uid||row.viewerCid!==s.cid||row.viewerGeneration!==s.generation||
   !N(row.viewerRevision,1,row.worldVersion)||!N(row.firmRevision,1,row.worldVersion)||row.viewerSessionExpires!==s.sessionExpiresAt||row.viewerSessionCreated!==s.sessionCreatedAt||
   row.policyActor!==station||row.policyId!==s.policyId||row.quoteActor!==s.quoteActor||row.quoteId!==s.quoteId||row.policyDelta!==0||row.quoteDelta!==0||
   !N(row.policyVersion,1,row.worldVersion)||!N(row.quoteVersion,row.policyVersion,row.worldVersion)||!N(row.policyWorldMs,row.epochAt,row.worldMs)||!N(row.quoteWorldMs,row.policyWorldMs,row.worldMs))return null;
 const f=parse(row.firmBody),p=await sealed(row.policyBody,'original-approved-wage-policy-v1',s.policyId),q=await sealed(row.quoteBody,'original-employer-approved-wage-v1',s.quoteId);
 if(!f||f.open!==true||f.hiring!==true||f.sealed||!p||!q||p.rule!==rule||q.rule!==rule||p.unit!==unit||q.unit!==unit||
   !same(p,row,['epochId','epochAt'])||!same(q,row,['epochId','epochAt'])||p.effectiveVersion!==row.policyVersion||p.effectiveWorldMs!==row.policyWorldMs||
   q.effectiveVersion!==row.quoteVersion||q.effectiveWorldMs!==row.quoteWorldMs||q.policyReceipt!==s.policyId||q.policyHash!==p.payloadHash||
   !same(q,s,['firmKey','roleKey','siteId','shiftStart','mapRevision','worksiteFenceHash'])||q.employerUid!==s.quoteActor||q.shiftMs!==shiftMs||
   q.payloadHash!==c.acceptedQuoteHash||q.amount!==c.acceptedAmount||q.city!==f.city||q.sector!==f.sector||!K(q.districtId)||
   !N(q.shiftStart,row.worldMs+1)||!N(q.shiftStart+shiftMs)||!N(p.expiresWorldMs,q.shiftStart+shiftMs)||!Array.isArray(p.approvedRateRows)||!p.approvedRateRows.length||p.approvedRateRows.length>200)return null;
 const rateKey=r=>JSON.stringify([r.city,r.districtId,r.sector,r.roleKey]);
 if(!p.approvedRateRows.every(r=>exact(r,['city','districtId','sector','roleKey','floor','ceiling'])&&N(r.city,0,62)&&K(r.districtId)&&N(r.sector,0,11)&&typeof r.roleKey==='string'&&/^base:[0-4]$/.test(r.roleKey)&&N(r.floor,1,10000000)&&N(r.ceiling,r.floor,10000000))||new Set(p.approvedRateRows.map(rateKey)).size!==p.approvedRateRows.length)return null;
 const matches=p.approvedRateRows.filter(r=>same(r,q,['city','districtId','sector','roleKey']));
 if(matches.length!==1||!N(matches[0].floor,1,10000000)||!N(matches[0].ceiling,matches[0].floor,10000000)||!N(q.amount,matches[0].floor,matches[0].ceiling))return null;
 const map=parse(row.exactWorldBody)?.formalSignedMapAuthorityV2,m=parse(row.mapBody);
 if(map?.source!=='original-official-signed-map-head-v2'||row.mapActor!==s.mapAuthorityActor||map.receiptActor!==s.mapAuthorityActor||map.receiptId!==row.mapReceiptId||row.mapDelta!==0||
  !same(map,row,['epochId','epochAt'])||map.mapRevision!==s.mapRevision||map.manifestHash!==s.manifestHash||!H(map.bundleHash)||!K(map.releaseId)||!H(map.receiptHash)||
  map.effectiveVersion!==row.mapVersion||!N(row.mapVersion,1,row.worldVersion)||map.effectiveWorldMs!==row.mapWorldMs||!N(row.mapWorldMs,row.epochAt,row.worldMs)||!N(map.expiresWorldMs,row.worldMs+1)||!N(map.expiresRealMs,Date.now()+1)||
  m?.source!=='original-official-signed-map-release-v2'||m.type!=='formalSignedMapRelease'||m.authorityDomain!=='formal-official-signed-map'||m.approved!==true||m.request!==row.mapReceiptId||
  !same(m,map,['epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'])||await hash(m)!==map.receiptHash)return null;
 return Object.freeze({amount:q.amount,unit,rule,shiftMs,firmKey:q.firmKey,siteId:q.siteId,roleKey:q.roleKey,shiftStart:q.shiftStart,policyReceipt:p.request,policyHash:p.payloadHash,quoteReceipt:q.request,quoteHash:q.payloadHash});
}
// Native original owner must resolve actual authenticated applicant AND actual
// genuine employer and qualification/worksite/slot/budget/consent/CAS.
// Its signed station/owner receipts may not be substituted by #2428 NPC grant,
// static model, client old rate, or boolean. No writer is installed here.
const nativeCASKeys=['source','verified','db','transaction','proofHash','originalAuthenticatedApplicant','originalApplicantConsentedExactQuote','originalCurrentQualificationVerified','originalSignedWorksiteAndVacantRoleVerified','originalRealEmployerAndCurrentQuoteVerified','originalActualBudgetVerified','atomicOriginalAppointmentContractReceiptCAS','qualificationFenceHash','worksiteFenceHash','budgetFenceHash','employerFenceHash','casFenceHash','expectedNextVersion','expiresRealMs'];
function nativeProof(raw,db,transaction,proof){
 const v=exact(raw,nativeCASKeys),s=proof.scope,row=proof.exactOriginalRows;
 if(v?.source!=='original-player-application-transaction-cas-v1'||v.verified!==true||v.db!==db||v.transaction!==transaction||v.proofHash!==proof.proofHash||
    v.originalAuthenticatedApplicant!==true||v.originalApplicantConsentedExactQuote!==true||v.originalCurrentQualificationVerified!==true||
    v.originalSignedWorksiteAndVacantRoleVerified!==true||v.originalRealEmployerAndCurrentQuoteVerified!==true||v.originalActualBudgetVerified!==true||
    v.atomicOriginalAppointmentContractReceiptCAS!==true||!H(v.qualificationFenceHash)||!H(v.worksiteFenceHash)||v.worksiteFenceHash!==s.worksiteFenceHash||!H(v.budgetFenceHash)||!H(v.employerFenceHash)||!H(v.casFenceHash)||
    v.expectedNextVersion!==row.worldVersion+1||!N(v.expiresRealMs,Date.now()+1,s.expiresRealMs))return null;
 return Object.freeze({proof,qualificationFenceHash:v.qualificationFenceHash,worksiteFenceHash:v.worksiteFenceHash,budgetFenceHash:v.budgetFenceHash,employerFenceHash:v.employerFenceHash,casFenceHash:v.casFenceHash,expectedNextVersion:v.expectedNextVersion,expiresRealMs:v.expiresRealMs});
}
export function createOriginalPlayerCareerAdmissionPreflight({env,readOriginalApplicationScope,verifyOriginalApplicationTransactionCAS},authority){
 if(authority!==originalPlayerCareerAdmissionAuthority||!env?.XILE_DB?.prepare||env.SOCIETY!=='enabled'||!K(env.XILE_OWNER_UID)||
  ![readOriginalApplicationScope,verifyOriginalApplicationTransactionCAS].every(x=>typeof x==='function'))return null;
 const db=env.XILE_DB,station=env.XILE_OWNER_UID,issued=new WeakMap();
 async function prepare(transaction,command,a){
  if(a!==authority||!transaction||env.XILE_DB!==db||env.XILE_OWNER_UID!==station||env.SOCIETY!=='enabled')return null;
  const c=originalNewApplyCommand(command);if(!c)return null;
  try{
   const s=scopeOf(await readOriginalApplicationScope(env,transaction,c),db,transaction,c);if(!s)return null;
   const row=await read(db,station,s),facts=await quoteFacts(row,s,c,station);if(!facts)return null;
   const proof=Object.freeze({command:c,scope:s,exactOriginalRows:row,quote:facts,proofHash:await hash({c,s,row,facts})});
   // Exact private original transaction proof, not a public callback or boolean.
   const immutable=nativeProof(await verifyOriginalApplicationTransactionCAS(env,transaction,proof),db,transaction,proof);if(!immutable)return null;
   const latest=scopeOf(await readOriginalApplicationScope(env,transaction,c),db,transaction,c);if(!eq(s,latest))return null;
   const after=await read(db,station,s,immutable.expiresRealMs);
   if(env.XILE_DB!==db||env.XILE_OWNER_UID!==station||env.SOCIETY!=='enabled'||!eq(row,after)||immutable.expiresRealMs<=Date.now())return null;
   const token=Object.freeze({source:'original-player-application-required-atomic-predicate-v1',readyForRelease:false,authorizesHire:false,writes:0});
   issued.set(token,{transaction,immutable});return token;
  }catch{return null;}
 }
 async function consume(token,transaction,a){
  if(a!==authority)return null;
  const p=issued.get(token);issued.delete(token);
  if(!p||p.transaction!==transaction||env.XILE_DB!==db||env.XILE_OWNER_UID!==station||env.SOCIETY!=='enabled'||p.immutable.expiresRealMs<=Date.now())return null;
  const proof=p.immutable.proof;
  try{
   const current=nativeProof(await verifyOriginalApplicationTransactionCAS(env,transaction,proof),db,transaction,proof);
   if(!eq(current,p.immutable))return null;
   const s=scopeOf(await readOriginalApplicationScope(env,transaction,proof.command),db,transaction,proof.command);if(!eq(s,proof.scope))return null;
   const last=await read(db,station,s,p.immutable.expiresRealMs);
   if(env.XILE_DB!==db||env.XILE_OWNER_UID!==station||env.SOCIETY!=='enabled'||!eq(last,proof.exactOriginalRows)||p.immutable.expiresRealMs<=Date.now())return null;
   // Existing original transaction must use the full required predicate in
   // its actual appointment+contract+receipt CAS. This object cannot hire.
   return Object.freeze({source:'original-player-application-required-atomic-predicate-v1',required:p.immutable,authorizesHire:false,readyForRelease:false,writes:0});
  }catch{return null;}
 }
 return Object.freeze({prepare,consume});
}
