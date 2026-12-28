// Isolated candidate only. A trusted surface/permission owner is required.
// No second motion head. SQL atomically publishes the scoped step and, when
// outdoors, the original receipt. The original guard still applies to it.
import {readClock} from './worker.mjs';
import {bakeryCommuteBytes} from './world63-npc-bakery-commute-owner.mjs';
export const returnLedgerAuthority=Symbol('isolated authorized return journey');
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),
 b=>b.toString(16).padStart(2,'0')).join('');
const canonical=x=>new TextDecoder().decode(bakeryCommuteBytes(x));
const key=x=>typeof x==='string'&&x.length>0&&x.length<=512;
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const nat=x=>Number.isSafeInteger(x)&&x>=0;
const xy=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const same=(a,b)=>xy(a)&&xy(b)&&a[0]===b[0]&&a[1]===b[1];
const equal=(a,b)=>canonical(a)===canonical(b);
const requireOk=x=>{if(!x)throw Error('unverified return')};

// Re-read the paid employee, latest residence event and final indoor landing.
// Both the read API and the write trigger use this same live projection.
const eligible=`CREATE VIEW npc_return_eligible AS
 SELECT r.*,m.revision member_revision,e.proof_id residence_proof,
  json_extract(m.current_json,'$.homeId') home_id,l.step landing_step,l.x lx,l.y ly,
  l.world_ms landing_ms,l.world_version landing_version,t.approval_digest,t.topology_hash,
  json_extract(t.policy_json,'$.subjectHash') subject_hash,b.street_request,b.street_seq,
  w.version current_version,json_extract(w.body,'$.now') current_ms
 FROM world63_npc_wage_reservations r
 JOIN world63_npc_bakery_commute_trips t USING(reservation_id)
 JOIN world63_npc_bakery_walks b USING(reservation_id)
 JOIN world63_npc_work_completion c USING(reservation_id)
 JOIN world63_npc_bakery_attendance_receipts a ON a.trip_id=t.trip_id AND a.duty='off-duty'
  AND a.proof_id=c.clock_out_proof AND a.walk_id=b.walk_id AND a.world_ms>=r.shift_end
 JOIN world63_npc_bakery_attendance_receipts i ON i.trip_id=t.trip_id AND i.duty='on-duty'
  AND i.proof_id=c.clock_in_proof AND i.walk_id=b.walk_id AND i.world_ms<=r.shift_start
 JOIN society_npc_economic_authorizations p ON p.principal_key=r.principal_key AND p.proof_id=c.completion_id
  AND p.kind='npc-wage' AND p.firm_key=r.firm_key AND p.delta=r.amount
 JOIN society_receipts paid ON paid.actor=r.principal_key AND paid.request_id=p.request_id
  AND paid.delta=p.delta AND paid.command=p.kind
 JOIN npc_after_work_steps l ON l.reservation_id=r.reservation_id AND l.principal_key=r.principal_key
  AND l.phase='landing' AND l.world_ms>=paid.world_ms
  AND l.step=(SELECT max(step) FROM npc_after_work_steps WHERE reservation_id=r.reservation_id)
 JOIN society_pop_members m ON m.epoch_id=r.epoch_id AND m.epoch_at=r.epoch_at AND m.ordinal=r.ordinal
  AND m.cid=r.cid AND m.generation=r.generation AND m.source_kind='generated-npc'
  AND m.revision=c.member_revision AND json_extract(m.current_json,'$.lifeState')='active'
  AND json_extract(m.current_json,'$.attendance.duty')='off-duty'
  AND json_extract(m.current_json,'$.attendance.proofReceipt')=a.proof_id
  AND json_extract(m.current_json,'$.occupation.assignmentId')=r.assignment_id
 JOIN society_pop_events e ON e.epoch_id=m.epoch_id AND e.epoch_at=m.epoch_at AND e.ordinal=m.ordinal
  AND e.cid=m.cid AND e.generation=m.generation AND e.event_type='residence'
  AND e.revision=(SELECT max(revision) FROM society_pop_events WHERE epoch_id=m.epoch_id
   AND epoch_at=m.epoch_at AND ordinal=m.ordinal AND event_type='residence' AND revision<=m.revision)
  AND json_extract(e.next_state_json,'$.homeId')=json_extract(m.current_json,'$.homeId')
  AND json_extract(e.next_state_json,'$.district')=json_extract(m.current_json,'$.district')
 JOIN society_world w ON w.singleton=1 AND json_extract(w.body,'$.format')=2
  AND w.version>=l.world_version AND json_extract(w.body,'$.now')>=l.world_ms
 WHERE NOT EXISTS(SELECT 1 FROM world63_npc_wage_reservation_releases WHERE reservation_id=r.reservation_id)
  AND EXISTS(SELECT 1 FROM (SELECT request_id,world_ms FROM society_receipts WHERE actor=''
   AND command='initial-national-world' AND delta=0 ORDER BY version DESC LIMIT 1)
   WHERE request_id=r.epoch_id AND world_ms=r.epoch_at)`;

