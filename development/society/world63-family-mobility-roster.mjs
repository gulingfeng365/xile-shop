// Private read of the canonical civil registry. The immutable first household
// receipt is provenance, not authority to keep sharing after a household event.
import {familyRightsFence} from './world63-family-mobility-fence.mjs';
import {postingGuard} from './world63-family-mobility-lookup.mjs';
import {formalPopDurableAuthority,readFormalPopMember} from './world63-pop-formal-durable.mjs';

const fields=['epochId','epochAt','householdId','manifestId','worldVersion','worldMs'];
const tuple=q=>fields.map(k=>q[k]??null);
const valid=x=>typeof x==='string'&&!!x&&x.trim()===x&&x.length<=128;
const positive=x=>Number.isSafeInteger(x)&&x>0;
// The one query is used twice. Binding the exact ordered snapshot again at
// receipt insertion also detects a membership change without a world tick.
const snapshotSQL=`WITH pin(epoch,stamp,hid,manifest,version,ms) AS (VALUES(?,?,?,?,?,?)),
 roster AS (
 SELECT p.ordinal,p.cid,p.generation,p.revision,p.state_hash digest,p.source_kind kind,p.source_key actor,
   a.source_ordinal sourceOrdinal,a.origin_district district,p.last_world_ms lastMs,
   EXISTS (SELECT 1 FROM society_pop_events e WHERE e.epoch_id=s.epoch AND e.epoch_at=s.stamp
     AND e.ordinal=p.ordinal AND e.cid=p.cid AND e.generation=p.generation AND e.event_type='household'
     AND e.world_version<=s.version AND e.world_ms<=s.ms AND json_extract(e.next_state_json,'$.household')=s.hid
     AND e.revision=(SELECT max(b.revision) FROM society_pop_events b WHERE b.epoch_id=s.epoch AND b.epoch_at=s.stamp
       AND b.ordinal=p.ordinal AND b.event_type='household')) AS verified
 FROM pin s JOIN society_pop_members p ON p.epoch_id=s.epoch AND p.epoch_at=s.stamp
 LEFT JOIN world63_c38_alias_index a ON p.source_kind='generated-npc' AND a.manifest_id=s.manifest
   AND EXISTS(SELECT 1 FROM world63_c38_allocation_manifest x WHERE x.manifest_id=s.manifest AND x.epoch_id=s.epoch AND x.epoch_at=s.stamp)
   AND a.formal_ordinal=p.ordinal AND a.formal_cid=p.cid AND a.generation=p.generation
 WHERE json_extract(p.current_json,'$.household')=s.hid

 ORDER BY p.ordinal)
 SELECT json_group_array(json_array(ordinal,cid,generation,revision,digest,kind,actor,sourceOrdinal,district,lastMs))
 FROM roster
 HAVING count(*)>0 AND min(verified)=1
 AND EXISTS(SELECT 1 FROM pin s JOIN society_world w ON w.singleton=1 AND w.version=s.version
   AND json_extract(w.body,'$.now')=s.ms AND json_extract(w.body,'$.format')=2
   JOIN (SELECT request_id,world_ms FROM society_receipts WHERE actor='' AND command='initial-national-world'
    AND delta=0 AND ((request_id='national-initial-world.formal.v1' AND version=1)
    OR (request_id='national-initial-world.formal.v2' AND version=2)) ORDER BY version DESC LIMIT 1) ep
    ON ep.request_id=s.epoch AND ep.world_ms=s.stamp
   WHERE NOT EXISTS(SELECT 1 FROM world63_c38_allocation_revocations r WHERE r.manifest_id=s.manifest))`;

const readSnapshot=(db,q)=>db.prepare('SELECT ('+snapshotSQL+') AS value').bind(...tuple(q)).first();
const snapshots=new WeakMap();

export async function readFamily(db,q){
 const {epochId,epochAt,householdId,manifestId,worldVersion,worldMs}=q;
 if(!valid(householdId)||!valid(epochId)||!positive(epochAt)||!positive(worldVersion)||!positive(worldMs)||
  worldMs<epochAt||manifestId!=null&&!valid(manifestId))return null;
 const {value}=await readSnapshot(db,q);
 if(!value)return null;
 const rows=JSON.parse(value),members=[];
 const first=await db.prepare(`SELECT manifest_id id,district,member_count n,members_json roster
  FROM world63_c38_initial_household_receipt_v1 WHERE epoch_id=? AND epoch_at=? AND household_id=?`)
  .bind(epochId,epochAt,householdId).first();
 const initial=first?JSON.parse(first.roster):[];
 if(first&&(!Array.isArray(initial)||first.id!==manifestId||initial.length!==first.n||!positive(first.n)||first.n>4||
   new Set(initial.map(m=>m.ordinal)).size!==first.n))return null;
 for(const [ordinal,cid,generation,revision,stateHash,sourceKind,sourceKey,sourceOrdinal,district,lastMs] of rows){
  const record=await readFormalPopMember(db,{epochId,epochAt,ordinal},formalPopDurableAuthority);
  if(!record||record.registeredCid!==cid||record.registeredGeneration!==generation||record.sourceKind!==sourceKind||
    record.overlayRevision!==revision||record.current.household!==householdId||lastMs>worldMs)return null;
  if(sourceKind==='generated-npc'&&(!positive(sourceOrdinal)||!valid(district)))return null;
  const {age,lifeState}=record.current;
  members.push({ordinal,cid,generation,revision,stateHash,age,lifeState,sourceKind,sourceKey,sourceOrdinal,district});
 }
 // Someone missing from the original receipt must have actually left. A
 // missing member row, revoked mapping or partial import cannot explain it.
 for(const prior of initial){
  const active=members.find(m=>m.ordinal===prior.ordinal);
  if(active){
   if(active.sourceKind!=='generated-npc'||active.cid!==prior.cid||active.generation!==prior.generation||
    active.sourceOrdinal!==prior.sourceOrdinal||active.district!==first.district)return null;
  }else{
   const moved=await readFormalPopMember(db,{epochId,epochAt,ordinal:prior.ordinal},formalPopDurableAuthority);
   if(!moved||moved.registeredCid!==prior.cid||moved.registeredGeneration!==prior.generation||
     !valid(moved.current.household)||moved.current.household===householdId)return null;
  }
 }
 if((await readSnapshot(db,q)).value!==value)return null;
 // Let a short quote + purchase reuse this exact immutable read. The
 // receipt below still compares the entire ordered roster at commit.
 const family=Object.freeze({epochId,epochAt,householdId,manifestId,worldVersion,worldMs,
  members:Object.freeze(members.map(m=>Object.freeze(m)))});
 snapshots.set(family,{db,value,args:tuple(q)});
 return family;
}

