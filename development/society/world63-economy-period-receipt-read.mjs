// Formal typed NPC wage/rent cash-flow evidence for closed 30 game-day accounting intervals.
// This is NOT a civil calendar month or national GDP; current calendar can change independently.
// Existing authorized owner and persisted economic head are required. No writes or new owner.
const econPeriodMs=2592000000; // 30 * 24 * 60 * 60 * 1000 authoritative game milliseconds
const econPeriodLimit=16384;
const econPeriodHolderLimit=1024;
function xl5ReceiptPeriodBounds(head){
 const {epochId,epochAt,worldMs,worldVersion,tick}=head??{};
 if(!["national-initial-world.formal.v1","national-initial-world.formal.v2"].includes(epochId)||
    ![epochAt,worldMs,worldVersion,tick].every(n=>Number.isSafeInteger(n)&&n>=0)||worldVersion<=0||worldMs<epochAt)return null;
 const currentIndex=Math.floor((worldMs-epochAt)/econPeriodMs);
 const currentStart=epochAt+currentIndex*econPeriodMs;
 if(!Number.isSafeInteger(currentStart)||currentStart>worldMs)return null;
 return {currentIndex,currentStart,observedThrough:worldMs,
   closedStart:currentIndex>0?currentStart-econPeriodMs:null,closedEnd:currentIndex>0?currentStart:null};
}
function xl5ReceiptPeriodQuery(head,limit=econPeriodLimit,holders=econPeriodHolderLimit){
 if(!Number.isSafeInteger(limit)||limit<1||limit>econPeriodLimit||
    !Number.isSafeInteger(holders)||holders<1||holders>econPeriodHolderLimit)return null;
 const period=xl5ReceiptPeriodBounds(head);if(!period)return null;
 const sql=`WITH s(epochId,epochAt,worldVersion,worldMs,tick,currentStart,closedStart,closedEnd) AS (VALUES(?,?,?,?,?,?,?,?)),
 holders AS MATERIALIZED (
   SELECT p.principal_key,p.actor_revision,p.created_world_ms,p.generation
   FROM s CROSS JOIN society_npc_economic_principals p
   WHERE p.epoch_id=s.epochId AND p.epoch_at=s.epochAt LIMIT ${holders+1}),
 totals AS MATERIALIZED (
   SELECT count(*) holderCount,coalesce(sum(CASE WHEN typeof(actor_revision)='integer' AND actor_revision BETWEEN 0 AND ${limit} THEN actor_revision ELSE ${limit+1} END),0) expected,
   count(*)<=${holders} AND count(*)>0 AND count(*) FILTER(WHERE generation=1 AND typeof(actor_revision)='integer' AND actor_revision BETWEEN 0 AND ${limit} AND typeof(created_world_ms)='integer')=count(*) bounded
   FROM holders),
 rawProofs AS MATERIALIZED (
   SELECT h.actor_revision currentRevision,h.created_world_ms,a.principal_key,a.request_id,a.kind,a.delta,a.world_version,a.world_ms,a.actor_revision,a.firm_old,a.firm_next
   FROM totals CROSS JOIN holders h CROSS JOIN society_npc_economic_authorizations a
   WHERE totals.bounded AND totals.expected<=${limit} AND a.principal_key=h.principal_key LIMIT ${limit+1}),
 proofs AS MATERIALIZED (
   SELECT *,count(*) OVER(PARTITION BY principal_key,actor_revision) sameRevision FROM rawProofs),
 receipts AS MATERIALIZED (
   SELECT r.actor,r.request_id,r.command,r.delta,r.version,r.world_ms
   FROM totals CROSS JOIN holders h CROSS JOIN society_receipts r INDEXED BY society_bank_history
   WHERE totals.bounded AND totals.expected<=${limit} AND r.actor=h.principal_key AND r.delta<>0 LIMIT ${limit+1}),
 matched AS MATERIALIZED (
   SELECT p.principal_key,p.kind,p.delta,p.world_ms FROM s CROSS JOIN proofs p
   CROSS JOIN receipts r CROSS JOIN bank_accounts b INDEXED BY bank_npc_principal_unique
   WHERE r.actor=p.principal_key AND r.request_id=p.request_id AND b.npc_principal_key=p.principal_key AND b.user_id IS NULL
   AND typeof(p.actor_revision)='integer' AND p.actor_revision BETWEEN 0 AND p.currentRevision-1 AND p.sameRevision=1
   AND r.command=p.kind AND typeof(r.version)='integer' AND typeof(p.world_version)='integer'
   AND r.version=p.world_version+1 AND r.version<=s.worldVersion AND r.version>CASE WHEN s.epochId='national-initial-world.formal.v2' THEN 2 ELSE 1 END
   AND typeof(r.world_ms)='integer' AND typeof(p.world_ms)='integer'
   AND r.world_ms=p.world_ms AND r.world_ms BETWEEN max(s.epochAt,p.created_world_ms) AND s.worldMs
   AND typeof(r.delta)='integer' AND typeof(p.delta)='integer' AND r.delta=p.delta
   AND ((p.kind='npc-wage' AND p.delta>0) OR (p.kind='npc-rent' AND p.delta<0))
   AND json_type(p.firm_old,'$.cash')='integer' AND json_type(p.firm_next,'$.cash')='integer'
   AND json_extract(p.firm_old,'$.cash')>=0 AND json_extract(p.firm_next,'$.cash')>=0
   AND json_extract(p.firm_old,'$.cash')-json_extract(p.firm_next,'$.cash')=p.delta),
 balanced AS MATERIALIZED (
   SELECT h.principal_key,b.deposit,total(m.delta) FILTER(WHERE m.delta>0) paid,total(-m.delta) FILTER(WHERE m.delta<0) spent
   FROM totals CROSS JOIN holders h CROSS JOIN bank_accounts b INDEXED BY bank_npc_principal_unique
   LEFT JOIN matched m ON m.principal_key=h.principal_key
   WHERE totals.bounded AND totals.expected<=${limit} AND b.npc_principal_key=h.principal_key AND b.user_id IS NULL
   AND typeof(b.deposit)='integer' AND b.deposit>=0
   GROUP BY h.principal_key,b.deposit),
 check_ledger AS (
   SELECT holderCount,bounded AND expected<=${limit} AND expected=(SELECT count(*) FROM proofs)
    AND expected=(SELECT count(*) FROM receipts) AND expected=(SELECT count(*) FROM matched)
    AND holderCount=(SELECT count(*) FROM balanced WHERE paid BETWEEN 0 AND 9007199254740991 AND spent BETWEEN 0 AND 9007199254740991 AND paid-spent=deposit)
    AND NOT EXISTS(SELECT 1 FROM holders h CROSS JOIN s
      WHERE h.created_world_ms NOT BETWEEN s.epochAt AND s.worldMs
      OR NOT EXISTS(SELECT 1 FROM bank_accounts b INDEXED BY bank_npc_principal_unique
       WHERE b.npc_principal_key=h.principal_key AND b.user_id IS NULL)) complete FROM totals)
 SELECT (SELECT holderCount FROM check_ledger) holderCount,(SELECT complete FROM check_ledger) complete,
   count(*) FILTER(WHERE m.kind='npc-wage' AND m.world_ms>=s.currentStart) currentWagePayments,
   count(DISTINCT m.principal_key) FILTER(WHERE m.kind='npc-wage' AND m.world_ms>=s.currentStart) currentWageRecipients,
   total(m.delta) FILTER(WHERE m.kind='npc-wage' AND m.world_ms>=s.currentStart) currentWageAmount,
   count(*) FILTER(WHERE m.kind='npc-rent' AND m.world_ms>=s.currentStart) currentRentPayments,
   count(DISTINCT m.principal_key) FILTER(WHERE m.kind='npc-rent' AND m.world_ms>=s.currentStart) currentRentPayers,
   total(-m.delta) FILTER(WHERE m.kind='npc-rent' AND m.world_ms>=s.currentStart) currentRentAmount,
   count(*) FILTER(WHERE m.kind='npc-wage' AND m.world_ms>=s.closedStart AND m.world_ms<s.closedEnd) closedWagePayments,
   count(DISTINCT m.principal_key) FILTER(WHERE m.kind='npc-wage' AND m.world_ms>=s.closedStart AND m.world_ms<s.closedEnd) closedWageRecipients,
   total(m.delta) FILTER(WHERE m.kind='npc-wage' AND m.world_ms>=s.closedStart AND m.world_ms<s.closedEnd) closedWageAmount,
   count(*) FILTER(WHERE m.kind='npc-rent' AND m.world_ms>=s.closedStart AND m.world_ms<s.closedEnd) closedRentPayments,
   count(DISTINCT m.principal_key) FILTER(WHERE m.kind='npc-rent' AND m.world_ms>=s.closedStart AND m.world_ms<s.closedEnd) closedRentPayers,
   total(-m.delta) FILTER(WHERE m.kind='npc-rent' AND m.world_ms>=s.closedStart AND m.world_ms<s.closedEnd) closedRentAmount
 FROM s LEFT JOIN matched m ON (SELECT complete FROM check_ledger)=1`;
 return {sql,args:[head.epochId,head.epochAt,head.worldVersion,head.worldMs,head.tick,period.currentStart,period.closedStart,period.closedEnd],period};
}
function xl5ReceiptPeriodView(head,row){
 const period=xl5ReceiptPeriodBounds(head);if(!period)return null;
 const safe=n=>Number.isSafeInteger(n)&&n>=0;
 const asCents=n=>safe(n)&&Number.isSafeInteger(n*100)?n*100:null;
 const complete=row?.complete===1&&safe(row.holderCount)&&row.holderCount>0&&row.holderCount<=econPeriodHolderLimit;
 const empty=(kind,start,end,index,closed)=>({kind,startWorldMs:start,endExclusiveWorldMs:closed?end:null,
   observedThroughWorldMs:closed?end-1:period.observedThrough,index,closed,completeTypedLedger:false,
   wages:{amountCents:null,payments:null,recipients:null},rent:{amountCents:null,payments:null,payers:null}});
 const span=(prefix,start,end,index,closed)=>{
   let result=empty(prefix,start,end,index,closed);if(!complete)return result;
   const payments=row[prefix+"WagePayments"],recipients=row[prefix+"WageRecipients"],wage=asCents(row[prefix+"WageAmount"]);
   const rentPayments=row[prefix+"RentPayments"],payers=row[prefix+"RentPayers"],rent=asCents(row[prefix+"RentAmount"]);
   if(![payments,recipients,rentPayments,payers].every(safe)||wage===null||rent===null||recipients>payments||payers>rentPayments||
      recipients>row.holderCount||payers>row.holderCount||payments>econPeriodLimit||rentPayments>econPeriodLimit||
      (payments===0)!==(wage===0)||(rentPayments===0)!==(rent===0)||(payments===0)!==(recipients===0)||(rentPayments===0)!==(payers===0))return result;
   return {...result,completeTypedLedger:true,wages:{amountCents:wage,payments,recipients},rent:{amountCents:rent,payments:rentPayments,payers}};
 };
 const current=span("current",period.currentStart,null,period.currentIndex,false);
 const closed=period.closedStart!==null?span("closed",period.closedStart,period.closedEnd,period.currentIndex-1,true):null;
 const available=complete&&current.completeTypedLedger&&(!closed||closed.completeTypedLedger);
 return {schema:"xl5_receipt_period_v1",basis:"formal-epoch-relative-30-game-days",unit:"cent-view-v1",
   worldVersion:head.worldVersion,worldMs:head.worldMs,readOnly:true,holderCount:complete?row.holderCount:null,
   coverage:"仅同正式代次、当前存在的独立NPC经济账户原始授权、企业现金变动与唯一银行回执；不等于全部居民。",
   current,closed,
   formalCalendarMonth:null,formalMonthSettled:false,formalNationalPayroll:null,formalNationalRent:null,gdpCents:null,
   status:available?"typed-ledger-verified":"typed-ledger-unknown"};
}

export {econPeriodMs,xl5ReceiptPeriodBounds,xl5ReceiptPeriodQuery,xl5ReceiptPeriodView};