const tables=[
 eligible,
 `CREATE TABLE npc_return_approvals(
  receipt TEXT PRIMARY KEY,reservation TEXT NOT NULL,step INTEGER NOT NULL,body TEXT NOT NULL CHECK(json_valid(body)),
  destination TEXT NOT NULL CHECK(json_valid(destination)),version INTEGER NOT NULL,
  previous TEXT NOT NULL,seq INTEGER NOT NULL,payload TEXT NOT NULL,
  UNIQUE(reservation,step)) STRICT`,
 `CREATE TABLE npc_return_steps(
  receipt TEXT PRIMARY KEY REFERENCES npc_return_approvals(receipt),reservation TEXT NOT NULL,
  step INTEGER NOT NULL CHECK(step BETWEEN 1 AND 4096),body TEXT NOT NULL CHECK(json_valid(body)),
  destination TEXT NOT NULL CHECK(json_valid(destination)),version INTEGER NOT NULL,
  previous TEXT NOT NULL,seq INTEGER NOT NULL,payload TEXT NOT NULL,
  phase TEXT GENERATED ALWAYS AS (json_extract(body,'$.phase')) STORED NOT NULL,
  ms INTEGER GENERATED ALWAYS AS (json_extract(body,'$.worldMs')) STORED NOT NULL,
  real INTEGER GENERATED ALWAYS AS (json_extract(body,'$.realMs')) STORED NOT NULL,
  x REAL GENERATED ALWAYS AS (json_extract(body,'$.position[0]')) STORED NOT NULL,
  y REAL GENERATED ALWAYS AS (json_extract(body,'$.position[1]')) STORED NOT NULL,
  floor_no INTEGER GENERATED ALWAYS AS (json_extract(body,'$.floor')) STORED NOT NULL,
  UNIQUE(reservation,step)) STRICT`,
 ...['npc_return_approvals','npc_return_steps'].flatMap(table=>['INSERT','UPDATE','DELETE'].map(op=>
  `CREATE TRIGGER ${table}_immutable_${op} BEFORE ${op} ON ${table}
   ${op==='INSERT'?'WHEN EXISTS(SELECT 1 FROM '+table+' WHERE receipt=NEW.receipt OR (reservation=NEW.reservation AND step=NEW.step))':''}
   BEGIN SELECT RAISE(ABORT,'immutable return'); END`))
];
const validate=`CREATE TRIGGER npc_return_guard BEFORE INSERT ON npc_return_steps BEGIN
 SELECT RAISE(ABORT,'unauthorized return') WHERE NOT EXISTS(
 SELECT 1 FROM npc_return_eligible r
 JOIN npc_return_approvals a ON a.receipt=NEW.receipt AND a.reservation=r.reservation_id
  AND a.step=NEW.step AND a.body=NEW.body AND a.destination=NEW.destination AND a.version=NEW.version
  AND a.previous=NEW.previous AND a.seq=NEW.seq AND a.payload=NEW.payload
 JOIN world63_formal_motion_heads h ON h.epoch_id=r.epoch_id AND h.epoch_at=r.epoch_at
  AND h.subject_kind='generated-npc' AND h.subject_key=CAST(r.ordinal AS TEXT) AND h.cid=r.cid
  AND h.generation=r.generation AND h.topology_hash=r.topology_hash AND h.seq=NEW.seq AND h.last_request=NEW.previous
 LEFT JOIN npc_return_steps p ON p.reservation=r.reservation_id AND p.step=NEW.step-1
 WHERE r.reservation_id=NEW.reservation AND NEW.version=r.current_version AND NEW.ms=r.current_ms
  AND NEW.receipt=json_extract(NEW.body,'$.receiptId') AND r.topology_hash=json_extract(NEW.body,'$.topologyHash')
  AND r.residence_proof=json_extract(NEW.destination,'$.proofId') AND r.home_id=json_extract(NEW.destination,'$.homeId')
  AND r.member_revision=json_extract(NEW.destination,'$.memberRevision')
  AND r.principal_key=json_extract(NEW.destination,'$.principalKey')
  AND NEW.ms>coalesce(p.ms,r.landing_ms) AND NEW.real>coalesce(p.real,h.real_ms)
  AND json_extract(NEW.body,'$.from[0]')=coalesce(p.x,r.lx) AND json_extract(NEW.body,'$.from[1]')=coalesce(p.y,r.ly)
  AND ((NEW.step=1 AND NEW.phase='street' AND h.last_request=r.street_request AND h.seq=r.street_seq
    AND NEW.x=h.x AND NEW.y=h.y)
   OR (p.destination=NEW.destination AND (
    (p.phase='street' AND NEW.phase IN ('street','door') AND h.last_request=p.receipt AND h.x=p.x AND h.y=p.y
     AND ((NEW.phase='street' AND h.x=NEW.x AND h.y=NEW.y) OR
      (NEW.real-h.real_ms BETWEEN 100 AND 2000 AND (NEW.x=h.x OR NEW.y=h.y)
       AND abs(NEW.x-h.x)+abs(NEW.y-h.y) BETWEEN 1 AND 32)))
    OR (p.phase='door' AND h.last_request=p.receipt AND NEW.phase IN ('lobby','inside') AND NEW.floor_no=1)
    OR (p.phase IN ('lobby','floor') AND NEW.phase='floor' AND NEW.floor_no BETWEEN p.floor_no AND p.floor_no+1)
    OR (p.phase IN ('lobby','floor') AND p.floor_no=1 AND p.x=630 AND p.y=450
     AND json_extract(NEW.destination,'$.access')='elevator'
     AND NEW.phase='floor' AND NEW.floor_no=json_extract(NEW.destination,'$.floor')
     AND NEW.x=420 AND NEW.y=490)
    OR (p.phase='floor' AND NEW.phase='inside' AND NEW.floor_no=p.floor_no))))
  AND ((NEW.phase IN ('street','door') AND NEW.floor_no=0 AND json_extract(NEW.body,'$.room')='street')
    OR (NEW.phase IN ('lobby','floor','inside') AND NEW.floor_no BETWEEN 1 AND json_extract(NEW.destination,'$.floor')
     AND h.x=json_extract(NEW.destination,'$.door[0]') AND h.y=json_extract(NEW.destination,'$.door[1]')))
  AND (NEW.phase<>'door' OR (NEW.x=json_extract(NEW.destination,'$.door[0]') AND NEW.y=json_extract(NEW.destination,'$.door[1]')))
  AND (NEW.phase<>'inside' OR (NEW.floor_no=json_extract(NEW.destination,'$.floor')
   AND NEW.x=json_extract(NEW.destination,'$.inside[0]') AND NEW.y=json_extract(NEW.destination,'$.inside[1]')))
 ); END`;

