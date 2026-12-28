// Temporary candidate pointer/CAS over immutable public registry archives.
// This is not a deploy API or a formal storage manager. Like the existing A
// candidate object journal, each mutation requires an external pin, a checked
// chain and SQLite BEGIN IMMEDIATE / FULL synchronous commit.
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createHash,randomUUID} from 'node:crypto';
import {openPublicRegistryArchive,inspectPublicRegistryArchiveReferences,verifyPublicRegistryArchive} from './xl-map-02-a-registry-archive.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,159}$/.test(x);
const fail=m=>{throw Error(m)};
export function initialRegistryLifecyclePin(initialArchiveDigest){
 if(!sha(initialArchiveDigest))fail('Independent initial archive pin required');
 return hash({schema:'xl-map-02-public-registry-lifecycle-v1',initialArchiveDigest});
}
const entryPin=(prior,seq,from,to,requestId)=>hash({prior,seq,from,to,requestId});
const bindingDigestFor=requestId=>/^bind-[a-f0-9]{64}$/.test(requestId)?requestId.slice(5):null;
function verifyBindingReference(directory,requestId,{candidateArchiveDigest,expectedLifecyclePin,baseArchiveDigest}){
 const digest=bindingDigestFor(requestId);if(!digest)return null;
 const file=path.join(directory,digest+'.json'),fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
 try{const stat=fs.fstatSync(fd);if(!stat.isFile()||stat.size>1024*1024)fail('Invalid binding evidence file');
  const bytes=Buffer.alloc(stat.size);let at=0;while(at<bytes.length){const n=fs.readSync(fd,bytes,at,bytes.length-at,at);if(!n)fail('Incomplete binding evidence');at+=n}
  if(createHash('sha256').update(bytes).digest('hex')!==digest)fail('Candidate binding digest mismatch');
  const proof=JSON.parse(bytes.toString('utf8'));
  if(proof.schema!=='xl-map-02-public-registry-binding-v1'||proof.candidateArchiveDigest!==candidateArchiveDigest||
    proof.baseArchiveDigest!==baseArchiveDigest||proof.expectedLifecyclePin!==expectedLifecyclePin||proof.activationEligible!==false)fail('Candidate binding reference mismatch');
  return digest;
 }finally{fs.closeSync(fd)}
}
const receiptFor=r=>({seq:r.seq,requestId:r.request_id,previousLifecyclePin:r.previous_pin,lifecyclePin:r.entry_pin,
 previousArchiveDigest:r.archive_from,currentArchiveDigest:r.archive_to,bindingDigest:bindingDigestFor(r.request_id),activationEligible:false,formalPublishAuthorized:false});
