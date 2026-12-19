import {DatabaseSync} from 'node:sqlite';
import {basename} from 'node:path';
import {isSealedWorld63PracticeReceipt,isWorld63PracticeFixture} from './world63-swim-practice.mjs';

// Dedicated Node SQLite fixture only. No D1/Worker or account service binding.
const appId=0x58535750;
const records='isolated_swim_practice_receipts',revoked='isolated_swim_practice_revocations';
const schema=`
 CREATE TABLE IF NOT EXISTS ${records}(
  receipt_id TEXT PRIMARY KEY NOT NULL, event_id TEXT NOT NULL UNIQUE, actor_uid TEXT NOT NULL,
  cid TEXT NOT NULL, generation INTEGER NOT NULL CHECK(generation>0),
  epoch_id TEXT NOT NULL, epoch_at INTEGER NOT NULL CHECK(epoch_at>=0),
  stage_id TEXT NOT NULL, issuer_id TEXT NOT NULL,
  completed_at INTEGER NOT NULL CHECK(completed_at>=epoch_at),
  outcome TEXT NOT NULL CHECK(outcome IN('passed','incomplete'))
 ) STRICT;
 CREATE INDEX IF NOT EXISTS isolated_swim_practice_subject ON ${records}(actor_uid,cid,generation,epoch_id,epoch_at,completed_at);
 CREATE TABLE IF NOT EXISTS ${revoked}(
  actor_uid TEXT NOT NULL, cid TEXT NOT NULL, generation INTEGER NOT NULL CHECK(generation>0),
  epoch_id TEXT NOT NULL, epoch_at INTEGER NOT NULL CHECK(epoch_at>=0),
  through_ms INTEGER NOT NULL CHECK(through_ms>=epoch_at),
  PRIMARY KEY(actor_uid,cid,generation,epoch_id,epoch_at)
 ) STRICT;
`;
const namedObjects=new Set([records,revoked,'isolated_swim_practice_subject']);
const match='actor_uid=? AND cid=? AND generation=? AND epoch_id=? AND epoch_at=?';
const account=(actor,epoch)=>{
 if(!isWorld63PracticeFixture(actor,epoch))throw Error('unregistered practice scope');
 return [actor.key,actor.cid,actor.generation,epoch.id,epoch.at];
};
const toReceipt=(r,actor,epoch)=>Object.freeze({receiptId:r.receipt_id,eventId:r.event_id,
 op:'swim-training-result',stageId:r.stage_id,issuerId:r.issuer_id,
 actor:Object.freeze({...actor}),epoch:Object.freeze({...epoch}),outcome:r.outcome,completedAt:r.completed_at});
const toProof=(receipt,actor,epoch)=>Object.freeze({trained:true,actorCid:actor.cid,generation:actor.generation,
 certifiedAt:receipt.completedAt,stageId:receipt.stageId,issuerId:receipt.issuerId,
 epochId:epoch.id,resultEventId:receipt.eventId});

export function openWorld63SwimPracticeSqlite({path=':memory:',image}={}){
 if(typeof path!=='string'||path!==':memory:'&&!/^xile-swim-practice-[A-Za-z0-9_-]+\.sqlite$/.test(basename(path))||
    image!==undefined&&(path!==':memory:'||!(image instanceof Uint8Array)))throw Error('dedicated practice SQLite required');
 const db=new DatabaseSync(path);
 const transact=fn=>{
  db.exec('BEGIN IMMEDIATE');
  try{const result=fn();db.exec('COMMIT');return result}
  catch(error){db.exec('ROLLBACK');throw error}
 };
 try{
  if(image)db.deserialize(image);
  transact(()=>{
   const {application_id:application}=db.prepare('PRAGMA application_id').get();
   const names=db.prepare("SELECT name FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%'").all();
   if(application!==appId&&(application!==0||names.length)||
      names.some(x=>!namedObjects.has(x.name)))throw Error('not a practice database');
   db.exec(schema+'PRAGMA application_id='+appId+';');
  });
 }catch(error){db.close();throw error}
 const scoped=db.prepare(`
  WITH subject(actor_uid,cid,generation,epoch_id,epoch_at) AS (VALUES(?,?,?,?,?))
  SELECT r.*,cut.through_ms FROM subject
  LEFT JOIN ${records} r USING(actor_uid,cid,generation,epoch_id,epoch_at)
  LEFT JOIN ${revoked} cut USING(actor_uid,cid,generation,epoch_id,epoch_at)
  ORDER BY r.completed_at,r.rowid`);
 const watermark=db.prepare('SELECT through_ms FROM '+revoked+' WHERE '+match);
 const highest=db.prepare('SELECT max(completed_at) AS latest FROM '+records+' WHERE '+match);
 const existing=db.prepare('SELECT * FROM '+records+' WHERE receipt_id=?');
 const insert=db.prepare('INSERT INTO '+records+'(actor_uid,cid,generation,epoch_id,epoch_at,receipt_id,event_id,stage_id,issuer_id,completed_at,outcome) VALUES(?,?,?,?,?,?,?,?,?,?,?)');
 const cut=db.prepare('INSERT INTO '+revoked+' VALUES(?,?,?,?,?,?) ON CONFLICT(actor_uid,cid,generation,epoch_id,epoch_at) DO UPDATE SET through_ms=max(through_ms,excluded.through_ms)');
 const record=receipt=>{
  if(!isSealedWorld63PracticeReceipt(receipt))throw Error('simulator-sealed practice receipt required');
  const bound=account(receipt.actor,receipt.epoch);
  const v=[...bound,receipt.receiptId,receipt.eventId,receipt.stageId,receipt.issuerId,receipt.completedAt,receipt.outcome];
  return transact(()=>{
   const old=existing.get(receipt.receiptId);
   if(old){
    const columns=['actor_uid','cid','generation','epoch_id','epoch_at','receipt_id','event_id','stage_id','issuer_id','completed_at','outcome'];
    if(!columns.every((key,i)=>old[key]===v[i]))throw Error('practice receipt collision');
    return {saved:false,replay:true};
   }
   if(receipt.outcome==='passed'&&receipt.completedAt<=(watermark.get(...bound)?.through_ms??-1))
    throw Error('practice result predates qualification revocation');
   insert.run(...v);return {saved:true,replay:false};
  });
 };
 const read=(actor,epoch)=>{
  const bound=account(actor,epoch);
  // The one SELECT observes both receipts and the revocation through-time
  // from the same SQLite snapshot, including the empty-actor case.
  const rows=scoped.all(...bound),through=rows[0]?.through_ms??-1;
  const receipts=rows.filter(r=>r.receipt_id!==null).map(r=>toReceipt(r,actor,epoch));
  const active=receipts.find(r=>r.outcome==='passed'&&r.completedAt>through);
  return {receipts:Object.fromEntries(receipts.map(r=>[r.receiptId,r])),
   latestMs:Math.max(epoch.at,through,receipts.at(-1)?.completedAt??-1),
   proof:active?toProof(active,actor,epoch):null};
 };
 const revoke=(actor,epoch,worldMs)=>{
  const bound=account(actor,epoch);
  if(!Number.isSafeInteger(worldMs)||worldMs<epoch.at)throw Error('invalid practice cut time');
  return transact(()=>{
   const through=Math.max(worldMs,watermark.get(...bound)?.through_ms??-1,highest.get(...bound).latest??-1);
   cut.run(...bound,through);return through;
  });
 };
 return Object.freeze({record,read,revoke,image:()=>db.serialize(),close:()=>db.close()});
}
