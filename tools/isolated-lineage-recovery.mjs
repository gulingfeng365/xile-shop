// Laboratory-only recovery drill. Both stores are :memory: and no bindings
// or I/O callbacks are accepted from callers. Never restore a shared DB here.
import {isDeepStrictEqual} from 'node:util';
import {sandbox} from '../development/society/preview.mjs';
import {readClock} from '../development/society/worker.mjs';
import {readState} from '../development/society/storage.mjs';
import {readWorld63Epoch} from '../development/society/world63-visual-return.mjs';
import {shiftMs} from '../site/city2d-jobs.js';
import {createIsolatedLineageHomeFixture} from './isolated-lineage-home-transaction.mjs';

const natural=n=>Number.isSafeInteger(n)&&n>=0;
const stop=reason=>Object.freeze({status:'held',reason});
const terminal=p=>p?.deceased===true||p?.lifeStatus==='deceased'||p?.incident?.stage==='dead';
const inverseBody=p=>{
 const {cid,generation,health,lifeStatus,deceased,incident,...same}=structuredClone(p);
 if(same.leasedHomeBuild)delete same.leasedHomeBuild.leaseKey;
 return same
};
const rowsEqual=(x,y)=>x==null||y==null?x===y:isDeepStrictEqual(JSON.parse(JSON.stringify(x)),JSON.parse(JSON.stringify(y)));
export const isolatedRecoveryWindowMs=300000;
const rehearsalProofs=new WeakMap();
// Only the completed local SQLite rehearsal can mint a handle. This read
// exports status, not a backup object, identity, secret, or action.
export function checkIsolatedRecoveryEvidence(handle,{uid,cid,generation,epoch,version,worldMs}={}){
 const m=handle&&(typeof handle==='object'||typeof handle==='function')?rehearsalProofs.get(handle):null;
 if(!m)return 'missing';
 if(uid!==m.uid||cid!==m.cid||generation!==m.generation||epoch?.request_id!==m.epoch||
    epoch?.world_ms!==m.epochMs||version!==m.version)return 'scope-mismatch';
 if(!natural(worldMs)||worldMs<m.worldMs||worldMs>=m.expires||performance.now()-m.localIssued>=isolatedRecoveryWindowMs)
  return 'expired';
 return 'verified-isolated';
}
const walletSql=`SELECT u.balance,b.deposit,b.frozen,
 (SELECT count(*) FROM bank_events r WHERE r.user_id=u.id) AS bank_n,
 (SELECT count(*) FROM wallet_ledger r WHERE r.user_id=u.id) AS wallet_n,
 (SELECT count(*) FROM orders r WHERE r.user_id=u.id) AS orders_n
 FROM users u JOIN bank_accounts b ON b.user_id=u.id WHERE u.id=?`;