// Only a non-initial motion carrying this exact immutable authorization may
// pass the generated-NPC branch. No player, range or epoch guard is changed.
const permit=`EXISTS(SELECT 1 FROM npc_return_steps s JOIN world63_npc_wage_reservations r
 ON r.reservation_id=s.reservation WHERE s.receipt=NEW.request_id AND s.seq=NEW.expected_seq
 AND s.payload=NEW.payload_hash AND s.version=NEW.world_version AND s.ms=NEW.world_ms AND s.real=NEW.real_ms
 AND NEW.subject_kind='generated-npc' AND NEW.expected_seq>=0 AND NEW.epoch_id=r.epoch_id AND NEW.epoch_at=r.epoch_at
 AND NEW.subject_key=CAST(r.ordinal AS TEXT) AND NEW.cid=r.cid AND NEW.generation=r.generation
 AND NEW.topology_hash=json_extract(s.body,'$.topologyHash')
 AND ((s.phase IN ('street','door') AND NEW.x=s.x AND NEW.y=s.y)
 OR ((s.phase='lobby' OR (s.phase='inside' AND s.floor_no=1)) AND NEW.kind='hold')))`;
const publish=`CREATE TRIGGER npc_return_publish AFTER INSERT ON npc_return_steps
 WHEN NEW.phase IN ('street','door','lobby') OR (NEW.phase='inside' AND NEW.floor_no=1)
 BEGIN INSERT INTO world63_formal_motion_receipts
 SELECT h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.cid,h.generation,NEW.receipt,NEW.seq,
 CASE WHEN NEW.phase IN ('lobby','inside') OR (NEW.x=h.x AND NEW.y=h.y) THEN 'hold' ELSE 'walk' END,
 NEW.version,NEW.ms,NEW.real,h.topology_hash,h.x,h.y,
 CASE WHEN NEW.phase IN ('lobby','inside') THEN h.x ELSE NEW.x END,
 CASE WHEN NEW.phase IN ('lobby','inside') THEN h.y ELSE NEW.y END,
 CASE WHEN NEW.phase IN ('lobby','inside') OR (NEW.x=h.x AND NEW.y=h.y) THEN 'direction:hold'
 WHEN NEW.x>h.x THEN 'direction:east' WHEN NEW.x<h.x THEN 'direction:west'
 WHEN NEW.y>h.y THEN 'direction:south' ELSE 'direction:north' END,NEW.payload
 FROM world63_npc_wage_reservations r JOIN world63_formal_motion_heads h
 ON h.epoch_id=r.epoch_id AND h.epoch_at=r.epoch_at AND h.subject_kind='generated-npc'
 AND h.subject_key=CAST(r.ordinal AS TEXT) WHERE r.reservation_id=NEW.reservation;
 SELECT RAISE(ABORT,'return motion missing') WHERE NOT EXISTS(
 SELECT 1 FROM world63_formal_motion_heads WHERE last_request=NEW.receipt AND seq=NEW.seq+1);
 END`;
