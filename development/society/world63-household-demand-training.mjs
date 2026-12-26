// Independent household-funded, on-site employee study. Only the canonical
// study action grants the training mark, sets its fee and consumes supplies.
// No diploma, attendance for another person, payroll or credential is issued.
import {address} from '../../site/city2d-jobs.js';
import {localDay} from '../../site/city2d-leisure.js';
import {readState,writeState} from './storage.mjs';
import {readClock} from './worker.mjs';
import {act} from './model.mjs';
import {walkingPresenceSince} from './presence.mjs';
import {recordSocietyReceipt} from '../freedom/shark/world-events.mjs';
import {openHouseholdDemand} from './world63-household-demand-owner.mjs';
import {requireHousehold as check} from './world63-household-demand-family.mjs';
import {householdDemandScope,key,natural,planHouseholdBaskets} from './world63-household-demand-plan.mjs';

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const success=q=>({scope:householdDemandScope,formal:false,ok:true,...q});
const error=code=>({scope:householdDemandScope,formal:false,ok:false,code});
const readCommand=s=>{try{return JSON.parse(s)}catch{return null}};
function request(q){
 check(q&&Object.keys(q).length===6&&['operation','requestId','expectedVersion','expectedWorldMs',
  'expectedHouseholdRevision','expectedLifecycleRevision'].every(k=>Object.hasOwn(q,k))&&q.operation==='study'&&typeof q.requestId==='string'&&
  /^[A-Za-z0-9_-]{16,96}$/.test(q.requestId)&&natural(q.expectedVersion,1)&&natural(q.expectedWorldMs)&&
  natural(q.expectedHouseholdRevision,1)&&natural(q.expectedLifecycleRevision),'invalid-study-request');
 return {operation:q.operation,requestId:q.requestId,expectedVersion:q.expectedVersion,expectedWorldMs:q.expectedWorldMs,
  expectedHouseholdRevision:q.expectedHouseholdRevision,expectedLifecycleRevision:q.expectedLifecycleRevision};
}
function confirmShift(state,actor,person,trip,row){
 const cmd=readCommand(row?.command),e=state.worldEventRelay?.events?.find(x=>x.source===JSON.stringify([actor,row?.request_id]));
 return cmd?.type==='pay'&&cmd.request===row.request_id&&row.version>trip.arrivedVersion&&row.world_ms>=trip.arrivedAt&&
  localDay(row.world_ms)===localDay(state.now)&&row.world_ms<=state.now&&e?.kind==='work.paid'&&e.actor===actor&&
  e.confidence==='confirmed'&&e.visibility==='participant'&&e.worldMs===row.world_ms&&e.data?.firm===person.firm&&
  e.data.role===person.role&&e.data.amountMinor===row.delta&&!e.data.settlement;
}
// The owner must select only this participant's positive pay receipt.
// Other consenting members' weekly wages cannot close this person's shift.
export {confirmShift as confirmHouseholdShift};