// Never accept a clone, a client projection, another D1 binding or an
// authenticated read from an earlier world/household as a trade snapshot.
export function verifiedTradeFamily(db,q,family){
 const snapshot=snapshots.get(family);
 if(snapshot?.db!==db||!tuple(q).every((x,i)=>x===snapshot.args[i]))throw Error('家庭快照已变化');
 return family;
}

// For decisions received across an asynchronous office boundary, the
// original household must still match in full, even within one clock tick.
export function sameFamilySnapshot(db,first,second){
 const a=snapshots.get(first),b=snapshots.get(second);
 return a?.db===db&&b?.db===db&&a.args.every((v,i)=>v===b.args[i])&&a.value===b.value;
}

// readVerifiedFormalObserver already checked the immutable motion receipt.
// Require the very same head and its original two-second deadline at commit.
// Do not extend it by another two seconds starting at the time of the quote.
function freshFoot(family,uid,proof,streetConfirmation){
 if(!proof)return {sql:'1',bind:[]};
 if(proof.source!=='server-owned-motion-receipt'||proof.uid!==uid||
   proof.epochId!==family.epochId||proof.epochAt!==family.epochAt||proof.worldVersion!==family.worldVersion)
   throw Error('步行凭证与家庭不匹配');
 const street=streetConfirmation?`AND EXISTS(SELECT 1 FROM society_presence p
   WHERE p.actor=h.subject_key AND p.room='street' AND p.vehicle=0 AND p.x=h.x AND p.y=h.y
    AND CAST(unixepoch('subsec')*1000 AS INTEGER) BETWEEN p.seen-50 AND p.seen+2000)`:'';
 return {sql:`EXISTS(SELECT 1 FROM world63_formal_motion_heads h WHERE epoch_id=? AND epoch_at=?
  AND subject_kind='player' AND subject_key=? AND cid=? AND generation=? AND topology_hash=?
  AND seq=? AND last_request=? AND x=? AND y=?
  AND CAST(unixepoch('subsec')*1000 AS INTEGER) BETWEEN real_ms-50 AND real_ms+2000 ${street})`,
  bind:[proof.epochId,proof.epochAt,uid,proof.actorCid,proof.actorGeneration,proof.topologyHash,
   proof.receiptRevision,proof.receiptId,...proof.position]};
}

// Use in the same atomic batch as writeState. A stale relation deliberately
// fails the request_id NOT NULL check so neither a balance nor an entity changes.
export function familyReceipt(db,family,{uid,request,command,delta=0,foot=null,title=null,rights=[],activeSelection=null,streetConfirmation=false}){
 const snapshot=snapshots.get(family);
 const selected=activeSelection==null?{sql:'1',bind:[]}:
  {sql:'EXISTS(SELECT 1 FROM world63_family_use_members_v1 WHERE actor=? AND selection=?)',bind:[uid,activeSelection]};
 const at=freshFoot(family,uid,foot,streetConfirmation),unique=postingGuard(uid,title),fence=familyRightsFence(family,rights);
 if(!snapshot||snapshot.db!==db||!valid(uid)||!valid(request)||!Number.isSafeInteger(delta)||
   !family.members.some(m=>m.sourceKind==='player'&&m.sourceKey===uid))throw Error('未核验的家庭主体');
 return db.prepare(`INSERT INTO society_receipts(actor,request_id,command,delta,version,world_ms)
  VALUES(?,CASE WHEN (${snapshotSQL})=? AND (${at.sql}) AND (${unique.sql}) AND (${fence.sql}) AND (${selected.sql}) THEN ? END,?,?,?,?)`).bind(uid,...snapshot.args,snapshot.value,...at.bind,...unique.bind,...fence.bind,...selected.bind,
   request,JSON.stringify(command),delta,family.worldVersion+1,family.worldMs);
}

// Use only with the original typed principal and the independently
// authorized bank extension. No player alias or zero-delta NPC action.
export function familyCivilFence(db,family){
 const s=snapshots.get(family);
 if(!s||s.db!==db)throw Error('未绑定原始家庭');
 return {sql:'('+snapshotSQL+')=?',bind:[...s.args,s.value]};
}
