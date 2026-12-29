// Durable *temporary candidate* SQLite journal; never point at D1, a game
// database, a production path or real player data. No host routes, activation,
// deployment or rights. Original candidate store remains authoritative for
// local evidence validation; this only adds commit/recovery semantics.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {existsSync,lstatSync,realpathSync} from 'node:fs';
import {join,basename} from 'node:path';
import {createShadowObjectStore,restoreShadowObjectStore,objectArchivePin} from './xl-map-02-a-object-delta.mjs';
const hash=s=>createHash('sha256').update(s,'utf8').digest('hex');
const fail=m=>{throw Error(m)};
const isSha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const digest=x=>hash(JSON.stringify(x));
const exactDir=path=>{
 if(typeof path!=='string'||!path.startsWith('/tmp/xl-map-02-a-journal-')||!lstatSync(path).isDirectory()||
   realpathSync(path)!==path||!basename(path).startsWith('xl-map-02-a-journal-'))fail('Explicit temporary object journal directory required');
 return path;
};
export function initialObjectJournalPin(baseSnapshotDigest){
 if(!isSha(baseSnapshotDigest))fail('Invalid object baseline pin');
 return digest({schema:'xl-map-02-shadow-object-journal-v1',baseSnapshotDigest,seq:0});
}
function entryPin(previousPin,seq,requestId,archiveDigest,receiptDigest){
 return digest({schema:'xl-map-02-shadow-object-journal-entry-v1',previousPin,seq,requestId,archiveDigest,receiptDigest});
}
const coreRequest=q=>({expectedBaseDigest:q.expectedBaseDigest,requestId:q.requestId,operations:q.operations,declaredDistricts:[...q.declaredDistricts].sort()});
export function openShadowObjectJournal({directory,manifest,baseSnapshot,verifyOwnerRecord,expectedJournalPin,
  recoveryRequest,maxStages=8,maxArchiveBytes=64*1024*1024,readOnly=false,testFault}={}){
 const dbPath=join(exactDir(directory),'candidate-journal.sqlite');
 if(existsSync(dbPath)&&(!lstatSync(dbPath).isFile()||lstatSync(dbPath).isSymbolicLink()))fail('Unsafe candidate journal file');
 if(!isSha(expectedJournalPin))fail('External journal pin required');
 const initialPin=initialObjectJournalPin(baseSnapshot.snapshotDigest);
 const existed=existsSync(dbPath);
 if(!existed&&(readOnly||expectedJournalPin!==initialPin))fail('New journal requires exact initial external pin');
 const db=new DatabaseSync(dbPath,{readOnly});
 try{
   db.exec('PRAGMA busy_timeout=3000;');
   if(!readOnly)db.exec('PRAGMA synchronous=FULL;');
   if(!existed){
     db.exec('BEGIN IMMEDIATE');
     try{
       db.exec(`CREATE TABLE meta(id INTEGER PRIMARY KEY CHECK(id=1), schema TEXT NOT NULL,base_digest TEXT NOT NULL,seq INTEGER NOT NULL,journal_pin TEXT NOT NULL);
       CREATE TABLE entries(seq INTEGER PRIMARY KEY,previous_pin TEXT NOT NULL,journal_pin TEXT NOT NULL UNIQUE,request_id TEXT NOT NULL UNIQUE,archive_digest TEXT NOT NULL,receipt_digest TEXT NOT NULL,archive_text TEXT NOT NULL);`);
       db.prepare('INSERT INTO meta VALUES(1,?,?,0,?)').run('xl-map-02-shadow-object-journal-v1',baseSnapshot.snapshotDigest,initialPin);
       db.exec('COMMIT');
     }catch(e){db.exec('ROLLBACK');throw e;}
   }
   function readState(){
     const meta=db.prepare('SELECT * FROM meta WHERE id=1').get();
     if(!meta||meta.schema!=='xl-map-02-shadow-object-journal-v1'||meta.base_digest!==baseSnapshot.snapshotDigest||
       !Number.isSafeInteger(meta.seq)||meta.seq<0||meta.seq>maxStages)fail('Invalid journal baseline or capacity');
     const rows=db.prepare('SELECT * FROM entries ORDER BY seq').all();
     if(rows.length!==meta.seq)fail('Incomplete object journal');
     const store=createShadowObjectStore({manifest,baseSnapshot,verifyOwnerRecord,maxStages,maxArchiveBytes});
     let previous=initialPin;
     for(let i=0;i<rows.length;i++){
       const r=rows[i];
       if(r.seq!==i+1||r.previous_pin!==previous||
         r.archive_digest!==objectArchivePin(r.archive_text)||
         r.journal_pin!==entryPin(previous,r.seq,r.request_id,r.archive_digest,r.receipt_digest))fail('Object journal chain mismatch');
       // Reuse exact existing archive pin/owner/plan/receipt validation.
       const {receipt}=restoreShadowObjectStore(r.archive_text,{expectedArchiveDigest:r.archive_digest,manifest,baseSnapshot,verifyOwnerRecord,maxStages,maxArchiveBytes});
       if(receipt.requestId!==r.request_id||digest(receipt)!==r.receipt_digest)fail('Object journal receipt mismatch');
       const payload=JSON.parse(r.archive_text).payload;
       const common=store.stageObjectDelta(payload);
       if(digest(common)!==r.receipt_digest)fail('Object journal replay mismatch');
       previous=r.journal_pin;
     }
     if(meta.journal_pin!==previous)fail('Object journal head mismatch');
     return {meta,rows,store};
   }
   function sameRequest(state,row,q){
     const payload=JSON.parse(row.archive_text).payload;
     if(digest(coreRequest(payload))!==digest(coreRequest(q)))fail('Object journal same-ID conflict');
     const rec=state.store.stageObjectDelta(q);
     if(digest(rec)!==row.receipt_digest)fail('Object journal replay mismatch');
     return rec;
   }
   // Validate a consistent read transaction; never read a partially updated
   // index while another process commits its candidate.
   function consistentRead(){
     db.exec('BEGIN');
     try{const state=readState();db.exec('COMMIT');return state}
     catch(e){db.exec('ROLLBACK');throw e}
   }
   const opened=consistentRead();
   let recoveredReceipt=null;
   if(opened.meta.journal_pin!==expectedJournalPin){
     // Only the immediately following, exact same caller request can recover
     // a lost response from the externally pinned parent. Any other moved
     // journal remains rejected; current pin is not inferred from local disk.
     const last=opened.rows.at(-1);
     if(!recoveryRequest||!last||last.previous_pin!==expectedJournalPin||last.request_id!==recoveryRequest.requestId)
       fail('External journal pin mismatch');
     recoveredReceipt=sameRequest(opened,last,recoveryRequest);
   }
   let knownPin=opened.meta.journal_pin,knownState=opened;
   // Validated state is immutable in-memory. Read calls check the disk head
   // but serve only that pinned copy; never rehydrate every archive per read.
   // Every mutation revalidates disk chain before CAS.
   const guardRead=()=>{
     const meta=db.prepare('SELECT * FROM meta WHERE id=1').get();
     if(!meta||meta.journal_pin!==knownPin||meta.seq!==knownState.meta.seq||meta.base_digest!==baseSnapshot.snapshotDigest)
       fail('Journal advanced; re-open with external pin');
     return knownState;
   };
   return Object.freeze({
     currentJournalPin:()=>knownPin,
     recoveredReceipt:()=>recoveredReceipt?structuredClone(recoveredReceipt):null,
     stage({expectedJournalPin:expected,...q}={}){
       if(!isSha(expected))fail('External journal pin required');
       db.exec('BEGIN IMMEDIATE');
       try{
         const state=readState(),prior=state.rows.find(r=>r.request_id===q.requestId);
         if(prior&&(expected===state.meta.journal_pin||expected===prior.previous_pin)){
           const receipt=sameRequest(state,prior,q);
           db.exec('COMMIT');knownPin=state.meta.journal_pin;knownState=state;
           return {receipt,journalPin:knownPin,seq:state.meta.seq,replayed:true,activationEligible:false};
         }
         if(expected!==state.meta.journal_pin||knownPin!==state.meta.journal_pin)fail('Stale journal CAS pin');
         const receipt=state.store.stageObjectDelta(q);
         const archiveText=state.store.archive(receipt.stageId),archiveDigest=objectArchivePin(archiveText),receiptDigest=digest(receipt);
         const seq=state.meta.seq+1,journalPin=entryPin(expected,seq,q.requestId,archiveDigest,receiptDigest);
         db.prepare('INSERT INTO entries VALUES(?,?,?,?,?,?,?)').run(seq,expected,journalPin,q.requestId,archiveDigest,receiptDigest,archiveText);
         if(typeof testFault==='function')testFault('after-insert-before-head');
         const cas=db.prepare('UPDATE meta SET seq=?,journal_pin=? WHERE id=1 AND seq=? AND journal_pin=?').run(seq,journalPin,state.meta.seq,expected);
         if(cas.changes!==1)fail('Journal CAS lost');
         db.exec('COMMIT');knownPin=journalPin;
         knownState={...state,meta:{...state.meta,seq,journal_pin:journalPin},rows:[...state.rows,{seq,previous_pin:expected,journal_pin:journalPin,
           request_id:q.requestId,archive_digest:archiveDigest,receipt_digest:receiptDigest,archive_text:archiveText}]};
         if(typeof testFault==='function')testFault('after-commit-before-response');
         return {receipt,journalPin,seq,replayed:false,activationEligible:false};
       }catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e;}
     },
     planObjectDelta(q){return guardRead().store.planObjectDelta(q)},
     validateObjectDelta(q){return guardRead().store.validateObjectDelta(q)},
     readStageReceipt(id){return guardRead().store.readStageReceipt(id)},
     archive(id){return guardRead().store.archive(id)},
     rollbackReference(id){return guardRead().store.rollbackReference(id)},
     readObject(q){return guardRead().store.readObject(q)},
     readDistrict(q){return guardRead().store.readDistrict(q)},
     receipt(requestId){const {rows,store}=guardRead();const row=rows.find(x=>x.request_id===requestId);return row?store.readStageReceipt(JSON.parse(row.archive_text).payload.receipt.stageId):null},
     stats(){const s=guardRead();return {seq:s.meta.seq,entries:s.rows.length,journalPin:s.meta.journal_pin,baseSnapshotDigest:s.meta.base_digest}},
     close(){db.close()}
   });
 }catch(e){db.close();throw e;}
}
