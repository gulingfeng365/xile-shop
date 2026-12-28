import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createFLocalDraftServer} from './xl-map-02-f-draft-local.mjs';
const env=process.env,read=x=>JSON.parse(readFileSync(x)),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const vars=['A_MODULE','A_BOUNDARY_MODULE','A_OBJECTS_MODULE','A_DELTA_MODULE','A_EDITOR_MODULE','B_MODULE','A_REGISTRY_ARCHIVE_MODULE','A_REGISTRY_MODULE'];
test('authorized selected-district local aggregate, original public source unchanged and stale/denied local reads', {skip:!env.XL_MAP_LOCAL_CUMULATIVE_AGGREGATE_EXPECTED},async()=>{
 const [a,aBoundary,aObjects,delta,aEditor,b,aa,registryApi]=await Promise.all(vars.map(v=>import(env['XL_MAP_'+v])));
 const historical=read(env.XL_MAP_LOCAL_AGGREGATE_EXPECTED).aggregate,{incremental,cumulative}=read(env.XL_MAP_LOCAL_CUMULATIVE_AGGREGATE_EXPECTED),previousEntryAggregate=read(env.XL_MAP_LOCAL_ENTRY_AGGREGATE_EXPECTED).aggregate;
 const registry=aa.openPublicRegistryArchive({directory:env.XL_MAP_A_REGISTRY_DIR,expectedArchiveDigest:historical.oldArchiveDigest,maxCachedBlobs:32,maxCachedBytes:24*1024*1024}),registryPin=registry.pin();
 const expectedPin={sourceRevision:cumulative.originalSourceRevision,manifestDigest:cumulative.originalMapManifestDigest,registryDigest:cumulative.newRegistryDigest,aggregateDigest:cumulative.aggregateDigest};
 const input={historical,incremental,cumulative,previousEntryAggregate,currentEntryPin:{...expectedPin,registryDigest:historical.newRegistryDigest},currentEntryAggregate:previousEntryAggregate};let pin=expectedPin,localAllowed=true,advanceDuringRead=false,revokeDuringRead=false,aggregateReads=0,scopes=[];
 const token='local-count-view-fixture',headers={authorization:'Bearer '+token},sourceCoverageProvider={readCurrentAggregatePin:()=>pin,readAuthorizedAggregates:()=>{aggregateReads++;if(advanceDuringRead)pin={...expectedPin,aggregateDigest:'0'.repeat(64)};if(revokeDuringRead)localAllowed=false;return input;}};
 const server=createFLocalDraftServer({a,b,aBoundary,aObjects,delta,aEditor,registry,registryApi,getCurrentRegistry:()=>registry,sourceCoverageProvider,authorize:(req,scope)=>{scopes.push(scope);return req.headers.get('authorization')===headers.authorization&&(scope.kind!=='local-source-coverage-read'||localAllowed);}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
 const origin='http://127.0.0.1:'+server.address().port,initial=await (await fetch(origin+'/f-draft/state',{headers})).json(),query=d=>origin+'/f-draft/source-functions?'+new URLSearchParams({districtId:d.districtId,reference:initial.reference,snapshotDigest:initial.snapshotDigest,packageDigest:initial.packageDigest,layerDigest:d.layerDigest,kind:'building',offset:'0',limit:'25',registryDigest:registryPin.registryDigest});
 const get=async(d,on=false)=>{const r=await fetch(query(d)+(on?'&coverage=1':''),{headers});assert.equal(r.status,200,await r.clone().text());return r.json();};
 for(const d of initial.districts){
  const old=await get(d);assert.equal(old.localCoverage,undefined);const v=await get(d,true),{localCoverage,...original}=v;assert.deepEqual(original,old);
  const {coverageViewDigest,...c}=localCoverage;assert.equal(hash(c),coverageViewDigest);assert.equal(c.status,'authorized-local-source-coverage-compared',c.reason);assert.equal(c.districtId,d.districtId);assert.equal(c.actualNewBuildings,null);assert.equal(c.rawNewSourceDisclosed,false);assert.equal(c.currentB.status,'current-original-entry-coverage-unknown');assert.equal(c.currentB.previousLocalEvidenceHistorical,true);
  const row=cumulative.rows.find(r=>r.districtId===d.districtId);for(const x of c.comparison.counts){const k=row.sourceKinds.find(v=>v.kind===x.kind);assert.equal(x.originalPublicViewCount,k.oldSourceCount);assert.equal(x.currentLocalCandidateCoverageCount,k.newSourceCount);assert.equal(x.newlyObservedSourceCoverageCount,k.newlyRegisteredSourceCount);}
  assert.equal(c.comparison.currentLocalCandidateExactEntranceCount,row.newLocalAIdentityCounts.doorExact);assert.equal(c.comparison.actualConstructionInferred,false);assert.ok(!/"(?:geometry|path|objectId|recordDigest|newRegistryDigest|newArchiveDigest)"/.test(JSON.stringify(c)));
 }
 assert.equal(aggregateReads,initial.districts.length);
 const d=initial.districts[0],old=await get(d);pin={...expectedPin,aggregateDigest:'0'.repeat(64)};
 const {localCoverage:stale,...original}=await get(d,true);assert.deepEqual(original,old);assert.equal(stale.comparison,null);assert.equal(stale.status,'current-local-aggregate-unverified');assert.equal(stale.currentB.status,'current-original-entry-coverage-unknown');pin=expectedPin;
 advanceDuringRead=true;const during=await get(d,true);assert.equal(during.localCoverage.status,'current-local-aggregate-unverified');assert.equal(during.localCoverage.comparison,null);advanceDuringRead=false;pin=expectedPin;
 const conditional=await fetch(query(d)+'&coverage=1',{headers}),etag=conditional.headers.get('etag');assert.equal(conditional.headers.get('cache-control'),'private, no-store');assert.ok(etag);await conditional.arrayBuffer();assert.equal((await fetch(query(d)+'&coverage=1',{headers:{...headers,'if-none-match':etag}})).status,304);
 revokeDuringRead=true;const racing=await fetch(query(d)+'&coverage=1',{headers:{...headers,'if-none-match':etag}});assert.equal(racing.status,403);assert.equal(racing.headers.has('etag'),false);revokeDuringRead=false;localAllowed=true;
 localAllowed=false;const denied=await fetch(query(d)+'&coverage=1',{headers});assert.equal(denied.status,403);assert.deepEqual(await get(d),old);localAllowed=true;
 assert.equal((await fetch(query(d)+'&coverage=0',{headers})).status,400);assert.equal((await get(d,true)).localCoverage.status,'authorized-local-source-coverage-compared');
 const end=await (await fetch(origin+'/f-draft/state',{headers})).json();assert.equal(end.reference,initial.reference);assert.equal(end.snapshotDigest,initial.snapshotDigest);assert.ok(!scopes.some(s=>s.kind==='a-stage'));
 const html=await (await fetch(origin)).text();assert.ok(html.includes('id="source-function-local-coverage"'));assert.ok(html.includes('id="source-function-local-coverage-summary"'));const scripts=[...html.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g)];assert.ok(scripts.length>0);for(const s of scripts){if(!s[0].includes('application/json'))new Function(s[1]);}
 }finally{await new Promise(r=>server.close(r));}
});