export function openHouseholdTraining(context,authority){
 openHouseholdDemand(context,authority);
 const {actor,env}=context,db=env.XILE_DB;
 const first=(sql,...params)=>db.prepare(sql).bind(...params).first();
 async function read(){
  let proof;
  const owner=openHouseholdDemand({...context,readProof:async input=>{
   proof=structuredClone(await context.readProof(input));return proof;
  }},authority);
  const view=await owner.view();check(view.ok,view.code??'household-unavailable');
  const h=proof.household,member=h.members.find(m=>m.actor===actor),grant=proof.training,token=member.consent;
  const firm=h.city*12+5,site=address(h.city,5);
  check(token.allowOwnTraining===true&&natural(token.maxDailyEducation)&&grant?.source==='approved-synthetic-staff-study'&&
   key(grant.id)&&grant.epoch===proof.epoch&&grant.approved===true&&grant.actor===actor&&grant.cid===member.cid&&
   grant.generation===member.generation&&grant.roster===token.roster&&grant.city===h.city&&grant.districtId===h.districtId&&
   grant.firm===firm&&grant.door===site.id&&grant.currency===view.currency&&natural(grant.price,1)&&
   natural(grant.from)&&natural(grant.until,grant.from+1)&&grant.from<=view.worldMs&&grant.until>view.worldMs,
   'training-not-approved');
  const {state:s,version,previous}=await readState(db),clock=await readClock(env);
  check(view.version===version&&s.now===view.worldMs&&s.now===clock.worldMs&&s.now>=grant.from&&s.now<grant.until&&
   !clock.paused&&env.XILE_DB===db,'stale-campus');
  const p=s.people[actor],unit=s.firms[firm],j=view.journey,t=s.householdTrips?.[actor];
  const account=await first('SELECT deposit,frozen FROM bank_accounts WHERE user_id=?',actor);
  check(p?.cid===member.cid&&p.generation===member.generation&&account&&natural(account.deposit)&&
   unit?.sector===5&&unit.city===h.city&&natural(unit.stock)&&natural(unit.cash),'unverified-training-source');
  const fee=s.districts[h.city].schoolUntil>s.tick?12:24;
  const paid=await first(`SELECT command,request_id,delta,world_ms,version FROM society_receipts
   WHERE actor=? AND delta>0 AND CASE WHEN json_valid(command) THEN json_extract(command,'$.type')='pay' ELSE 0 END
   ORDER BY version DESC LIMIT 1`,actor);
  const already=p.training?.[firm]===1||p.studied===s.tick;
  const presence=await first('SELECT room,x,y,vehicle,seen FROM society_presence WHERE actor=?',actor);
  // Preserve an approved meal and any renewal provision before considering
  // the discretionary course. Never add an already settled wage to deposit.
  const reserve=token.protect+view.housing.renewalReserve+view.food.priceTotal;
  check(natural(reserve),'invalid-training-budget');
  const qualified=p.firm===firm&&p.role===0&&p.certificates?.[firm+'-0']===true&&!p.work&&!p.assignment&&
   !p.incident&&!p.suspended&&p.xp?.[firm]>0&&t&&confirmShift(s,actor,p,t,paid);
  const essentials=view.food.needed===view.food.allocated&&!view.medical.needed;
  const wallet={currency:view.currency,available:account.deposit,protected:reserve,
   paidIncome:qualified?paid.delta:0,limit:account.frozen||!essentials?0:token.maxDailyEducation};
  const education=planHouseholdBaskets({claims:[{key:'learner',count:1,wallet,needs:{education:Number(!already)}}],
   offers:qualified&&grant.price===fee?[{key:site.id,category:'education',stock:unit.stock,price:fee,
     currency:view.currency,open:!!unit.open&&!unit.sealed}]:[]}).totals.education;
  const status=already?'completed':
   !qualified?'settled-campus-shift-required':
   j?.phase!=='at-work'||j.reason!=='work'||j.crossedDoors!==2||j.room!==site.id+':1'||j.x!==420||j.y!==250||
    t.destination!==site.id||t.localId!==member.localId||presence?.room!==j.room||presence.x!==j.x||
    presence.y!==j.y||presence.vehicle!==0||!(presence.seen>walkingPresenceSince())?'not-at-campus':
   !unit.open||unit.sealed?'campus-closed':!unit.stock?'missing-training-supplies':
   grant.price!==fee?'training-price-changed':education.allocated!==1?'protect-essential-needs':'ready';
  const result=success({status,version,worldMs:view.worldMs,householdRevision:h.revision,
   lifecycleRevision:view.lifecycleRevision,currency:view.currency,fee,supplies:unit.stock,education,trained:already});
  return {result,s,version,previous,clock,proof,member,grant,p,unit,firm,j,account};
 }
 async function confirm(ctx){
  const proof=await context.readProof({version:ctx.version,worldMs:ctx.clock.worldMs}),clock=await readClock(env);
  openHouseholdDemand(context,authority);
  check(env.XILE_DB===db&&same(proof,ctx.proof)&&same(clock,ctx.clock),'training-authority-changed');
 }
 async function view(){
  try{
   const ctx=await read();await confirm(ctx);
   check((await db.prepare('SELECT version FROM society_world').first())?.version===ctx.version,'stale-campus');
   return ctx.result;
  }catch(e){return error(e.householdCode??'training-unavailable')}
 }
 async function replay(ctx,r){
  const row=await first('SELECT command,delta,version FROM society_receipts WHERE actor=? AND request_id=?',actor,r.requestId);
  if(!row)return null;
  const command=readCommand(row.command),v=command?.householdStudy;
  check(command?.type==='study'&&command.firm===ctx.firm&&command.request===r.requestId&&row.version===r.expectedVersion+1&&
    v?.epoch===ctx.proof.epoch&&v.householdId===ctx.proof.household.id&&v.cid===ctx.member.cid&&
    v.generation===ctx.member.generation&&v.approval===ctx.grant.id&&same(v.intent,r)&&row.delta===-v.price,
    'training-request-conflict');
  return success({version:row.version,fee:-row.delta,replayed:true});
 }
 async function apply(input){
  try{
   const r=request(input),ctx=await read();
   const prior=await replay(ctx,r);if(prior){await confirm(ctx);return prior}
   const {version,s,result,member,grant,proof,firm,p,unit,j,previous,account}=ctx;
   check(version===r.expectedVersion&&s.now===r.expectedWorldMs&&result.householdRevision===r.expectedHouseholdRevision&&
    result.lifecycleRevision===r.expectedLifecycleRevision,'stale-campus');
   check(result.status==='ready',result.status==='completed'?'already-trained':result.status);
   const {cash,stock}=unit,command={type:'study',firm,request:r.requestId,householdStudy:{
    epoch:proof.epoch,householdId:proof.household.id,cid:member.cid,generation:member.generation,
    approval:grant.id,price:result.fee,intent:r}};
   const delta=act(s,actor,command,null,{room:j.room,x:j.x,y:j.y});
   check(delta===-result.fee&&unit.stock===stock-1&&unit.cash===cash-delta&&natural(unit.cash)&&
    p.studied===s.tick&&p.training?.[firm]===1,'training-not-reconciled');
   recordSocietyReceipt(s,{actor,command,delta,worldMs:s.now});
   await confirm(ctx);
   // Same-world version and ledger posting are guarded by society_guard
   // and society_post. Check independent bank, position and material changes
   // within that batch, including the seat after any device reconnect.
   const insert=db.prepare(`INSERT INTO society_receipts VALUES(?,?,?,?,CASE WHEN
     EXISTS(SELECT 1 FROM society_receipts WHERE actor='' AND version=1 AND request_id=?
      AND command='synthetic-household-fixture' AND delta=0)
     AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE name='household_trial_meta')
     AND (SELECT count(*) FROM sqlite_master WHERE type='trigger' AND name IN('society_guard','society_post'))=2
     AND NOT EXISTS(SELECT 1 FROM users WHERE id!=username OR password_hash!='' OR password_salt!='' OR created_at!='')
     AND EXISTS(SELECT 1 FROM bank_accounts WHERE user_id=? AND frozen=0 AND deposit=?)
     AND EXISTS(SELECT 1 FROM society_presence WHERE actor=? AND room=? AND x=? AND y=? AND vehicle=0 AND seen>?)
     AND EXISTS(SELECT 1 FROM society_entities WHERE kind='people' AND entity_id=? AND body=?)
     AND EXISTS(SELECT 1 FROM society_entities WHERE kind='firms' AND entity_id=? AND body=?)
     THEN ? ELSE NULL END,?)`).bind(actor,r.requestId,JSON.stringify(command),delta,proof.epoch,
      actor,account.deposit,actor,j.room,j.x,j.y,walkingPresenceSince(),actor,previous.get('people/'+actor),
      String(firm),previous.get('firms/'+firm),version+1,s.now);
   try{await db.batch([insert,...writeState(db,s,version+1,previous)])}
   catch{return await replay(ctx,r)??error('atomic-training-conflict')}
   return success({version:version+1,replayed:false,fee:-delta});
  }catch(e){return error(e.householdCode??'training-unavailable')}
 }
 return Object.freeze({view,apply});
}
