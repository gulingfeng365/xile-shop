// Single-scope formal owner control; no ordinary actor or browser-supplied identity.
import {residentialWorldGeometryAuthority,readResidentialWorldGeometry} from './world63-residential-live-topology.mjs';
import {verifyRegisteredFloorGeometry} from './world63-residential-geometry.mjs';
const URL_ROOT='/api/world/world63/owner-initial-housing',ORIGIN='https://xn--fjqs1p.shop',MODE='owner-approved-single-home-batch-v1';
const hex=x=>Uint8Array.from(x.match(/../g).map(v=>parseInt(v,16))),toHex=x=>Array.from(new Uint8Array(x),v=>v.toString(16).padStart(2,'0')).join('');
const canonical=x=>x&&typeof x==='object'?(Array.isArray(x)?'['+x.map(canonical).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}'):JSON.stringify(x);
const digest=async x=>toHex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(x))));
const N=n=>Number.isSafeInteger(n)&&n>=0,H=/^[a-f0-9]{64}$/;
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const get=(db,s,...a)=>db.prepare(s).bind(...a).first(),all=async(db,s,...a)=>(await db.prepare(s).bind(...a).all()).results;
const response=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const failure=(code,status=409)=>response({ok:false,code},status);
const page='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>正式住宅首批登记</title><h1>正式住宅首批登记</h1><p>仅站长签名的两套公共单人住房，零费用，不授予产权，不代表已实际搬家。</p><p id="status" role="status" aria-live="polite">等待核验程序加载…</p><button id="inspect" disabled>核实时地与家庭</button><pre id="result" aria-live="polite"></pre><button id="apply" disabled>确认登记并安排这两户</button><script src="'+URL_ROOT+'/panel.js" defer></script></html>';
const panel=`let proof=null;const i=document.getElementById('inspect'),a=document.getElementById('apply'),r=document.getElementById('result'),s=document.getElementById('status');const show=v=>{r.textContent=JSON.stringify(v,null,2)};const status=v=>{s.textContent=v};status('核验程序已就绪，请点击核对。');i.disabled=false;
i.onclick=async()=>{if(i.disabled)return;i.disabled=true;a.disabled=true;proof=null;r.textContent='';status('正在只读核验当前房源、C38家庭与正式准入，请等待返回结果…');const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),120000);try{const x=await fetch('${URL_ROOT}',{cache:'no-store',signal:controller.signal}),v=await x.json();show(v);status(v.ok?'正式只读核验已完成。':'核验未通过（HTTP '+x.status+'），未提交登记。');if(v.ok&&v.canApply){proof=v.inspectionHash;a.disabled=false}}catch(e){status(e?.name==='AbortError'?'只读核验等待超时，未提交登记；请等待或联系维护。':'只读核验网络异常，未提交登记。');show({ok:false,code:e?.name==='AbortError'?'inspection-timeout':'network'})}finally{clearTimeout(timer);i.disabled=false}};
a.onclick=async()=>{if(!proof)return;a.disabled=true;i.disabled=true;status('正在执行一次已授权登记，请勿重复操作…');try{const x=await fetch('${URL_ROOT}',{method:'POST',headers:{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:JSON.stringify({op:'activate-first-batch',inspectionHash:proof,confirm:'register-and-assign-public-single-homes'})});const v=await x.json();show(v);status(v.ok?'正式登记请求已返回，请核对结果。':'登记请求未返回成功（HTTP '+x.status+'），请先只读核验状态，勿重复提交。')}catch{status('登记回执未取得，请先只读核验已保存状态，切勿重复提交。');show({ok:false,code:'network-result-unknown'})}finally{proof=null;i.disabled=false}};`;
const sameCivilDay=(a,b)=>N(a)&&N(b)&&Math.floor((a+28800000)/86400000)===Math.floor((b+28800000)/86400000);
const fixedHomes=['road-887980937#201','road-905551585#201'];
const worldSql="SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1)e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2";
const uncompress=async s=>await new Response(new Blob([Uint8Array.from(atob(s),v=>v.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
export function createHousingControl(P,C,K,{R,I,U,B,geoGzip,quotaGzip}){
 const RA=R.residentialRegistrationAuthority,A=I.initialC38HouseholdAuthority,BA=B.initialHousingBatchAuthority;
 let catalogs;
 const getCatalogs=()=>catalogs??=Promise.all([uncompress(geoGzip).then(x=>R.openVerifiedResidentialGeometryCatalogue(x,RA)),uncompress(quotaGzip).then(x=>U.openVerifiedUrbanQuotaCatalogue(x,U.urbanQuotaAuthority))]);
 async function config(env){
  const c=JSON.parse(env.WORLD63_INITIAL_HOUSING_CONFIG??'null');if(!exact(c,['mode','scope','scopeSignatureHex','issuerPublicKeyRawHex','anchors'])||c.mode!==MODE||!H.test(c.issuerPublicKeyRawHex)||!/^[a-f0-9]{128}$/.test(c.scopeSignatureHex)||!Array.isArray(c.anchors)||c.anchors.length!==2)return null;
  const s=c.scope;if(s.domain!=='world63-initial-public-occupancy-batch-v1'||s.basis!=='new-public-initial-occupancy-use-no-existing-title-or-lease-change'||s.maxHomes!==2||s.maxPeople!==2||s.geometryProofSha!==R.residentialGeometryProofSha||s.quotaPlanSha!==U.urbanQuotaPlanSha||!Array.isArray(s.allowed)||s.allowed.length!==2||!fixedHomes.every(h=>s.allowed.some(v=>v.homeId===h&&v.memberCount===1&&v.cohort==='append'&&v.settlementClass==='main'))||!s.allowed.every(v=>c.anchors.filter(r=>exact(r,['householdId','formalOrdinal'])&&r.householdId===v.householdId&&N(r.formalOrdinal)&&r.formalOrdinal>=1&&r.formalOrdinal<=25000000).length===1)||Date.now()<s.issuedAt||Date.now()>=s.expiresAt||s.expiresAt-s.issuedAt>86400000)return null;
  const pk=await crypto.subtle.importKey('raw',hex(c.issuerPublicKeyRawHex),'Ed25519',false,['verify']);if(!await crypto.subtle.verify('Ed25519',pk,hex(c.scopeSignatureHex),B.housingBatchBytes(s)))return null;
  return {...c,pk,issuer:async id=>id===s.issuerKeyId?{valid:true,publicKey:pk}:null};
 }
 async function inspect(env,c){
  const db=env.XILE_DB;let w=await get(db,worldSql);if(!w||w.epochId!==c.scope.epochId||w.epochAt!==c.scope.epochAt)return {code:'epoch-changed'};
  const [geo,quota]=await getCatalogs();if(!geo||!quota)return {code:'catalogues-unverified'};
  const top=await readResidentialWorldGeometry(env,{...w,clockTransparent:true},residentialWorldGeometryAuthority);if(!top||!sameCivilDay(w.worldMs,top.worldMs))return {code:'world-geometry-unavailable'};w={...w,worldVersion:top.worldVersion,worldMs:top.worldMs};
  const batchApproval=await get(db,'SELECT approval_hash FROM world63_initial_housing_batch_approval_v1 WHERE epoch_id=? AND epoch_at=? AND approval_id=?',w.epochId,w.epochAt,c.scope.approvalId);
  if(batchApproval&&batchApproval.approval_hash!==await digest([c.scope,c.scopeSignatureHex]))return {code:'scope-conflict'};
  if(await get(db,'SELECT 1 FROM world63_initial_housing_batch_revocation_v1 WHERE epoch_id=? AND epoch_at=? AND approval_id=?',w.epochId,w.epochAt,c.scope.approvalId))return {code:'scope-revoked'};
  const rows=[];
  for(const v of c.scope.allowed){
   const anchor=c.anchors.find(x=>x.householdId===v.householdId),row=await geo.get(v.homeId),q=quota.classify(v.homeId);if(!row||row.geometrySha!==v.geometrySha||q?.district!==v.district||q?.kind!==v.settlementClass)return {code:'geometry-scope-mismatch'};
   const g=await verifyRegisteredFloorGeometry(top.map,row,w);if(!g?.verified||g.sleepingPlacesVerified<1)return {code:'geometry-bed-unverified'};
   let closureStage='closure-unreported';const f=await I.readActualClosedC38Household(env,{formalOrdinal:anchor.formalOrdinal,worldMs:w.worldMs,diagnostic:s=>{closureStage=s}},A);if(!f)return {code:'actual-household-'+closureStage};if(f.householdId!==v.householdId)return {code:'actual-household-reference-mismatch'};if(f.sourceDigest!==v.sourceDigest)return {code:'actual-household-digest-mismatch'};if(f.memberCount!==1)return {code:'actual-household-size-mismatch'};if(f.district!==v.district)return {code:'actual-household-district-mismatch'};if(f.cohort!==v.cohort)return {code:'actual-household-cohort-mismatch'};
   const unit=await get(db,'SELECT batch_approval_id,geometry_sha FROM world63_residential_unit_registration_v1 WHERE epoch_id=? AND epoch_at=? AND home_id=?',w.epochId,w.epochAt,v.homeId),family=await get(db,'SELECT batch_approval_id,source_digest FROM world63_c38_initial_household_receipt_v1 WHERE epoch_id=? AND epoch_at=? AND household_id=?',w.epochId,w.epochAt,v.householdId),assigned=await get(db,'SELECT batch_approval_id,home_id,household_id,member_count FROM world63_residential_family_assignment_v1 WHERE epoch_id=? AND epoch_at=? AND (home_id=? OR household_id=?)',w.epochId,w.epochAt,v.homeId,v.householdId);
   if(unit&&(unit.batch_approval_id!==c.scope.approvalId||unit.geometry_sha!==v.geometrySha)||family&&(family.batch_approval_id!==c.scope.approvalId||family.source_digest!==v.sourceDigest)||assigned&&(assigned.batch_approval_id!==c.scope.approvalId||assigned.home_id!==v.homeId||assigned.household_id!==v.householdId||assigned.member_count!==1))return {code:'existing-registration-conflict'};
   const m=await P.readFormalPopMember(db,{epochId:w.epochId,epochAt:w.epochAt,ordinal:f.members[0].formalOrdinal},P.formalPopDurableAuthority);
   if(assigned){if(!unit||!family||!m?.materialized||m.registeredCid!==f.members[0].formalCid||m.current?.homeId!==v.homeId||m.current?.household!==v.householdId)return {code:'assignment-readback-conflict'}}else if(m?.materialized&&(m.registeredCid!==f.members[0].formalCid||m.current?.homeId!=null||m.current?.ownership!=null||m.current?.household!=null&&(!family||m.current.household!==v.householdId)))return {code:'existing-member-state-conflict'};
   if(!assigned){
    const conflict=await get(db,RIGHTS_SQL,w.epochId,w.epochAt,row.door,row.floor,row.homeId,row.floorKey,row.legacyMarketUnit);if(conflict?.blocked!==0)return {code:'existing-home-rights'};
    const limit=quota.get(v.district,v.settlementClass,v.cohort,1),usage=await get(db,'SELECT count(*) n FROM world63_residential_urban_quota_use_v1 WHERE epoch_id=? AND epoch_at=? AND district=? AND settlement_class=? AND cohort=? AND household_size=1',w.epochId,w.epochAt,v.district,v.settlementClass,v.cohort);if(!limit||usage?.n>=limit.limit)return {code:'quota-unavailable'};
   }
   rows.push({v,anchor,f,row,unit,family,assigned,g});
  }
  const finalTop=await readResidentialWorldGeometry(env,{...w,clockTransparent:true},residentialWorldGeometryAuthority);if(!finalTop||finalTop.geometryDigest!==top.geometryDigest||!sameCivilDay(w.worldMs,finalTop.worldMs))return {code:'business-geometry-or-civil-date-changed'};w={...w,worldVersion:finalTop.worldVersion,worldMs:finalTop.worldMs};const hash=await digest([c.scope,c.scopeSignatureHex,top.geometryDigest,rows.map(x=>[x.v.homeId,x.v.geometrySha,x.v.sourceDigest,!!x.unit,!!x.family,!!x.assigned])]);return {w,geo,quota,rows,hash,geometryDigest:top.geometryDigest};
 }
 function summary(x){return {ok:true,inspectionHash:x.hash,canApply:x.rows.some(r=>!r.assigned),formalAssigned:x.rows.filter(r=>r.assigned).length,homes:x.rows.map(r=>({home:r.v.homeId,district:r.v.district,singlePerson:true,verifiedBeds:r.g.sleepingPlacesVerified,registered:!!r.unit,householdEstablished:!!r.family,assigned:!!r.assigned})),publicInitialCharge:0,legalTitle:null,actualMoveInVerified:false}}
 async function run(env,c,x){
  const db=env.XILE_DB,s=c.scope,identityBase={epochId:x.w.epochId,epochAt:x.w.epochAt,batchApprovalId:s.approvalId,issuerKeyId:s.issuerKeyId};
  const key=await crypto.subtle.importKey('pkcs8',hex(env.WORLD63_INITIAL_HOUSING_SIGNER),'Ed25519',false,['sign']),sign=async(p,fn,label='grant')=>({[label]:p,signature:toHex(await crypto.subtle.sign('Ed25519',key,fn(p)))});
  const challenge=new TextEncoder().encode('world63-initial-housing-key-match');if(!await crypto.subtle.verify('Ed25519',c.pk,await crypto.subtle.sign('Ed25519',key,challenge),challenge))return failure('signer-mismatch');
  const bo=B.createInitialHousingBatchOwner({db,readTrustedIssuer:c.issuer,validateCandidate:async(p,v)=>x.rows.some(r=>r.v===v&&r.g.verified)});const approval=await bo.register({scope:s,signature:c.scopeSignatureHex},BA);if(!approval.ok)return failure(approval.code);
  // Prevalidated source/geometry proofs are private, request-local and exact
  // scope only. New clock versions are never invented: a fresh actual map
  // snapshot with identical geometry and civil day precedes each atomic stage.
  let stage=null,lastWorld=x.w;
  const fresh=async r=>{
   const t=await readResidentialWorldGeometry(env,{...lastWorld,clockTransparent:true},residentialWorldGeometryAuthority);
   if(!t||t.geometryDigest!==x.geometryDigest||!sameCivilDay(x.w.worldMs,t.worldMs)||!sameCivilDay(lastWorld.worldMs,t.worldMs)||Date.now()>=s.expiresAt)return null;
   lastWorld={...lastWorld,worldVersion:t.worldVersion,worldMs:t.worldMs};
   const issuedAt=Date.now()-1,expiresAt=Math.min(Date.now()+120000,s.expiresAt);if(expiresAt<=issuedAt)return null;
   const base={...identityBase,worldVersion:t.worldVersion,issuedAt,expiresAt};stage={r,base,worldMs:t.worldMs,g:{...r.g,worldVersion:t.worldVersion},admitted:null};
   return stage;
  };
  const io=I.createInitialC38HouseholdOwner({env,readTrustedIssuer:c.issuer,verifyBatchDecision:p=>bo.decision(p,BA),allowAtomicAppend:(p,h)=>!!stage&&stage.r.v.homeId===fixedHomes[1]&&stage.r.v.householdId===p.householdId&&stage.r.v.sourceDigest===p.sourceDigest&&stage.r.anchor.formalOrdinal===p.anchorOrdinal&&p.batchApprovalId===s.approvalId&&p.worldVersion===stage.base.worldVersion&&p.worldMs===stage.worldMs&&p.cohort==='append'&&p.householdSize===1&&h===stage.r.f,readClosure:async(_env,q,authority)=>authority===A&&_env===env&&stage&&q?.formalOrdinal===stage.r.anchor.formalOrdinal&&q.worldMs===stage.worldMs?stage.r.f:null});
  const ro=R.createResidentialRegistrationOwner({db,catalogue:x.geo,quotaOwner:U.createUrbanQuotaOwner({db,catalogue:x.quota}),readTrustedIssuer:c.issuer,readLegalDecision:p=>bo.decision(p,BA),
   refreshAssignment:async p=>{
    if(p.homeId!==fixedHomes[1])return null;
    if(!stage||stage.r.v.homeId!==p.homeId||p.householdId!==stage.r.v.householdId||p.batchApprovalId!==s.approvalId||p.worldVersion!==stage.base.worldVersion||p.worldMs!==stage.worldMs)throw Error('late-assignment-scope-changed');
    const st=await fresh(stage.r);if(!st)throw Error('business-snapshot-changed');
    return sign({...p,worldVersion:st.base.worldVersion,worldMs:st.worldMs,issuedAt:st.base.issuedAt,expiresAt:st.base.expiresAt},R.residentialGrantBytes);
   },
   readAdmittedGenerated:async q=>stage&&q.epochId===identityBase.epochId&&q.epochAt===identityBase.epochAt&&q.ordinal===stage.r.f.members[0].formalOrdinal?stage.admitted:null,
   readLiveGeometry:async q=>stage&&q.epochId===identityBase.epochId&&q.epochAt===identityBase.epochAt&&q.worldVersion===stage.base.worldVersion&&q.homeId===stage.r.v.homeId?stage.g:null});
  for(const r of x.rows){if(r.assigned)continue;const v=r.v,id=await digest([s.approvalId,v.homeId]),rb=st=>({...st.base,homeId:v.homeId,geometrySha:v.geometrySha,catalogueProofSha:x.geo.proofSha});
   if(!r.unit){const st=await fresh(r);if(!st)return failure('business-snapshot-changed');const a=await ro.register(await sign({...rb(st),domain:'world63-physical-unit-registration-v1',basis:'formal-address-registration-only',grantId:'reg-'+id,decisionReceipt:'physical-'+id},R.residentialGrantBytes),RA);if(!a.ok)return failure(a.code)}
   if(!r.family){const st=await fresh(r);if(!st)return failure('business-snapshot-changed');const a=await io.establish(await sign({...st.base,domain:'world63-c38-new-initial-household-v1',basis:'new-authorized-initial-household-from-verified-historical-source-not-existing-current-kin',grantId:'family-'+id,decisionReceipt:'family-'+id,worldMs:st.worldMs,anchorOrdinal:r.anchor.formalOrdinal,manifestId:r.f.manifestId,householdId:v.householdId,sourceDigest:v.sourceDigest,district:v.district,cohort:v.cohort,householdSize:1,initialLifeStateAuthorized:true},I.initialHouseholdGrantBytes),A);if(!a.ok)return failure(a.code)}
   const ms=await all(db,"SELECT ordinal,cid,generation,revision,state_hash FROM society_pop_members WHERE epoch_id=? AND epoch_at=? AND json_extract(current_json,'$.household')=? ORDER BY ordinal LIMIT 2",identityBase.epochId,identityBase.epochAt,v.householdId);if(ms.length!==1||ms[0].ordinal!==r.f.members[0].formalOrdinal||ms[0].cid!==r.f.members[0].formalCid)return failure('verified-member-set-changed');
   const md=await digest(ms.map(m=>({ordinal:m.ordinal,cid:m.cid,generation:m.generation,revision:m.revision,stateHash:m.state_hash})));
   const admitted=await I.readCurrentAdmittedC38ResidenceMember(env,{epochId:identityBase.epochId,epochAt:identityBase.epochAt,ordinal:ms[0].ordinal},A);
   if(!admitted?.formalRangeAdmitted||admitted.registeredCid!==ms[0].cid||admitted.registeredGeneration!==ms[0].generation||admitted.householdId!==v.householdId||admitted.alive!==true)return failure('current-member-unverified-or-housed');
   const st=await fresh(r);if(!st)return failure('business-snapshot-changed');st.admitted=admitted;
   const a=await ro.assign(await sign({...rb(st),domain:'world63-public-npc-family-occupancy-v1',basis:'formally-authorized-public-occupancy-no-title',grantId:'assign-'+id,decisionReceipt:'occupancy-'+id,assignmentId:'occupancy-'+id,householdId:v.householdId,memberDigest:md,publicAvailabilityReceipt:'public-initial-use:'+s.approvalId+':'+v.homeId,worldMs:st.worldMs,district:v.district,settlementClass:v.settlementClass,cohort:v.cohort,quotaPlanSha:x.quota.proofSha,householdSize:1},R.residentialGrantBytes),RA);if(!a.ok)return failure(a.code);
   stage=null;
  }
  const after=await inspect(env,c);return after.code?failure(after.code):response(summary(after));
 }
 return Object.freeze({async fetch(request,env){
  try{const u=new URL(request.url);if(u.origin!==ORIGIN||u.search||![URL_ROOT,URL_ROOT+'/page',URL_ROOT+'/panel.js'].includes(u.pathname))return failure('not-found',404);
   if(env.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||!env.WORLD63_INITIAL_HOUSING_CONFIG)return failure('not-found',404);
   const uid=await K.authorize(request,env);if(!uid)return failure('authentication-required',401);if(uid!==env.XILE_OWNER_UID)return failure('owner-required',403);
   const c=await config(env);if(!c)return failure('scope-disabled-or-signature-invalid',403);
   if(request.method==='GET'&&u.pathname===URL_ROOT+'/page')return new Response(page,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'X-Content-Type-Options':'nosniff'}});
   if(request.method==='GET'&&u.pathname===URL_ROOT+'/panel.js')return new Response(panel,{headers:{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
   if(u.pathname!==URL_ROOT)return failure('method',405);
   if(request.method==='GET'){const x=await inspect(env,c);return x.code?failure(x.code):response(summary(x))}
   if(request.method!=='POST')return failure('method',405);
   if(request.headers.get('Origin')!==ORIGIN||request.headers.get('Sec-Fetch-Site')!=='same-origin'||request.headers.get('Content-Type')!=='application/json'||request.headers.get('X-Xile-Map-Mode')!=='national-63')return failure('same-origin-explicit-post-required',403);
   const raw=await request.text();if(raw.length>1024)return failure('invalid-body',400);const p=JSON.parse(raw);
   if(!exact(p,['op','inspectionHash','confirm'])||p.op!=='activate-first-batch'||p.confirm!=='register-and-assign-public-single-homes'||!H.test(p.inspectionHash))return failure('explicit-confirmation-required',400);
   const x=await inspect(env,c);if(x.code)return failure(x.code);if(x.hash!==p.inspectionHash)return failure('inspection-changed');if(x.rows.every(r=>r.assigned))return response(summary(x));return await run(env,c,x);
  }catch{return failure('housing-owner-unavailable',503)}
 }});
}

const RIGHTS_SQL="WITH a(epoch_id,epoch_at,door,floor,home_id,floor_key,legacy_market_unit) AS (VALUES(?,?,?,?,?,?,?)) SELECT CASE WHEN EXISTS(\n SELECT 1 FROM society_entities e JOIN json_each(json_array(json_extract(e.body,'$.birthHome'),json_extract(e.body,'$.lease'),json_extract(e.body,'$.homeTitle'))) j\n WHERE e.kind IN ('people','npcs') AND j.type='object' AND (\n (json_extract(j.value,'$.home')=a.door OR json_extract(j.value,'$.home')=a.floor_key OR json_extract(j.value,'$.home')=a.home_id)\n OR (substr(json_extract(j.value,'$.home'),1,length(a.door)+1)=a.door||'#' AND\n  (CAST(substr(json_extract(j.value,'$.home'),length(a.door)+2) AS INTEGER)/100=a.floor OR (substr(json_extract(j.value,'$.home'),length(a.door)+2) NOT GLOB '[0-9]*' OR substr(json_extract(j.value,'$.home'),length(a.door)+2) GLOB '*[^0-9]*')))\n OR ((json_extract(j.value,'$.door')=a.door OR json_extract(j.value,'$.unit')=a.legacy_market_unit) AND\n (json_type(j.value,'$.floor') IS NOT 'integer' OR json_extract(j.value,'$.floor')=a.floor))\n )) OR EXISTS(SELECT 1 FROM society_pop_members p WHERE p.epoch_id=a.epoch_id AND p.epoch_at=a.epoch_at AND (\n json_extract(p.current_json,'$.homeId') IN (a.home_id,a.floor_key,a.door)\n OR (substr(json_extract(p.current_json,'$.homeId'),1,length(a.door)+1)=a.door||'#' AND\n (CAST(substr(json_extract(p.current_json,'$.homeId'),length(a.door)+2) AS INTEGER)/100=a.floor OR (substr(json_extract(p.current_json,'$.homeId'),length(a.door)+2) NOT GLOB '[0-9]*' OR substr(json_extract(p.current_json,'$.homeId'),length(a.door)+2) GLOB '*[^0-9]*'))))) THEN 1 ELSE 0 END blocked FROM a";
