// Node local adapter for the independently approved synthetic ledger.
import {createHash} from 'node:crypto';
import {approvedLifecycleEvidence,planPopulationLifecycleTransition,isolatedPopulationLifecycleStore} from './world63-occupation-lifecycle.mjs';
import {populationBatchScope,populationBatchClockScope,nat,name,bad,json,adoption,census,protectedClock,monotonic,validDefinition,eventFor} from './world63-occupation-lifecycle-batch-contract.mjs';
export {populationBatchScope,populationBatchClockScope};
export const approvedPopulationBatchOwner=Symbol('trusted-population-batch-owner');
const maxPerRun=32;
const hash=v=>createHash('sha256').update(json(v)).digest('hex');
const queueTables=['isolated_pop_batch_meta','isolated_pop_batches','isolated_pop_batch_steps'];
function isolatedQueue(db){return db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().every(x=>queueTables.includes(x.name))}
function tx(db,fn){
 db.exec('BEGIN IMMEDIATE');
 try{const result=fn();db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}
}
export function openPopulationBatchRunner({queueDb,ledgerDb,seed,readAuthoritativeClock},authority){
 if(authority!==approvedPopulationBatchOwner||!queueDb||!ledgerDb||queueDb===ledgerDb||typeof readAuthoritativeClock!=='function')throw Error('dedicated batch authority required');
 const admission=adoption(seed);if(!admission)throw Error('complete approved national model cohort seed required');
 const baseline=structuredClone(seed),seedHash=hash(baseline),epoch=baseline.epoch;
 if(!isolatedQueue(queueDb))throw Error('not a dedicated batch queue');
 // If two distinct wrappers reference the same file, creating the first
 // schema must prevent the other from opening, rather than mixing tables.
 const queuePath=queueDb.prepare('PRAGMA database_list').all().find(x=>x.name==='main')?.file;
 const ledgerPath=ledgerDb.prepare('PRAGMA database_list').all().find(x=>x.name==='main')?.file;
 if(queuePath&&ledgerPath&&queuePath===ledgerPath)throw Error('queue and ledger must be separate databases');
 const ledger=isolatedPopulationLifecycleStore(ledgerDb,baseline,approvedLifecycleEvidence);
 if(!isolatedQueue(queueDb))throw Error('queue and ledger must be separate databases');
 queueDb.exec(`CREATE TABLE IF NOT EXISTS isolated_pop_batch_meta(id INTEGER PRIMARY KEY CHECK(id=1),epoch TEXT NOT NULL,seed_hash TEXT NOT NULL,clock_floor TEXT);
 CREATE TABLE IF NOT EXISTS isolated_pop_batches(id TEXT PRIMARY KEY,definition TEXT NOT NULL,clock TEXT NOT NULL,state TEXT NOT NULL CHECK(state IN ('queued','complete')),first_rev INTEGER NOT NULL,last_rev INTEGER NOT NULL,first_hash TEXT NOT NULL,last_hash TEXT NOT NULL,summary TEXT);
 CREATE TABLE IF NOT EXISTS isolated_pop_batch_steps(batch_id TEXT NOT NULL,idx INTEGER NOT NULL,command TEXT NOT NULL,before_hash TEXT NOT NULL,after_hash TEXT NOT NULL,receipt TEXT NOT NULL,done INTEGER NOT NULL DEFAULT 0 CHECK(done IN (0,1)),PRIMARY KEY(batch_id,idx));`);
 let meta=queueDb.prepare('SELECT * FROM isolated_pop_batch_meta WHERE id=1').get();
 if(!meta){if(hash(ledger.read())!==seedHash)throw Error('new queue cannot adopt an already changed ledger');
  queueDb.prepare('INSERT INTO isolated_pop_batch_meta VALUES(1,?,?,NULL)').run(epoch,seedHash);meta={epoch,seed_hash:seedHash};}
 if(meta.epoch!==epoch||meta.seed_hash!==seedHash)throw Error('batch ledger seed mismatch');
 const safe=()=>isolatedQueue(queueDb)&&queueDb.prepare('SELECT count(*) n FROM isolated_pop_batch_meta WHERE id=1 AND epoch=? AND seed_hash=?').get(epoch,seedHash).n===1;
 const row=id=>queueDb.prepare('SELECT * FROM isolated_pop_batches WHERE id=?').get(id);
 const queued=()=>queueDb.prepare("SELECT * FROM isolated_pop_batches WHERE state='queued' ORDER BY first_rev LIMIT 2").all();
 const tail=()=>queueDb.prepare('SELECT state,last_rev,last_hash,clock FROM isolated_pop_batches ORDER BY last_rev DESC LIMIT 1').get();
 const clock=()=>protectedClock(readAuthoritativeClock(),epoch);
 const floor=()=>{const v=queueDb.prepare('SELECT clock_floor FROM isolated_pop_batch_meta WHERE id=1').get().clock_floor;return v&&JSON.parse(v);};
 const recordClock=c=>queueDb.prepare('UPDATE isolated_pop_batch_meta SET clock_floor=? WHERE id=1').run(json(c));
 const progress=r=>{if(!r)return bad('unknown-batch');
  const steps=queueDb.prepare('SELECT idx,receipt,done FROM isolated_pop_batch_steps WHERE batch_id=? ORDER BY idx').all(r.id);
  return {ok:true,scope:populationBatchScope,formal:false,synthetic:true,batchId:r.id,state:r.state,clock:JSON.parse(r.clock),
   planned:steps.length,applied:steps.filter(x=>x.done).length,firstRevision:r.first_rev,lastRevision:r.last_rev,
   results:steps.filter(x=>x.done).map(x=>({step:x.idx,...JSON.parse(x.receipt)})),summary:r.summary?JSON.parse(r.summary):null};
 };
 function inspect(id,permit){if(permit!==authority||!safe()||!name(id,72))return bad('isolated-authority-required');
  try{ledger.read();return progress(row(id))}catch{return bad('batch-read-unavailable')}}
 function read(permit){if(permit!==authority||!safe())return bad('isolated-authority-required');
  try{const current=ledger.read();return {ok:true,scope:populationBatchScope,formal:false,synthetic:true,epoch,revision:current.revision,
    ...census(current,baseline),pendingBatchIds:queued().map(x=>x.id)};}catch{return bad('batch-read-unavailable')}}
 function enqueue(definition,permit){
  if(permit!==authority)return bad('isolated-authority-required');
  try{return tx(queueDb,()=>{
   if(!safe()||!validDefinition(definition,epoch))return bad('invalid-isolated-batch');
   const previous=row(definition.batchId),command=json(definition);
   if(previous)return previous.definition===command?{...progress(previous),replay:true}:bad('batch-id-conflict');
   if(queued().length)return bad('prior-batch-incomplete');
   const current=ledger.read(),last=tail(),observed=clock();
   if(current.revision!==definition.expectedRevision||hash(current)!==(last?.last_hash??seedHash))return bad('ledger-revision-or-owner-changed');
   if(!monotonic(observed,floor())||!monotonic(observed,last&&JSON.parse(last.clock))||observed.worldMs<definition.events.at(-1).dueWorldMs)return bad('clock-not-ready');
   const steps=[];let next=current;const refs=new Set();
   for(const [i,step] of definition.events.entries()){
    const p=eventFor(next,definition,step,i,observed);
    if(!p)return bad('unknown-cohort');
    const planned=planPopulationLifecycleTransition(next,p.intent,p.evidence,approvedLifecycleEvidence);
    if(!planned.ok)return {...bad(planned.reason),failedStep:i};
    // A prior consumption remains enforced by the original ledger. Reject
    // source duplication even at queue preflight, before any state change.
    for(const ref of planned.evidenceRefs){
     if(refs.has(ref)||ledgerDb.prepare('SELECT 1 FROM isolated_pop_lifecycle_sources WHERE ref=?').get(ref))return {...bad('source-event-already-consumed'),failedStep:i};
     refs.add(ref);
    }
    steps.push({command:json(p),before:hash(next),after:hash(planned.next),receipt:json(planned.receipt)});
    next=planned.next;
   }
   census(next,baseline);
   queueDb.prepare("INSERT INTO isolated_pop_batches VALUES(?,?,?,'queued',?,?,?,?,NULL)").run(definition.batchId,command,json(observed),current.revision,next.revision,hash(current),hash(next));
   const add=queueDb.prepare('INSERT INTO isolated_pop_batch_steps(batch_id,idx,command,before_hash,after_hash,receipt) VALUES(?,?,?,?,?,?)');
   steps.forEach((s,i)=>add.run(definition.batchId,i,s.command,s.before,s.after,s.receipt));
   recordClock(observed);
   return progress(row(definition.batchId));
  })}catch{return bad('batch-enqueue-unavailable')}
 }
 function advance(batchId,limit,permit){
  if(permit!==authority||!name(batchId,72)||!nat(limit,1,maxPerRun))return bad('invalid-advance-permit');
  try{
   for(let run=0;run<limit;run++){
    const outcome=tx(queueDb,()=>{
     if(!safe())return bad('not-a-dedicated-queue');
     const b=row(batchId);if(!b)return bad('unknown-batch');
     if(b.state==='complete')return {...progress(b),replay:true};
     const active=queued();if(active.length!==1||active[0].id!==batchId)return bad('batch-order-changed');
     const observed=clock(),anchor=JSON.parse(b.clock);
     if(!monotonic(observed,anchor)||!monotonic(observed,floor()))return bad('clock-reversed-or-paused');
     const step=queueDb.prepare('SELECT * FROM isolated_pop_batch_steps WHERE batch_id=? AND done=0 ORDER BY idx LIMIT 1').get(batchId);
     if(!step)return bad('missing-batch-step');
     const currentHash=hash(ledger.read());
     if(currentHash!==step.before_hash&&currentHash!==step.after_hash)return bad('ledger-state-changed');
     const p=JSON.parse(step.command),result=ledger.apply(p.intent,p.evidence,approvedLifecycleEvidence);
     if(!result.ok)return result;
     if(hash(ledger.read())!==step.after_hash||json(result.receipt)!==step.receipt)return bad('ledger-receipt-mismatch');
     // Queue commit can crash after ledger commit. Original ledger replay is
     // exact and source-unique, so the next owner marks this same step once.
     queueDb.prepare('UPDATE isolated_pop_batch_steps SET done=1 WHERE batch_id=? AND idx=? AND done=0').run(batchId,step.idx);
     recordClock(observed);
     if(!queueDb.prepare('SELECT 1 FROM isolated_pop_batch_steps WHERE batch_id=? AND done=0').get(batchId)){
      const current=ledger.read();if(hash(current)!==b.last_hash||current.revision!==b.last_rev)throw Error('incomplete final state');
      queueDb.prepare("UPDATE isolated_pop_batches SET state='complete',summary=? WHERE id=? AND state='queued'").run(json(census(current,baseline)),batchId);
      return progress(row(batchId));
     }
     return {ok:true,more:true};
    });
    if(!outcome.more)return outcome;
   }
   return inspect(batchId,permit);
  }catch{return bad('batch-advance-unavailable')}
 }
 return {enqueue,advance,inspect,read};
}

