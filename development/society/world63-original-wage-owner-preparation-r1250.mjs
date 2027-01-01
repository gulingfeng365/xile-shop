// R1250 original wage-owner preparation only; no public route, DDL, write,
// alternate ledger, shift settlement or automatic migration.
export const originalWagePreparationAuthority=Symbol('original private wage owner preparation');
const N=(v,min=0)=>Number.isSafeInteger(v)&&v>=min, K=v=>typeof v==='string'&&v.length>0&&v.length<=200;
const H=v=>typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);
const parse=s=>{try{return JSON.parse(s)}catch{return null}};
const same=(a,b,ks)=>!!a&&!!b&&ks.every(k=>a[k]===b[k]);
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const shiftMs=14400000;
const core=['society_entities','society_npc_economic_authorizations','society_pop_members','society_receipts','society_world','users','world63_formal_job_choice_receipts'];
const obligations=['world63_npc_wage_reservations','world63_npc_wage_reservation_releases','world63_npc_work_completion'];
const holds=['world63_formal_vacancy_hold_v1','world63_formal_vacancy_hold_release_v1','world63_formal_vacancy_hold_revocation_v1'];
const tables=[...core,...obligations,...holds,'wallet_ledger'];
const unknown=Object.freeze({actualAvailableVacancies:null,approvedPayrollBudget:null,newFormalRates:null,actualNewWages:null,authorizesHire:false,authorizesPay:false,writes:0});
export const originalWageReadinessSQL=`WITH epoch AS (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1),
 h AS (SELECT w.version v,json_extract(w.body,'$.now') ms,e.request_id ep,e.world_ms start FROM society_world w CROSS JOIN epoch e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2),
 f AS (SELECT body,revision FROM society_entities WHERE kind='firms'),
 c AS (SELECT j.outcome,j.qualification_receipt,j.worksite_receipt,j.budget_receipt,j.wage_quote FROM world63_formal_job_choice_receipts j CROSS JOIN h WHERE j.epoch_id=h.ep AND j.epoch_at=h.start AND j.world_version<=h.v AND j.world_ms<=h.ms)
 SELECT (SELECT v FROM h) worldVersion,(SELECT ms FROM h) worldMs,
 (SELECT COUNT(*) FROM f) firms,
 (SELECT COUNT(*) FROM f WHERE json_type(body,'$.fundedJobOffer')='object') fundedOffers,
 (SELECT COUNT(*) FROM f JOIN json_each(f.body,'$.formalPopPosts') p WHERE p.type='object') recordedPosts,
 (SELECT COUNT(*) FROM f JOIN json_each(f.body,'$.formalPopPosts') p WHERE p.type='object' AND json_extract(p.value,'$.demandProof.source')='player-shop-ledger-v1') strictDemandPosts,
 (SELECT COUNT(*) FROM c) choices,
 (SELECT COUNT(*) FROM c WHERE outcome='candidate-selected') selected,
 (SELECT COUNT(*) FROM c WHERE outcome='candidate-selected' AND qualification_receipt IS NOT NULL AND worksite_receipt IS NOT NULL AND budget_receipt IS NOT NULL) threeFieldsPresent,
 (SELECT COUNT(*) FROM society_receipts r CROSS JOIN h WHERE r.version<=h.v AND r.world_ms BETWEEN h.start AND h.ms AND r.delta>0 AND (r.command='pay' OR json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.type')='pay')) payReceiptHints,
 (SELECT COUNT(*) FROM society_receipts r CROSS JOIN h WHERE r.version<=h.v AND r.world_ms BETWEEN h.start AND h.ms AND r.delta=0 AND json_extract(CASE WHEN json_valid(r.command) THEN r.command END,'$.type')='jobOffer') offerReceiptHints`;
