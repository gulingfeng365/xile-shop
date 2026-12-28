// Opt-in actual A owner code in an isolated combined tree. Do not ship A
// branch copies under G. All business actor budgets/quotes are synthetic.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {territories} from '../../site/city2d-territories.js';
import {districtSites} from '../../site/city2d-development.js';
import {choiceDirectoryAuthority as A,createChoicePublicDirectory,bindPrivateChoiceSource} from './xl-choice-01-public-directory.mjs';
import {choiceReadAuthority as C,createChoiceReader} from './xl-choice-01-core.mjs';
import {createChoicePreview} from './xl-choice-01-preview-server.mjs';
const root=process.env.XL_MAP_A_DIRECTORY;if(!root)throw Error('Exact A candidate combined directory required');
const load=file=>import(pathToFileURL(path.resolve(root,file)).href);
const {manifest,map,pin}=await load('xl-map-02-a-object-delta-fixture.mjs');
const {createPublicMapRegistry}=await load('xl-map-02-a-public-registry.mjs');
const {readSourceRoadCatalogue,readSourceTransitMarkers,adaptDevelopmentObjects}=await load('xl-map-02-a-registry-sources.mjs');
const {createDevelopmentMapObjectResolver}=await load('xl-map-02-a-objects.mjs');
const sourceRevision=manifest.sourceRevision,resolver=createDevelopmentMapObjectResolver({manifest,map,ownerPin:{sourceRevision,sourceGeometryVersion:manifest.sourceGeometryVersion,manifestDigest:manifest.manifestDigest}});
const cat=[readSourceRoadCatalogue(manifest),readSourceTransitMarkers(map,{sourceRevision}).catalogue,adaptDevelopmentObjects(districtSites.map(s=>resolver.resolveMapObject({...pin,id:s.id})),{sourceRevision,sourceCommit:sourceRevision})];
let registry=createPublicMapRegistry({manifest,catalogues:cat,verifyCatalogue:c=>cat.includes(c)});
const sourceSummary=registry.summary(registry.pin());
assert.equal(sourceSummary.stateCount,12);assert.equal(sourceSummary.cityCount,63);assert.equal(sourceSummary.districtCount,296);
const directory=createChoicePublicDirectory({getRegistry:()=>registry},A);
const districts=territories.filter(t=>t.tier==='district');
let references=0,largest=0;
for(const d of districts){const r=await directory.readPublicReferences({regionId:d.id},A);assert(r.ok,d.id);assert(r.rows.some(x=>x.kind==='admin-district'&&x.id===d.id&&x.label===d.name));references+=r.rows.length;largest=Math.max(largest,r.rows.length);assert(r.lowestTotalCost===null&&!r.formalCompleteness&&!r.authorizesBusiness);}
console.log(JSON.stringify({sourceCommit:process.env.XL_MAP_A_COMMIT,sourceSummary,refsAcrossDistricts:references,largest,all296:directory.stats(A)}));
// Actual A semantic district revision: isolated hypothetical original development-site
// geometry edit, no formal source changes. Unchanged region reuses cache.
const edited=structuredClone(cat),site=edited[2].records.find(r=>r.districtIds.length===1);assert(site);site.geometry.coordinates[0]+=1;
const target=site.districtIds[0],other=districts.find(x=>x.id!==target).id;
registry=createPublicMapRegistry({manifest,catalogues:edited,verifyCatalogue:c=>edited.includes(c)});
const before=directory.stats(A);assert((await directory.readPublicReferences({regionId:other},A)).ok);assert.equal(directory.stats(A).registryPageReads,before.registryPageReads);
assert((await directory.readPublicReferences({regionId:target},A)).ok);assert.equal(directory.stats(A).invalidations,before.invalidations+1);
console.log(JSON.stringify({revisionIsolation:{changed:target,unaffected:other,stats:directory.stats(A)}}));
// Original preview adapters on the existing HTTP entry. Business inputs
// (prices/stock/actors/qualification, not the map catalogue) are synthetic.
// Use a real district in the first original city where the preview geometry
// actually sits; no claim of all-country real businesses or production load.
const district=districts.find(d=>d.parentId==='YD-XL-XLC')?.id??districts[0].id;
const domains=['shopping','jobs','housing','transport'],queries={shopping:'city-commodity:6',jobs:'fixture-job',housing:'fixture-rent',transport:'fixture-walk'};
const benchDirectory=createChoicePublicDirectory({getRegistry:()=>registry},A);
let originalReads=0,privateDetails=0,active=0,peak=0;
let fixture;
const privateSource=bindPrivateChoiceSource({directory:benchDirectory,readPrivateSnapshot:async({domain,scope,query,publicDirectory})=>{
 originalReads++;active++;peak=Math.max(peak,active);
 try{const actor=Number(scope.actorScope.slice(6)),budget=actor%8<4?100:15;
  const options=fixture.readFixtureOptions(domain,scope,budget);
  return {authorized:true,scope,query,version:'synthetic-fixture-owner-1',complete:true,businessScopeComplete:true,catalogueDigest:publicDirectory.districtDigest,options};
 }finally{active--}
},readPrivateCurrentOption:async()=>{privateDetails++;return null}},A);
const reader=createChoiceReader(privateSource,C);
fixture=createChoicePreview({benchmarkReader:async(q,signal)=>{
 if(!domains.includes(q.domain)||q.query!==queries[q.domain]||!/^actor-\d{1,5}$/.test(q.actorScope))return {ok:false};
 return reader.search({domain:q.domain,scope:{...fixture.scope,regionId:district,actorScope:q.actorScope},query:q.query,limit:2,signal},C);
}});
await new Promise(r=>fixture.server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+fixture.server.address().port;
const quantile=(xs,p)=>xs[Math.min(xs.length-1,Math.ceil(xs.length*p)-1)];
try{
 for(const n of [100,1000]){
  const mem=process.memoryUsage(),at=performance.now(),startReads=originalReads,stats=benchDirectory.stats(A);
  const durations=await Promise.all(Array.from({length:n},async(_,i)=>{
   const domain=domains[i%4],actorScope='actor-'+i,t=performance.now(),q={domain,query:queries[domain],actorScope};
   const response=await fetch(url+'/api/perf?q='+encodeURIComponent(JSON.stringify(q)));assert.equal(response.status,200);const r=await response.json();
   assert(r.ok&&r.scope.actorScope===actorScope&&r.scope.regionId===district);assert.equal(r.authorizesWrite,false);
   // No truncated-page minimum: 3 shopping choices even though 2 cards.
   if(domain==='shopping'){assert.equal(r.matched,3);assert.equal(r.options.length,2);assert.equal(r.lowestTotalCost,12);assert.equal(r.options.filter(o=>o.availability==='available').length,i%8<4?2:1)}
   else assert.equal(r.lowestTotalCost,null);
   assert(r.options.every(o=>!Object.hasOwn(o,'actorScope')&&!Object.hasOwn(o,'budget')));
   return performance.now()-t;
  }));
  durations.sort((a,b)=>a-b);const endMem=process.memoryUsage(),last=benchDirectory.stats(A);assert.equal(originalReads-startReads,n);
  console.log(JSON.stringify({sample:n,requests:n,originalPrivateOwnerReads:originalReads-startReads,privateDetailsReads:privateDetails,peakSimultaneousPrivateCallbacks:peak,publicPageReads:last.registryPageReads-stats.registryPageReads,cacheHits:last.cacheHits-stats.cacheHits,coalesced:last.coalesced-stats.coalesced,cachedDistricts:last.cachedDistricts,elapsedMs:performance.now()-at,p50Ms:quantile(durations,.5),p95Ms:quantile(durations,.95),rssBytesBefore:mem.rss,rssBytesAfter:endMem.rss,heapUsedBefore:mem.heapUsed,heapUsedAfter:endMem.heapUsed,scope:'actual A public source + synthetic preview actors/quotes; local Node loopback only'}));
 }
}finally{await new Promise(r=>fixture.server.close(r))}
