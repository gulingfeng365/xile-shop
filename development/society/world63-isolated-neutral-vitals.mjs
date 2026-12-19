import {admittedWorldClock,dualPhaseV1} from './world-clock-contract.mjs';
import {readProtectiveKit,wearProtectiveKit} from './protective-kit.mjs';

// Private SQLite fixture. This is neither a formal migration nor a Worker
// entry point. The test owner populates settled events, worn custody and clock.
export const isolatedNeutralVitalsDDL=`
CREATE TABLE fixture_vital_actor (
 uid TEXT PRIMARY KEY,cid TEXT NOT NULL,generation INTEGER NOT NULL,world_epoch TEXT NOT NULL,
 scope TEXT NOT NULL,revision INTEGER NOT NULL, snapshot TEXT NOT NULL CHECK(json_valid(snapshot)));
CREATE TABLE fixture_vital_clock (
 world_epoch TEXT PRIMARY KEY, packet TEXT NOT NULL CHECK(json_valid(packet)));
CREATE TABLE fixture_vital_issued (
 uid TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,world_epoch TEXT NOT NULL,
 scope TEXT NOT NULL,instance TEXT NOT NULL,product TEXT NOT NULL,issuer_revision INTEGER NOT NULL,
 status TEXT NOT NULL,approved_durability INTEGER NOT NULL,PRIMARY KEY(world_epoch,instance));
CREATE TABLE fixture_vital_event (
 world_epoch TEXT NOT NULL,nonce TEXT NOT NULL,source_ref TEXT NOT NULL,
 packet TEXT NOT NULL CHECK(json_valid(packet)),
 PRIMARY KEY(world_epoch,nonce),UNIQUE(world_epoch,source_ref));
CREATE TABLE fixture_vital_receipt (
 world_epoch TEXT NOT NULL,nonce TEXT NOT NULL,uid TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL,
 scope TEXT NOT NULL,source_ref TEXT NOT NULL, event TEXT NOT NULL, content TEXT NOT NULL CHECK(json_valid(content)),
 PRIMARY KEY(world_epoch,nonce), UNIQUE(world_epoch,source_ref));
`;
const int=(x,a=0,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const str=x=>typeof x==='string'&&x.length>0&&x.length<=128&&x.trim()===x;
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{8,100}$/.test(x);
const scope=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const sameLife=(a,b)=>a&&b&&a.uid===b.uid&&a.cid===b.cid&&a.generation===b.generation&&a.worldEpoch===b.worldEpoch&&a.scope===b.scope;
const own=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.hasOwn(o,k);
const kinds=Object.freeze({
 'abstract-contact':{points:18,wear:true},'abstract-heavy-contact':{points:33,wear:true},
 'abstract-scene-hazard':{points:12,wear:false},
});
const denied=code=>({ok:false,code});
const identity=row=>({uid:row.uid,cid:row.cid,generation:row.generation,worldEpoch:row.world_epoch,scope:row.scope});
const bindings=a=>[a.uid,a.cid,a.generation,a.worldEpoch,a.scope];

export function makeIsolatedNeutralVitals({db,enabled=false,owner,actor:authority}={}){
 const ctx=authority&&Object.freeze({...authority});
 const ready=enabled===true&&typeof owner==='object'&&owner!==null&&typeof db?.prepare==='function'&&
   [ctx?.uid,ctx?.cid,ctx?.worldEpoch].every(str)&&int(ctx.generation,1)&&scope(ctx.scope);
 return {apply(caller,nonce){
  if(!ready||caller!==owner||!id(nonce))return denied('authority-unavailable');
  let started=false;
  const end=result=>{db.exec('ROLLBACK');started=false;return result};
  try{
   db.exec('BEGIN IMMEDIATE');started=true;
   const a=db.prepare('SELECT * FROM fixture_vital_actor WHERE uid=?').get(ctx.uid);
   if(!a||!sameLife(identity(a),ctx)||!int(a.revision,1,Number.MAX_SAFE_INTEGER-1))return end(denied('changed-role'));
   const event=db.prepare('SELECT source_ref,packet FROM fixture_vital_event WHERE world_epoch=? AND nonce=?').get(ctx.worldEpoch,nonce);
   if(!event||!id(event.source_ref))return end(denied('no-committed-scene-event'));
   const e=JSON.parse(event.packet);
   if(!sameLife(ctx,e)||e.nonce!==nonce||e.sourceRef!==event.source_ref||
      e.source!=='isolated-committed-scene-v1'||!Object.hasOwn(kinds,e.kind))
    return end(denied('unverified-scene-event'));
   const receipt=db.prepare('SELECT * FROM fixture_vital_receipt WHERE world_epoch=? AND nonce=?').get(ctx.worldEpoch,nonce);
   if(receipt){
    if(!sameLife(identity(receipt),ctx)||receipt.source_ref!==event.source_ref||receipt.event!==event.packet)
      return end(denied('nonce-envelope-changed'));
    return end({ok:true,replay:true,receipt:JSON.parse(receipt.content)});
   }
   const clock=db.prepare('SELECT packet FROM fixture_vital_clock WHERE world_epoch=?').get(ctx.worldEpoch);
   let pin;
   try{pin=admittedWorldClock(JSON.parse(clock?.packet??'null'),{dual:true})}catch{return end(denied('unverified-clock'))}
   if(pin.paused||pin.protocol!==dualPhaseV1||pin.rate!==1.5||
      e.clockRevision!==pin.revision||e.worldMs!==pin.worldMs||e.motionMs!==pin.motionMs||e.actorRevision!==a.revision)
    return end(denied('stale-scene-frame'));
   const actor=JSON.parse(a.snapshot);
   if(actor.cid!==ctx.cid||actor.generation!==ctx.generation||actor.deceased===true||actor.lifeStatus==='deceased'||
      actor.incident?.stage==='dead'||!int(actor.health,1,100)||!int(actor.vitals?.natural,0,40)||
      actor.vitals?.protection!=null)
    return end(denied('unverified-vitals'));
   const kit=readProtectiveKit(actor),worn=actor.vitals.protectionSlots;
   if(kit.status==='invalid')return end(denied('unverified-worn-binding'));
   let custody=actor.vitals.protectionWear;
   if(kit.worn.length&&(!custody||custody.uid!==ctx.uid||custody.cid!==ctx.cid||
     custody.generation!==ctx.generation||custody.worldScope!==ctx.scope||
     typeof custody.items!=='object'||!custody.items||Array.isArray(custody.items)))
    return end(denied('unverified-worn-custody'));
   for(const row of kit.worn){
    const item=worn.slots[row.slot],c=own(custody.items,row.instanceId)?custody.items[row.instanceId]:null;
    const proof=db.prepare(`SELECT * FROM fixture_vital_issued
      WHERE uid=? AND cid=? AND generation=? AND world_epoch=? AND scope=? AND instance=?`)
      .get(...bindings(ctx),row.instanceId);
    if(!proof||proof.status!=='held'||proof.product!==item.id||!int(proof.issuer_revision,1)||!int(proof.approved_durability,row.value,row.max)||
       c?.id!==item.id||c.issuerRevision!==proof.issuer_revision||c.remaining!==row.value)
      return end(denied('unverified-issued-instance'));
   }
   const policy=kinds[e.kind];
   const wear=policy.wear&&kit.status==='valid'?wearProtectiveKit(worn,kit,policy.points):{spent:0,record:worn};
   if(!wear||!int(wear.spent,0,policy.points))return end(denied('unverified-wear-result'));
   const cap=20+Math.floor((int(actor.fitness,0,100)?actor.fitness:50)/5);
   if(actor.vitals.natural>cap)return end(denied('unverified-vitals'));
   const usedShield=Math.min(actor.vitals.natural,policy.points-wear.spent);
   const health=Math.max(1,actor.health-(policy.points-wear.spent-usedShield));
   const next={...actor,health,vitals:{...actor.vitals,natural:actor.vitals.natural-usedShield}};
   if(kit.status==='valid')next.vitals.protectionSlots=wear.record;
   if(kit.worn.length&&wear.spent){
    const items={...custody.items};
    for(const row of kit.worn)items[row.instanceId]={...items[row.instanceId],remaining:wear.record.slots[row.slot].durability};
    next.vitals.protectionWear={...custody,items};
   }
   const accepted={revision:a.revision+1,health,shield:next.vitals.natural+
    kit.worn.reduce((n,row)=>n+wear.record.slots[row.slot].durability,0)};
   const written=db.prepare(`UPDATE fixture_vital_actor SET snapshot=?,revision=?
    WHERE uid=? AND cid=? AND generation=? AND world_epoch=? AND scope=? AND revision=?`)
    .run(JSON.stringify(next),accepted.revision,...bindings(ctx),a.revision);
   if(written.changes!==1)return end(denied('changed-role'));
   db.prepare('INSERT INTO fixture_vital_receipt VALUES(?,?,?,?,?,?,?,?,?)')
    .run(ctx.worldEpoch,nonce,ctx.uid,ctx.cid,ctx.generation,ctx.scope,event.source_ref,event.packet,JSON.stringify(accepted));
   db.exec('COMMIT');started=false;
   return {ok:true,replay:false,receipt:accepted};
  }catch{
   if(started)try{db.exec('ROLLBACK')}catch{}
   return denied('fixture-commit-failed');
  }
 }};
}
