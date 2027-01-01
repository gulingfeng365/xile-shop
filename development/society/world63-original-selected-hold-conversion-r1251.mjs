// Source-only native original selected hold -> reservation preparation.
// No actual INSERT, DDL, payroll, permission, route or game activation.
export const selectedHoldConversionReviewAuthority=Symbol('private verified original hold conversion owner');
export const originalSelectedHoldConversionSourceSQL=`WITH current_epoch AS (
 SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1
), approval_receipts AS (
 SELECT actor,request_id,version,world_ms,delta,CASE WHEN json_valid(command) THEN command END AS approval_json
 FROM society_receipts WHERE delta=0
)
SELECT h.hold_id holdId,h.offer_id offerId,h.epoch_id epochId,h.epoch_at epochAt,h.target_ordinal ordinal,h.target_cid cid,h.generation generation,h.firm_key firmKey,h.site_id siteId,h.shift_start shiftStart,h.shift_end shiftEnd,h.amount amount,
 h.scope_json holdScope,h.proofs_json holdProofs,h.firm_revision holdFirmRevision,h.world_version holdWorldVersion,h.world_ms holdWorldMs,
 j.request_id choiceId,j.role_key roleKey,j.role_index roleIndex,j.employer_id employerId,j.qualification_receipt qualificationReceipt,j.worksite_receipt worksiteReceipt,j.budget_receipt budgetReceipt,
 p.principal_key principalKey,m.revision memberRevision,m.current_json memberBody,json_extract(m.current_json,'$.occupation.assignmentId') assignmentId,
 f.revision firmRevision,f.body firmBody,w.version worldVersion,w.body exactWorldBody,json_extract(w.body,'$.now') worldMs,
 a.actor ownerUid,a.request_id approvalId,a.version approvalVersion,a.world_ms approvalWorldMs,a.approval_json approvalBody,
 json_extract(a.approval_json,'$.reservationId') reservationId,
 json_extract(a.approval_json,'$.quoteReceipt') quoteReceipt,json_extract(a.approval_json,'$.quoteHash') quoteHash,
 json_extract(a.approval_json,'$.policyReceipt') policyReceipt,json_extract(a.approval_json,'$.policyHash') policyHash
FROM world63_formal_vacancy_hold_v1 h
 JOIN world63_formal_job_choice_receipts j ON j.epoch_id=h.epoch_id AND j.epoch_at=h.epoch_at AND j.post_receipt=h.offer_id AND j.ordinal=h.target_ordinal AND j.cid=h.target_cid AND j.generation=h.generation AND j.firm_key=h.firm_key AND j.site_id=h.site_id AND j.shift_start=h.shift_start AND j.shift_end=h.shift_end AND j.wage_quote=h.amount AND j.outcome='candidate-selected'
 JOIN society_pop_members m ON m.epoch_id=h.epoch_id AND m.epoch_at=h.epoch_at AND m.ordinal=h.target_ordinal AND m.cid=h.target_cid AND m.generation=h.generation
 JOIN society_npc_economic_principals p ON p.epoch_id=m.epoch_id AND p.epoch_at=m.epoch_at AND p.ordinal=m.ordinal AND p.cid=m.cid AND p.generation=m.generation
 JOIN society_entities f ON f.kind='firms' AND f.entity_id=h.firm_key
 CROSS JOIN society_world w CROSS JOIN current_epoch e
 JOIN json_each(f.body,'$.formalPopPosts') post
 JOIN approval_receipts a ON a.actor=json_extract(post.value,'$.employerUid') AND a.version=w.version AND a.world_ms=json_extract(w.body,'$.now')
WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND h.epoch_id=e.request_id AND h.epoch_at=e.world_ms
 AND h.world_version<=j.world_version AND j.world_version<=w.version AND h.firm_revision<=f.revision
 AND json_extract(w.body,'$.now')<=h.shift_start AND m.source_kind='generated-npc' AND json_extract(m.current_json,'$.lifeState')='active'
 AND json_extract(m.current_json,'$.occupation.employerId')=j.employer_id AND json_extract(m.current_json,'$.occupation.roleKey')=j.role_key
 AND json_type(m.current_json,'$.occupation.assignmentId')='text' AND length(json_extract(m.current_json,'$.occupation.assignmentId'))>0
 AND json_extract(f.body,'$.open')=1 AND COALESCE(json_extract(f.body,'$.sealed'),0)=0 AND json_type(f.body,'$.cash')='integer'
 AND json_extract(post.value,'$.requestId')=h.offer_id AND json_extract(post.value,'$.ordinal')=h.target_ordinal AND json_extract(post.value,'$.roleKey')=j.role_key AND json_extract(post.value,'$.siteId')=h.site_id AND json_extract(post.value,'$.shiftStart')=h.shift_start AND json_extract(post.value,'$.shiftEnd')=h.shift_end AND json_extract(post.value,'$.budgetPlan.amount')=h.amount
 AND json_extract(h.scope_json,'$.holdId')=h.hold_id AND json_extract(h.scope_json,'$.roleKey')=j.role_key AND json_extract(h.scope_json,'$.employerId')=j.employer_id
 AND json_extract(h.scope_json,'$.expiresRealMs')>CAST(unixepoch('subsec')*1000 AS INTEGER)
 AND json_extract(h.proofs_json,'$.worksite.payload.receipt')=j.worksite_receipt AND json_extract(h.proofs_json,'$.budget.payload.receipt')=j.budget_receipt
 AND json_extract(h.proofs_json,'$.budget.payload.budgetId')=h.hold_id AND json_extract(h.proofs_json,'$.budget.payload.approvedAvailable')=h.amount
 AND json_extract(a.approval_json,'$.type')='formalNpcWageReserve' AND json_extract(a.approval_json,'$.holdId')=h.hold_id AND json_extract(a.approval_json,'$.choiceId')=j.request_id
 AND json_extract(a.approval_json,'$.epochId')=h.epoch_id AND json_extract(a.approval_json,'$.epochAt')=h.epoch_at AND json_extract(a.approval_json,'$.ordinal')=h.target_ordinal AND json_extract(a.approval_json,'$.cid')=h.target_cid AND json_extract(a.approval_json,'$.generation')=h.generation
 AND json_extract(a.approval_json,'$.principalKey')=p.principal_key AND json_extract(a.approval_json,'$.assignmentId')=json_extract(m.current_json,'$.occupation.assignmentId')
 AND json_extract(a.approval_json,'$.firmKey')=h.firm_key AND json_extract(a.approval_json,'$.firmRevision')=f.revision AND json_extract(a.approval_json,'$.memberRevision')=m.revision
 AND json_extract(a.approval_json,'$.worldVersion')=w.version AND json_extract(a.approval_json,'$.worldMs')=json_extract(w.body,'$.now')
 AND json_extract(a.approval_json,'$.siteId')=h.site_id AND json_extract(a.approval_json,'$.roleKey')=j.role_key AND json_extract(a.approval_json,'$.shiftStart')=h.shift_start AND json_extract(a.approval_json,'$.shiftEnd')=h.shift_end AND json_extract(a.approval_json,'$.amount')=h.amount
 AND json_extract(a.approval_json,'$.unit')='major-v1' AND json_extract(a.approval_json,'$.rule')='P0-PLN-0418'
 AND json_type(a.approval_json,'$.reservationId')='text' AND length(json_extract(a.approval_json,'$.reservationId'))>0
 AND json_type(a.approval_json,'$.policyReceipt')='text' AND length(json_extract(a.approval_json,'$.policyReceipt'))>0 AND length(json_extract(a.approval_json,'$.policyHash'))=64
 AND json_type(a.approval_json,'$.quoteReceipt')='text' AND length(json_extract(a.approval_json,'$.quoteReceipt'))>0 AND length(json_extract(a.approval_json,'$.quoteHash'))=64
 AND json_extract(post.value,'$.budgetPlan.policyReceipt')=json_extract(a.approval_json,'$.policyReceipt') AND json_extract(post.value,'$.budgetPlan.policyHash')=json_extract(a.approval_json,'$.policyHash')
 AND json_extract(post.value,'$.budgetPlan.quoteReceipt')=json_extract(a.approval_json,'$.quoteReceipt') AND json_extract(post.value,'$.budgetPlan.quoteHash')=json_extract(a.approval_json,'$.quoteHash')
 AND NOT EXISTS(SELECT 1 FROM world63_formal_vacancy_hold_release_v1 z WHERE z.hold_id=h.hold_id)
 AND NOT EXISTS(SELECT 1 FROM world63_formal_vacancy_hold_revocation_v1 z WHERE z.hold_id=h.hold_id)
 AND NOT EXISTS(SELECT 1 WHERE json_type(f.body,'$.fundedJobOffer')='object' AND (json_extract(f.body,'$.fundedJobOffer.offerId')=h.offer_id OR (json_extract(f.body,'$.fundedJobOffer.siteId')=h.site_id AND json_extract(f.body,'$.fundedJobOffer.shiftStart')<h.shift_end AND h.shift_start<json_extract(f.body,'$.fundedJobOffer.shiftEnd'))))`;
