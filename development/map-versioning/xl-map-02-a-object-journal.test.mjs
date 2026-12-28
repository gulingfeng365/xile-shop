import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {spawn,spawnSync} from 'node:child_process';
import {manifest,base,owner,stage,before,visual,declared} from './xl-map-02-a-object-delta-fixture.mjs';
import {initialObjectJournalPin,openShadowObjectJournal} from './xl-map-02-a-object-journal.mjs';
const pin=initialObjectJournalPin(base.snapshotDigest);
const opts=directory=>({directory,manifest,baseSnapshot:base,verifyOwnerRecord:owner,expectedJournalPin:pin});
const tmp=()=>fs.mkdtempSync('/tmp/xl-map-02-a-journal-');
const cleanup=directory=>fs.rmSync(directory,{recursive:true,force:true});
test('durable temp SQLite candidate journal CAS, same-ID replay, intact old refs and external pin',()=>{
 const directory=tmp();
 let first,stale,reopen;
 try{
   first=openShadowObjectJournal(opts(directory));
   stale=openShadowObjectJournal(opts(directory));
   const result=first.stage({...stage,expectedJournalPin:pin});
   assert.equal(result.seq,1);assert.equal(result.replayed,false);assert.equal(result.activationEligible,false);
   assert.equal(first.stats().entries,1);
   const replay=stale.stage({...stage,expectedJournalPin:pin});
   assert.equal(replay.replayed,true);assert.deepEqual(replay.receipt,result.receipt);assert.equal(replay.journalPin,result.journalPin);
   const different={...stage,requestId:'different-stale',operations:[stage.operations[1]],declaredDistricts:[visual.districtIds[0]]};
   assert.throws(()=>stale.stage({...different,expectedJournalPin:pin}),/Stale/);
   assert.throws(()=>stale.stage({...different,requestId:stage.requestId,expectedJournalPin:pin}),/same-ID conflict/);
   for(const s of base.shards)assert.deepEqual(first.readDistrict({snapshotDigest:base.snapshotDigest,districtId:s.districtId}),s);
   for(const r of base.objects)assert.deepEqual(first.readObject({snapshotDigest:base.snapshotDigest,id:r.id}),r);
   first.close();first=null;stale.close();stale=null;
   assert.throws(()=>openShadowObjectJournal(opts(directory)),/External journal pin mismatch/);
   reopen=openShadowObjectJournal({...opts(directory),expectedJournalPin:result.journalPin});
   assert.deepEqual(reopen.receipt(stage.requestId),result.receipt);
   assert.ok(reopen.readObject({snapshotDigest:result.receipt.candidateSnapshotDigest,id:visual.id}));
   assert.throws(()=>reopen.stage({...stage,expectedJournalPin:'f'.repeat(64)}),/Stale/);
 } finally{first?.close();stale?.close();reopen?.close();cleanup(directory)}
});
test('injected disk failure before head, actual read-only SQLite denial and lost post-commit response after distinct process restart',()=>{
 const directory=tmp();
 let journal,reopen,readOnly;
 try{
   journal=openShadowObjectJournal({...opts(directory),testFault:phase=>{if(phase==='after-insert-before-head')throw Error('isolated simulated disk write failure')}});
   assert.throws(()=>journal.stage({...stage,expectedJournalPin:pin}),/simulated disk write/);
   assert.deepEqual(journal.stats(),{seq:0,entries:0,journalPin:pin,baseSnapshotDigest:base.snapshotDigest});
   journal.close();journal=null;
   const crash=spawnSync(process.execPath,['--input-type=module','-e',`
     import {manifest,base,owner,stage} from './development/map-versioning/xl-map-02-a-object-delta-fixture.mjs';
     import {openShadowObjectJournal} from './development/map-versioning/xl-map-02-a-object-journal.mjs';
     const j=openShadowObjectJournal({directory:process.argv[1],manifest,baseSnapshot:base,verifyOwnerRecord:owner,expectedJournalPin:process.argv[2],
       testFault:phase=>{if(phase==='after-insert-before-head')process.exit(74)}});
     j.stage({...stage,expectedJournalPin:process.argv[2]});
   `,directory,pin],{cwd:new URL('../../',import.meta.url),encoding:'utf8',timeout:30000});
   assert.equal(crash.status,74,crash.stderr);
   journal=openShadowObjectJournal(opts(directory));assert.equal(journal.stats().entries,0);journal.close();journal=null;
   readOnly=openShadowObjectJournal({...opts(directory),readOnly:true});
   assert.throws(()=>readOnly.stage({...stage,expectedJournalPin:pin}),/readonly|read-only/i);
   assert.equal(readOnly.stats().entries,0);readOnly.close();readOnly=null;
   const child=spawnSync(process.execPath,['--input-type=module','-e',`
     import {manifest,base,owner,stage} from './development/map-versioning/xl-map-02-a-object-delta-fixture.mjs';
     import {openShadowObjectJournal} from './development/map-versioning/xl-map-02-a-object-journal.mjs';
     const j=openShadowObjectJournal({directory:process.argv[1],manifest,baseSnapshot:base,verifyOwnerRecord:owner,expectedJournalPin:process.argv[2],
       testFault:phase=>{if(phase==='after-commit-before-response')process.exit(73)}});
     j.stage({...stage,expectedJournalPin:process.argv[2]});
   `,directory,pin],{cwd:new URL('../../',import.meta.url),encoding:'utf8',timeout:30000});
   assert.equal(child.status,73,child.stderr);
   assert.throws(()=>openShadowObjectJournal(opts(directory)),/External journal pin mismatch/);
   assert.throws(()=>openShadowObjectJournal({...opts(directory),recoveryRequest:{...stage,requestId:'other'}}),/External journal pin mismatch/);
   reopen=openShadowObjectJournal({...opts(directory),recoveryRequest:stage});
   const receipt=reopen.recoveredReceipt();assert.equal(receipt.requestId,stage.requestId);assert.equal(reopen.stats().entries,1);
   const newerPin=reopen.currentJournalPin();assert.notEqual(newerPin,pin);
   const replay=reopen.stage({...stage,expectedJournalPin:pin});assert.equal(replay.replayed,true);assert.deepEqual(replay.receipt,receipt);
   assert.deepEqual(reopen.readObject({snapshotDigest:base.snapshotDigest,id:before.id}),base.objects.find(o=>o.id===before.id));
 }finally{journal?.close();readOnly?.close();reopen?.close();cleanup(directory)}
});