export function createIsolatedLineageRecoveryFixture(initial){
 const fixture=createIsolatedLineageHomeFixture(initial),{env}=fixture,db=env.XILE_DB;
 const memo=new Map();
 const wallet=uid=>db.prepare(walletSql).bind(uid).first();
 const person=uid=>db.prepare("SELECT revision,body FROM society_entities WHERE kind='people' AND entity_id=?").bind(uid).first();
 const receipts=uid=>db.prepare("SELECT * FROM society_receipts WHERE actor=? OR actor='' ORDER BY version,actor,request_id").bind(uid).all();
 const receipt=(uid,req)=>db.prepare('SELECT * FROM society_receipts WHERE actor=? AND request_id=?').bind(uid,req).first();
 const rowKey=event=>'isolated-lineage-home:'+event,undoKey=event=>'isolated-lineage-undo:'+event;
 async function capture(uid){
  const head=await db.prepare('SELECT version,body FROM society_world WHERE singleton=1').first();
  const row=await person(uid),epoch=await readWorld63Epoch(db);
  if(!row||!epoch||!head||!terminal(JSON.parse(row.body)))return stop('pre-terminal-evidence');
  const history=(await receipts(uid)).results.filter(r=>r.version<=head.version);
  const money=await wallet(uid);
  if(!money||Object.values(money).some(v=>!natural(v)))return stop('wallet-evidence');
  const current=await db.prepare('SELECT version FROM society_world WHERE singleton=1').first();
  if(current?.version!==head.version)return stop('backup-view-changed');
  // Rehydrate the actual schema in an independent SQLite memory store. Raw
  // backups are loaded, never re-posted as receipts (which would pay twice).
  const probe=sandbox(':memory:'),scratch=probe.db;
  try{
   const triggers=scratch.prepare("SELECT name,sql FROM sqlite_schema WHERE type='trigger' AND name IN ('society_guard','society_post')").all();
   if(triggers.length!==2)return stop('backup-schema');
   scratch.exec('BEGIN IMMEDIATE');
   try{
    for(const t of triggers)scratch.exec('DROP TRIGGER '+t.name);
    scratch.prepare('INSERT INTO society_world VALUES(1,?,?)').run(head.version,head.body);
    scratch.prepare("INSERT INTO society_entities VALUES('people',?,?,?)").run(uid,row.revision,row.body);
    for(const r of history)scratch.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)')
     .run(r.actor,r.request_id,r.command,r.delta,r.version,r.world_ms);
    for(const t of triggers)scratch.exec(t.sql);
    scratch.exec('COMMIT');
   }catch(error){scratch.exec('ROLLBACK');throw error}
   const restored=await readState(probe.XILE_DB),restoredEpoch=await readWorld63Epoch(probe.XILE_DB);
   const restoredRows=scratch.prepare('SELECT * FROM society_receipts ORDER BY version,actor,request_id').all();
   if(restored.version!==head.version||restored.previous.get('people/'+uid)!==row.body||
    !rowsEqual(epoch,restoredEpoch)||!rowsEqual(history,restoredRows)||
    scratch.prepare('SELECT count(*) n FROM bank_accounts').get().n!==0)return stop('backup-restore-mismatch');
  }finally{scratch.close()}
  const token=crypto.randomUUID();memo.set(token,{uid,head,row,epoch,money});
  return {status:'scoped-backup-restored',token};
 }
 async function seal(uid,token,event){
  const b=memo.get(token);
  if(b?.uid!==uid||b.forward)return stop('backup-scope');
  const world=await readState(db),epoch=await readWorld63Epoch(db),post=await person(uid),forward=await receipt(uid,rowKey(event));
  if(!epoch||!rowsEqual(epoch,b.epoch)||!forward||forward.delta!==0||forward.version!==world.version||
     forward.version<=b.head.version||post?.revision!==forward.version)return stop('forward-receipt');
  let action;try{action=JSON.parse(forward.command)}catch{return stop('forward-receipt')}
  const old=JSON.parse(b.row.body),p=JSON.parse(post.body);
  if(action.type!=='isolatedLineageHome'||action.event!==event||action.fromCid!==old.cid||action.toCid!==p.cid||
    action.generation!==p.generation||p.generation!==old.generation+1||terminal(p)||
    action.epoch!==epoch.request_id||action.epochMs!==epoch.world_ms||!isDeepStrictEqual(inverseBody(old),inverseBody(p)))
   return stop('identity-scope');
  if(action.vehicleInstanceId||old.caravan||p.caravan)return stop('parking-needs-own-approval');
  const money=await wallet(uid);
  if(!rowsEqual(money,b.money))return stop('new-personal-activity');
  b.forward={event,action,version:forward.version,post,money};
  return {status:'sealed'};
 }
 async function undo({uid,token,scope='role-only'}={}){
  if(scope!=='role-only')return stop('global-rollback-not-supported');
  const b=memo.get(token),f=b?.forward;
  if(b?.uid!==uid||!f)return stop('backup-scope');
  const already=await receipt(uid,undoKey(f.event));
  if(already)return already.command===JSON.stringify({type:'isolatedLineageUndo',event:f.event,forwardVersion:f.version})&&
   already.delta===0?{status:'already-restored'}:stop('inverse-receipt');
  for(let tries=0;tries<3;tries++){
   const s=await readState(db),epoch=await readWorld63Epoch(db),current=await person(uid),now=await readClock(env);
   if(!rowsEqual(epoch,b.epoch)||now.paused)return stop('world-scope');
   const moved=await db.prepare('SELECT 1 AS newer FROM society_receipts WHERE actor=? AND version>? LIMIT 1').bind(uid,f.version).first();
   if(moved||!rowsEqual(f.money,await wallet(uid)))return stop('new-personal-activity');
   if(current?.revision!==f.post.revision||current.body!==f.post.body)return stop('character-changed-after-forward');
   const lease=JSON.parse(current.body).lease;
   if(!natural(lease?.until)||lease.until<=Math.max(s.state.tick,Math.floor(now.worldMs/shiftMs)))return stop('lease-expired');
   const req=undoKey(f.event),command=JSON.stringify({type:'isolatedLineageUndo',event:f.event,forwardVersion:f.version}),version=s.version+1;
   try{
    await db.batch([
     db.prepare(`INSERT INTO society_receipts SELECT ?,?,?,0,?,? WHERE EXISTS(
      SELECT 1 FROM society_entities p JOIN society_world w ON w.singleton=1
      WHERE p.kind='people' AND p.entity_id=? AND p.revision=? AND p.body=? AND w.version=?)
      AND NOT EXISTS(SELECT 1 FROM society_receipts WHERE actor=? AND version>?)
      AND EXISTS(SELECT 1 FROM (${walletSql}) a WHERE a.balance=? AND a.deposit=? AND a.frozen=?
       AND a.bank_n=? AND a.wallet_n=? AND a.orders_n=?)`)
      .bind(uid,req,command,version,now.worldMs,uid,current.revision,current.body,s.version,uid,f.version,uid,
       f.money.balance,f.money.deposit,f.money.frozen,f.money.bank_n,f.money.wallet_n,f.money.orders_n),
     db.prepare(`UPDATE society_entities SET body=?,revision=? WHERE kind='people' AND entity_id=?
      AND EXISTS(SELECT 1 FROM society_receipts WHERE actor=? AND request_id=? AND version=?)`)
      .bind(b.row.body,version,uid,uid,req,version),
     db.prepare(`UPDATE society_world SET version=? WHERE singleton=1 AND EXISTS(
      SELECT 1 FROM society_receipts WHERE actor=? AND request_id=? AND version=?)`).bind(version,uid,req,version)
    ]);
   }catch(err){
    if(/society_conflict|UNIQUE constraint/.test(String(err)))continue;
    return stop('inverse-transaction-rolled-back');
   }
   const committed=await receipt(uid,req);
   if(committed?.version===version&&committed.command===command)return {status:'scoped-restore-committed'};
  }
  return stop('latest-state-changed');
 }
 async function recoveryEvidence(uid,token){
  const b=memo.get(token),f=b?.forward;
  if(b?.uid!==uid||!f)return null;
  const reversed=await receipt(uid,undoKey(f.event)),s=await readState(db),epoch=await readWorld63Epoch(db);
  const target=await person(uid),clock=await readClock(env);
  if(!reversed||reversed.delta!==0||reversed.version!==s.version||target?.revision!==reversed.version||
     target.body!==b.row.body||!rowsEqual(epoch,b.epoch)||clock.paused||clock.worldMs<reversed.world_ms||
     clock.worldMs>=reversed.world_ms+isolatedRecoveryWindowMs||
     reversed.command!==JSON.stringify({type:'isolatedLineageUndo',event:f.event,forwardVersion:f.version}))return null;
  if(b.proof)return b.proof;
  const old=JSON.parse(b.row.body),handle=Object.freeze(Object.create(null));
  rehearsalProofs.set(handle,{uid,cid:old.cid,generation:old.generation,epoch:epoch.request_id,epochMs:epoch.world_ms,
   version:reversed.version,worldMs:reversed.world_ms,expires:reversed.world_ms+isolatedRecoveryWindowMs,localIssued:performance.now()});
  b.proof=handle;
  return handle;
 }
 return {...fixture,capture,seal,undo,recoveryEvidence};
}