const schemaSQL="SELECT name FROM sqlite_master WHERE type='table' AND name IN ("+tables.map(()=>'?').join(',')+") ORDER BY name";
// All results are aggregate counts or metadata. Existing source receipts
// alone never prove a funded contract or actual new salary.
export async function readOriginalWageReadiness(db,authority){
 if(authority!==originalWagePreparationAuthority||!db?.batch)return null;
 try{
  const read=()=>db.batch([db.prepare(schemaSQL).bind(...tables),db.prepare(originalWageReadinessSQL)]);
  const [a,b]=await read(),have=new Set(a.results.map(r=>r.name)),q=b.results[0];
  if(b.results.length!==1||!q||!Object.values(q).every(v=>N(v))||!N(q.worldVersion,1)||q.selected>q.choices||q.threeFieldsPresent>q.selected||q.strictDemandPosts>q.recordedPosts)return null;
  const [c,d]=await read();
  if(!eq(a.results,c.results)||!eq(b.results,d.results))return null;
  return Object.freeze({source:'original-wage-readiness-r1250',...q,missingCore:core.filter(x=>!have.has(x)),
   missingWageObligationTables:obligations.filter(x=>!have.has(x)),missingPrehireHoldTables:holds.filter(x=>!have.has(x)),
   originalWalletLedgerPresent:have.has('wallet_ledger'),...unknown,readyForRelease:false});
 }catch{return null}
}
// Exact current original player's shift start receipt. This query must
// only be called by the pre-existing authenticated private owner, never
// a public caller-selected actor. No record leaves the capability closure.
export const originalOpenShiftSQL=`WITH h AS (SELECT w.version worldVersion,json_extract(w.body,'$.now') worldMs,e.request_id epochId,e.world_ms epochAt FROM society_world w CROSS JOIN
 (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND request_id IN ('national-initial-world.formal.v1','national-initial-world.formal.v2') ORDER BY version DESC LIMIT 1)e WHERE w.singleton=1 AND json_extract(w.body,'$.format')=2)
 SELECT h.*,p.revision personRevision,p.body personBody,f.revision firmRevision,f.body firmBody,r.request_id startRequest,r.command startCommand,r.version startVersion,r.world_ms startWorldMs,r.delta startDelta
 FROM h JOIN society_entities p ON p.kind='people' AND p.entity_id=?
 JOIN society_entities f ON f.kind='firms' AND f.entity_id=CAST(json_extract(p.body,'$.firm') AS TEXT)
 JOIN society_receipts r ON r.actor=p.entity_id AND r.request_id=json_extract(p.body,'$.work._careerStart.request')`;
const scopeFields=['uid','cid','generation','epochId','epochAt','worldVersion','worldMs','firm','role','careerScope'];
function scopeOK(s){return s&&K(s.uid)&&K(s.cid)&&N(s.generation,1)&&K(s.epochId)&&N(s.epochAt,1)&&N(s.worldVersion,1)&&N(s.worldMs,s.epochAt)&&N(s.firm)&&N(s.role)&&H(s.careerScope)}
function policyOK(p,s){return p&&p.source==='original-approved-wage-policy-v1'&&p.approved===true&&K(p.receiptId)&&H(p.payloadHash)&&p.epochId===s.epochId&&p.epochAt===s.epochAt&&N(p.effectiveVersion,1)&&p.effectiveVersion<=s.worldVersion&&N(p.effectiveWorldMs,s.epochAt)&&p.effectiveWorldMs<=s.worldMs&&p.unit==='major-v1'}
function quoteOK(q,s,p){return q&&q.source==='original-employer-approved-wage-v1'&&q.approved===true&&K(q.receiptId)&&H(q.payloadHash)&&q.policyReceipt===p.receiptId&&q.policyHash===p.payloadHash&&q.unit===p.unit&&q.epochId===s.epochId&&q.epochAt===s.epochAt&&q.firm===s.firm&&q.role===s.role&&K(q.roleKey)&&q.roleKey==='base:'+s.role&&s.role<5&&N(q.rateVersion,1)&&N(q.amount,1)&&N(q.effectiveVersion,p.effectiveVersion)&&q.effectiveVersion<=s.worldVersion&&N(q.effectiveWorldMs,p.effectiveWorldMs)&&q.effectiveWorldMs<=s.worldMs&&q.shiftMs===shiftMs}
const startOK=(a,s)=>a&&a.schema==='formal-career-start-v1'&&K(a.request)&&a.scope===s.careerScope&&a.firm===s.firm&&a.role===s.role&&N(a.worldMs,s.epochAt)&&a.worldMs<=s.worldMs&&K(a.worksite);
const clean=(p,q,s,a)=>Object.freeze({schema:'original-work-wage-quote-v1',unit:q.unit,policyReceipt:p.receiptId,policyHash:p.payloadHash,
 quoteReceipt:q.receiptId,quoteHash:q.payloadHash,rateVersion:q.rateVersion,amount:q.amount,shiftMs,
 cid:s.cid,generation:s.generation,epochId:s.epochId,epochAt:s.epochAt,firm:s.firm,role:s.role,roleKey:q.roleKey,careerScope:s.careerScope,startRequest:a.request,startWorldMs:a.worldMs});