export async function returnLedgerDDL(existing){
 const anchor="OR (NEW.subject_kind<>'player' AND NOT EXISTS(SELECT 1 FROM world63_npc_bakery_commute_intents";
 if(await digest(existing)!=='6fe394e8805db01167fabfeb578a04d2b9eb5fae9a4646585300be047fe3c55b'||
    existing.split(anchor).length!==2)throw Error('exact bakery guard required');
 const amended=existing.replace(anchor,()=>anchor.replace('AND NOT EXISTS','AND NOT '+permit+' AND NOT EXISTS'));
 return [...tables,validate,publish,'DROP TRIGGER world63_formal_motion_guard',amended];
}

const history=`SELECT s.step,s.body,s.destination,s.previous,s.seq,s.version,s.payload,
 z.kind,z.expected_seq,z.payload_hash,z.world_version,z.world_ms,z.real_ms,z.x0,z.y0,z.x,z.y
 FROM npc_return_steps s JOIN world63_npc_wage_reservations r ON r.reservation_id=s.reservation
 LEFT JOIN world63_formal_motion_receipts z ON z.epoch_id=r.epoch_id AND z.epoch_at=r.epoch_at
 AND z.subject_kind='generated-npc' AND z.subject_key=CAST(r.ordinal AS TEXT)
 AND z.cid=r.cid AND z.generation=r.generation AND z.request_id=s.receipt
 WHERE s.reservation=? ORDER BY s.step`;
