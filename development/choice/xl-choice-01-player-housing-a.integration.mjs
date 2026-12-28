// Exact A public source-only archive, not formal housing supply geometry.
// All original native catalogue units checked before claiming district scope.
import test from 'node:test';import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';import path from 'node:path';
import {territories} from '../../site/city2d-territories.js';
import catalogue from '../society/housing-supply/housing-supply-catalogue.json' with {type:'json'};
import {homeMarketView} from '../society/home-market.mjs';
import {createOriginalPlayerHousingReader,playerHousingAuthority as A} from './xl-choice-01-player-housing.mjs';
import {choiceReadAuthority as C} from './xl-choice-01-core.mjs';
import {createNativeHousingPublicMapReader,nativeHousingMapAuthority as M} from './xl-choice-01-native-housing-map.mjs';
import {playerHousingFixture,cityId,districtId} from './xl-choice-01-player-housing-fixture.mjs';
const root=process.env.XL_MAP_A_DIRECTORY,old=process.env.XL_MAP_A_MALL_ARCHIVE_DIRECTORY,next=process.env.XL_MAP_A_NEW_ARCHIVE_DIRECTORY;
if(!root||!old||!next)throw Error('provide exact A34 source, A31 and A32 archive directories');
const {openPublicRegistryArchive}=await import(pathToFileURL(path.resolve(root,'xl-map-02-a-registry-archive.mjs')).href);
const archives=[openPublicRegistryArchive({directory:old,expectedArchiveDigest:'7219b57a3feeedb36b7204480e771646fc5ac04bd4fe47d8527bad3de6215088'}),openPublicRegistryArchive({directory:next,expectedArchiveDigest:'99613386ee742d8094fa3558c6e755792e4258933e85a37be793e3b2b9409772'})];
assert.equal(archives[0].pin().registryDigest,'b2efafb216c224df95bfcfc7956b97dc326dffb901339c38fd11754e3da8e61f');assert.equal(archives[1].pin().registryDigest,'baf6128e58af88093a407b9948e7b3b1cd4a6fa31915c3ab5369bb6b5cc260fa');
test('national all original 1890 old native door identities and exact district counts, current A pin and original market remain separate',async t=>{
 let registry=archives[1];const reader=createNativeHousingPublicMapReader({getRegistry:()=>registry},M),all=[];
 for(let i=0;i<63;i++){const x=await reader.readCity({city:i},M);assert(x?.complete);assert.equal(x.rows.length,30);all.push(...x.rows)}
 assert.equal(all.length,1890);assert.equal(new Set(all.map(x=>x.doorId)).size,1890);
 const counts=new Map(territories.filter(x=>x.tier==='district').map(x=>[x.id,0]));for(const r of all){assert(counts.has(r.districtId));counts.set(r.districtId,counts.get(r.districtId)+1)}
 assert.equal(counts.size,296);assert.equal([...counts.values()].filter(n=>n===30).length,63);assert.equal([...counts.values()].filter(n=>n===0).length,233);assert.equal([...counts.values()].reduce((a,b)=>a+b,0),1890);
 const f=await playerHousingFixture(t,{mapReader:reader,regionId:districtId});
 let r=await f.search('租房',{limit:1});assert(r.complete&&r.nextCursor);assert.equal(r.matched,30);assert.equal(r.lowestTotalCost,54);assert.equal(r.options[0].metrics.areaM2,null);
 const oldChoice=r.options[0];registry=archives[0];const history=await f.search('租房',{limit:1});assert.notEqual(history.options[0].version,oldChoice.version);
 assert.equal((await f.validate('租房',oldChoice.id,oldChoice.version)).ok,false);
 registry=archives[1];assert.equal((await f.search('租房',{limit:1,cursor:history.nextCursor})).code,'cursor-stale');
 const current=await f.search('买房',{limit:100});assert.equal(current.lowestTotalCost,6480);assert(current.options.every(x=>x.metrics.areaM2===null&&x.metrics.bedCapacity===null));
 f.changeRegion('YD-XL-XLC-DH');r=await f.search();assert(r.complete);assert.equal(r.matched,0);assert.equal(r.lowestTotalCost,null);assert.equal(r.scopeReason,'original-housing-no-native-listing-in-district');
 f.changeRegion(cityId);r=await f.search();assert.equal(r.matched,30);assert.equal(f.debits(f.user).length,0);
 console.log(JSON.stringify({oldNativeUnits:all.length,actualARegistryDigest:registry.pin().registryDigest,all63Cities:63,all296DistrictCoverage:counts.size,withOldNativeMarketAddress:63,withoutOldNativeMarketAddress:233,notHousingShortage:true,legalAreaKnown:0,originalCityRentMinimum:54,originalCityBuyMinimum:6480,actualFormalWrites:0,publicCache:reader.stats(M)}));
});

