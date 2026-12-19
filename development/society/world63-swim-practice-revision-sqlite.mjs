import {DatabaseSync} from 'node:sqlite';
import {isSealedWorld63PracticeReceipt,isWorld63PracticeFixture} from './world63-swim-practice.mjs';

// Native Node fixture only; no credentials, live path, URLs, Worker or D1
// bindings. Ordinary JSON and arbitrary SQLite images cannot open this store.
export const isolatedSwimRevisionSourcePolicy=Object.freeze({mode:'isolated-swim-revision-source'});
const validSources=new WeakSet(),checkpoints=new WeakMap(),op='swim-training-result';
export const isIsolatedSwimRevisionSource=source=>validSources.has(source);
const actorWhere='actor_uid=? AND cid=? AND generation=? AND epoch_id=? AND epoch_at=?';
const valuesFor=(actor,epoch)=>{
 if(!isWorld63PracticeFixture(actor,epoch))throw Error('unregistered practice role');
 return [actor.key,actor.cid,actor.generation,epoch.id,epoch.at];
};
const toReceipt=(row,actor,epoch)=>Object.freeze({receiptId:row.receipt_id,eventId:row.event_id,op,
 stageId:row.stage_id,issuerId:row.issuer_id,actor:Object.freeze({...actor}),epoch:Object.freeze({...epoch}),
 outcome:row.kind,completedAt:row.world_ms});
const toProof=(receipt,actor,epoch)=>Object.freeze({trained:true,actorCid:actor.cid,generation:actor.generation,
 certifiedAt:receipt.completedAt,stageId:receipt.stageId,issuerId:receipt.issuerId,
 epochId:epoch.id,resultEventId:receipt.eventId});
const schema=`
 PRAGMA application_id=1481852748;
 CREATE TABLE isolated_swim_revision_log(
  idx INTEGER PRIMARY KEY,
  actor_uid TEXT NOT NULL,cid TEXT NOT NULL,generation INTEGER NOT NULL CHECK(generation>0),
  epoch_id TEXT NOT NULL,epoch_at INTEGER NOT NULL CHECK(epoch_at>=0),
  revision INTEGER NOT NULL CHECK(revision>=0),world_ms INTEGER NOT NULL CHECK(world_ms>=epoch_at),
  kind TEXT NOT NULL CHECK(kind IN('passed','incomplete','revoked')),
  receipt_id TEXT UNIQUE,event_id TEXT UNIQUE,stage_id TEXT,issuer_id TEXT,
  CHECK((kind='revoked' AND receipt_id IS NULL AND event_id IS NULL AND stage_id IS NULL AND issuer_id IS NULL)
     OR (kind IN('passed','incomplete') AND receipt_id IS NOT NULL AND event_id IS NOT NULL AND stage_id IS NOT NULL AND issuer_id IS NOT NULL))
 ) STRICT;
 CREATE INDEX isolated_swim_revision_actor ON isolated_swim_revision_log(actor_uid,cid,generation,epoch_id,epoch_at,idx);
`;

export function openIsolatedSwimRevisionSource({policy,checkpoint}={}){
 const image=checkpoint===undefined?null:checkpoints.get(checkpoint);
 if(policy!==isolatedSwimRevisionSourcePolicy||checkpoint!==undefined&&!image)
  throw Error('explicit isolated source and trusted checkpoint required');
 const db=new DatabaseSync(':memory:');
 try{
  if(image)db.deserialize(image);
  else db.exec(schema);
 }catch(error){db.close();throw error}
 const log='isolated_swim_revision_log';
 const scoped=db.prepare('SELECT * FROM '+log+' WHERE '+actorWhere+' ORDER BY idx');
 const head=db.prepare('SELECT revision,world_ms FROM '+log+' WHERE '+actorWhere+' ORDER BY idx DESC LIMIT 1');
 const lastCut=db.prepare("SELECT world_ms FROM "+log+" WHERE "+actorWhere+" AND kind='revoked' ORDER BY idx DESC LIMIT 1");
 const duplicate=db.prepare('SELECT * FROM '+log+' WHERE receipt_id=? OR event_id=?');
 const add=db.prepare('INSERT INTO '+log+
  '(actor_uid,cid,generation,epoch_id,epoch_at,revision,world_ms,kind,receipt_id,event_id,stage_id,issuer_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)');
 const transact=write=>{
  db.exec('BEGIN IMMEDIATE');
  try{const value=write();db.exec('COMMIT');return value}
  catch(error){db.exec('ROLLBACK');throw error}
 };
 function record(receipt){
  if(!isSealedWorld63PracticeReceipt(receipt))throw Error('simulator-sealed practice receipt required');
  const owner=valuesFor(receipt.actor,receipt.epoch);
  const {receiptId,eventId,stageId,issuerId,completedAt,outcome}=receipt;
  return transact(()=>{
   const seen=duplicate.all(receiptId,eventId);
   if(seen.length){
    const old=seen[0],cols=['actor_uid','cid','generation','epoch_id','epoch_at','receipt_id','event_id','stage_id','issuer_id','world_ms','kind'];
    const cells=[...owner,receiptId,eventId,stageId,issuerId,completedAt,outcome];
    if(seen.length!==1||!cols.every((name,n)=>old[name]===cells[n]))throw Error('practice receipt collision');
    // Historical acknowledgement only: never turns a revoked receipt active.
    return {saved:false,replay:true,receiptRevision:old.revision};
   }
   const current=head.get(...owner),cut=lastCut.get(...owner)?.world_ms??-1;
   if(outcome==='passed'&&completedAt<=cut)throw Error('practice completion revoked before issuance');
   if(completedAt<(current?.world_ms??receipt.epoch.at))throw Error('stale practice completion');
   const revision=(current?.revision??0)+(outcome==='passed'?1:0);
   // The immutable receipt and its revision share a single row and commit.
   add.run(...owner,revision,completedAt,outcome,receiptId,eventId,stageId,issuerId);
   return {saved:true,replay:false,receiptRevision:revision};
  });
 }
 function read(actor,epoch){
  const rows=scoped.all(...valuesFor(actor,epoch));
  let winning=null;
  const receipts={};
  for(const row of rows){
   if(row.kind==='revoked'){winning=null;continue}
   const receipt=toReceipt(row,actor,epoch);
   receipts[receipt.receiptId]=receipt;
   if(row.kind==='passed')winning=receipt;
  }
  return {receipts,activeReceipt:winning,proof:winning?toProof(winning,actor,epoch):null,
   qualificationRevision:rows.at(-1)?.revision??0,latestMs:rows.at(-1)?.world_ms??epoch.at};
 }
 function revoke(actor,epoch,worldMs){
  const owner=valuesFor(actor,epoch);
  if(!Number.isSafeInteger(worldMs)||worldMs<epoch.at)throw Error('invalid practice revocation time');
  return transact(()=>{
   const previous=lastCut.get(...owner)?.world_ms;
   if(previous!==undefined&&worldMs<=previous)return previous;
   const current=head.get(...owner);
   if(worldMs<(current?.world_ms??epoch.at))throw Error('stale practice revocation');
   add.run(...owner,(current?.revision??0)+1,worldMs,'revoked',null,null,null,null);
   return worldMs;
  });
 }
 const source=Object.freeze({record,read,revoke,checkpoint(){
  const handle=Object.freeze({});
  checkpoints.set(handle,db.serialize());
  return handle;
 },close(){validSources.delete(source);db.close();}});
 validSources.add(source);
 return source;
}