// These callbacks must be the original private authenticated role, approved
// policy/quote and start-record verification owners. No such new quote
// authority is currently mounted in R1250; this proposal cannot grant it.
export function createOriginalPlayerWagePreparation({readOriginalScope,readApprovedPolicy,readApprovedQuote,verifyOriginalStart},authority){
 if(authority!==originalWagePreparationAuthority||![readOriginalScope,readApprovedPolicy,readApprovedQuote,verifyOriginalStart].every(f=>typeof f==='function'))throw Error('original owner callbacks required');
 const issued=new WeakMap;
 async function prepareNewShift(env,uid,startRecord,a){
  if(a!==authority||!K(uid))return null;
  try{
   const s=await readOriginalScope(env,uid);if(!scopeOK(s)||s.uid!==uid||!startOK(startRecord,s)||!await verifyOriginalStart(env,s,startRecord))return null;
   const p=await readApprovedPolicy(env,s);if(!policyOK(p,s))return null;
   const q=await readApprovedQuote(env,s,p);if(!quoteOK(q,s,p))return null;
   const after=await readOriginalScope(env,uid);
   if(!same(s,after,scopeFields)||!eq(p,await readApprovedPolicy(env,after))||!eq(q,await readApprovedQuote(env,after,p)))return null;
   const token=Object.freeze({readyForRelease:false,writes:0});issued.set(token,{env,uid,scope:Object.freeze({...s}),policy:Object.freeze({...p}),quote:Object.freeze({...q}),start:Object.freeze({...startRecord}),snapshot:clean(p,q,s,startRecord)});return token;
  }catch{return null}
 }
 // The previous quote must be reread by exact immutable receipt, never
 // by current market price. The private original owner uses this result
 // only within its existing shift start CAS and original work object.
 async function consumeStartSnapshot(token,env,uid,a){
  if(a!==authority)return null;const q=issued.get(token);issued.delete(token);
  if(q?.env!==env||q.uid!==uid)return null;
  try{const s=await readOriginalScope(env,uid);if(!same(s,q.scope,scopeFields)||!await verifyOriginalStart(env,s,q.start)||!eq(q.policy,await readApprovedPolicy(env,s))||!eq(q.quote,await readApprovedQuote(env,s,q.policy)))return null;return q.snapshot}catch{return null;}
 }
 async function inspectOpenShift(env,uid,a){
  if(a!==authority||!K(uid)||!env?.XILE_DB?.prepare)return null;
  try{
   const db=env.XILE_DB,s=await readOriginalScope(env,uid);
   if(!scopeOK(s)||s.uid!==uid)return null;
   const read=()=>db.prepare(originalOpenShiftSQL).bind(uid).first();
   const row=await read(),person=parse(row?.personBody),firm=parse(row?.firmBody),w=person?.work,start=w?._careerStart,command=parse(row?.startCommand);
   if(!same(row,s,['epochId','epochAt','worldVersion','worldMs'])||!same(person,s,['cid','generation','firm','role'])||!firm||!w||!startOK(start,s)||
    row.startRequest!==start.request||row.startDelta!==0||row.startWorldMs!==start.worldMs||!N(row.startVersion,1)||row.startVersion>row.personRevision||row.personRevision>s.worldVersion||row.firmRevision>s.worldVersion||
    !command||command.type!=='start'||command.request!==start.request||!N(w.elapsed)||w.elapsed>shiftMs||typeof w.done!=='boolean')return null;
   const policy=await readApprovedPolicy(env,s);
   if(!policyOK(policy,s))return null;
   let locked,unit='major-v1',kind;
   const saved=w._wageQuote;
   if(saved!=null){
    if(saved.schema!=='original-work-wage-quote-v1'||!same(saved,s,['cid','generation','epochId','epochAt','firm','role','careerScope'])||
     saved.startRequest!==start.request||saved.startWorldMs!==start.worldMs||saved.shiftMs!==shiftMs||saved.unit!=='major-v1'||!N(saved.amount,1)||!N(saved.rateVersion,1)||
     !K(saved.policyReceipt)||!H(saved.policyHash)||!K(saved.quoteReceipt)||!H(saved.quoteHash)||saved.roleKey!=='base:'+s.role)return null;
    // exact reference mode must be implemented by the original quote owner,
    // which is NOT live; today's policy/quote cannot reprice an old shift.
    const q=await readApprovedQuote(env,s,policy,{reference:saved});
    if(q?.receiptId!==saved.quoteReceipt||q.payloadHash!==saved.quoteHash||q.policyReceipt!==saved.policyReceipt||q.policyHash!==saved.policyHash||
     q.amount!==saved.amount||q.rateVersion!==saved.rateVersion||q.unit!==saved.unit||q.shiftMs!==shiftMs||q.firm!==s.firm||q.role!==s.role||
     q.epochId!==s.epochId||q.epochAt!==s.epochAt||q.approved!==true)return null;
    locked=saved.amount;kind='immutable-approved-start-rate';
   }else{
    // A legacy shift is only a verified old start BEFORE an approved
    // cutover. It may finish at the original base rate; never assume a
    // new shift lacking a version is legacy.
    if(row.startVersion>=policy.effectiveVersion||row.startWorldMs>policy.effectiveWorldMs||s.role>=5)return null;
    locked=12+s.role*2;kind='verified-pre-cutover-legacy-rate';
   }
   if(w.done?w.escrow!==locked:w.escrow!=null&&w.escrow!==0)return null;
   const final=await readOriginalScope(env,uid);
   if(!same(s,final,scopeFields)||!eq(row,await read())||!eq(policy,await readApprovedPolicy(env,final)))return null;
   return Object.freeze({source:kind,unit,lockedAmount:locked,elapsed:w.elapsed,completed:w.done,escrow:w.escrow??null,
    // No payout, no approval, no bank mutation. Original tc/m7, receipt
    // journal and compare-and-swap owner must consume this exact proof.
    authorizesPay:false,readyForRelease:false,writes:0});
  }catch{return null}
 }
 return Object.freeze({prepareNewShift,consumeStartSnapshot,inspectOpenShift});
}
