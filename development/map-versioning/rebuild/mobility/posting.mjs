// One authenticated journey compare-and-swap followed by a single D1
// batch. The retained society_guard/society_post pair is the only code
// debiting or crediting a bank account. Every branch includes an operation
// with a unique server nonce; any stale owner, seat, role or card aborts
// the entire batch, including the preceding journey write.
import {ensure,firmFor,whole} from './economy.mjs';

const ops='world63_transit_operations_v1',runs='world63_transit_runs_v1';
const cards='world63_transit_cards_v1',tickets='world63_transit_tickets_v1';
const jobs='world63_transit_jobs_v1',crews='world63_transit_crews_v1';
const trip='world63_map_journeys_v1';
export const publicFirm=`f.kind='firms' AND CAST(f.entity_id AS INTEGER)=json_extract(f.body,'$.city')*12+8
 AND f.entity_id=CAST(CAST(f.entity_id AS INTEGER) AS TEXT)
 AND json_extract(f.body,'$.sector')=8 AND json_extract(f.body,'$.owner') IS NULL
 AND COALESCE(json_extract(f.body,'$.privateOwner'),0)=0
 AND json_type(f.body,'$.cash')='integer'`;
const active=`json_extract(f.body,'$.open')=1 AND COALESCE(json_extract(f.body,'$.sealed'),0)=0`;
const cost=(name)=>`(SELECT ${name} FROM ${ops} WHERE event=?1)`;
const dock=`NOT EXISTS(SELECT 1 FROM ${runs} WHERE epoch=?4 AND run=?21)`;
const post=`INSERT INTO ${ops}(event,scope,seq,epoch,month,world_ms,motion_ms,action,mode,firm,
 service,run,dispatch_id,dispatch_service,revenue,dispatch,maintenance,wages,reserve,verified)
 VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?21,?22,?13,
 CASE WHEN ${dock} THEN ?14 ELSE 0 END,
 CASE WHEN ${dock} THEN ?15 ELSE 0 END,?16,?17,
 CASE WHEN EXISTS(SELECT 1 FROM ${trip} WHERE scope=?18 AND seq=?3
   AND json_extract(state_json,'$.posting')=?1)
 AND EXISTS(SELECT 1 FROM society_entities f CROSS JOIN society_world w
   WHERE ${publicFirm} AND f.entity_id=CAST(CAST(?10 AS INTEGER) AS TEXT) AND w.singleton=1 AND f.revision<=w.version
   AND (?8 IN ('wage','leave','miss','claim','pending','accrued') OR (${active}))
   AND json_extract(f.body,'$.cash')+?13-?16-?17-
    CASE WHEN ${dock} THEN ?14+?15 ELSE 0 END BETWEEN 0 AND 9007199254740991
   AND (?8<>'hire' OR (json_extract(f.body,'$.hiring')=1 AND json_extract(f.body,'$.cash')>=?23))
 AND (?9<>'tram' OR COALESCE(json_extract(w.body,'$.districts['||CAST(?19 AS INTEGER)||'].delayUntil'),0)<=?6))
 AND (?20<0 OR ?20=COALESCE((SELECT revision FROM ${cards} WHERE scope=?2),0))
 THEN 1 ELSE 0 END)`;
const enterRun=`INSERT INTO ${runs}(epoch,run,service,mode,vehicle,firm,dispatched,metres,capacity,seated,cost)
 SELECT epoch,dispatch_id,dispatch_service,mode,?2,firm,event,?3,?4,?5,dispatch+maintenance FROM ${ops} WHERE event=?1
 ON CONFLICT(epoch,run) DO NOTHING`;
// Occupancy follows the vehicle across a duty boundary. Half-open
// intervals make a seat available at precisely the previous alighting.
// Select the lowest free position and check any air/metro assignment
// again in the same transaction that posts the fare.
const issue=`INSERT INTO ${tickets}(ticket,epoch,run,scope,movement,vehicle,seat,place,medium,origin,destination,
 depart_ms,arrive_ms,metres,price,credit,capped,paid,trial,valid)
 WITH taken(slot) AS (
  SELECT seat FROM ${tickets} WHERE epoch=?2 AND vehicle=?16 AND arrive_ms>?8 AND depart_ms<?9
 ), candidates(slot) AS (
  SELECT 1 UNION SELECT slot+1 FROM taken WHERE slot<?18
 ), allocation(slot) AS (
  SELECT COALESCE(?5,MIN(slot)) FROM candidates WHERE slot NOT IN (SELECT slot FROM taken)
 )
 SELECT ?1,?2,?3,?4,?19,?16,slot,CASE WHEN slot<=?20 THEN 'seat' ELSE 'stand' END,?21,
 ?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,
 CASE WHEN slot BETWEEN 1 AND ?18 AND slot NOT IN (SELECT slot FROM taken)
 AND NOT EXISTS(SELECT 1 FROM ${tickets} WHERE epoch=?2 AND scope=?4 AND arrive_ms>?8 AND depart_ms<?9)
 AND EXISTS(SELECT 1 FROM ${runs} r JOIN ${ops} o ON o.event=?1
  WHERE r.epoch=?2 AND r.run=?19 AND r.service=o.dispatch_service AND r.mode=o.mode AND r.vehicle=?16
   AND o.run=?3 AND o.dispatch_id=?19 AND o.scope=?4 AND r.seated=?20
   AND r.firm=o.firm AND r.metres=?17 AND r.capacity=?18 AND ?14=o.revenue)
 THEN 1 ELSE 0 END FROM allocation`;
