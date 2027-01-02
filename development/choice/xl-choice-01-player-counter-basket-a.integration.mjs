// Exact original isolated Worker and A historical/current public archives.
// No production credentials, actual store service or physical delivery.
import test from 'node:test';import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';import path from 'node:path';
import {fixture,A,B} from './xl-choice-01-original-counter-fixture.mjs';
import {playerCounterFixture} from './xl-choice-01-player-counter-basket-fixture.mjs';
import {createChoicePublicDirectory,choiceDirectoryAuthority as D} from './xl-choice-01-public-directory.mjs';
import {createChoiceInteraction} from './xl-choice-01-interaction.mjs';
import {basketQuery} from './xl-choice-01-basket.mjs';import {choiceReadAuthority as C} from './xl-choice-01-core.mjs';
const root=process.env.XL_MAP_A_DIRECTORY;
const dirs=[process.env.XL_MAP_A_OLD_ARCHIVE_DIRECTORY,process.env.XL_MAP_A_MALL_ARCHIVE_DIRECTORY,process.env.XL_MAP_A_NEW_ARCHIVE_DIRECTORY];
const digests=['b8ee59400a2d5b645c80cd063875d3d1edb604e50049d5b9eb01beaaa5308c59','7219b57a3feeedb36b7204480e771646fc5ac04bd4fe47d8527bad3de6215088','99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772'];
const registryDigests=['b7fcf4e3cba1a32f53f05d32b3e64679fc8b2d7da5808760b6c7c1817708e0a6','b2efafb216c224df95bfcfc7956b97dc326dffb901339c38fd11754e3da8e61f','baf6128e58af88093a407b9948e7b3b1cd4a6fa31915c3ab5369bb6b5cc260fa'];
if(!root||dirs.some(x=>!x))throw Error('provide exact A32 source and all three original public archive directories');
const {openPublicRegistryArchive}=await import(pathToFileURL(path.resolve(root,'xl-map-02-a-registry-archive.mjs')).href);
const archives=dirs.map((directory,i)=>openPublicRegistryArchive({directory,expectedArchiveDigest:digests[i],maxCachedBlobs:8,maxCachedBytes:4*1024*1024}));
for(let i=0;i<3;i++)assert.equal(archives[i].pin().registryDigest,registryDigests[i]);
const regionId='YD-XL-XLC-YX',hall='road-965959729';
test('actual A old→A31→A32 pins and original player Worker multi-store single SKU; exact old source selection becomes history',async t=>{
 const f=await fixture(t);await f.changePrice(B,24);let current=archives[0];
 const directory=createChoicePublicDirectory({getRegistry:()=>current,maxDistricts:4},D),x=playerCounterFixture(f,directory),stats=[];
 const read=()=>directory.readPublicReferences({regionId},D);
 const first=await read(),old=await x.search({mode:'self',limit:1});assert(old.ok&&old.nextCursor);assert.equal(old.lowestTotalCost,18);assert.equal(old.matched,2);
 const [selected]=old.options;const get=(p,id,kind)=>p.rows.find(r=>r.id===id&&r.kind===kind);
 stats.push({registryDigest:first.registryDigest,districtDigest:first.districtDigest,recordCount:first.rows.length});
 const devA=get(first,A,'development-site'),devB=get(first,B,'development-site');assert(devA&&devB);assert.equal(get(first,hall,'building'),undefined);
 current=archives[1];const mall=await read();stats.push({registryDigest:mall.registryDigest,districtDigest:mall.districtDigest,recordCount:mall.rows.length});assert.equal(mall.registryDigest,registryDigests[1]);
 assert.equal(get(mall,A,'development-site').digest,devA.digest);assert.equal(get(mall,B,'development-site').digest,devB.digest);
 const newBuilding=get(mall,hall,'building'),newEntrance=get(mall,hall,'public-entrance');assert.equal(newBuilding.digest,'e51281628fa759445f5804606c20695d9ecc7e8885deac05d2040cdbc7b27a12');assert.equal(newEntrance.digest,'7fcec2115f233ffee5a54d52681bd44d9a5f71f1768bd9dc42e9c9324d388518');
 const stale=await x.validate(selected.id,selected.version);assert.equal(stale.ok,false);assert.equal(stale.code,'selection-changed');assert.notEqual(stale.option.version,selected.version);assert.equal((await x.search({mode:'self',limit:1,cursor:old.nextCursor})).code,'cursor-stale');
 x.includeHall();const unresolved=await x.search();assert.equal(unresolved.matched,3);assert.equal(unresolved.lowestTotalCost,null);const publicOnly=unresolved.options.find(o=>o.id===hall);assert.equal(publicOnly.availability,'unknown');assert.equal(publicOnly.metrics.totalCost,null);
 const mallVersion=unresolved.options.find(o=>o.id===A).version;
 current=archives[2];const latest=await read();stats.push({registryDigest:latest.registryDigest,districtDigest:latest.districtDigest,recordCount:latest.rows.length});assert.equal(latest.registryDigest,registryDigests[2]);
 assert.equal(get(latest,hall,'building').digest,newBuilding.digest);assert.equal(get(latest,hall,'public-entrance').digest,newEntrance.digest);assert.equal(get(latest,A,'development-site').digest,devA.digest);assert.equal(get(latest,B,'development-site').digest,devB.digest);
 const latestQuote=await x.search();assert.equal(latestQuote.matched,3);assert.equal(latestQuote.lowestTotalCost,null);assert.equal(latestQuote.options.find(o=>o.id===hall).metrics.totalCost,null);assert.notEqual(latestQuote.options.find(o=>o.id===A).version,mallVersion);
 assert.equal((await x.validate(A,mallVersion)).ok,false);x.staleRegistry(registryDigests[1]);assert.equal((await x.search()).ok,false);assert.equal(f.debits().length,0);
 const omitted=await playerCounterFixture(f,directory,{storeIds:[A]}).search();assert.equal(omitted.matched,1);assert.equal(omitted.complete,false);assert.equal(omitted.lowestTotalCost,null);
 const fresh=playerCounterFixture(f,directory),q=await basketQuery(fresh.basket);
 const c=createChoiceInteraction({storageKey:'actual-a32-exact-counter-review',initialQueries:{shopping:q.queryKey},api:{readScope:async()=>fresh.scope(),searchOptions:v=>fresh.reader.search(v,C),getOptionDetails:v=>fresh.reader.getOptionDetails(v,C),validateSelection:v=>fresh.reader.validateSelection(v,C)}});
 await c.search();assert.equal(c.getState().result.lowestTotalCost,18);c.select(B);assert.equal(c.getState().selected.metrics.totalCost,24);await c.validate();assert(!c.getState().canConfirm);await c.confirm();assert.equal(f.debits().length,0);
 // Re-enter independently the existing original single serving purchase
 // workflow at that exact counter. No generic basket CAS or charge.
 f.move(B);await f.c.search();f.c.select(B);await f.c.validate();await f.c.confirm();assert(f.c.getState().confirmed);assert.equal(f.debits()[0].delta,-24);assert.equal(f.debits().length,1);assert.equal(f.balance(f.buyer),76);
 const duplicate=await f.read(f.buyer,f.attempted[0]);assert.equal(duplicate.replay,true);assert.equal(duplicate.enterprises[B].stock,5);assert.equal(f.debits().length,1);
 console.log(JSON.stringify({exactARegistryHistory:stats,actualOriginalDevelopmentSiteIds:[A,B],actualUnresolvedPublicMall:hall,declaredScopeMinimum:18,deliberatelyChosenSingleServing:24,originalIsolatedDebitCount:1,originalReplaySameStock:true,currentGenericBasketCommit:false,publicCacheStats:directory.stats(D),productionWrites:0}));
});
