// Private, source-only current quote projection. No route, business write or
// alternative salary source. A committed quote is not a vacancy or pay right.
import {nativeWageHeadSQL} from './world63-native-wage-receipt-owner-r1252.mjs';
import {originalInstitutionalReceiptFence,verifyInstitutionalWageReceiptOperation,stationInstitutionalEmployerAuthority} from './world63-station-institutional-employer-owner-r1254.mjs';
const N=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const K=x=>typeof x==='string'&&x.length>0&&x.length<=200&&x.trim()===x;
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])]))):x;
const eq=(a,b)=>JSON.stringify(canon(a))===JSON.stringify(canon(b));
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(canon(x))))),b=>b.toString(16).padStart(2,'0')).join('');
const same=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]);
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const queryKeys=['firmKey','siteId','roleKey','shiftStart'];
const shiftMs=14400000,rule='P0-PLN-0418',unit='major-v1';
function snapshot(input,keys){
 if(!input||Object.getPrototypeOf(input)!==Object.prototype)return null;
 const d=Object.getOwnPropertyDescriptors(input);
 if(Reflect.ownKeys(d).length!==keys.length||!keys.every(k=>Object.hasOwn(d,k)&&Object.hasOwn(d[k],'value')))return null;
 return Object.freeze(Object.fromEntries(keys.map(k=>[k,d[k].value])));
}
const keys=['source','verified','db','viewerKind','viewerScopeHash','authorizationReceiptHash','expiresRealMs','viewerActor','viewerCid','viewerGeneration','sessionTokenHash','sessionExpiresAt','sessionCreatedAt','firmKey','siteId','roleKey','shiftStart','policyId','quoteActor','quoteId','postId','provenanceKind','mapRevision','manifestHash','worksiteFenceHash'];
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
function scopeOf(raw,q,db){
 const s=snapshot(raw,keys);
 if(!s||s.db!==db||s.source!=='original-authorized-private-wage-quote-read-scope-v1'||s.verified!==true||
   !same(s,q,queryKeys)||!['employer','authorized-applicant'].includes(s.viewerKind)||!H(s.viewerScopeHash)||!H(s.authorizationReceiptHash)||
   !N(s.expiresRealMs,Date.now()+1)||!K(s.policyId)||!K(s.quoteActor)||!K(s.quoteId)||
   (s.viewerKind==='authorized-applicant'?!K(s.postId):s.postId!==null&&!K(s.postId))||
   // No persistent applicant disclosure or delegated-viewer final grant exists yet. Fail closed, do not assume a callback is a grant.
   s.viewerKind!=='employer'||!['original-private-owner','original-station-institution'].includes(s.provenanceKind)||
   !K(s.viewerActor)||!K(s.viewerCid)||!N(s.viewerGeneration,1)||!H(s.sessionTokenHash)||!iso(s.sessionExpiresAt)||!iso(s.sessionCreatedAt)||Date.parse(s.sessionExpiresAt)<=Date.now()||
   !K(s.mapRevision)||!H(s.manifestHash)||!H(s.worksiteFenceHash))return null;
 const {db:_,...out}=s;return Object.freeze(out);
}
const revocation=(a,source,type,domain)=>`NOT EXISTS(SELECT 1 FROM society_receipts z WHERE z.actor=${a}.actor AND z.delta=0 AND z.version<=h.worldVersion AND
 json_array(json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.source'),json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.type'),json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.authorityDomain'),json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.epochId'),json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.epochAt'),json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.revokedReceipt'),json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.revokedPayloadHash'))=
 json_array('${source}','${type}','${domain}',h.epochId,h.epochAt,${a}.request_id,json_extract(CASE WHEN json_valid(${a}.command) THEN ${a}.command END,'$.payloadHash')))`;