const updateCard=`INSERT INTO ${cards}(scope,updated,revision,state) VALUES(?1,?2,1,?3)
 ON CONFLICT(scope) DO UPDATE SET revision=revision+1,updated=excluded.updated,state=excluded.state`;
const authorize=`INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms)
 SELECT ?2,event,'world63-transport-'||action,wages-revenue,
  (SELECT version+1 FROM society_world WHERE singleton=1),world_ms FROM ${ops} WHERE event=?1`;
const settle=`UPDATE society_entities SET
 body=json_set(body,'$.cash',json_extract(body,'$.cash')+${cost('revenue-dispatch-wages-maintenance-reserve')}),
 revision=(SELECT version+1 FROM society_world WHERE singleton=1)
 WHERE kind='firms' AND entity_id=CAST(${cost('firm')} AS TEXT)`;
const advance=`UPDATE society_world SET version=version+1 WHERE singleton=1`;

const hire=`INSERT INTO ${jobs}(contract,scope,firm,role,wage,hired,rate_source,carry)
 SELECT ?1,?2,?3,?4,?5,?6,?7,COALESCE((SELECT j.carry FROM ${jobs} j
 JOIN ${ops} o ON o.event=j.resigned WHERE j.scope=?2 AND j.firm=?3 AND j.role=?4
 ORDER BY o.seq DESC LIMIT 1),0)
 WHERE (SELECT count(*) FROM ${jobs} WHERE firm=?3 AND role=?4 AND resigned IS NULL)<?8`;
const leave=`UPDATE ${jobs} SET resigned=?1 WHERE contract=?2 AND scope=?3 AND resigned IS NULL
 AND NOT EXISTS(SELECT 1 FROM ${crews} WHERE contract=?2 AND result IS NULL)`;
const duty=`INSERT INTO ${crews}(epoch,run,role,duty,contract,scope,wage,held,prior_carry)
 SELECT r.epoch,r.run,j.role,?1,j.contract,j.scope,j.wage,?10,j.carry FROM ${runs} r JOIN ${jobs} j ON j.firm=r.firm
 WHERE j.contract=?2 AND j.scope=?3 AND j.role=?4 AND j.wage=?5 AND j.resigned IS NULL
 AND r.epoch=?6 AND r.run=?7 AND r.vehicle=?8 AND r.firm=?9 AND r.mode='air'
 AND NOT EXISTS(SELECT 1 FROM ${crews} WHERE scope=?3 AND result IS NULL)
 AND NOT EXISTS(SELECT 1 FROM ${tickets} t WHERE t.epoch=r.epoch AND t.run=r.run AND t.scope=j.scope)`;
const close=`UPDATE ${crews} SET result=?1,passed=?2,paid=?3,worked_ms=?11,carry=?12,earned=?13
 WHERE contract=?4 AND scope=?5 AND epoch=?6 AND run=?7 AND role=?8 AND wage=?9 AND result IS NULL
 AND held=?14 AND prior_carry=?15
 AND EXISTS(SELECT 1 FROM ${jobs} WHERE contract=?4 AND firm=?10 AND carry=?15 AND resigned IS NULL)
 AND EXISTS(SELECT 1 FROM ${ops} o JOIN ${ops} c ON c.event=?1 WHERE o.event=${crews}.duty
 AND o.reserve=?14 AND c.world_ms-o.world_ms>=?11 AND c.motion_ms>=o.motion_ms)`;
const carryForward=`UPDATE ${jobs} SET carry=(SELECT carry FROM ${crews} WHERE result=?1)
 WHERE contract=?2 AND EXISTS(SELECT 1 FROM ${crews} WHERE result=?1 AND contract=?2)`;
const claim=`UPDATE ${crews} SET paid=?1 WHERE contract=?2 AND scope=?3 AND epoch=?4 AND run=?5
 AND role=?6 AND wage=?7 AND result IS NOT NULL AND passed=1 AND paid IS NULL AND earned=?9 AND earned>0
 AND EXISTS(SELECT 1 FROM ${jobs} WHERE contract=?2 AND firm=?8)`;
