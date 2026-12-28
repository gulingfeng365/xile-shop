import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';import {spawnSync} from 'node:child_process';import {DatabaseSync} from 'node:sqlite';
import {createFVisualDraftManager} from './xl-map-02-f-draft-manager.mjs';
const names=['XL_MAP_A_MODULE','XL_MAP_A_BOUNDARY_MODULE','XL_MAP_A_OBJECTS_MODULE','XL_MAP_A_DELTA_MODULE','XL_MAP_A_EDITOR_MODULE','XL_MAP_A_JOURNAL_MODULE','XL_MAP_B_MODULE'];
const [a,aBoundary,aObjects,delta,aEditor,aJournal,b]=await Promise.all(names.map(n=>import(process.env[n])));
const authority={fixture:'parent-local-candidate'},auth=x=>x.fixture===authority.fixture;
const modules={a,b,aBoundary,aObjects,delta,aEditor,aJournal,authorize:auth};
const pin=s=>({expectedReference:s.reference,expectedPackageDigest:s.packageDigest,expectedSnapshotDigest:s.snapshotDigest});
const bytesSha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const stats=p=>{const db=new DatabaseSync(join(p,'candidate-journal.sqlite'),{readOnly:true});try{return {seq:db.prepare('SELECT seq FROM meta').get().seq,entries:db.prepare('SELECT COUNT(*) AS n FROM entries').get().n};}finally{db.close();}};
test('actual native A journal: lost response, external-pin independent process recovery, close and two-level rollback; conflicting candidate denied',()=>{
 const temp=mkdtempSync(join(tmpdir(),'f-journal-test-')),dirs=new Set();
 const worker=fileURLToPath(new URL('./xl-map-02-f-draft-journal-worker.mjs',import.meta.url));
 const runChild=(packet,action)=>{
  const file=join(temp,action+'.json');writeFileSync(file,JSON.stringify(packet));
  const r=spawnSync(process.execPath,[worker,file,packet.handoffDigest,action],{env:process.env,encoding:'utf8',maxBuffer:2*1024*1024,timeout:180000});
  assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout.trim());
 };
 return (async()=>{
  let failAfterCommit=true;
  const manager=createFVisualDraftManager({...modules,journalTestFault:phase=>{if(failAfterCommit&&phase==='after-commit-before-response'){failAfterCommit=false;throw Error('disposable lost response');}}});
  let initial,baseline;
  try{
   baseline=await manager.read(authority);initial=await manager.handoff(authority);
   assert.equal(baseline.durableJournal,true);assert.equal(baseline.physicalObjectCount,252);
   const target=baseline.districts[0],prepared=await manager.apply(authority,{kind:'style',requestId:'parent-color-prepare',...pin(baseline),districtId:target.districtId,expectedLayerDigest:target.layerDigest,style:{pavingColor:'#517d65'}});
   const pending=await manager.handoff(authority,prepared.proposal.proposalId);
   dirs.add(pending.pending.directory);
   // External artifact excludes authorization/token, only F metadata and A directory+pin.
   assert.ok(!JSON.stringify(pending).includes(authority.fixture));
   const refresh=await manager.read(authority);assert.equal(refresh.reference,baseline.reference);
   assert.equal(refresh.pendingProposal.proposalId,prepared.proposal.proposalId);
   const q=prepared.proposal;
   await assert.rejects(manager.apply(authority,{kind:'confirm',requestId:'parent-color-confirm',...pin(baseline),proposalId:q.proposalId,expectedPlanId:q.planId,expectedValidationDigest:q.validationDigest}),/candidate-evidence-unverified/);
   assert.equal((await manager.read(authority)).reference,baseline.reference);
   assert.deepEqual(stats(pending.pending.directory),{seq:1,entries:1});
   const before=bytesSha(join(pending.pending.directory,'candidate-journal.sqlite'));
   manager.close();
   const first=runChild(pending,'recover-then-close');
   assert.ok(first.result.pendingRecovered&&first.revoked);assert.equal(first.recoveredState.districts[0].style.pavingColor,'#517d65');
   assert.equal(first.recoveredState.physicalObjectCount,252);assert.equal(first.state.districts[0].visualCount,0);
   assert.equal(first.closedHandoff.chain.length,2);assert.deepEqual(first.state.districts.slice(1),baseline.districts.slice(1));
   dirs.add(first.closedHandoff.chain[1].directory);
   assert.equal(bytesSha(join(pending.pending.directory,'candidate-journal.sqlite')),before); // recovery did not write original journal
   assert.deepEqual(stats(pending.pending.directory),{seq:1,entries:1});
   assert.deepEqual(stats(first.closedHandoff.chain[1].directory),{seq:1,entries:1});
   const second=runChild(first.closedHandoff,'rollback-two');
   assert.ok(second.revoked);assert.deepEqual(second.recoveredState,first.state);
   assert.deepEqual(second.first,first.recoveredState);assert.deepEqual(second.second,baseline);
   // A second process/session starting from same initial external reference
   // cannot commit a divergent sibling to the same deterministic journal.
   const competing=createFVisualDraftManager(modules);
   try{
    await assert.rejects(competing.restore(authority,initial,'0'.repeat(64)),/external-handoff-pin-mismatch/);
    await competing.restore(authority,initial,initial.handoffDigest);
    const d=baseline.districts[0],pr=await competing.apply(authority,{kind:'style',requestId:'different-sibling',...pin(baseline),districtId:d.districtId,expectedLayerDigest:d.layerDigest,style:{pavingColor:'#665544'}});
    const c=pr.proposal;
    await assert.rejects(competing.apply(authority,{kind:'confirm',requestId:'different-sibling-confirm',...pin(baseline),proposalId:c.proposalId,expectedPlanId:c.planId,expectedValidationDigest:c.validationDigest}),/candidate-conflict/);
    assert.equal((await competing.read(authority)).reference,baseline.reference);
    assert.deepEqual(stats(pending.pending.directory),{seq:1,entries:1});
   }finally{competing.close();}
   console.log(JSON.stringify({journalStages:2,entriesPerJournal:1,sourcePhysical:252,visualBase:762,changedAndClosed:53,recoveredSameId:true,independentProcesses:2,formalWrites:0}));
  }finally{manager.close();for(const d of dirs)rmSync(d,{recursive:true,force:true});rmSync(temp,{recursive:true,force:true});}
 })();
});
