// Dev-only: this transaction can only use a new local :memory: database.
import {createHash} from 'node:crypto';
import {authorizeWorld63} from '../development/society/world63-auth-entry.mjs';
import {chooseOwnHumanContinuation} from '../development/society/world63-lineage-candidate.mjs';
import {sandbox} from '../development/society/preview.mjs';
import {readState,writeState} from '../development/society/storage.mjs';
import {readWorld63Epoch} from '../development/society/world63-visual-return.mjs';
import {shiftMs} from '../site/city2d-jobs.js';
import {makeParkedLineageFixture} from './isolated-lineage-parking-handoff.mjs';
import {planIsolatedRoleLeaseBatch,proveIsolatedRoleLeaseWriteScope} from './isolated-lineage-write-scope.mjs';

const world='isolated-lineage-home',endpoint='https://isolated-lineage.invalid/continue';
const valid=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(v);
const key=(uid,cid,g,epoch,lease)=>createHash('sha256')
 .update(JSON.stringify([uid,cid,g,epoch.request_id,epoch.world_ms,lease.unit,lease.until])).digest('hex');
const tuple=(l)=>[l?.city,l?.unit,l?.until];
const sameLease=(a,b)=>tuple(a).every((v,i)=>v===tuple(b)[i]);
const reject=(status,code)=>Response.json({code},{status});
const isTerminal=p=>p?.deceased===true||p?.lifeStatus==='deceased'||p?.incident?.stage==='dead';
// The old journey and fare remain bound to the old life. Elapsed wall/game
// time alone is not an authoritative arrival or a settled seat release.
const unresolvedJourney=p=>['railJourney','metro2Journey','flight','busRide','coastRide','tram','ride']
 .some(k=>p[k]!=null);
// Company scopes are independently owned records, not personal inheritance inventory.
const holdsEnterpriseScope=(s,uid,p)=>p.firm!=null||p.role!=null||p.work!=null||p.unit!=null||p.assignment!=null||
 Object.values(s.firms??{}).some(f=>f?.owner===uid||Array.isArray(f?.staff)&&f.staff.includes(uid))||
 Object.values(s.enterprises??{}).some(e=>e?.owner===uid)||
 Object.values(s.associations??{}).some(a=>a?.owner===uid&&a.form!=null);

// A portal payment can commit without changing the society head. Sample only
// the synthetic account's monetary version witnesses, then compare them again
// inside the receipt INSERT that already carries the society version CAS.
const accountActivity=`SELECT u.balance,b.deposit,b.frozen,
 (SELECT count(*) FROM bank_events r WHERE r.user_id=u.id) AS bank_n,
 (SELECT count(*) FROM wallet_ledger r WHERE r.user_id=u.id) AS wallet_n,
 (SELECT count(*) FROM orders r WHERE r.user_id=u.id) AS orders_n
 FROM users u JOIN bank_accounts b ON b.user_id=u.id WHERE u.id=?`;
const fields=['balance','deposit','frozen','bank_n','wallet_n','orders_n'];
function bindProvedBatch(db,steps,version,uid,actorBody,money,guard){
 const [{args:[actor,request,command,delta,nextVersion,worldMs]},...tail]=steps;
 // The NOT NULL assertion deliberately aborts the entire D1 batch. A mere
 // conditional INSERT could silently do nothing while the original tail writes.
 const receipt=db.prepare(`INSERT INTO society_receipts
  SELECT ?,CASE WHEN EXISTS(SELECT 1 FROM society_world WHERE singleton=1 AND version=?)
   AND EXISTS(SELECT 1 FROM society_entities WHERE kind='people' AND entity_id=? AND body=?)
   AND EXISTS(SELECT 1 FROM (${accountActivity}) a WHERE a.balance=? AND a.deposit=?
    AND a.frozen=? AND a.bank_n=? AND a.wallet_n=? AND a.orders_n=?)
   ${guard?'AND EXISTS('+guard.sql+')':''}
   THEN ? ELSE NULL END,?,?,?,?`).bind(actor,version,uid,actorBody,uid,...fields.map(k=>money[k]),
    ...(guard?.args??[]),request,command,delta,nextVersion,worldMs);
 return [receipt,...tail.map(x=>db.prepare(x.sql).bind(...x.args))];
}

