// Static source and immutable artifact checks only; no module linking or execution.
import assert from 'node:assert/strict';import test from 'node:test';import fs from 'node:fs';import vm from 'node:vm';import {gunzipSync} from 'node:zlib';import {createHash}from'node:crypto';
import {prepareR1263InstitutionSource,assertR1263InstitutionReleaseMetadata,exactR1263Institution,expectedR1263Institution} from './compose-r1263-institution-reader.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
test('release-side metadata remains a separate fail-closed gate',()=>{assert.throws(()=>assertR1263InstitutionReleaseMetadata({versionId:exactR1263Institution.versionId}));assert.throws(()=>assertR1263InstitutionReleaseMetadata({...exactR1263Institution,percentage:99,keepOriginalAssets:true}));});
const modulesPath=process.env.XL_R1263_IMMUTABLE_MODULES,observedPath=process.env.XL_R1263_OBSERVED_SOURCE,contractPath=process.env.XL_2754_CORE_CONTRACT,servicesPath=process.env.XL_2754_CORE_SERVICES;
test('actual immutable 72-module frame and all exact cache caller leaves',{skip:!(modulesPath&&observedPath&&contractPath&&servicesPath)},async()=>{
 const obj=JSON.parse(fs.readFileSync(modulesPath,'utf8')),records=Array.isArray(obj)?obj:obj.modules;assert.ok(Array.isArray(records));
 const originalModules=new Map(records.map(x=>[x.name,Buffer.from(x.content_base64,'base64').toString('utf8')]));
 const observed=JSON.parse(fs.readFileSync(observedPath,'utf8')),coreCandidate={contract:fs.readFileSync(contractPath,'utf8'),services:fs.readFileSync(servicesPath,'utf8')};
 const q=await prepareR1263InstitutionSource({originalModules,observed,coreCandidate}),saved=JSON.parse(fs.readFileSync(new URL('./evidence/r1263-institution-reader-source-proof-v1.json',import.meta.url),'utf8'));
 assert.deepEqual(q.proof,saved.proof);assert.equal(q.proof.candidateEntry,expectedR1263Institution.entry);assert.equal(q.proof.candidateFrame.sha,expectedR1263Institution.frame);
 assert.throws(()=>assertR1263InstitutionReleaseMetadata({versionId:observed.versionId,deploymentId:observed.deploymentId,mainModule:observed.mainModule,percentage:100,bindingCount:91}));
 await assert.rejects(prepareR1263InstitutionSource({originalModules,observed:{...observed,percentage:99},coreCandidate}));
 const changed=new Map(originalModules);changed.set('worker.js',changed.get('worker.js')+' ');await assert.rejects(prepareR1263InstitutionSource({originalModules:changed,observed,coreCandidate}));
 await assert.rejects(prepareR1263InstitutionSource({originalModules,observed,coreCandidate:{...coreCandidate,contract:coreCandidate.contract+' '}}));
 assert.equal(typeof vm.SourceTextModule,'function','use Node --experimental-vm-modules for syntax only');
 const entry=q.modules.get(exactR1263Institution.mainModule);for(const leaf of q.proof.leaves){const p=JSON.stringify('/'+leaf.name)+':"',i=entry.indexOf(p),z=i+p.length,compressed=Buffer.from(entry.slice(z,entry.indexOf('"',z)),'base64'),raw=gunzipSync(compressed);
  assert.equal(sha(compressed),leaf.packedSHA);assert.equal(sha(raw),leaf.candidateSHA);new vm.SourceTextModule(raw.toString('utf8'),{identifier:leaf.name});
 }new vm.SourceTextModule(entry,{identifier:exactR1263Institution.mainModule});assert.equal(q.proof.leaves.length,94);
});
