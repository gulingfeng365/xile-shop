// World-time financial/attendance evidence. No writes; no wall-time ledger
// is silently interpreted as game time. Historic journeys are not future demand.
const day=86400000;
const money=n=>Number.isSafeInteger(n)&&n>=0;
const read=(db,sql,...a)=>db.prepare(sql).bind(...a).first();
const all=(db,sql,...a)=>db.prepare(sql).bind(...a).all();
const parse=v=>{try{return JSON.parse(v)}catch{return null}};
const sum=(a,b)=>money(a+b)?a+b:null;
const id=s=>typeof s==='string'&&s.length>0&&s.length<=128;
const fleetKinds=new Set(['family-vehicle-parking','npc-vehicle-buy','insureCar','npc-vehicle-pay','npc-vehicle-parking','npc-vehicle-service','npc-vehicle-insure','rentCar','serviceCar','registerCar','buyUsed']);
export function closedElapsedPeriod(scope){
 if(!money(scope?.epochAt)||!money(scope.worldMs)||scope.worldMs<scope.epochAt+30*day)return null;
 const index=Math.floor((scope.worldMs-scope.epochAt)/(30*day));
 const closedAt=scope.epochAt+index*30*day;
 return {from:closedAt-30*day,closedAt,elapsedDays:30};
}
export async function readMemberAccount(db,q,m){
 if(m.sourceKind==='generated-npc'){
  const row=await read(db,`SELECT p.principal_key actor,b.deposit,b.frozen,p.created_world_ms createdWorldMs
   FROM society_npc_economic_principals p JOIN bank_accounts b ON b.npc_principal_key=p.principal_key AND b.user_id IS NULL
   WHERE p.epoch_id=? AND p.epoch_at=? AND p.ordinal=? AND p.cid=? AND p.generation=?`,q.epochId,q.epochAt,m.ordinal,m.cid,m.generation);
  return row&&id(row.actor)&&money(row.deposit)&&[0,1].includes(row.frozen)?row:null;
 }
 if(m.sourceKind!=='player'||!id(m.sourceKey))return null;
 const row=await read(db,`SELECT p.entity_id actor,b.deposit,b.frozen,NULL createdWorldMs
  FROM society_entities p JOIN bank_accounts b ON b.user_id=p.entity_id AND b.npc_principal_key IS NULL
  WHERE p.kind='people' AND p.entity_id=? AND json_extract(p.body,'$.cid')=? AND json_extract(p.body,'$.generation')=?`,m.sourceKey,m.cid,m.generation);
 return row&&money(row.deposit)&&[0,1].includes(row.frozen)?row:null;
}
export async function readSettledOutgoings(db,q,member,account,period){
 if(!account||!money(period.from)||!money(period.closedAt)||period.closedAt>q.worldMs)return null;
 const {results}=await all(db,`SELECT request_id,command,delta,version FROM society_receipts
 INDEXED BY world63_family_monthly_receipts_v1 WHERE actor=? AND world_ms>=? AND world_ms<?
 AND version<=? AND delta<>0 ORDER BY world_ms,version LIMIT 2049`,account.actor,period.from,period.closedAt,q.worldVersion);
 if(!Array.isArray(results)||results.length>2048)return null;
 let other=0,fleet=0,records=0;
 for(const r of results){
  if(!Number.isSafeInteger(r.delta))return null;
  if(r.delta>=0)continue;
  const command=parse(r.command),amount=-r.delta;
  // The checkout receipt wraps its actual fleet operation in familyTrade.
  const kind=command?.type==='familyTrade'?command.order?.type:command?.type??r.command;
  if(member.sourceKind==='generated-npc'&&kind==='npc-rent'){
   const proof=await read(db,`SELECT 1 ok FROM society_npc_economic_authorizations WHERE principal_key=? AND request_id=? AND kind='npc-rent' AND delta=? AND world_version=?`,account.actor,r.request_id,r.delta,r.version-1);
   if(!proof)return null;
  }
  if(fleetKinds.has(kind)||(command?.type==='familyLifecycle'&&command.op==='replace'))fleet=sum(fleet,amount);
  else other=sum(other,amount);
  if(fleet===null||other===null)return null;
  records++;
 }
 return {observedNonFleetDebit:other,observedFleetDebit:fleet,debitReceipts:records,
  // Player wallet, bank partner credit and other real-time books need
  // independent coverage; even a typed NPC past ledger is not future costs.
  coverage:member.sourceKind==='generated-npc'&&money(account.createdWorldMs)&&account.createdWorldMs<=period.from?'typed-world-ledger':'partial-world-ledger'};
}
export async function readAttendanceEvidence(db,q,m,period){
 const {results}=await all(db,`SELECT e.world_ms,e.revision,e.next_state_json
 FROM society_pop_events e JOIN society_pop_authority_proofs p ON p.epoch_id=e.epoch_id AND p.epoch_at=e.epoch_at AND p.proof_id=e.proof_id
 AND p.ordinal=e.ordinal AND p.cid=e.cid AND p.generation=e.generation AND p.payload_hash=e.payload_hash
 AND p.expected_revision=e.expected_revision AND p.world_version=e.world_version AND p.kind='attendance' AND p.authority_domain='formal-attendance'
 WHERE e.epoch_id=? AND e.epoch_at=? AND e.ordinal=? AND e.cid=? AND e.generation=? AND e.event_type='attendance'
 AND e.world_ms>=? AND e.world_ms<? AND e.world_version<=? AND e.revision<=? ORDER BY e.revision LIMIT 2049`,
 q.epochId,q.epochAt,m.ordinal,m.cid,m.generation,period.from,period.closedAt,q.worldVersion,m.revision);
 if(!Array.isArray(results)||results.length>2048)return null;
 let onDuty=0,completedShifts=0,current=null;
 for(const r of results){
  const a=parse(r.next_state_json)?.attendance;
  if(!a||a.worldMs!==r.world_ms||a.revision!==r.revision||!id(a.assignmentId)||!id(a.siteId))return null;
  if(a.duty==='on-duty'){onDuty++;current=a}
  else if(a.duty==='off-duty'){if(current&&current.assignmentId===a.assignmentId&&current.siteId===a.siteId&&r.world_ms>=current.worldMs)completedShifts++;current=null}
  else return null;
 }
 return {onDuty,completedShifts,observedOnly:true};
}
export async function readTransitEvidence(db,q,m,account,period){
 if(m.sourceKind!=='player'||!account)return {completedRail:0,completedMetro:0,unmatched:0,observedOnly:true};
 const {results}=await all(db,`SELECT request_id,command,world_ms,version,delta FROM society_receipts
 WHERE actor=? AND world_ms>=? AND world_ms<? AND version<=? AND CASE WHEN json_valid(command)
 THEN json_extract(command,'$.type') IN ('metro2','railLife') END ORDER BY version,request_id LIMIT 2049`,
 account.actor,period.from,period.closedAt,q.worldVersion);
 if(!Array.isArray(results)||results.length>2048)return null;
 let completedRail=0,completedMetro=0,unmatched=0,metro=null,rail=null;
 // Legacy arrivals use the original zero-charge board's endpoints and
 // departure time. A second matching receipt makes that key ambiguous.
 const legacyKeys=new Set(),duplicates=new Set();
 const legacyKey=(a,time)=>JSON.stringify([a.line,a.from,a.to,time]);
 for(const r of results){
  const a=parse(r.command);
  if(!['board','arrive','legacyArrive'].includes(a?.op))continue;
  // The original rail/metro commands post zero. Do not treat a fare,
  // an unbound request or an unrelated service as a verified arrival.
  const bound=r.delta===0&&typeof a.request==='string'&&/^[-a-zA-Z0-9]{8,64}$/.test(a.request)&&
   a.request===r.request_id&&money(r.world_ms)&&money(r.version);
  const route=id(a.from)&&id(a.to)&&a.from!==a.to;
  const follows=prior=>prior&&bound&&r.version>prior.version&&r.world_ms>=prior.at;
  if(a.type==='metro2'){
   if(a.op==='board'){
    if(metro)unmatched++;
    metro=bound&&route&&id(a.service)?{service:a.service,at:r.world_ms,version:r.version}:null;
    if(!metro)unmatched++;
   }else if(a.op==='arrive'){
    if(follows(metro)&&metro.service===a.service){completedMetro++;metro=null}
    else unmatched++;
   }
  }else if(a.type==='railLife'){
   if(a.op==='board'){
    if(rail)unmatched++;
    const key=legacyKey(a,r.world_ms);
    if(r.delta===0){
     if(legacyKeys.has(key))duplicates.add(key);
     legacyKeys.add(key);
    }
    rail=bound&&route&&id(a.line)?{request:a.request,line:a.line,at:r.world_ms,version:r.version,legacy:key}:null;
    if(!rail)unmatched++;
   }else if(follows(rail)&&a.line===rail.line&&(
     a.op==='arrive'?a.journey===rail.request:
     !duplicates.has(rail.legacy)&&rail.legacy===legacyKey(a,a.departedAt))){
    completedRail++;rail=null;
   }else unmatched++;
  }
 }
 return {completedRail,completedMetro,unmatched:unmatched+Number(metro!=null)+Number(rail!=null),observedOnly:true};
}
export async function currentWorldHead(db,q){
 return !!await read(db,`SELECT 1 ok FROM society_world w JOIN (SELECT request_id,world_ms FROM society_receipts
 WHERE actor='' AND command='initial-national-world' AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1) OR (request_id='national-initial-world.formal.v2' AND version=2))
 ORDER BY version DESC LIMIT 1) ep ON ep.request_id=? AND ep.world_ms=?
 WHERE w.singleton=1 AND w.version=? AND json_extract(w.body,'$.now')=? AND json_extract(w.body,'$.format')=2`,q.epochId,q.epochAt,q.worldVersion,q.worldMs);
}

