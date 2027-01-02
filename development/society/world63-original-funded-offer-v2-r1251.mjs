// R1251 source-only adaptation of #1660. No runtime caller, route, SQL
// mutation, activation or new ledger. #986 targeting is deliberately separate.
export const originalFundedOfferV2Authority=Symbol('private original funded offer owner');
const K=x=>typeof x==='string'&&x.length>0&&x.length<=200;
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const N=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const same=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const parse=x=>{try{return JSON.parse(x)}catch{return null}};
const deepFreeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(deepFreeze);Object.freeze(x)}return x};
const unit='major-v1',shiftMs=14400000,domain='world63-owner-funded-job-offer-v2';
const core=['society_world','society_entities','society_receipts','society_npc_economic_principals','society_npc_economic_authorizations','society_pop_members','world63_formal_job_choice_receipts','wallet_ledger'];
const obligations=['world63_npc_wage_reservations','world63_npc_wage_reservation_releases','world63_npc_work_completion'];
const holds=['world63_formal_vacancy_hold_v1','world63_formal_vacancy_hold_release_v1','world63_formal_vacancy_hold_revocation_v1'];
export const originalFundingSchemaSQL="SELECT type,name,sql FROM sqlite_master WHERE name IN ("+[...core,...obligations,...holds,'world63_formal_vacancy_cash_obligations_v1'].map(()=>'?').join(',')+") ORDER BY name";
export const originalFundingSchemaNames=Object.freeze([...core,...obligations,...holds,'world63_formal_vacancy_cash_obligations_v1']);
// Names alone confer no schema readiness or rights. Source owner must match
// exact reviewed #915/#986 DDL, trigger and index digest under approval.
export async function inspectOriginalFundingMigration(db,a){
 if(a!==originalFundedOfferV2Authority||!db?.prepare)return null;
 try{const read=()=>db.prepare(originalFundingSchemaSQL).bind(...originalFundingSchemaNames).all();
  const first=(await read()).results,last=(await read()).results;if(!eq(first,last))return null;
  const have=new Set(first.filter(x=>x.type==='table'||x.type==='view').map(x=>x.name));
  return Object.freeze({missingCore:core.filter(x=>!have.has(x)),missingWageTables:obligations.filter(x=>!have.has(x)),missingHoldTables:holds.filter(x=>!have.has(x)),missingObligationView:!have.has('world63_formal_vacancy_cash_obligations_v1'),exactSchemaApproved:false,authorizesMigration:false,authorizesHire:false,authorizesPay:false,writes:0});
 }catch{return null}
}
// A private owner callback must call this only after authenticating the actor
// and CURRENT firm. No arbitrary public actor lookup. Not executed here.
export const originalFundingFenceSQL=`WITH epoch AS (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)
SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,w.body exactWorldBody,e.request_id epochId,e.world_ms epochAt,
 p.revision personRevision,p.body personBody,f.revision firmRevision,f.body firmBody, r.request_id priorRequest,r.command priorCommand,r.version priorVersion,r.world_ms priorWorldMs,r.delta priorDelta
 FROM society_world w CROSS JOIN epoch e JOIN society_entities p ON p.kind='people' AND p.entity_id=? JOIN society_entities f ON f.kind='firms' AND f.entity_id=?
 LEFT JOIN society_receipts r ON r.actor=p.entity_id AND r.request_id=? WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2 AND json_extract(f.body,'$.owner')=p.entity_id`;
// Private exact staff row revisions; left join intentionally exposes a missing
// real person as invalid instead of treating the role as vacant.
export const originalFundingStaffFenceSQL=`SELECT j.key staffIndex,j.value staffUid,p.revision personRevision,p.body personBody
 FROM society_entities f JOIN json_each(f.body,'$.staff') j LEFT JOIN society_entities p ON p.kind='people' AND p.entity_id=j.value
 WHERE f.kind='firms' AND f.entity_id=? AND json_extract(f.body,'$.owner')=? ORDER BY CAST(j.key AS INTEGER)`;
