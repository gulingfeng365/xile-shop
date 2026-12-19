// A single redacted machine-readable receipt from the existing loopback QA path.
// No browser, live domain, account session, player data, or approvals are used.
import assert from 'node:assert/strict';
import {national} from '../site/city2d-grid.js';
import {start,httpDriver,options,preview,execute,result,terminal,intent} from './isolated-lineage-reload-fixture.mjs';

export async function makeLineageQaEvidence(){
 if(!national)throw Error('national-fixture-required');
 const clean=[];
 try{
  const f=await start({after:cb=>clean.unshift(cb)},{capture:true}),d=await httpDriver(f);
  assert.equal((await d.html(options)).http,200);
  const old=await d.api(preview);assert.equal(old.body.status,'preview-only');
  const write=await d.api(execute,{terminal,intent,basis:old.body.basis});
  assert.equal(write.http,201);assert.ok(write.link?.includes(result));
  assert.equal((await d.html(result)).http,200);
  assert.equal((await d.html(options)).http,200);
  const [before,readResult,after,...extra]=f.readEvidence(),receipt=f.verify();
  assert.equal(extra.length,0);
  assert.equal(before.state,'old-preview');
  assert.equal(after.state,'completed');
  assert.equal(readResult.state,'result');
  assert.equal(before.path,after.path);
  assert.notEqual(readResult.path,after.path);
  assert.ok(/^[a-f0-9]{64}$/.test(before.accountHash));
  assert.equal(before.accountHash,after.accountHash);
  assert.equal(before.accountHash,readResult.accountHash);
  return {schema:'world63-lineage-qa-evidence/v1',environment:'isolated-loopback-http',officialAcceptance:false,
   observedAt:new Date().toISOString(),browser:null,viewport:null,
   before,after,result:readResult,executeHttp:write.http,continuationReceipt:receipt};
 }finally{
  for(const close of clean)await close();
 }
}

if(import.meta.main){
 try{process.stdout.write(JSON.stringify(await makeLineageQaEvidence())+'\n')}
 catch{process.stderr.write('world63-lineage-qa-evidence: local preflight blocked\n');process.exitCode=1}
}