export const currentPrivateWageQuoteSQL=`WITH h AS (${nativeWageHeadSQL})
 SELECT h.worldVersion,h.worldMs,h.epochId,h.epochAt,h.exactWorldBody,
 f.revision firmRevision,f.body firmBody,p.actor policyActor,p.request_id policyId,p.command policyBody,p.delta policyDelta,p.version policyVersion,p.world_ms policyWorldMs,
 q.actor quoteActor,q.request_id quoteId,q.command quoteBody,q.delta quoteDelta,q.version quoteVersion,q.world_ms quoteWorldMs,
 t.actor postActor,t.request_id postId,t.command postBody,t.delta postDelta,t.version postVersion,t.world_ms postWorldMs,
 m.actor mapActor,m.request_id mapReceiptId,m.command mapBody,m.delta mapDelta,m.version mapVersion,m.world_ms mapWorldMs,
 u.id viewerActor,v.revision viewerRevision,json_extract(v.body,'$.cid') viewerCid,json_extract(v.body,'$.generation') viewerGeneration,
 a.expires_at viewerSessionExpires,a.created_at viewerSessionCreated
 FROM h JOIN society_entities f ON f.kind='firms' AND f.entity_id=?
 JOIN society_receipts p ON p.actor=? AND p.request_id=? AND p.delta=0
 JOIN society_receipts q ON q.actor=? AND q.request_id=? AND q.delta=0
 LEFT JOIN society_receipts t ON t.actor=q.actor AND t.request_id=?
 JOIN society_receipts m ON m.actor=? AND m.actor=json_extract(h.exactWorldBody,'$.formalSignedMapAuthorityV2.receiptActor') AND m.request_id=json_extract(h.exactWorldBody,'$.formalSignedMapAuthorityV2.receiptId') AND m.delta=0
 JOIN sessions a ON a.token_hash=? AND a.user_id=? AND a.expires_at=? AND a.created_at=? AND a.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
 JOIN users u ON u.id=a.user_id JOIN society_entities v ON v.kind='people' AND v.entity_id=u.id AND json_extract(v.body,'$.cid')=? AND json_extract(v.body,'$.generation')=?
 WHERE CAST(unixepoch('subsec')*1000 AS INTEGER)<? AND ${revocation('p','original-wage-policy-revocation-v1','formalWagePolicyRevocation','formal-wage-policy')}
 AND ${revocation('q','original-employer-quote-revocation-v1','formalEmployerWageQuoteRevocation','formal-employer-wage')}
 AND NOT EXISTS(SELECT 1 FROM society_receipts z WHERE z.actor=m.actor AND z.delta=0 AND z.version<=h.worldVersion AND json_array(json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.source'),json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.type'),json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.authorityDomain'),json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.epochId'),json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.epochAt'),json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.revokedReceipt'),json_extract(CASE WHEN json_valid(z.command) THEN z.command END,'$.revokedPayloadHash'))=json_array('original-signed-map-revocation-v1','formalSignedMapReleaseRevocation','formal-official-signed-map',h.epochId,h.epochAt,m.request_id,json_extract(h.exactWorldBody,'$.formalSignedMapAuthorityV2.receiptHash')))
 AND CAST(unixepoch('subsec')*1000 AS INTEGER)<json_extract(h.exactWorldBody,'$.formalSignedMapAuthorityV2.expiresRealMs')`;