// Exact #986 obligation semantics, all epochs, no paid/released wage or
// released prehire hold. No rows for in-firm escrow; it already left cash.
// The choice lookup binds reservation to its own original posted offer.
export const originalFundingObligationsSQL=`SELECT 'wage' kind,r.reservation_id obligationId,r.firm_key firmKey,r.amount,r.choice_id choiceId,j.post_receipt offerId
 FROM world63_npc_wage_reservations r LEFT JOIN world63_formal_job_choice_receipts j ON j.request_id=r.choice_id AND j.epoch_id=r.epoch_id AND j.epoch_at=r.epoch_at AND j.ordinal=r.ordinal AND j.cid=r.cid AND j.generation=r.generation AND j.firm_key=r.firm_key AND j.outcome='candidate-selected'
 WHERE r.firm_key=? AND NOT EXISTS(SELECT 1 FROM world63_npc_wage_reservation_releases z WHERE z.reservation_id=r.reservation_id)
 AND NOT EXISTS(SELECT 1 FROM world63_npc_work_completion c JOIN society_npc_economic_authorizations a ON a.proof_id=c.completion_id AND a.kind='npc-wage' AND a.principal_key=r.principal_key AND a.delta=r.amount JOIN society_receipts s ON s.actor=a.principal_key AND s.request_id=a.request_id AND s.delta=r.amount AND s.command='npc-wage' WHERE c.reservation_id=r.reservation_id)
 UNION ALL SELECT 'hold',h.hold_id,h.firm_key,h.amount,NULL,h.offer_id FROM world63_formal_vacancy_hold_v1 h WHERE h.firm_key=? AND NOT EXISTS(SELECT 1 FROM world63_formal_vacancy_hold_release_v1 z WHERE z.hold_id=h.hold_id)
 ORDER BY kind,obligationId`;
