import {sceneCondition} from './player-scene-condition.mjs';
import {readProtectiveKit} from './protective-kit.mjs';

const key=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const count=(x,min,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const scope=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const own=(o,k)=>!!o&&typeof o==='object'&&Object.hasOwn(o,k);

// Private read-side adapter for the isolated 61c64c1 store. The active
// identity/version is server-owned and current; clients/Render get only the
// existing sceneCondition shape. Never feed an old receipt or preview to HUD.
export function readIsolatedCommittedCondition(db,active,nonce){
 const {uid,cid,generation,worldEpoch,scope:opaqueScope,session,revision,worldMs}=active??{};
 if(!db||![uid,cid,worldEpoch,session,nonce].every(key)||!scope(opaqueScope)||!count(generation,1)||
    !count(revision,1)||!count(worldMs,0))return null;
 let opened=false;
 const finish=result=>{db.exec('ROLLBACK');opened=false;return result};
 try{
  db.exec('BEGIN');opened=true;
  const matched=db.prepare(`SELECT a.snapshot,r.content
   FROM fixture_vital_actor a
   JOIN fixture_vital_receipt r ON r.uid=a.uid AND r.cid=a.cid AND r.generation=a.generation
      AND r.world_epoch=a.world_epoch AND r.scope=a.scope
   JOIN fixture_water_completed e ON e.world_epoch=r.world_epoch AND e.nonce=r.nonce
      AND e.source_ref=r.source_ref AND e.uid=r.uid AND e.cid=r.cid AND e.generation=r.generation AND e.scope=r.scope
   JOIN fixture_water_qualification q ON q.uid=e.uid AND q.cid=e.cid AND q.generation=e.generation
      AND q.world_epoch=e.world_epoch AND q.scope=e.scope AND q.opaque_session=e.opaque_session
      AND q.topology=e.topology AND q.revision=e.qualification_rev
   WHERE a.uid=? AND a.cid=? AND a.generation=? AND a.world_epoch=? AND a.scope=?
     AND r.nonce=? AND a.revision=? AND q.opaque_session=? AND q.status='current'
     AND q.opaque_session=fixture_pinned_water_session()`)
   .get(uid,cid,generation,worldEpoch,opaqueScope,nonce,revision,session);
  if(!matched)return finish(null);
  const actor=JSON.parse(matched.snapshot),receipt=JSON.parse(matched.content);
  if(actor.cid!==cid||actor.generation!==generation||receipt?.revision!==revision||
    actor.deceased===true||actor.lifeStatus==='deceased'||actor.incident?.stage==='dead'||actor.suspended||
    !count(actor.health,1,100)||!count(actor.vitals?.natural,0,40))return finish(null);
  const kit=readProtectiveKit(actor);
  if(kit.status==='invalid'||actor.vitals?.protection!=null)return finish(null);
  const raw=sceneCondition(actor,worldMs);
  if(!raw.health||raw.health.value!==receipt.health||!raw.shield||raw.shield.value!==receipt.shield||
    !count(raw.shield.max,1,140))return finish(null);
  const prior=actor.vitals?.protectionWear;
  const proof=db.prepare(`SELECT product,issuer_revision,status,approved_durability FROM fixture_vital_issued
   WHERE uid=? AND cid=? AND generation=? AND world_epoch=? AND scope=? AND instance=?`);
  for(const x of kit.worn){
   if(!prior||prior.uid!==uid||prior.cid!==cid||prior.generation!==generation||prior.worldScope!==opaqueScope)return finish(null);
   const row=proof.get(uid,cid,generation,worldEpoch,opaqueScope,x.instanceId);
   const saved=own(prior.items,x.instanceId)?prior.items[x.instanceId]:null;
   if(row?.status!=='held'||row.product!==saved?.id||row.issuer_revision!==saved?.issuerRevision||
      row.product!==actor.vitals.protectionSlots.slots[x.slot].id||saved?.remaining!==x.value||
      !count(row.approved_durability,x.value,x.max)){
    const {protection,protectionSlots,...vitals}=actor.vitals;
    return finish(sceneCondition({...actor,vitals},worldMs));
   }
  }
  // R139 contract: an optional aggregate protection bar, not the candidate's
  // per-slot breakdown. Never send receipts, raw SQL or private identities.
  const {protectionSlots,...safe}=raw;
  return finish(safe);
 }catch{
  if(opened)try{db.exec('ROLLBACK')}catch{}
  return null;
 }
}
