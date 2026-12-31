// World-side projection only. NEVER authorize tickets, payments or a seat.
// Feed a consistent, service-owned snapshot at the stop decision, not client
// messages. Keep the resulting projections through the destination layover.
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const id=s=>typeof s==='string'&&s.trim().length>0&&s.length<=192;
const unavailable=code=>({ok:false,code});
const scope=['worldEpoch','routeKey','operatorId','serviceId','topologyVersion','from','to','vehicleId','arrivalPhase','decisionWorldMs'];
const matches=(a,b)=>scope.every(k=>a?.[k]===b[k]);

export async function projectBusDemand(point,readSnapshot){
 if(!id(point?.serviceId)||!nat(point?.worldMs)||typeof readSnapshot!=='function')
  return unavailable('missing-scope');
 try{
  const {service:s,quote:q,cohort:c,conditions:w}=await readSnapshot(point.serviceId,point.worldMs);
  if(!s||s.serviceId!==point.serviceId||s.decisionWorldMs!==point.worldMs||
    s.status!=='operating'||!scope.slice(0,8).every(k=>id(s[k]))||s.from===s.to||
    !nat(s.arrivalPhase)||!nat(s.openedWorldMs)||!nat(s.departWorldMs)||
    s.openedWorldMs>point.worldMs||point.worldMs>=s.departWorldMs)
   return unavailable('invalid-service');
  // Existing readFederalBusFare quote contract. Never infer 1 coin or free.
  if(q?.ok!==true||q.state!=='quoted'||q.currency!=='federal-coins'||
    !['routeKey','worldEpoch','operatorId','serviceId'].every(k=>q[k]===s[k])||
    ![q.fareVersion,q.approvalId,q.receivableRef].every(id)||!nat(q.amount)||!q.amount||
    !nat(q.validFromWorldMs)||!nat(q.validUntilWorldMs)||q.validFromWorldMs>point.worldMs||
    point.worldMs>=q.validUntilWorldMs||q.validUntilWorldMs>s.departWorldMs)
   return unavailable('missing-approved-quote');
  if(!matches(w,s)||!nat(w.extraWaitMs)||!nat(w.missedRuns)||!nat(w.unresolvedSinceWorldMs)||
     w.unresolvedSinceWorldMs>s.decisionWorldMs||!id(w.incidentId)||
     !Number.isSafeInteger(w.assemblyMinimum)||w.assemblyMinimum<2)
   return unavailable('missing-conditions');
  if(!matches(c?.scope,s)||!id(c.cohortVersion)||!nat(c.asOfWorldMs)||c.asOfWorldMs>s.decisionWorldMs||
     !Array.isArray(c.rows)||c.rows.length>512)return unavailable('invalid-cohort');
  const intents=new Set(),seen=new Map(),riders=[],complaints=[],participants=[];
  let willing=0,unknown=0;
  for(const r of c.rows){
   if(!id(r?.intentKey)||!id(r.actorId)||![r.waitMs,r.expectedFare,r.expectedWaitMs,
      r.repeatLimit,r.organiseAfterMs].every(nat)||!r.repeatLimit||
      ![r.maxFare,r.maxWaitMs].every(x=>x===null||nat(x))||
      typeof r.willComplain!=='boolean'||typeof r.willOrganise!=='boolean'||
      !nat(r.waitMs+w.extraWaitMs))return unavailable('invalid-intent');
   const signature=JSON.stringify([r.intentKey,r.waitMs,r.expectedFare,r.expectedWaitMs,
    r.repeatLimit,r.organiseAfterMs,r.maxFare,r.maxWaitMs,r.willComplain,r.willOrganise]);
   if(seen.has(r.actorId)){
    if(seen.get(r.actorId)!==signature)return unavailable('conflicting-intent');
    continue;
   }
   if(intents.has(r.intentKey))return unavailable('conflicting-intent');
   intents.add(r.intentKey);
   seen.set(r.actorId,signature);
   const wait=r.waitMs+w.extraWaitMs;
   const overPrice=r.maxFare!==null&&q.amount>r.maxFare;
   const overTime=r.maxWaitMs!==null&&wait>r.maxWaitMs;
   const decision=overPrice||overTime?'leave':r.maxFare===null||r.maxWaitMs===null?'unknown':'wait';
   if(decision==='wait')willing++;
   if(decision==='unknown')unknown++;
   const reasons=[];
   if(q.amount>r.expectedFare)reasons.push('fare');
   if(wait>r.expectedWaitMs)reasons.push('delay');
   if(w.missedRuns>=r.repeatLimit)reasons.push('missed-service');
   const affected=reasons.length>0;
   const complain=affected&&r.willComplain;
   if(complain){
    // Stable per incident and person, not one filing per sampled frame.
    const key=JSON.stringify([s.worldEpoch,s.operatorId,s.routeKey,w.incidentId,r.actorId]);
    complaints.push({key,actorId:r.actorId,reasons});
    if(r.willOrganise&&w.missedRuns>=r.repeatLimit&&s.decisionWorldMs-w.unresolvedSinceWorldMs>=r.organiseAfterMs)
     participants.push(r.actorId);
   }
   riders.push({actorId:r.actorId,decision,complain,reasons});
  }
  // Presentation consumes only the existing scheduled NPC's outcome. Other
  // intents contribute to demand, never fabricated vehicles or seat receipts.
  const visualId='npc-ride-'+s.vehicleId+'-'+s.arrivalPhase;
  const rider=riders.find(r=>r.actorId===visualId);
  return {ok:true,serviceId:s.serviceId,cohortVersion:c.cohortVersion,fareVersion:q.fareVersion,
   interested:seen.size,willing,unknown,leaving:seen.size-willing-unknown,riders,complaints,
   gathering:participants.length>=w.assemblyMinimum?{incidentId:w.incidentId,participants}:null,
   visual:rider?{id:visualId,stop:s.to,decision:rider.decision,complain:rider.complain,reasons:rider.reasons}:null};
 }catch{return unavailable('snapshot-unavailable')}
}