export function createIsolatedLineageHomeFixture(initial,{parkedCar=false,joinPreview}={}){
 if(!Number.isSafeInteger(initial)||initial<0)throw TypeError('invalid fixture clock');
 const local=sandbox(':memory:'), db=local.XILE_DB;
 const parking=parkedCar===true?makeParkedLineageFixture(db):null;
 let now=initial;
 const env={...local,SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
  WORLD63_DUAL_PHASE:'cutover-v1',WORLD_CLOCK:{fetch:()=>Response.json({
   protocol:'world63-dual-phase-v1',worldMs:now,motionMs:now-initial,rate:1.5,paused:false,revision:1
  })}};
 const scope=Object.freeze({...env});
 local.db.exec(`
 CREATE TABLE fixture_lineage(
  event TEXT PRIMARY KEY, uid TEXT NOT NULL, world TEXT NOT NULL,
  epoch TEXT NOT NULL, epoch_ms INTEGER NOT NULL, terminal_ms INTEGER NOT NULL, old_cid TEXT NOT NULL,
  generation INTEGER NOT NULL, lease TEXT NOT NULL, next_cid TEXT UNIQUE NOT NULL
 );
 `);
 const select=sql=>db.prepare(sql);
 const receiptKey=event=>'isolated-lineage-home:'+event;
 async function apply(request){
  if(request.url!==endpoint||request.method!=='POST')return reject(404,'fixture-only');
  const uid=await authorizeWorld63(request,scope);
  if(typeof uid!=='string')return uid instanceof Response?uid:reject(401,'auth');
  let input;try{input=await request.json()}catch{return reject(400,'input')}
  if(!input||Object.keys(input).sort().join(',')!=='event,nextCid,world'||
     !valid(input.event)||!valid(input.nextCid)||input.world!==world)return reject(400,'input');
  const proof=await select('SELECT * FROM fixture_lineage WHERE event=? AND uid=?').bind(input.event,uid).first();
  if(proof?.uid!==uid||proof.world!==world||proof.next_cid!==input.nextCid)return reject(403,'reservation');
  const money=parking?null:await select(accountActivity).bind(uid).first();
  if(!parking&&(!money||fields.some(k=>!Number.isSafeInteger(money[k])||money[k]<0)))
   return reject(409,'account-activity-proof');
  const {state,version,previous}=await readState(db),epoch=await readWorld63Epoch(db),p=state?.people?.[uid];
  if(epoch?.request_id!==proof.epoch||epoch?.world_ms!==proof.epoch_ms||proof.terminal_ms>now)
   return reject(409,'world-epoch');
  if(!p||p.suspended||!Number.isSafeInteger(state.tick))return reject(409,'actor-scope');
  const lease=p.lease, expiry=Math.max(state.tick,Math.floor(now/shiftMs));
  if(!lease||!tuple(lease).every(v=>Number.isSafeInteger(v)&&v>=0)||lease.until<=expiry||
    !sameLease(lease,JSON.parse(proof.lease))||Object.entries(state.people).some(([other,q])=>
     other!==uid&&q?.lease?.unit===lease.unit&&(!Number.isSafeInteger(q.lease.until)||q.lease.until>expiry)))
   return reject(409,'lease');
  // No preview guard is loaded by the original isolated callers. A separate
  // explicit joint fixture can require server-built evidence in this same batch.
  const guard=joinPreview&&await joinPreview({request,uid,input,world,epoch,version,p,now});
  if(joinPreview&&(!guard||parking))return reject(409,'preview-stale');
  const data={type:'isolatedLineageHome',event:input.event,world,epoch:epoch.request_id,epochMs:epoch.world_ms,
   fromCid:proof.old_cid,toCid:input.nextCid,generation:proof.generation+1,lease:tuple(lease)};
  if(parking){
   data.vehicleInstanceId=p.caravan?.vehicleInstanceId;
   if(!data.vehicleInstanceId)return reject(409,'parking-proof');
  }
  const serialized=JSON.stringify(data);
  const existing=await select('SELECT command,delta,version FROM society_receipts WHERE actor=? AND request_id=?')
   .bind(uid,receiptKey(input.event)).first();
  if(existing){
   if(existing.command===serialized&&existing.delta===0&&existing.version<=version&&p.cid===data.toCid&&
      p.generation===data.generation&&!isTerminal(p)&&p.leasedHomeBuild?.leaseKey===key(uid,p.cid,p.generation,epoch,lease))
    return Response.json({status:'already-recorded'});
   return reject(409,'receipt-scope');
  }
  if(p.cid!==data.fromCid||p.generation!==proof.generation||!isTerminal(p)||p.suspended||
    Object.values(state.people).some(q=>q.cid===data.toCid)||
    state.npcs?.some(q=>(q?.cid??q?.id)===data.toCid))return reject(409,'actor-scope');
  if(unresolvedJourney(p))return reject(409,'journey-in-progress');
  if(holdsEnterpriseScope(state,uid,p))return reject(409,'enterprise-scope-review');
  const selected=chooseOwnHumanContinuation({
   terminal:{eventId:input.event,state:'confirmed-death',actorKind:'human',ownerId:uid,cid:p.cid,
    worldMs:proof.terminal_ms,generation:p.generation},
   authenticatedUid:uid,selection:{confirmed:true,method:'create-own',eventId:input.event,currentCid:p.cid,nextCid:data.toCid},
   avatar:{ownerId:uid,cid:data.toCid,state:'available',reservedFor:input.event}
  });
  if(selected.status!=='candidate'||selected.generation!==data.generation)return reject(409,'candidate');
  const row=p.leasedHomeBuild;
  if(!row||!Object.hasOwn(row,'diff')||!Number.isSafeInteger(row.revision)||row.revision<1||
     row.leaseKey!==key(uid,p.cid,p.generation,epoch,lease))return reject(409,'layout-proof');
  const next=structuredClone(p);
  next.cid=data.toCid;next.generation=data.generation;next.health=100;
  delete next.incident;delete next.lifeStatus;delete next.deceased;
  next.leasedHomeBuild.leaseKey=key(uid,next.cid,next.generation,epoch,lease);
  let steps;
  if(parking){
   let plan;try{plan=await parking.prepare(uid,epoch,p,next,now,version)}catch{return reject(409,'parking-proof')}
   if(!plan)return reject(409,'parking-proof');
   steps=parking.steps(plan,uid,receiptKey(input.event),serialized,version+1,now);
  }
  const before=parking?null:structuredClone(state);
  state.people[uid]=next;
  if(!parking){
   const draft=planIsolatedRoleLeaseBatch({nextState:state,previous,version,uid,event:input.event,command:serialized,now});
   const proofOfWrites=proveIsolatedRoleLeaseWriteScope({before,version,uid,event:input.event,newCid:data.toCid,epoch,now,batch:draft});
   if(!proofOfWrites.ok)return reject(409,'write-scope:'+proofOfWrites.reason);
   const actorBody=previous.get('people/'+uid);
   if(typeof actorBody!=='string')return reject(409,'write-scope:old-actor-body');
   steps=bindProvedBatch(db,proofOfWrites.steps,version,uid,actorBody,money,guard);
  }else steps.push(...writeState(db,state,version+1,previous));
  try{
   await db.batch(steps);
  }catch(err){
   if(!parking&&/NOT NULL constraint failed: society_receipts\.request_id/.test(String(err)))
    return reject(409,'race-retry');
   if(/society_conflict|UNIQUE constraint/.test(String(err)))return reject(409,'race-retry');
   return reject(503,'rollback');
  }
  return Response.json({status:'committed'},{status:201});
 }
 return {env,world,endpoint,apply,clock(v){if(!Number.isSafeInteger(v)||v<now)throw TypeError('bad clock');now=v}};
}
