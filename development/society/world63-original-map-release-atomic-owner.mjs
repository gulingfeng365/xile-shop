// Exact joint original D1 receipt / formal map head / single release gate transaction.
// This module is a source candidate; no actual caller, credential, grant,
// native mount, schema migration, public API or official execution.
import {originalMapReleaseAtomicAuthority,originalMapReleaseQueueRevocationReady,openOriginalMapReleaseTransactionContext,closeOriginalMapReleaseTransactionContext} from './world63-original-map-release-atomic-contract.mjs';
import {isOriginalAtomicMapOwner} from './world63-original-formal-map-authority-r1254.mjs';
import {isOriginalAtomicGateOwner,finalVerifyOriginalAtomicGateConsumption} from './world63-original-official-release-coordinator.mjs';
const canon=x=>x&&typeof x==='object'?(Array.isArray(x)?x.map(canon):Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])]))):x;
const eq=(a,b)=>JSON.stringify(canon(a))===JSON.stringify(canon(b)),parse=x=>{try{return JSON.parse(x)}catch{return null}},H=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x),K=x=>typeof x==='string'&&x.length>0&&x.length<=200&&x.trim()===x,N=x=>Number.isSafeInteger(x)&&x>=0;
const marker=' THEN ? ELSE -1 END,?)';
const receiptExists="EXISTS(SELECT 1 FROM society_receipts WHERE actor=? AND request_id=? AND command=? AND delta=0 AND version=? AND world_ms=?)";
const worldExists="EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=? AND body=?)";
// D1 db.batch is the original atomic database transaction; assertion is a
// read-only SQL expression, deliberately raises a SQLite malformed-json
// error if exact same-batch postconditions are not true, forcing rollback.
// No synthetic receipt is inserted, no second financial ledger or settlement.
export const originalAtomicMapBatchAssertSuffix=" THEN 1 ELSE json('invalid original map-release atomic assertion') END AS ok";
export function createOriginalMapReleaseAtomicOwner({db,mapOwner,gateOwner},a){
 if(!originalMapReleaseQueueRevocationReady()||a!==originalMapReleaseAtomicAuthority||!db?.batch||!db?.prepare||!isOriginalAtomicMapOwner(mapOwner)||!isOriginalAtomicGateOwner(gateOwner))return null;
 const originalDb=db;
 async function commit({env,request,mapOwnerCapsule,gateCapsule},auth){
  if(!originalMapReleaseQueueRevocationReady()||auth!==a||env?.XILE_DB!==originalDb||!request||!mapOwnerCapsule||!gateCapsule)return null;
  const transaction=openOriginalMapReleaseTransactionContext({db:originalDb,request,mapOwner,gateOwner,mapOwnerCapsule,gateCapsule},a);
  if(!transaction)return null;
  let consumedGate,consumedMap;
  try{
   // Gate independently rechecks actual active deployment, exact same source private map plan, real
   // station approval/A2/session/world and exact held release row. Then map owner independently
   // rechecks original native active geometry, station source and approval. Both tickets are consumed once.
   consumedGate=await gateOwner.consumeMapFenceForAtomicOwner(gateCapsule,transaction,a);
   if(!consumedGate)return null;
   consumedMap=await mapOwner.consumePreparedForAtomicOwner(mapOwnerCapsule,transaction,a);
   if(!consumedMap||!await finalVerifyOriginalAtomicGateConsumption(transaction,consumedGate,a))return null;
  }catch{return null}
  finally{closeOriginalMapReleaseTransactionContext(transaction,a)}
  try{
   const g=consumedGate,m=consumedMap,p=m.proof;
   if(g.source!=='private-consumed-original-release-map-fence-v1'||m.source!=='private-consumed-original-map-plan-v1'||g.db!==originalDb||m.db!==originalDb||g.request!==request||m.request!==request||env.XILE_DB!==originalDb||!eq(g.exactSource,p))return null;
   const h=p.originalHead,b=p.exactReceiptBody,s=p.stationApproval,version=h?.worldVersion+1;
   if(!N(h?.worldVersion)||!N(version)||p.expectedWorldVersion!==version||!N(h.worldMs)||!K(p.requestId)||p.requestId!==s?.requestId||Date.now()>=s.expiresRealMs||s.worldVersion!==h.worldVersion||s.worldMs!==h.worldMs||
     !g.expectedDeployment||!['deploymentId','entryModuleHash','runtimeModuleHash','workerModuleHash'].every(k=>g.expectedDeployment[k]===s[k])||!K(s.originalReleaseApprovalId)||!H(s.originalReleaseApprovalHash))return null;
   // The original typed receipt/head SQL and gate SQL are only supplied by the exact private consumed owner modules.
   // This consumer cannot accept arbitrary caller SQL or weaker guards.
   const r=m.receipt,w=m.world;
   if(!r?.sql.startsWith('INSERT INTO society_receipts VALUES(?,?,?,0,CASE WHEN ')||r.sql.split(marker).length!==2||!r.sql.endsWith(marker)||!Array.isArray(r.bind)||r.bind.length<5||r.bind[0]!==s.stationUid||r.bind[1]!==p.requestId||!eq(parse(r.bind[2]),b)||r.bind.at(-2)!==version||r.bind.at(-1)!==h.worldMs||
     w?.sql!=='INSERT OR REPLACE INTO society_world VALUES(1,?,?)'||w.bind?.length!==2||w.bind[0]!==version||typeof w.bind[1]!=='string'||!g.gateSQL.startsWith('EXISTS(SELECT 1 FROM world63_official_release_gate_v1 WHERE singleton=1 AND ')||!g.gateSQL.endsWith("CAST(unixepoch('subsec')*1000 AS INTEGER)<?)")||
     !g.endSQL.startsWith('UPDATE world63_official_release_gate_v1 SET ')||!g.finalExistsSQL.startsWith('EXISTS(SELECT 1 FROM world63_official_release_gate_v1 WHERE singleton=1 AND ')||![g.gateBinds,g.endBinds,g.finalExistsBinds].every(Array.isArray))return null;
   const old=parse(h.exactWorldBody),next=parse(w.bind[1]);if(!old||!next||JSON.stringify(old)!==h.exactWorldBody||JSON.stringify(next)!==w.bind[1])return null;
   const expectedHead=next.formalSignedMapAuthorityV2;
   if(p.operation==='approve'?(expectedHead?.receiptActor!==s.stationUid||expectedHead?.receiptId!==p.requestId||expectedHead?.effectiveVersion!==version||expectedHead?.effectiveWorldMs!==h.worldMs||!H(expectedHead?.receiptHash)):(p.operation!=='revoke'||Object.hasOwn(next,'formalSignedMapAuthorityV2')))return null;
   delete old.formalSignedMapAuthorityV2;delete next.formalSignedMapAuthorityV2;
   if(!eq(old,next)||next.now!==h.worldMs)return null; // No clock, finances, entity or collateral change.
   const insert=r.sql.replace(marker,' AND '+g.gateSQL+marker);
   const insertBinds=[...r.bind.slice(0,-2),...g.gateBinds,...r.bind.slice(-2)];
   const gateExpiresRealMs=g.gateBinds.at(-1);
   if(!N(gateExpiresRealMs)||Date.now()>=gateExpiresRealMs)return null;
   const exactPost=[receiptExists,worldExists,g.finalExistsSQL].join(' AND ');
   // Both native approvals remain current through the final in-transaction
   // server-time assertion. Subsequent readback deliberately does not apply
   // expiry to a prior committed receipt.
   const exactCommitPost=exactPost+" AND CAST(unixepoch('subsec')*1000 AS INTEGER)<? AND CAST(unixepoch('subsec')*1000 AS INTEGER)<?";
   const postBinds=[s.stationUid,p.requestId,r.bind[2],version,h.worldMs,version,w.bind[1],...g.finalExistsBinds];
   // Atomic order: original guarded zero-delta receipt -> original new head ->
   // gate finalization to idle -> assertion. On any error, D1 rolls back all statements.
   // Final assertion proves gate update did not silently affect 0 rows.
   const statements=[originalDb.prepare(insert).bind(...insertBinds),originalDb.prepare(w.sql).bind(...w.bind),originalDb.prepare(g.endSQL).bind(...g.endBinds),originalDb.prepare('SELECT CASE WHEN '+exactCommitPost+originalAtomicMapBatchAssertSuffix).bind(...postBinds,s.expiresRealMs,gateExpiresRealMs)];
   if(!originalMapReleaseQueueRevocationReady()||env.XILE_DB!==originalDb||Date.now()>=s.expiresRealMs||Date.now()>=gateExpiresRealMs)return null;
   let ambiguous=false,reported=false;
   try{const got=await originalDb.batch(statements);reported=Array.isArray(got)&&got.length===4&&got.slice(0,3).every(x=>x.success===true&&x.meta?.changes===1)&&got[3].success===true&&got[3].results?.[0]?.ok===1}
   catch{ambiguous=true}
   // Reconcile exact original receipt/head/gate; never re-send after timeout or partial/unknown observation.
   // If later legitimate world activity changes the head, an immutable receipt may exist but not this full
   // immediate postcondition: report requires original reconciliation, not a false successful retry.
   let actual;try{actual=await originalDb.prepare('SELECT CASE WHEN '+exactPost+' THEN 1 ELSE 0 END AS ok').bind(...postBinds).first()}catch{}
   if(actual?.ok!==1)return Object.freeze({ok:false,requiresOriginalReceiptAndGateReconciliation:true,doNotRetry:true});
   return Object.freeze({ok:true,source:'original-atomic-formal-map-release-receipt-v1',receiptId:p.requestId,worldVersion:version,operation:p.operation,delta:0,gateIdle:true,reconciled:ambiguous||!reported,authorizesEmployment:false,authorizesPay:false});
  }catch{return null}
 }
 return Object.freeze({commit})
}