const guardChange=field=>`UPDATE ${ops} SET verified=CASE WHEN EXISTS(
 SELECT 1 FROM ${['hired','resigned'].includes(field)?jobs:crews} WHERE ${field}=?1 AND scope=?2)
 THEN 1 ELSE 0 END WHERE event=?1`;

// Held funds belong to this one employer until final attendance. An
// unpaid valid claim keeps just the earned balance. Paying a claim draws
// from that balance instead of debiting the company a second time.
function amounts({action,work,job}){
 if(!['wage','accrued','miss','pending','claim','duty'].includes(action))return {wages:0,reserve:0};
 if(action==='claim'){
  ensure(whole(work?.amount)&&work.amount>0);
  return {wages:work.amount,reserve:-work.amount};
 }
 ensure(whole(work?.held)&&work.held>0&&work.held<=1000000);
 if(action==='duty')return {wages:0,reserve:work.held};
 const {held,amount,workedMs,priorCarry,carry}=work;
 ensure([amount,workedMs,priorCarry,carry].every(whole)&&amount<=held&&priorCarry<14400000&&carry<14400000);
 ensure((action==='miss')===(workedMs===0)&&amount*14400000+carry===workedMs*job.wage+priorCarry);
 ensure((amount>0)===(action==='pending'||action==='wage'));
 return {wages:action==='wage'?amount:0,reserve:(action==='pending'?amount:0)-held};
}

export async function commitCharge(db,statement,owner,entry){
 const {scope,key,seq,user,epoch}=owner;
 const {event,month,worldMs,motionMs,action,leg,job,price,seat,cardRevision}=entry;
 const {mode,service,runId,firm,originCity}=leg;
 const dispatching=action==='ride'||action==='duty';
 const {work}=entry;
 ensure(scope.length===64&&key.length===64&&whole(seq)&&seq>0&&event&&epoch&&user);
 ensure(firm===firmFor(originCity));
 ensure(action!=='ride'||price&&whole(price.amount)&&(!leg.trial||!price.amount));
 ensure(action==='ride'||mode==='air'&&job&&job.employerId===firm&&whole(job.wage)&&job.wage>0);
 ensure(!price?.next||whole(cardRevision));
 const {wages,reserve}=amounts(entry);
 const statements=[statement];
 const add=(sql,...v)=>statements.push(db.prepare(sql).bind(...v));
 add(post,event,scope,seq,epoch,month,worldMs,motionMs,action,mode,firm,service,runId,
  action==='ride'?price.amount:0,dispatching?leg.dispatch:0,dispatching?leg.maintenance:0,
  wages,reserve,key,originCity,price?.next?cardRevision:-1,
  leg.dispatchId??runId,leg.dispatchService??service,job?.wage??0);
 if(dispatching)add(enterRun,event,leg.vehicleId,leg.runM,leg.capacity,leg.seated);
 if(action==='ride'){
  add(issue,event,epoch,runId,scope,seat??null,leg.from,leg.to,leg.departMs,leg.arriveMs,leg.metres,
    price.base,price.transfer,price.cap,price.amount,Number(leg.trial),leg.vehicleId,leg.runM,leg.capacity,
    leg.dispatchId,leg.seated,entry.medium??(leg.trial?'trial':price.next?'card':'ticket'));
  if(price.next)add(updateCard,scope,event,JSON.stringify(price.next));
 }else{
  const {contractId,role,wage}=job;
  if(action==='hire'){
   ensure(whole(entry.vacancy?.capacity)&&entry.vacancy.capacity>0&&typeof entry.vacancy.source==='string'&&entry.vacancy.source.length>0);
   add(hire,contractId,scope,firm,role,wage,event,entry.vacancy.source,entry.vacancy.capacity);
   add(guardChange('hired'),event,scope);
  }
  else {
   let field;
   if(action==='leave'){field='resigned';add(leave,event,contractId,scope)}
   else if(action==='duty'){
    field='duty';add(duty,event,contractId,scope,role,wage,epoch,runId,leg.vehicleId,firm,work.held);
   }else if(action==='claim'){
    field='paid';add(claim,event,contractId,scope,epoch,runId,role,wage,firm,work.amount);
   }else{
    ensure(['pending','miss','wage','accrued'].includes(action));
    field='result';add(close,event,Number(action!=='miss'),action==='wage'?event:null,contractId,scope,epoch,runId,
      role,wage,firm,work.workedMs,work.carry,work.amount,work.held,work.priorCarry);
    add(carryForward,event,contractId);
   }
   add(guardChange(field),event,scope);
  }
 }
 add(authorize,event,user);
 add(settle,event);
 add(advance);
 const result=await db.batch(statements);
 return result?.length===statements.length&&result.every(r=>r.success===true)&&result[0]?.results?.[0]?.seq===seq;
}