export function reconcileApprovedBudget(evidence,policy,scope){
 if(!evidence?.ready||policy?.approved!==true||policy.coverageComplete!==true||
  !evidence.coverageComplete&&policy.externalCoverageVerified!==true||
  policy.from!==evidence.period.from||policy.closedAt!==evidence.period.closedAt||
  ![policy.cashLimit,policy.protectedReserve,policy.monthlyEssential,policy.monthlyFleetCost,evidence.payerDeposit,
   evidence.payroll,evidence.observedNonFleetDebit,evidence.observedFleetDebit,scope.worldVersion].every(money))return null;
 const monthlyEssential=Math.max(evidence.observedNonFleetDebit,policy.monthlyEssential);
 const monthlyFleetCost=Math.max(evidence.observedFleetDebit,policy.monthlyFleetCost);
 const expenses=sum(monthlyEssential,monthlyFleetCost);
 if(expenses===null||evidence.payroll<=expenses)return null;
 const protectedReserve=Math.max(policy.protectedReserve,expenses);
 const cashLimit=Math.min(policy.cashLimit,evidence.payerDeposit);
 if(cashLimit<=protectedReserve)return null;
 return {revision:scope.worldVersion,cashLimit,protectedReserve,monthlyEssential,monthlyFleetCost};
}