function root(directory){
 if(typeof directory!=='string'||!/^\/tmp\/xl-map-02-a-registry-[A-Za-z0-9_-]+$/.test(directory)||fs.realpathSync(directory)!==directory||
  !fs.lstatSync(directory).isDirectory())fail('Explicit real temporary archive directory required');
 return directory;
}
export function openPublicRegistryLifecycle({directory,initialArchiveDigest,expectedLifecyclePin,recoveryRequest=null,readOnly=false,testFault}={}){
 directory=root(directory);
 if(!sha(initialArchiveDigest)||!sha(expectedLifecyclePin))fail('External lifecycle and initial archive pins required');
 const file=path.join(directory,'candidate-registry-lifecycle.sqlite');
 if(fs.existsSync(file)&&(!fs.lstatSync(file).isFile()||fs.lstatSync(file).isSymbolicLink()))fail('Unsafe candidate lifecycle file');
 if(!fs.existsSync(file)&&!readOnly){
   if(expectedLifecyclePin!==initialRegistryLifecyclePin(initialArchiveDigest))fail('Cannot initialize lifecycle at unknown pin');
   verifyPublicRegistryArchive({directory,expectedArchiveDigest:initialArchiveDigest});
 }
 const db=new DatabaseSync(file,{readOnly});
 try{
   db.exec('PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL;');
   if(!readOnly){
     db.exec('CREATE TABLE IF NOT EXISTS meta(id INTEGER PRIMARY KEY CHECK(id=1), initial_archive TEXT NOT NULL, current_archive TEXT NOT NULL, current_pin TEXT NOT NULL, seq INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS transitions(seq INTEGER PRIMARY KEY, request_id TEXT UNIQUE NOT NULL, previous_pin TEXT NOT NULL, archive_from TEXT NOT NULL, archive_to TEXT NOT NULL, entry_pin TEXT NOT NULL); CREATE TABLE IF NOT EXISTS leases(lease_id TEXT PRIMARY KEY, archive_digest TEXT NOT NULL, acquired_pin TEXT NOT NULL, released INTEGER NOT NULL DEFAULT 0);');
     db.exec('BEGIN IMMEDIATE');
     try{
       if(!db.prepare('SELECT 1 FROM meta WHERE id=1').get()){
         if(expectedLifecyclePin!==initialRegistryLifecyclePin(initialArchiveDigest))fail('Lifecycle initialization pin mismatch');
         // Verify also when opening an empty existing candidate DB.
         verifyPublicRegistryArchive({directory,expectedArchiveDigest:initialArchiveDigest});
         db.prepare('INSERT INTO meta VALUES (1,?,?,?,0)').run(initialArchiveDigest,initialArchiveDigest,expectedLifecyclePin);
       }
       db.exec('COMMIT');
     }catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e}
   }
   const state=()=>{
     const meta=db.prepare('SELECT * FROM meta WHERE id=1').get(),rows=db.prepare('SELECT * FROM transitions ORDER BY seq').all();
     if(!meta||meta.initial_archive!==initialArchiveDigest||meta.seq!==rows.length)fail('Candidate lifecycle chain incomplete');
     let pin=initialRegistryLifecyclePin(initialArchiveDigest),archive=initialArchiveDigest;
     const history=new Set([archive]),requests=new Set();
     for(const [i,r] of rows.entries()){
       if(r.seq!==i+1||r.previous_pin!==pin||r.archive_from!==archive||!sha(r.archive_to)||!id(r.request_id)||requests.has(r.request_id)||
         entryPin(pin,r.seq,archive,r.archive_to,r.request_id)!==r.entry_pin)fail('Candidate lifecycle chain digest mismatch');
       pin=r.entry_pin;archive=r.archive_to;history.add(archive);requests.add(r.request_id);
     }
     if(meta.current_pin!==pin||meta.current_archive!==archive)fail('Candidate lifecycle head mismatch');
     return {meta,rows,history,pin,archive};
   };
   let current=state(),recovered=null;
   if(current.pin!==expectedLifecyclePin){
     const last=current.rows.at(-1);
     if(!last||last.previous_pin!==expectedLifecyclePin||last.request_id!==recoveryRequest?.requestId||last.archive_to!==recoveryRequest?.candidateArchiveDigest)
       fail('External lifecycle head pin stale');
     recovered=receiptFor(last);
   }
   // Manifest/pin must still be readable on restart; live blob reads always
   // verify digest. All content validated when a candidate was committed.
   inspectPublicRegistryArchiveReferences({directory,expectedArchiveDigest:current.archive});
   let knownPin=current.pin;
   const currentState=()=>{const s=state();if(s.pin!==knownPin)fail('Candidate lifecycle advanced; reopen with independent pin');return s};
   const pointer=s=>({archiveDigest:s.archive,lifecyclePin:s.pin,seq:s.meta.seq,activationEligible:false,formalPublishAuthorized:false});
   const acquire=(archiveDigest,leaseId=randomUUID())=>{
     if(!sha(archiveDigest)||!id(leaseId))fail('Invalid exact archive lease');
     db.exec('BEGIN IMMEDIATE');
     try{
       const s=currentState();if(!s.history.has(archiveDigest))fail('Archive outside retained candidate history');
       const reader=openPublicRegistryArchive({directory,expectedArchiveDigest:archiveDigest,maxCachedBlobs:8,maxCachedBytes:4*1024*1024});
       db.prepare('INSERT INTO leases(lease_id,archive_digest,acquired_pin,released) VALUES(?,?,?,0)').run(leaseId,archiveDigest,s.pin);
       db.exec('COMMIT');let released=false;
       return Object.freeze({reader,leaseId,archiveDigest,release(){
        if(released)return;const result=db.prepare('UPDATE leases SET released=1 WHERE lease_id=? AND archive_digest=? AND released=0').run(leaseId,archiveDigest);
        if(result.changes!==1)fail('Unknown or already released archive lease');released=true;
       }});
     }catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e}
   };
   return Object.freeze({
     currentPointer:()=>pointer(currentState()),
     recoveredReceipt:()=>recovered?structuredClone(recovered):null,
     readSwitchReceipt(requestId){const s=currentState(),r=s.rows.find(x=>x.request_id===requestId);return r?receiptFor(r):null},
     acquireCurrentReader({leaseId}={}){return acquire(currentState().archive,leaseId)},
     acquireHistoricalReader({archiveDigest,leaseId}={}){return acquire(archiveDigest,leaseId)},
     switchCandidate({requestId,expectedLifecyclePin:expected,candidateArchiveDigest}={}){
       if(!id(requestId)||!sha(expected)||!sha(candidateArchiveDigest))fail('Explicit candidate switch request/pins required');
       // Complete validation before taking a write lock. Immutable content
       // addressing means existing bytes cannot be rewritten by A exporter.
       const verified=verifyPublicRegistryArchive({directory,expectedArchiveDigest:candidateArchiveDigest});
       db.exec('BEGIN IMMEDIATE');
       try{
         const s=state(),prior=s.rows.find(r=>r.request_id===requestId);
         if(prior){
           verifyBindingReference(directory,requestId,{candidateArchiveDigest,expectedLifecyclePin:prior.previous_pin,baseArchiveDigest:prior.archive_from});
           if(prior.archive_to!==candidateArchiveDigest||!([prior.previous_pin,prior.entry_pin,s.pin].includes(expected)))fail('Same request ID lifecycle conflict');
           db.exec('COMMIT');knownPin=s.pin;
           return {receipt:receiptFor(prior),observedCurrent:pointer(s),replayed:true,activationEligible:false};
         }
         if(s.pin!==expected||knownPin!==s.pin)fail('Stale lifecycle CAS pin');
         verifyBindingReference(directory,requestId,{candidateArchiveDigest,expectedLifecyclePin:expected,baseArchiveDigest:s.archive});
         const next=inspectPublicRegistryArchiveReferences({directory,expectedArchiveDigest:candidateArchiveDigest});
         const before=inspectPublicRegistryArchiveReferences({directory,expectedArchiveDigest:s.archive});
         if(next.pin.world!==before.pin.world||next.pin.registryDigest===before.pin.registryDigest||next.archiveDigest!==verified.archiveDigest)
           fail('Candidate archive world/revision mismatch');
         const seq=s.meta.seq+1,newPin=entryPin(s.pin,seq,s.archive,candidateArchiveDigest,requestId);
         const row={seq,request_id:requestId,previous_pin:s.pin,archive_from:s.archive,archive_to:candidateArchiveDigest,entry_pin:newPin};
         db.prepare('INSERT INTO transitions VALUES (?,?,?,?,?,?)').run(seq,requestId,s.pin,s.archive,candidateArchiveDigest,newPin);
         if(typeof testFault==='function')testFault('after-insert-before-head');
         const updated=db.prepare('UPDATE meta SET current_archive=?,current_pin=?,seq=? WHERE id=1 AND current_pin=? AND seq=?').run(candidateArchiveDigest,newPin,seq,s.pin,s.meta.seq);
         if(updated.changes!==1)fail('Candidate lifecycle CAS lost');
         db.exec('COMMIT');knownPin=newPin;
         if(typeof testFault==='function')testFault('after-commit-before-response');
         return {receipt:receiptFor(row),observedCurrent:pointer({archive:candidateArchiveDigest,pin:newPin,meta:{seq}}),replayed:false,activationEligible:false};
       }catch(e){if(db.isTransaction)db.exec('ROLLBACK');throw e}
     },
     dryRunCleanup({protectedArchiveDigests=[],protectedContentDigests=[]}={}){
       if(!Array.isArray(protectedArchiveDigests)||protectedArchiveDigests.some(x=>!sha(x))||!Array.isArray(protectedContentDigests)||protectedContentDigests.some(x=>!sha(x)))fail('Invalid caller-protected archive pins');
       const s=currentState(),leases=db.prepare('SELECT lease_id,archive_digest,acquired_pin FROM leases WHERE released=0 ORDER BY lease_id').all();
       const archivePins=new Set([...s.history,...leases.map(x=>x.archive_digest),...protectedArchiveDigests]),held=new Set();
       // Preserve all rollback/history/active leases and caller-held draft
       // archives even if orphaned. No automatic expiry or deletion.
       for(const r of s.rows){const d=verifyBindingReference(directory,r.request_id,{candidateArchiveDigest:r.archive_to,expectedLifecyclePin:r.previous_pin,baseArchiveDigest:r.archive_from});if(d)held.add(d)}
       for(const digest of protectedContentDigests){
         const file=path.join(directory,digest+'.json'),fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);
         try{const st=fs.fstatSync(fd);if(!st.isFile()||st.size>4*1024*1024)fail('Protected content file outside candidate budget');
           const bytes=Buffer.alloc(st.size);let at=0;while(at<bytes.length){const n=fs.readSync(fd,bytes,at,bytes.length-at,at);if(!n)fail('Incomplete protected content');at+=n}
           if(createHash('sha256').update(bytes).digest('hex')!==digest)fail('Invalid explicitly protected content digest');
           held.add(digest);
         }finally{fs.closeSync(fd)}
       }
       for(const archiveDigest of archivePins)for(const d of inspectPublicRegistryArchiveReferences({directory,expectedArchiveDigest:archiveDigest}).digests)held.add(d);
       const unreferenced=[];let unreferencedBytes=0;
       for(const name of fs.readdirSync(directory)){
         if(!/^[a-f0-9]{64}\.json$/.test(name)||held.has(name.slice(0,64)))continue;
         const st=fs.lstatSync(path.join(directory,name));if(!st.isFile()||st.isSymbolicLink())continue;
         unreferenced.push(name.slice(0,64));unreferencedBytes+=st.size;
       }
       if(currentState().pin!==s.pin)fail('Candidate pointer changed during cleanup planning');
       return {scope:'dry-run-temporary-registry-cleanup-only',current:pointer(s),retainedArchiveDigests:[...archivePins].sort(),activeLeases:leases,
         retainedBlobCount:held.size,unreferencedDigests:unreferenced.sort(),unreferencedBytes,deletedCount:0,activationEligible:false};
     },
     close(){db.close()}
   });
 }catch(e){db.close();throw e}
}