const rowFields=['worldVersion','worldMs','epochId','epochAt','exactWorldBody','firmRevision','firmBody','policyActor','policyId','policyBody','policyDelta','policyVersion','policyWorldMs','quoteActor','quoteId','quoteBody','quoteDelta','quoteVersion','quoteWorldMs','postActor','postId','postBody','postDelta','postVersion','postWorldMs','mapActor','mapReceiptId','mapBody','mapDelta','mapVersion','mapWorldMs','viewerActor','viewerRevision','viewerCid','viewerGeneration','viewerSessionExpires','viewerSessionCreated'];
const read=async(db,station,mapActor,s,expiry=s.expiresRealMs,institution=null)=>snapshot(await db.prepare(currentPrivateWageQuoteSQL+(institution?' AND ('+institution.sql+')':'')).bind(s.firmKey,station,s.policyId,s.quoteActor,s.quoteId,s.postId,mapActor,s.sessionTokenHash,s.viewerActor,s.sessionExpiresAt,s.sessionCreatedAt,s.viewerCid,s.viewerGeneration,expiry,...(institution?.bind??[])).first(),rowFields);
async function sealed(body,source,id){const b=parse(body);if(b?.source!==source||b.approved!==true||b.request!==id||!H(b.payloadHash))return null;const {payloadHash,...rest}=b;return await hash(rest)===payloadHash?b:null}
const rateKeys=['city','districtId','sector','roleKey','floor','ceiling'];
function validRate(x){return snapshot(x,rateKeys)&&N(x.city,0,62)&&K(x.districtId)&&N(x.sector,0,11)&&typeof x.roleKey==='string'&&/^base:[0-4]$/.test(x.roleKey)&&N(x.floor,1,10000000)&&N(x.ceiling,x.floor,10000000)}
const rateKey=r=>JSON.stringify([r.city,r.districtId,r.sector,r.roleKey]);
async function validate(row,s,station,mapActor){
 if(!row||!N(row.worldVersion,1)||!N(row.epochAt,1)||!N(row.worldMs,row.epochAt)||!K(row.epochId)||typeof row.exactWorldBody!=='string'||!row.exactWorldBody.length||
   !N(row.firmRevision,1,row.worldVersion)||row.policyActor!==station||row.policyId!==s.policyId||row.quoteActor!==s.quoteActor||row.quoteId!==s.quoteId||
   row.policyDelta!==0||row.quoteDelta!==0||!N(row.policyVersion,1,row.worldVersion)||!N(row.quoteVersion,row.policyVersion,row.worldVersion)||
   !N(row.policyWorldMs,row.epochAt,row.worldMs)||!N(row.quoteWorldMs,row.policyWorldMs,row.worldMs))return null;
 const mapHead=snapshot(parse(row.exactWorldBody)?.formalSignedMapAuthorityV2,['source','epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId','receiptActor','receiptId','receiptHash','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs']),mapReceipt=parse(row.mapBody);
 if(row.viewerActor!==s.viewerActor||row.viewerCid!==s.viewerCid||row.viewerGeneration!==s.viewerGeneration||!N(row.viewerRevision,1,row.worldVersion)||row.viewerSessionExpires!==s.sessionExpiresAt||row.viewerSessionCreated!==s.sessionCreatedAt||
    mapHead?.source!=='original-official-signed-map-head-v2'||row.mapActor!==mapActor||mapHead.receiptActor!==mapActor||mapHead.receiptId!==row.mapReceiptId||row.mapDelta!==0||
    !same(mapHead,row,['epochId','epochAt'])||mapHead.mapRevision!==s.mapRevision||mapHead.manifestHash!==s.manifestHash||!H(mapHead.bundleHash)||!K(mapHead.releaseId)||!H(mapHead.receiptHash)||
    mapHead.effectiveVersion!==row.mapVersion||!N(row.mapVersion,1,row.worldVersion)||mapHead.effectiveWorldMs!==row.mapWorldMs||!N(row.mapWorldMs,row.epochAt,row.worldMs)||!N(mapHead.expiresWorldMs,row.worldMs+1)||!N(mapHead.expiresRealMs,Date.now()+1)||
    mapReceipt?.source!=='original-official-signed-map-release-v2'||mapReceipt.type!=='formalSignedMapRelease'||mapReceipt.authorityDomain!=='formal-official-signed-map'||mapReceipt.approved!==true||mapReceipt.request!==row.mapReceiptId||!same(mapReceipt,mapHead,['epochId','epochAt','mapRevision','manifestHash','bundleHash','releaseId','effectiveVersion','effectiveWorldMs','expiresRealMs','expiresWorldMs'])||await hash(mapReceipt)!==mapHead.receiptHash)return null;
 const f=parse(row.firmBody),p=await sealed(row.policyBody,'original-approved-wage-policy-v1',s.policyId),q=await sealed(row.quoteBody,'original-employer-approved-wage-v1',s.quoteId);
 if(!f||f.open!==true||f.hiring!==true||f.sealed||!p||!q||p.rule!==rule||q.rule!==rule||p.unit!==unit||q.unit!==unit||
   !same(p,row,['epochId','epochAt'])||!same(q,row,['epochId','epochAt'])||p.effectiveVersion!==row.policyVersion||p.effectiveWorldMs!==row.policyWorldMs||
   q.effectiveVersion!==row.quoteVersion||q.effectiveWorldMs!==row.quoteWorldMs||q.policyReceipt!==s.policyId||q.policyHash!==p.payloadHash||
   !same(q,s,queryKeys)||q.employerUid!==s.quoteActor||q.shiftMs!==shiftMs||!N(q.shiftStart,row.worldMs+1)||!N(q.shiftStart+shiftMs)||
   !N(p.expiresWorldMs,q.shiftStart+shiftMs)||!N(q.amount,1,10000000)||q.city!==f.city||q.sector!==f.sector||!K(q.districtId)||
   q.mapRevision!==s.mapRevision||q.worksiteFenceHash!==s.worksiteFenceHash||!Array.isArray(p.approvedRateRows)||!p.approvedRateRows.length||
   p.approvedRateRows.length>200||!p.approvedRateRows.every(validRate)||new Set(p.approvedRateRows.map(rateKey)).size!==p.approvedRateRows.length)return null;
 const rate=p.approvedRateRows.find(v=>rateKey(v)===rateKey(q));
 if(!rate||q.amount<rate.floor||q.amount>rate.ceiling)return null;
 if(s.provenanceKind==='original-station-institution'){
  if(s.viewerActor!==station||q.employerPrincipal!==s.quoteActor||q.employerCid!=null||q.employerGeneration!=null||!K(q.institutionAuthorizationReceipt)||!H(q.institutionAuthorizationHash)||!q.institutionOperationPayload||!K(q.institutionOperationSignature))return null;
 }else{
  if(s.viewerActor!==s.quoteActor||q.employerCid!==s.viewerCid||q.employerGeneration!==s.viewerGeneration||!K(q.employerCid)||!N(q.employerGeneration,1)||s.provenanceKind==='original-private-owner'&&(f.owner!==s.quoteActor||f.privateOwner!==true||f.publicOffice||q.delegationReceipt!==null)||
     s.provenanceKind==='original-system-delegate'&&(f.owner!=null||f.privateOwner===true||!K(q.delegationReceipt)))return null;
 }
 if(s.postId!==null){
  const t=await sealed(row.postBody,'original-employer-approved-post-v2',s.postId);
  if(row.postActor!==s.quoteActor||row.postId!==s.postId||row.postDelta!==0||!N(row.postVersion,row.quoteVersion,row.worldVersion)||
    !N(row.postWorldMs,row.quoteWorldMs,row.worldMs)||!t||t.policyReceipt!==s.policyId||t.policyHash!==p.payloadHash||t.quoteReceipt!==s.quoteId||t.quoteHash!==q.payloadHash||
    t.roleKey!==s.roleKey||t.shiftStart!==s.shiftStart||t.shiftEnd!==s.shiftStart+shiftMs||!Array.isArray(f.formalPopPosts))return null;
  const posts=f.formalPopPosts.filter(x=>x.requestId===s.postId&&x.source===t.source&&x.employerUid===s.quoteActor&&x.siteId===s.siteId&&
    x.roleKey===s.roleKey&&x.shiftStart===s.shiftStart&&x.shiftEnd===s.shiftStart+shiftMs&&x.budgetPlan?.quoteReceipt===s.quoteId&&
    x.budgetPlan?.quoteHash===q.payloadHash&&x.budgetPlan?.policyReceipt===s.policyId&&x.budgetPlan?.policyHash===p.payloadHash&&x.budgetPlan?.amount===q.amount);
  if(posts.length!==1)return null;
 }
 return Object.freeze({amount:q.amount,currency:'联邦币',unit,rule,hoursPerShift:4,shiftStart:q.shiftStart,shiftEnd:q.shiftStart+shiftMs,policyExpiryWorldMs:p.expiresWorldMs});
}
export function createPrivateCurrentWageQuoteRead({db,env,stationActor,mapAuthorityActor,authorizeOriginalScope,verifyOriginalScopeAndReceiptFence,readOriginalInstitutionalProof}={}){
 if(!db?.prepare||env?.XILE_DB!==db||env.XILE_OWNER_UID!==stationActor||!K(stationActor)||!K(mapAuthorityActor)||![authorizeOriginalScope,verifyOriginalScopeAndReceiptFence].every(x=>typeof x==='function'))return null;
 const originalDb=db;
 return Object.freeze({async lookup(owner,input){
  try{
   const q=snapshot(input,queryKeys);if(!q||!K(q.firmKey)||!N(Number(q.firmKey))||String(Number(q.firmKey))!==q.firmKey||!K(q.siteId)||typeof q.roleKey!=='string'||!/^base:[0-4]$/.test(q.roleKey)||!N(q.shiftStart,1))return null;
   const s=scopeOf(await authorizeOriginalScope(owner,q,originalDb),q,originalDb);if(!s)return null;
   const row=await read(originalDb,stationActor,mapAuthorityActor,s),project=await validate(row,s,stationActor,mapAuthorityActor);if(!project)return null;
   const fenceHash=await hash({q,s,row}),proof=Object.freeze({q,s,row,fenceHash});
   const latest=scopeOf(await authorizeOriginalScope(owner,q,originalDb),q,originalDb);if(!eq(s,latest))return null;
   // Original verifier must actually revalidate authenticated viewer, selected
   // post/target disclosure, native policy/quote current/supersession, signed map
   // and worksite, and private/delegate/institution receipt provenance. A mere
   // hash echo or callback supplied by request is not a verifier.
   const a=snapshot(await verifyOriginalScopeAndReceiptFence(owner,proof,originalDb),['db','source','verified','fenceHash','viewerScopeHash','authorizationReceiptHash','originalViewerStillAuthorized','currentPolicyAndQuoteVerified','currentSignedWorksiteVerified','originalEmployerProvenanceVerified','originalPostTargetDisclosureVerified','expiresRealMs']);
   if(a?.db!==originalDb||a.source!=='original-current-wage-quote-read-fence-v1'||a.verified!==true||a.fenceHash!==fenceHash||
     a.viewerScopeHash!==s.viewerScopeHash||a.authorizationReceiptHash!==s.authorizationReceiptHash||a.originalViewerStillAuthorized!==true||
     a.currentPolicyAndQuoteVerified!==true||a.currentSignedWorksiteVerified!==true||a.originalEmployerProvenanceVerified!==true||
     s.viewerKind==='authorized-applicant'&&a.originalPostTargetDisclosureVerified!==true||!N(a.expiresRealMs,Date.now()+1,s.expiresRealMs))return null;
   const verifiedExpiry=a.expiresRealMs;let institutionFence=null;
   if(s.provenanceKind==='original-station-institution'){
    if(typeof readOriginalInstitutionalProof!=='function')return null;
    const native=await readOriginalInstitutionalProof(owner,proof,env),z=native?.proof,qBody=parse(row.quoteBody);
    if(native?.env!==env||!z||z.stationUid!==stationActor||z.institutionPrincipal!==s.quoteActor||z.firmKey!==s.firmKey||z.firmRevision!==row.firmRevision||!same(z,row,['epochId','epochAt','worldVersion','worldMs'])||z.authorizationReceipt!==qBody.institutionAuthorizationReceipt||z.authorizationHash!==qBody.institutionAuthorizationHash||
       !await verifyInstitutionalWageReceiptOperation({actor:row.quoteActor,requestId:row.quoteId,command:row.quoteBody,delta:row.quoteDelta,version:row.quoteVersion,worldMs:row.quoteWorldMs},qBody,z,native.approvedSigningSource,stationInstitutionalEmployerAuthority))return null;
    institutionFence=originalInstitutionalReceiptFence(z,env,stationInstitutionalEmployerAuthority);if(!institutionFence)return null;
   }
   if(env.XILE_DB!==originalDb||env.XILE_OWNER_UID!==stationActor)return null;
   // Last await is a single real D1 read at the same canonical current head
   // with both receipt revocation predicates; no further asynchronous work.
   const final=await read(originalDb,stationActor,mapAuthorityActor,s,Math.min(verifiedExpiry,s.expiresRealMs),institutionFence);
   if(env.XILE_DB!==originalDb||env.XILE_OWNER_UID!==stationActor||!eq(row,final)||verifiedExpiry<=Date.now()||s.expiresRealMs<=Date.now())return null;
   return Object.freeze({kind:'verified-current-original-wage-quote-read-only',...project,formalQuote:true,formalContract:null,
    actualVacancy:null,actualPayrollBudget:null,actualPaid:null,authorizesHire:false,authorizesPay:false,writes:0});
  }catch{return null;}
 }});
}