test('two independent processes race same candidate CAS and preserve one committed receipt',async()=>{
 const directory=tmp(),children=[];
 try{
   const init=openShadowObjectJournal(opts(directory));init.close();
   const source=`
     import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
     import {manifest,base,owner,stage} from './development/map-versioning/xl-map-02-a-object-delta-fixture.mjs';
     import {openShadowObjectJournal} from './development/map-versioning/xl-map-02-a-object-journal.mjs';
     const [directory,pin,id]=process.argv.slice(1);
     const j=openShadowObjectJournal({directory,manifest,baseSnapshot:base,verifyOwnerRecord:owner,expectedJournalPin:pin});
     fs.writeFileSync(directory+'/ready-'+id,'ready');
     const deadline=Date.now()+15000;
     while(!fs.existsSync(directory+'/go')){if(Date.now()>deadline)throw Error('barrier deadline');await new Promise(r=>setTimeout(r,10))}
     console.log(JSON.stringify(j.stage({...stage,expectedJournalPin:pin})));j.close();
   `;
   const futures=['a','b'].map(id=>new Promise((resolve,reject)=>{
     const child=spawn(process.execPath,['--input-type=module','-e',source,directory,pin,id],{cwd:new URL('../../',import.meta.url)});
     children.push(child);let stdout='',stderr='';
     child.stdout.on('data',d=>stdout+=d);child.stderr.on('data',d=>stderr+=d);
     child.on('error',reject);child.on('close',code=>code===0?resolve(JSON.parse(stdout)):reject(Error(stderr||'child failed '+code)));
   }));
   const both=Promise.all(futures);both.catch(()=>{});
   const deadline=Date.now()+15000;
   while(!['a','b'].every(id=>fs.existsSync(directory+'/ready-'+id))){
     if(Date.now()>deadline)throw Error('concurrent process startup timed out');
     await new Promise(r=>setTimeout(r,20));
   }
   fs.writeFileSync(directory+'/go','go');
   const results=await both;
   assert.deepEqual(results.map(r=>r.replayed).sort(),[false,true]);
   assert.deepEqual(results[0].receipt,results[1].receipt);assert.equal(results[0].journalPin,results[1].journalPin);
   const reopen=openShadowObjectJournal({...opts(directory),expectedJournalPin:results[0].journalPin});
   try{assert.equal(reopen.stats().entries,1);assert.deepEqual(reopen.receipt(stage.requestId),results[0].receipt);}
   finally{reopen.close()}
 }finally{for(const c of children)if(c.exitCode===null)c.kill();cleanup(directory)}
});
test('tampered durable archive cannot be treated as a valid externally pinned journal',()=>{
 const directory=tmp();
 let journal;
 try{
   journal=openShadowObjectJournal(opts(directory));const receipt=journal.stage({...stage,expectedJournalPin:pin});
   journal.close();journal=null;
   const edit=new DatabaseSync(directory+'/candidate-journal.sqlite');
   edit.exec("UPDATE entries SET archive_text=archive_text||' ' WHERE seq=1");edit.close();
   assert.throws(()=>openShadowObjectJournal({...opts(directory),expectedJournalPin:receipt.journalPin}),/chain mismatch/);
 }finally{journal?.close();cleanup(directory)}
});