const reserveFields=["reservationId","principalKey","epochId","epochAt","ordinal","cid","generation","choiceId","assignmentId","firmKey","siteId","shiftStart","shiftEnd","amount","approvalId","worldVersion","worldMs","firmRevision"];
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min,K=x=>typeof x==='string'&&x.length>0&&x.length<=200,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])]))):x;
const eq=(x,y)=>JSON.stringify(canon(x))===JSON.stringify(canon(y));
const enc=x=>new TextEncoder().encode(JSON.stringify(x)),hex=x=>Array.from(new Uint8Array(x),b=>b.toString(16).padStart(2,'0')).join(''),unhex=x=>typeof x==='string'&&/^(?:[a-f0-9]{2})+$/.test(x)?Uint8Array.from(x.match(/../g),b=>parseInt(b,16)):null;
const hash=async x=>hex(await crypto.subtle.digest('SHA-256',enc(x)));
const rawHash=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const parse=x=>{try{return JSON.parse(x)}catch{return null}};
const same=(x,y,ks)=>!!x&&!!y&&ks.every(k=>x[k]===y[k]);
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
const freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
const domains=['recruitment','worksite','budget'];
const grantFields=['epochId','epochAt','manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId','targetOrdinal','targetCid','generation','firmKey','firmRevision','employerId','sector','roleIndex','roleKey','siteId','shiftStart','shiftEnd','wageQuote','offerId','requiredPass','catalogRequires','holdId','formalDatabaseHash','approvedWorldVersion','approvedWorldMs','issuedRealMs','expiresRealMs'];
const stageAGuards=Object.freeze({world63_formal_vacancy_existing_wage_guard_v1:'0779dcb3e9e463f0ebff74d4a12212e2af3f666283ddcac8311d131366bf534a',world63_formal_vacancy_release_guard_v1:'334c839437ad1846a58f9f1c0c4f46292fe61e894cd7fecb9de74ace34acc2ca'});
const newNames=['world63_selected_hold_conversion_source_v2','world63_selected_hold_convert_after_reservation_v2','npc_reserved_firm_identity_v2','npc_reserved_firm_delete_v2'];
const stageBNames=['npc_reserved_firm_cash_insert','npc_reserved_firm_cash_update','npc_certified_wage_guard','world63_formal_vacancy_cash_update_guard_v1','world63_formal_vacancy_cash_insert_guard_v1','world63_formal_vacancy_cash_identity_guard_v1','world63_formal_vacancy_cash_delete_guard_v1'];
const approvedNativeGuardPins=Object.freeze({"world63_selected_hold_conversion_source_v2":"218949499dd4a8ae3ff4cfa00525bf2b395b8db0daf3e20ad9cce10055841fbe","world63_formal_vacancy_existing_wage_guard_v1":"58fc263e3e57c56e9de7f602a3b5d12de8417ce8a6f20db4932f85fcf2dd0838","world63_formal_vacancy_release_guard_v1":"10bb413fa3ac052a04426aea2361492f5d9759dde9a9ad4b4f8453c747fbc330","world63_selected_hold_convert_after_reservation_v2":"975c49a43bf079c5a0bee6221a3d47b6d9f43ec0d21439d0124ad42bd000deed","npc_reserved_firm_identity_v2":"8bdf6a2dca7461286b928df4dd4b10424bc16986e4d88d972abb605d63edea68","npc_reserved_firm_delete_v2":"8e2c42c1d1dd2836975ae6fa14efee1428200bac37c650cef06f32220b665539","npc_reserved_firm_cash_insert":"0c190bf4768d608206e57c4006108126bf60cc5805e3212a3a4d9f8aef5caf4e","npc_reserved_firm_cash_update":"2105fa4d9c46fa046f4907b3de6497544e5d408550d6c0c96d8dcef439557b1e","npc_certified_wage_guard":"aeb0ca1e76a1a8439366f783b07f217a7297f6d88a80c47c6ab01ff2248b3bf2","world63_formal_vacancy_cash_update_guard_v1":"68f04772be0adbc77b6afa7a7175a7c721dcd838a268d3b7860edc22be986e1a","world63_formal_vacancy_cash_insert_guard_v1":"1dedadb11623d8c4bf8ba15872eeb7cb69a887d477ec11062d206bb300f3e00d","world63_formal_vacancy_cash_identity_guard_v1":"e58cbd853d23cf5025d86a6136f896c2de0133672f97366b393a7f6f1abc34f4","world63_formal_vacancy_cash_delete_guard_v1":"4371391791eb00f28ae6723ea549da51382a041ad0b920500fc2e0052a9f7707"});
async function actualNativeGuardHash(db){
 const names=Object.keys(approvedNativeGuardPins);
 const rows=(await db.prepare("SELECT name,sql FROM sqlite_master WHERE name IN ("+names.map(()=>'?').join(',')+") ORDER BY name").bind(...names).all()).results;
 if(rows.length!==names.length)return null;
 const pins=Object.fromEntries(await Promise.all(rows.map(async x=>[x.name,await rawHash(x.sql)])));
 if(!eq(pins,approvedNativeGuardPins))return null;
 return hash(canon(pins));
}
const tables=['world63_npc_wage_reservations','world63_npc_work_completion','world63_npc_wage_reservation_releases','world63_formal_vacancy_hold_v1','world63_formal_vacancy_hold_revocation_v1','world63_formal_vacancy_hold_release_v1'];
export async function inspectSelectedHoldConversionReadiness(db,a){
 if(a!==selectedHoldConversionReviewAuthority||!db?.batch)return null;
 try{
  const names=[...Object.keys(stageAGuards),...newNames,...stageBNames];
  const read=()=>db.batch([db.prepare("SELECT name,sql FROM sqlite_master WHERE name IN ("+names.map(()=>'?').join(',')+") ORDER BY name").bind(...names),...tables.map(n=>db.prepare('SELECT COUNT(*) n FROM '+n))]);
  const u=(await read()).map(x=>x.results),v=(await read()).map(x=>x.results);if(!eq(u,v))return null;
  const pins=Object.fromEntries(await Promise.all(u[0].map(async x=>[x.name,await rawHash(x.sql)])));
  const counts=u.slice(1).map(x=>x[0]?.n);if(!counts.every(x=>N(x)))return null;
  return Object.freeze({stageAExact:Object.entries(stageAGuards).every(([k,v])=>pins[k]===v),newNameCollisions:newNames.filter(k=>k in pins),stageBPresent:stageBNames.filter(k=>k in pins),sixTablesEmpty:counts.every(x=>x===0),originalSchemaOnly:true,authorizesDDL:false,authorizesHire:false,authorizesPay:false,writes:0})
 }catch{return null}
}
// Same exact signed bytes as #986 original source; independent approved
// historical key pins, not new/generated keys. Requires current source
// owner and actual approved policy/quote/receipt separately below.
async function verifyOriginalThreeHoldProofs(row,pins){
 try{
  const g=parse(row.holdScope),p=parse(row.holdProofs),now=Date.now();
  if(!exact(g,grantFields)||!exact(p,domains)||pins?.source!=='original-approved-historical-hold-key-pins-v1'||pins.verifiedFormalDatabase!==true||!K(pins.approvalId)||!H(pins.formalDatabaseHash)||g.formalDatabaseHash!==pins.formalDatabaseHash||
    g.holdId!==row.holdId||g.offerId!==row.offerId||g.epochId!==row.epochId||g.epochAt!==row.epochAt||g.targetOrdinal!==row.ordinal||g.targetCid!==row.cid||g.generation!==row.generation||g.firmKey!==row.firmKey||g.firmRevision!==row.holdFirmRevision||g.employerId!==row.employerId||g.roleKey!==row.roleKey||g.roleIndex!==row.roleIndex||g.siteId!==row.siteId||g.shiftStart!==row.shiftStart||g.shiftEnd!==row.shiftEnd||g.wageQuote!==row.amount||g.approvedWorldVersion!==row.holdWorldVersion||g.approvedWorldMs!==row.holdWorldMs||
    !N(g.issuedRealMs)||!N(g.expiresRealMs)||g.issuedRealMs>now||g.expiresRealMs<=now||g.expiresRealMs-g.issuedRealMs>86400000||
    !['manifestId','sourceIdentityRoot','allocationHash','baseRangePlanHash','appendTrancheId'].every(k=>H(g[k]))||
    g.generation!==1||g.sector!==6||g.roleIndex!==0||g.roleKey!=='base:0'||g.requiredPass!==0||g.catalogRequires!==0||
    !N(Number(g.firmKey))||Number(g.firmKey)%12!==6||Number(g.firmKey)>=63*12||String(Number(g.firmKey))!==g.firmKey||
    !domains.every(k=>K(pins.keys?.[k]?.id)&&H(pins.keys[k].publicKey))||new Set(domains.map(k=>pins.keys[k].id)).size!==3||new Set(domains.map(k=>pins.keys[k].publicKey)).size!==3)return false;
  const {holdId,...rest}=g;if(await hash(['formal-funded-vacancy-hold-v1',canon(rest)])!==holdId)return false;
  const keys={recruitment:['receipt','offerReceipt','demandReceipt','qualificationKind','qualificationCode'],worksite:['receipt'],budget:['receipt','budgetId','approvedAvailable']};
  for(const k of domains){
   const z=p[k],pin=pins.keys[k];if(!exact(z,['issuerKeyId','payload','signature'])||z.issuerKeyId!==pin.id||!exact(z.payload,keys[k])||!K(z.payload.receipt)||unhex(z.signature)?.length!==64)return false;
   const pub=await crypto.subtle.importKey('raw',unhex(pin.publicKey),'Ed25519',false,['verify']);
   if(!await crypto.subtle.verify('Ed25519',pub,unhex(z.signature),enc(['formal-funded-vacancy-proof-v1',k,z.issuerKeyId,canon(g),canon(z.payload)])))return false;
  }
  const re=p.recruitment.payload,wo=p.worksite.payload,bu=p.budget.payload;
  return K(re.offerReceipt)&&K(re.demandReceipt)&&re.qualificationKind==='verified-zero-exam'&&re.qualificationCode===null&&wo.receipt===row.worksiteReceipt&&bu.receipt===row.budgetReceipt&&bu.budgetId===row.holdId&&bu.approvedAvailable===row.amount&&new Set([re.receipt,wo.receipt,bu.receipt,re.offerReceipt,re.demandReceipt]).size===5;
 }catch{return false}
}
export function createOriginalSelectedHoldConversion({readOriginalAuthorityScope,readApprovedHistoricalHoldKeys,verifyCurrentDemandAndWorksite,verifyOriginalApprovedReserveReceipt,verifyNativeConversionCAS},a){
 if(a!==selectedHoldConversionReviewAuthority||![readOriginalAuthorityScope,readApprovedHistoricalHoldKeys,verifyCurrentDemandAndWorksite,verifyOriginalApprovedReserveReceipt,verifyNativeConversionCAS].every(x=>typeof x==='function'))throw Error('original private owner callbacks required');
 const issued=new WeakMap;
 async function prepare(env,holdId,approvalId,auth){
  if(auth!==a||!H(holdId)||!K(approvalId))return null;
  try{
   const db=env?.XILE_DB;if(!db?.prepare)return null;
   const authority=await readOriginalAuthorityScope(env,holdId,approvalId,db);
   if(authority?.source!=='original-authorized-reservation-owner-v2'||authority.verified!==true||authority.holdId!==holdId||authority.approvalId!==approvalId||authority.nativeConversionGuardsInstalled!==true||!H(authority.nativeGuardSchemaHash)||env.XILE_DB!==db)return null;
   const read=async()=>{const q=await db.prepare('SELECT * FROM ('+originalSelectedHoldConversionSourceSQL+') WHERE holdId=? AND approvalId=?').bind(holdId,approvalId).all();return q.results.length===1?q.results[0]:null};
   const guardHash=await actualNativeGuardHash(db);if(!guardHash||guardHash!==authority.nativeGuardSchemaHash||env.XILE_DB!==db)return null;
   const row=await read();if(!row||!same(authority,row,['ownerUid','cid','generation','epochId','epochAt','firmKey','firmRevision','worldVersion','worldMs','choiceId','assignmentId','reservationId'])||
    !N(row.amount,1)||row.reservationId!=='npc-wage-reservation:'+await hash([row.epochId,row.epochAt,row.choiceId,row.cid,row.generation,row.assignmentId])||row.shiftEnd-row.shiftStart!==14400000||!H(row.quoteHash)||!H(row.policyHash)||!K(row.quoteReceipt)||!K(row.policyReceipt)||env.XILE_DB!==db)return null;
   const pins=await readApprovedHistoricalHoldKeys(env,row,db);
   if(!await verifyOriginalThreeHoldProofs(row,pins))return null;
   const current=await verifyCurrentDemandAndWorksite(env,row,db),approval=await verifyOriginalApprovedReserveReceipt(env,row,db);
   if(current?.source!=='original-current-signed-demand-and-worksite-v2'||current.verified!==true||!same(current,row,['holdId','offerId','firmKey','firmRevision','worldVersion','worldMs','siteId','roleKey','epochId','epochAt','shiftStart','shiftEnd'])||!K(current.currentMapRevision)||!H(current.currentWorksiteFenceHash)||current.actualDemandReceipt!==parse(row.holdProofs)?.recruitment?.payload?.demandReceipt||current.actualOfferReceipt!==parse(row.holdProofs)?.recruitment?.payload?.offerReceipt||current.actualPostReceipt!==row.offerId||current.actualQualificationReceipt!==row.qualificationReceipt||
     approval?.source!=='original-employer-approved-reserve-receipt-v2'||approval.verified!==true||!same(approval,row,[...reserveFields,'ownerUid','quoteReceipt','quoteHash','policyReceipt','policyHash','approvalVersion','approvalWorldMs','approvalBody','memberRevision'])||approval.approved!==true||approval.unit!=='major-v1'||approval.rule!=='P0-PLN-0418'||!H(approval.immutableQuoteFenceHash)||!H(approval.originalApprovalFenceHash))return null;
   if(env.XILE_DB!==db||guardHash!==await actualNativeGuardHash(db)||!eq(row,await read())||!eq(authority,await readOriginalAuthorityScope(env,holdId,approvalId,db))||!eq(pins,await readApprovedHistoricalHoldKeys(env,row,db))||!eq(current,await verifyCurrentDemandAndWorksite(env,row,db))||!eq(approval,await verifyOriginalApprovedReserveReceipt(env,row,db))||env.XILE_DB!==db)return null;
   const plan=freeze(JSON.parse(JSON.stringify({row,authority,pins,current,approval,reservationValues:reserveFields.map(k=>row[k]),delta:0})));
   const token=Object.freeze({});issued.set(token,{env,db,holdId,approvalId,plan,at:Date.now()});return token;
  }catch{return null}
 }
 async function consume(token,env,transaction,auth){
  if(auth!==a)return null;const q=issued.get(token);issued.delete(token);
  if(!q||q.env!==env||!transaction||Date.now()-q.at<0||Date.now()-q.at>2000)return null;
  try{
   if(env.XILE_DB!==q.db)return null;
   const retry=await prepare(env,q.holdId,q.approvalId,auth),fresh=retry&&issued.get(retry);if(retry)issued.delete(retry);
   if(!fresh||fresh.db!==q.db||!eq(fresh.plan,q.plan)||env.XILE_DB!==q.db)return null;
   const guard=await verifyNativeConversionCAS(env,transaction,q.plan,q.db);
   if(guard?.source!=='original-reservation-hold-atomic-cas-v2'||guard.verified!==true||guard.transaction!==transaction||guard.db!==q.db||!eq(guard.plan,q.plan)||!H(guard.casFenceHash)||guard.sameOriginalReservationInsertAndRelease!==true||env.XILE_DB!==q.db||Date.now()-q.at<0||Date.now()-q.at>2000)return null;
   return Object.freeze({schema:'original-selected-hold-conversion-required-cas-v2',plan:q.plan,casFenceHash:guard.casFenceHash,authorizesHire:false,authorizesPay:false,readyForRelease:false,writes:0});
  }catch{return null}
 }
 return Object.freeze({prepare,consume});
}
