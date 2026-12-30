// Formal player payroll coverage only. Existing paid-shift private journal
// anchors link original bank receipt to employer. No inferred budgets or NPC
// wages; the escrow was deducted at work, so payout is not another expense.
export const payrollCostReadAuthority=Symbol('owner payroll cost read');
const N=n=>Number.isSafeInteger(n)&&n>=0;
const E=s=>/^national-initial-world\.formal\.v[12]$/.test(s??'');
const cap=8192,period=2592000000;
const scope=s=>E(s?.epochId)&&[s.epochAt,s.worldVersion,s.worldMs].every(N)&&s.worldVersion>0&&s.worldMs>=s.epochAt;
function plan(s){
 const from=s.epochAt+Math.floor((s.worldMs-s.epochAt)/period)*period;
 return {args:[s.epochId,s.epochAt,s.worldVersion,s.worldMs,Math.max(s.epochAt,from-period),from],sql:`WITH
 s(epochId,epochAt,worldVersion,worldMs,closedStart,currentStart) AS (VALUES(?,?,?,?,?,?)),
 ready AS (SELECT EXISTS(SELECT 1 FROM s JOIN society_world w ON w.singleton=1 AND w.version=s.worldVersion AND json_extract(w.body,'$.now')=s.worldMs AND json_extract(w.body,'$.format')=2 JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) e ON e.request_id=s.epochId AND e.world_ms=s.epochAt) ok),
 payouts AS MATERIALIZED (SELECT r.actor,r.request_id,r.version,r.world_ms,r.delta,r.command FROM s CROSS JOIN ready CROSS JOIN society_receipts r WHERE ready.ok AND r.version<=s.worldVersion AND r.world_ms BETWEEN s.closedStart AND s.worldMs AND r.delta>0 AND CASE WHEN json_valid(r.command) THEN json_extract(r.command,'$.type')='pay' ELSE 0 END LIMIT ${cap+1}),
 pointers AS MATERIALIZED (SELECT r.*,json_extract(j.value,'$.firm') firm,json_extract(j.value,'$.role') role,count(*) OVER(PARTITION BY r.actor,r.request_id) matches FROM payouts r CROSS JOIN s JOIN society_entities p ON p.kind='people' AND p.entity_id=r.actor AND p.revision<=s.worldVersion JOIN users u ON u.id=r.actor JOIN bank_accounts b ON b.user_id=r.actor JOIN json_each(p.body,'$.privatePaidShifts') j WHERE j.key BETWEEN 0 AND 7 AND CASE WHEN json_valid(r.command) THEN json_extract(r.command,'$.request')=r.request_id ELSE 0 END AND json_extract(j.value,'$.request')=r.request_id AND json_type(j.value,'$.worldMs')='integer' AND json_extract(j.value,'$.worldMs')=r.world_ms AND json_type(j.value,'$.amount')='integer' AND json_extract(j.value,'$.amount')=r.delta AND json_type(j.value,'$.firm')='integer' AND json_extract(j.value,'$.firm')>=0 AND json_type(j.value,'$.role')='integer' AND json_extract(j.value,'$.role')>=0),
 matched AS MATERIALIZED(SELECT p.*,CASE WHEN p.world_ms>=s.currentStart THEN 'current' ELSE 'closed' END timeGroup FROM pointers p CROSS JOIN s JOIN society_entities f ON f.kind='firms' AND f.entity_id=CAST(p.firm AS TEXT) AND f.revision<=s.worldVersion WHERE p.matches=1),
 report AS (SELECT timeGroup,firm,count(*) payments,sum(delta) amount FROM matched GROUP BY timeGroup,firm)
 SELECT (SELECT ok FROM ready) ready,(SELECT count(*) FROM payouts) scanned,(SELECT count(*) FROM matched) confirmed,(SELECT count(*) FROM payouts WHERE world_ms>=s.currentStart) currentObserved,(SELECT count(*) FROM payouts WHERE world_ms<s.currentStart) closedObserved,coalesce((SELECT json_group_array(json_object('period',timeGroup,'firm',firm,'payments',payments,'amount',amount)) FROM report),'[]') grouped FROM s`};
}
export async function readPayrollCostEvidence(db,s,authority){
 if(authority!==payrollCostReadAuthority||!scope(s)||!db?.prepare)return null;
 try{
 const q=plan(s),r=await db.prepare(q.sql).bind(...q.args).first();if(r?.ready!==1||!N(r.scanned)||r.scanned>cap||![r.confirmed,r.currentObserved,r.closedObserved].every(N)||r.currentObserved+r.closedObserved!==r.scanned||r.confirmed>r.scanned)return null;
 const periods={current:{observed:r.currentObserved,verified:0,paid:0,employers:0},closed:{observed:r.closedObserved,verified:0,paid:0,employers:0}},groups=JSON.parse(r.grouped),seen=new Set;if(!Array.isArray(groups)||groups.length>cap)return null;
 for(const g of groups){if(!Object.hasOwn(periods,g.period)||!N(g.firm)||!N(g.amount)||g.amount===0||!N(g.payments)||g.payments===0||seen.has(g.period+':'+g.firm))return null;seen.add(g.period+':'+g.firm);const t=periods[g.period];t.verified+=g.payments;t.paid+=g.amount;t.employers++;if(!N(t.paid)||t.verified>t.observed)return null}
 if(periods.current.verified+periods.closed.verified!==r.confirmed)return null;
 const view=t=>({...t,paid:t.verified?t.paid:null,employers:t.verified?t.employers:null,unverified:t.observed-t.verified,completeCoverage:t.observed>0&&t.verified===t.observed,approvedPayrollBudget:null,employmentCapacity:null,expenseAdditionalToEscrow:null});
 return {source:'formal-original-player-pay-journal-v1',epochId:s.epochId,epochAt:s.epochAt,worldVersion:s.worldVersion,worldMs:s.worldMs,periodBasis:'elapsed-30-game-days',currency:'联邦币',current:view(periods.current),closed:q.args[4]===q.args[5]?null:view(periods.closed),writes:0,authorizesPay:false,coverage:'verified original player bank payout; escrow previously deducted; no employer cost addition or NPC/model inference'};
 }catch{return null}
}