const headSQL=`SELECT * FROM world63_formal_motion_heads WHERE epoch_id=? AND epoch_at=?
 AND subject_kind='generated-npc' AND subject_key=? AND cid=? AND generation=?`;
const moves=s=>['street','door','lobby'].includes(s.phase)||(s.phase==='inside'&&s.floor===1);
const outside=s=>s.phase==='street'||s.phase==='door';
const destination=r=>({principalKey:r.principalKey,memberRevision:r.memberRevision,proofId:r.proofId,
 homeId:r.homeId,doorId:r.doorId,door:r.door,inside:r.inside,floor:r.floor,access:r.access??'stairs'});
function validStep(s){
 return s&&xy(s.from)&&xy(s.position)&&nat(s.realMs)&&nat(s.worldMs)&&key(s.receiptId)&&key(s.surfaceReceipt)&&
  key(s.grantId)&&hash(s.grantDigest)&&hash(s.topologyHash)&&key(s.room)&&nat(s.floor)&&
  (outside(s)?s.floor===0&&s.room==='street'&&s.position.every(Number.isSafeInteger):s.floor>0&&s.room!=='street');
}
async function motionPayload(h,s){
 const [x,y]=outside(s)?s.position:[h.x,h.y];
 const direction=x>h.x?'east':x<h.x?'west':y>h.y?'south':y<h.y?'north':'hold';
 return digest(JSON.stringify([h.epoch_id,h.epoch_at,h.subject_kind,h.subject_key,h.cid,h.generation,
  s.receiptId,h.seq,direction==='hold'?'hold':'walk','direction:'+direction,[h.x,h.y],[x,y],h.topology_hash]));
}
export function createReturnLedger({env,isolated,verifyStep=env?.verifyReturnStep}={},authority){
 const db=env?.XILE_DB;
 const bound=()=>authority===returnLedgerAuthority&&isolated===true&&env?.SOCIETY==='sandbox'&&
  env.WORLD63_DUAL_PHASE==='isolated-v1'&&db&&env.XILE_DB===db&&typeof verifyStep==='function';
 const stmt=(sql,...args)=>db.prepare(sql).bind(...args);
 async function snapshot(q){
  requireOk(bound());
  const r=q.residence,l=q.landing;
  requireOk(r?.verified===true&&r.principalKey===q.principalKey&&r.memberRevision===q.memberRevision&&
   r.homeId===q.homeId&&key(r.proofId)&&key(r.homeId)&&key(r.doorId)&&xy(r.door)&&xy(r.inside)&&
   r.door.every(Number.isSafeInteger)&&['stairs','elevator'].includes(r.access??'stairs')&&nat(r.floor)&&r.floor>0&&l?.phase==='landing'&&
   l.reservation_id===q.reservationId&&l.principal_key===q.principalKey);
  const clock=await readClock(env);
  requireOk(!clock.paused&&nat(q.worldMs)&&clock.worldMs>=q.worldMs&&clock.worldMs-q.worldMs<=300000);
  const [eligibleResult,headResult,log]=await db.batch([
   stmt('SELECT * FROM npc_return_eligible WHERE reservation_id=?',q.reservationId),
   stmt(headSQL,q.epochId,q.epochAt,String(q.ordinal),q.cid,q.generation),stmt(history,q.reservationId)]);
  const row=eligibleResult.results[0],head=headResult.results[0],steps=[];
  const expected={principal_key:q.principalKey,member_revision:q.memberRevision,home_id:q.homeId,
   epoch_id:q.epochId,epoch_at:q.epochAt,ordinal:q.ordinal,cid:q.cid,generation:q.generation,
   site_id:q.siteId,choice_id:q.choiceId,firm_key:q.firmKey,assignment_id:q.assignmentId,
   owner_approval_id:q.budgetApprovalId,approval_digest:q.approvalDigest,subject_hash:q.subjectHash,
   current_version:q.worldVersion,current_ms:q.worldMs,residence_proof:r.proofId,
   landing_step:l.step,landing_ms:l.world_ms,landing_version:l.world_version,lx:l.x,ly:l.y};
  requireOk(row&&head&&Object.entries(expected).every(([k,v])=>row[k]===v)&&
   head.topology_hash===row.topology_hash&&head.world_version<=q.worldVersion&&head.world_ms<=q.worldMs);
  let seq=row.street_seq,last=row.street_request,point;
  for(const item of log.results){
   const s=JSON.parse(item.body);
   requireOk(item.step===steps.length+1&&item.destination===canonical(destination(r))&&item.previous===last&&
    item.seq===seq&&validStep(s)&&s.topologyHash===head.topology_hash);
   if(moves(s)){
    requireOk(item.payload_hash===item.payload&&item.expected_seq===seq&&item.world_version===item.version&&
     item.world_ms===s.worldMs&&item.real_ms===s.realMs&&(!point||same(point,[item.x0,item.y0]))&&
     (outside(s)?same(s.position,[item.x,item.y]):item.kind==='hold'));
    point=[item.x,item.y];last=s.receiptId;seq++;
   }else requireOk(item.kind===null);
   steps.push(s);
  }
  requireOk(head.seq===seq&&head.last_request===last&&(!point||same(point,[head.x,head.y])));
  return {reservationId:q.reservationId,principalKey:q.principalKey,homeId:r.homeId,doorId:r.doorId,
   residenceProof:r.proofId,steps,head};
 }
 async function readJourney(scope){
  try{return await snapshot(structuredClone(scope))}catch{return null}
 }
 async function commit(scope,input){
  try{
   const q=structuredClone(scope),s=structuredClone(input);
   const live=await snapshot(q),h=live.head;
   requireOk(validStep(s)&&s.topologyHash===h.topology_hash&&s.worldMs===q.worldMs&&
    await verifyStep(structuredClone(q),structuredClone(s))===true&&bound());
   const old=live.steps.find(x=>x.receiptId===s.receiptId);
   if(old)return equal(old,s)?{ok:true,replayed:true}:{ok:false,code:'receipt-conflict'};
   requireOk(equal(q.journey,live));
   const args=[s.receiptId,q.reservationId,live.steps.length+1,canonical(s),canonical(destination(q.residence)),
    q.worldVersion,h.last_request,h.seq,moves(s)?await motionPayload(h,s):''];
   const clock=await readClock(env);
   requireOk(bound()&&!clock.paused&&clock.worldMs>=q.worldMs&&clock.worldMs-q.worldMs<=300000);
   let conflict=false;
   try{
    await db.batch(['npc_return_approvals','npc_return_steps'].map(table=>
     stmt('INSERT INTO '+table+'(receipt,reservation,step,body,destination,version,previous,seq,payload) VALUES(?,?,?,?,?,?,?,?,?)',...args)));
   }catch{conflict=true}
   const reread=await snapshot(q);
   requireOk(equal(reread.steps[live.steps.length],s));
   return {ok:true,replayed:conflict};
  }catch{return {ok:false,code:'return-unconfirmed'}}
 }
 return Object.freeze({readJourney,commit});
}