function staffOK(rows,f,s,role){
 if(!Array.isArray(f.staff)||!Array.isArray(rows)||f.staff.length!==rows.length||new Set(f.staff).size!==f.staff.length)return false;
 return rows.every((r,i)=>{const person=parse(r.personBody);return r.staffIndex===i&&K(r.staffUid)&&r.staffUid===f.staff[i]&&N(r.personRevision,1)&&r.personRevision<=s.worldVersion&&person&&K(person.cid)&&N(person.generation,1)&&person.firm===s.firm&&N(person.role)&&person.role<5&&person.role!==role});
}
function exactCmd(raw){
 if(!raw||Object.getPrototypeOf(raw)!==Object.prototype&&Object.getPrototypeOf(raw)!==null)return null;
 const d=Object.getOwnPropertyDescriptors(raw),keys=Reflect.ownKeys(d);
 if(keys.some(k=>typeof k!=='string'||!Object.hasOwn(d[k],'value')||!d[k].enumerable))return null;
 const op=d.op?.value,shape=op==='publish'?'firm,op,request,role,shiftStart,type':op==='cancel'?'firm,offerId,op,request,type':null;
 if(!shape||keys.sort().join(',')!==shape)return null;
 const c=Object.freeze(Object.fromEntries(keys.map(k=>[k,d[k].value])));
 if(typeof c.request!=='string'||!/^[-a-zA-Z0-9]{8,64}$/.test(c.request)||!N(c.firm)||c.type!=='jobOffer'||(op==='publish'?(!N(c.role)||c.role>=5||!N(c.shiftStart)):!K(c.offerId)))return null;
 return c;
}
const scope=['uid','cid','generation','epochId','epochAt','worldVersion','worldMs','firm','firmRevision','personRevision','exactWorldBody','firmBody','personBody'];
function checkScope(s,uid,firm){return s?.verified===true&&s.source==='original-authenticated-employer-funding-owner-v1'&&s.uid===uid&&K(s.cid)&&N(s.generation,1)&&s.firm===firm&&N(s.firmRevision,1)&&N(s.personRevision,1)&&N(s.worldVersion,s.firmRevision)&&s.worldVersion>=s.personRevision&&K(s.epochId)&&N(s.epochAt,1)&&N(s.worldMs,s.epochAt)&&typeof s.exactWorldBody==='string'&&typeof s.personBody==='string'&&typeof s.firmBody==='string'}
function policyOK(p,s){return p?.source==='original-approved-wage-policy-v1'&&p.approved===true&&p.unit===unit&&p.rule==='P0-PLN-0418'&&same(p,s,['epochId','epochAt'])&&K(p.receiptId)&&H(p.payloadHash)&&N(p.effectiveVersion,1)&&p.effectiveVersion<=s.worldVersion&&N(p.effectiveWorldMs,s.epochAt)&&p.effectiveWorldMs<=s.worldMs}
function qOK(q,s,role,site,shiftStart,policy){
 return q?.source==='original-employer-approved-wage-v1'&&q.approved===true&&q.unit===unit&&q.firm===s.firm&&q.employerUid===s.uid&&q.employerCid===s.cid&&q.employerGeneration===s.generation&&q.policyReceipt===policy.receiptId&&q.policyHash===policy.payloadHash&&q.role===role&&q.roleKey==='base:'+role&&role<5&&q.siteId===site.siteId&&q.shiftStart===shiftStart&&q.shiftMs===shiftMs&&q.epochId===s.epochId&&q.epochAt===s.epochAt&&N(q.amount,1)&&q.amount<=10000000&&N(q.rateVersion,1)&&K(q.receiptId)&&H(q.payloadHash)&&K(q.policyReceipt)&&H(q.policyHash)&&N(q.effectiveVersion,policy.effectiveVersion)&&q.effectiveVersion<=s.worldVersion&&N(q.effectiveWorldMs,policy.effectiveWorldMs)&&q.effectiveWorldMs<=s.worldMs&&q.rule==='P0-PLN-0418';
}
function siteOK(x,s,role){return x?.source==='original-current-map-worksite-owner-v1'&&x.verified===true&&x.currentMap===true&&same(x,s,['uid','cid','generation','epochId','epochAt','worldVersion','worldMs','firm','firmRevision'])&&x.role===role&&K(x.siteId)&&K(x.mapRevision)&&H(x.geometryHash)&&x.capacity===1&&x.availableForOffer===true&&x.existingStaffRoleConflict===false&&x.formalPostConflict===false&&H(x.actualWorksiteFenceHash)}
function fundOK(x,s,rows,excludedOffer,newRequest){
 if(x?.source!=='original-formal-payroll-obligation-owner-v1'||x.verified!==true||!same(x,s,['epochId','epochAt','worldVersion','worldMs','firm','firmRevision','exactWorldBody','firmBody'])||!H(x.exactSchemaHash)||!H(x.obligationsFenceHash)||x.originalWageAndHoldSchemaApproved!==true||!Array.isArray(rows)||!eq(x.outstandingObligations,rows)||x.formula!=='original-915-986-unpaid-unreleased-cash-floor-v1'||x.excludesPhysicallyDebitedOfferEscrow!==true||x.excludedOfferId!==excludedOffer)return false;
 const ids=new Set,posted=new Set;let wages=0,holds=0;
 for(const r of rows){
  // A matching original posted offer or duplicate reservation/hold ID
  // could represent an unfinished conversion, never a second obligation.
  if(!K(r.obligationId)||ids.has(r.obligationId)||!K(r.offerId)||posted.has(r.offerId)||r.offerId===excludedOffer||r.offerId===newRequest||r.firmKey!==String(s.firm)||!N(r.amount,1))return false;
  ids.add(r.obligationId);posted.add(r.offerId);
  if(r.kind==='wage'&&K(r.choiceId))wages+=r.amount;else if(r.kind==='hold'&&r.choiceId===null)holds+=r.amount;else return false;
  if(!N(wages)||!N(holds)||!N(wages+holds))return false;
 }
 return x.unpaidWages===wages&&x.targetedHolds===holds;
}
// Source readiness only: the original transaction owner must verify all
// native lifecycle paths and total escrow accounting before any new offer.
function lifecycleOK(c,s){return c?.source==='original-funded-offer-native-lifecycle-v2'&&c.verified===true&&same(c,s,['epochId','epochAt','worldVersion','worldMs','firm','firmRevision','exactWorldBody'])&&H(c.ownerSourceHash)&&H(c.lifecycleFenceHash)&&c.publishCancel===true&&c.expiry===true&&c.firmClose===true&&c.ownerChange===true&&c.occupied===true&&c.hiringStop===true&&c.originalEscrowTotalAccounting===true&&c.originalAtomicReceiptCAS===true&&c.noTargetedDoubleReserve===true}
function validOffer(o,s){return o?.source===domain&&K(o.offerId)&&o.owner===s.uid&&o.cid===s.cid&&o.generation===s.generation&&o.epochId===s.epochId&&o.epochAt===s.epochAt&&o.firm===s.firm&&N(o.role)&&o.role<5&&K(o.siteId)&&K(o.mapRevision)&&H(o.geometryHash)&&N(o.amount,1)&&o.amount<=10000000&&o.unit===unit&&K(o.quoteReceipt)&&H(o.quoteHash)&&K(o.policyReceipt)&&H(o.policyHash)&&N(o.createdAt,s.epochAt)&&N(o.shiftStart,o.createdAt+1)&&o.shiftEnd-o.shiftStart===shiftMs}
export function createOriginalFundedOfferV2({readOriginalScope,verifyOriginalSite,readApprovedPolicy,readApprovedQuote,readOriginalObligations,verifyOriginalLifecycle,verifyOriginalPublishReceipt,verifyOriginalOfferCAS},a){
 if(a!==originalFundedOfferV2Authority||![readOriginalScope,verifyOriginalSite,readApprovedPolicy,readApprovedQuote,readOriginalObligations,verifyOriginalLifecycle,verifyOriginalPublishReceipt,verifyOriginalOfferCAS].every(f=>typeof f==='function'))throw Error('original private owner callbacks required');
 const tickets=new WeakMap;
 async function prepare(env,uid,cmd,auth){
  if(auth!==a||!K(uid))return null;
  try{
   cmd=exactCmd(cmd);const db=env?.XILE_DB;if(!cmd||!db?.prepare)return null;
   const s=await readOriginalScope(env,uid,cmd.firm,db);if(env.XILE_DB!==db)return null;
   if(!checkScope(s,uid,cmd.firm)||!N(s.worldVersion+1,1))return null;
   const row=()=>db.prepare(originalFundingFenceSQL).bind(uid,String(cmd.firm),cmd.request).first();
   const r=await row();if(!same(r,s,['epochId','epochAt','worldVersion','worldMs','firmRevision','personRevision','exactWorldBody','firmBody','personBody'])||r.priorRequest!=null)return null;
   const f=parse(r.firmBody),p=parse(r.personBody);
   if(!f||!p||p.cid!==s.cid||p.generation!==s.generation||f.owner!==uid||f.privateOwner!==true||f.publicOffice||!N(f.cash)||!N(f.stock))return null;
   const excludedOffer=K(f.fundedJobOffer?.offerId)?f.fundedJobOffer.offerId:null;
   const lifecycle=await verifyOriginalLifecycle(env,s,db);if(env.XILE_DB!==db||!lifecycleOK(lifecycle,s))return null;
   const obligations=await readOriginalObligations(env,s,db);
   if(env.XILE_DB!==db||obligations?.originalWageAndHoldSchemaApproved!==true)return null;
   const readObligations=()=>db.prepare(originalFundingObligationsSQL).bind(String(s.firm),String(s.firm)).all().then(x=>x.results);
   const obligationRows=await readObligations();if(!fundOK(obligations,s,obligationRows,excludedOffer,cmd.request))return null;
   const readStaff=()=>db.prepare(originalFundingStaffFenceSQL).bind(String(s.firm),uid).all().then(x=>x.results);
   let staff=null;
   let offer,site=null,policy=null,quote=null,prior=null,next;
   if(cmd.op==='publish'){
    if(!N(cmd.role)||cmd.role>=5||!N(cmd.shiftStart,s.worldMs+1)||cmd.shiftStart-s.worldMs>86400000||!N(cmd.shiftStart+shiftMs)||f.open!==true||f.sealed||f.hiring!==true||f.fundedJobOffer!=null||
      !Array.isArray(f.staff)||new Set(f.staff).size!==f.staff.length||!Array.isArray(f.formalPopPosts??[])||(f.formalPopPosts??[]).some(j=>!N(j.shiftEnd)||j.shiftEnd>s.worldMs))return null;
    staff=await readStaff();if(!staffOK(staff,f,s,cmd.role))return null;
    site=await verifyOriginalSite(env,s,cmd.role,cmd.shiftStart,db);
    if(!siteOK(site,s,cmd.role))return null;
    policy=await readApprovedPolicy(env,s,db);if(!policyOK(policy,s))return null;
    quote=await readApprovedQuote(env,s,cmd.role,site,cmd.shiftStart,policy,db);
    if(!qOK(quote,s,cmd.role,site,cmd.shiftStart,policy)||f.cash<quote.amount+obligations.unpaidWages+obligations.targetedHolds||!N(quote.amount+obligations.unpaidWages+obligations.targetedHolds))return null;
    offer={source:domain,offerId:cmd.request,owner:uid,cid:s.cid,generation:s.generation,epochId:s.epochId,epochAt:s.epochAt,firm:s.firm,role:cmd.role,siteId:site.siteId,mapRevision:site.mapRevision,geometryHash:site.geometryHash,amount:quote.amount,unit,rateVersion:quote.rateVersion,quoteReceipt:quote.receiptId,quoteHash:quote.payloadHash,policyReceipt:quote.policyReceipt,policyHash:quote.policyHash,createdAt:s.worldMs,shiftStart:cmd.shiftStart,shiftEnd:cmd.shiftStart+shiftMs};
    next={...f,cash:f.cash-offer.amount,fundedJobOffer:offer};
   }else{
    offer=f.fundedJobOffer;if(!validOffer(offer,s)||offer.offerId!==cmd.offerId||!N(f.cash+offer.amount))return null;
    prior=await verifyOriginalPublishReceipt(env,s,offer,db);
    if(prior?.verified!==true||prior.source!=='original-funded-offer-publish-receipt-v2'||prior.request!==offer.offerId||prior.actor!==uid||prior.delta!==0||!N(prior.version,1)||prior.version>s.firmRevision||prior.worldMs!==offer.createdAt||!eq(prior.offer,offer)||prior.hasTargetedConversion!==false||prior.activeTargetedHold!==false||!H(prior.receiptHash))return null;
    next={...f,cash:f.cash+offer.amount};delete next.fundedJobOffer;
   }
   // The future original CAS command stores exact approved quote/policy/site
   // evidence with delta=0, not a second bank ledger or payout.
   const receipt=cmd.op==='publish'?{...cmd,offer}:{...cmd,originalOffer:offer,publishReceiptHash:prior.receiptHash};
   const after=await readOriginalScope(env,uid,cmd.firm,db);
   if(env.XILE_DB!==db||!checkScope(after,uid,cmd.firm)||!same(s,after,scope)||!eq(r,await row())||
    !eq(obligationRows,await readObligations())||!eq(obligations,await readOriginalObligations(env,after,db))||!eq(lifecycle,await verifyOriginalLifecycle(env,after,db))||
    staff!==null&&!eq(staff,await readStaff())||
    site&&(!eq(site,await verifyOriginalSite(env,after,cmd.role,cmd.shiftStart,db))||!eq(policy,await readApprovedPolicy(env,after,db))||!eq(quote,await readApprovedQuote(env,after,cmd.role,site,cmd.shiftStart,policy,db)))||
    prior&&!eq(prior,await verifyOriginalPublishReceipt(env,after,offer,db))||env.XILE_DB!==db)return null;
   const privatePlan=deepFreeze(JSON.parse(JSON.stringify({scope:s,oldFirmBody:r.firmBody,nextFirmBody:JSON.stringify(next),offer,receipt,obligations,obligationRows,lifecycle,staff,site,policy,quote,prior,delta:0,expectedReceiptVersion:s.worldVersion+1,originalCashDelta:next.cash-f.cash})));
   const ticket=Object.freeze({});tickets.set(ticket,{env,db,uid,cmd,privatePlan,at:Date.now()});return ticket;
  }catch{return null}
 }
 async function consume(ticket,env,uid,transaction,auth){
  if(auth!==a)return null;const saved=tickets.get(ticket);tickets.delete(ticket);
  if(!saved||saved.env!==env||saved.uid!==uid||!transaction||Date.now()-saved.at<0||Date.now()-saved.at>2000)return null;
  try{if(env.XILE_DB!==saved.db)return null;const retry=await prepare(env,uid,saved.cmd,auth),fresh=retry&&tickets.get(retry);
   if(retry)tickets.delete(retry);const p=saved.privatePlan;if(!fresh||fresh.db!==saved.db||env.XILE_DB!==saved.db||!eq(fresh.privatePlan,p))return null;
   const c=await verifyOriginalOfferCAS(env,transaction,p,saved.db);
   if(c?.source!=='original-firm-offer-receipt-cas-v2'||c.verified!==true||c.transaction!==transaction||c.db!==saved.db||env.XILE_DB!==saved.db||!eq(c.plan,p)||!H(c.casFenceHash)||c.atomicOriginalCAS!==true||Date.now()-saved.at<0||Date.now()-saved.at>2000)return null;
   return Object.freeze({schema:'original-funded-offer-required-cas-v2',plan:p,casFenceHash:c.casFenceHash,actualVacancy:null,authorizesHire:false,authorizesPay:false,readyForRelease:false,writes:0});
  }catch{return null}
 }
 return Object.freeze({prepare,consume});
}
// #986 target hold locks cash still on the original firm; #1660 physically
// moves cash to an in-firm escrow. Never combine them for the same offer.
// A future original atomic conversion shall release/debit only once, after
// three independent owner proofs and exact target/site/role/shift/quote.
// Current #986 DDL has no such conversion and cannot be enabled as one.