test('one explicit frozen isolated original market snapshot enumerates all 296 district search scopes with no duplicate old units',async t=>{
 const registry=archives[1],mapReader=createNativeHousingPublicMapReader({getRegistry:()=>registry},M);
 const f=await playerHousingFixture(t,{mapReader}),res=await f.http();assert.equal(res.status,200);const packet=await res.json(),state=await f.state(),view=homeMarketView(state.state,f.user.id);
 assert.deepEqual(packet.homeMarket,view);assert.equal(view.quotes.length,1890);const base=f.scope(),actorId=f.user.id,actorScope=base.actorScope;
 // One actual authorized original Worker snapshot (fixed isolated worldMs),
 // reused for a coverage test, not a claim about 296 independently live
 // owner market states or a new production nationwide service.
 let ownerReads=0;
 const adapter=createOriginalPlayerHousingReader({mapReader,readOwnerSnapshot:async({scope,city,mapPin})=>{ownerReads++;const units=new Set(catalogue.cities[city].listings.map(x=>x[0]));
  const ids=view.quotes.filter(x=>units.has(x[0])).map(x=>x[0]),rights={authorityVerified:true,scope,actorId,city,tick:packet.tick,mode:'isolated-original-native',marketReceipt:'isolated-fixed-market-receipt',ownerReceipt:'isolated-fixed-rights-'+city,complete:true,verifiedAvailableUnits:ids,verifiedDeniedUnits:[]};
  return {source:'original-native-player-housing-read-v1',authorized:true,scope,actorId,ownerReceipt:'isolated-fixed-authenticated-session',version:'isolated-fixed-world-'+base.worldVersion,city,mapPin,expiresAt:base.worldMs+1000,packet,rights,originalMarket:{source:'original-homeMarketView-owner-v1',authorityVerified:true,scope,actorId,tick:packet.tick,receiptId:rights.marketReceipt,view,complete:true},role:{kind:'isolated-native-preview',sessionVerified:true,authorityVerified:true,actorScope,originalActorId:actorId}};
 }},A);
 const started=performance.now(),seen=new Set();let nonempty=0,empty=0;
 for(const d of territories.filter(x=>x.tier==='district')){
  const scope={...base,regionId:d.id},r=await adapter.reader.search({domain:'housing',scope,query:'租房',limit:100},C);assert(r.ok&&r.complete,d.id);
  if(!r.matched){empty++;assert.equal(r.lowestTotalCost,null);assert.equal(r.scopeReason,'original-housing-no-native-listing-in-district')}
  else{nonempty++;assert.equal(r.matched,30);assert.equal(r.lowestTotalCost,54);for(const o of r.options){assert.equal(o.metrics.areaM2,null);assert(!seen.has(o.id));seen.add(o.id)}}
 }
 assert.equal(nonempty,63);assert.equal(empty,233);assert.equal(seen.size,1890);assert.equal(ownerReads,592);assert.equal(f.debits(f.user).length,0);
 console.log(JSON.stringify({actualOriginalNativeSnapshotQuotes:view.quotes.length,districtSearchScopes:296,nonemptyOldMarketDistricts:nonempty,emptyOldMarketDistricts:empty,uniqueOldMarketOptions:seen.size,isolatedOwnerSnapshotAdapterReads:ownerReads,originalWorkerSnapshotsForCoverage:1,elapsedMs:performance.now()-started,publicCache:mapReader.stats(M),actualLegalAreasKnown:0,actualFinancialWrites:0,notProduction:true}));
});
