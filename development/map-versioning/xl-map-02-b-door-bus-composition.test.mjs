import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createAccessMap} from './xl-map-02-b-access.mjs';
import {scanLocalBusSourceSamples,localBusDoorSourceCatalogue,createDoorBusComposition,summarizeDoorBusDistrictEvidence} from './xl-map-02-b-door-bus-composition.mjs';
const A=process.env.XL_MAP_A_DIR?pathToFileURL(process.env.XL_MAP_A_DIR+'/xl-map-02-a-manifest.mjs'):new URL('./xl-map-02-a-manifest.mjs',import.meta.url);
const load=x=>import(new URL('./'+x,A).href);
test('requires exact original candidate base A registry and bounded source compiler',()=>assert.throws(()=>createDoorBusComposition({},{}),/pins/));
test('63 city source bus circuits, exact original public door/berth connections and original compiled static hull; unavailable remains unknown',{skip:!existsSync(new URL('./xl-map-02-a-public-registry.mjs',A))},async t=>{
 const [AM,AR,AF]=await Promise.all([load('xl-map-02-a-manifest.mjs'),load('xl-map-02-a-public-registry.mjs'),load('xl-map-02-a-object-delta-fixture.mjs')]),w=createAccessMap(),manifest=AF.manifest,index=AM.createMapManifestReader(manifest).readMapManifest({world:'YD',revision:manifest.sourceRevision,manifestDigest:manifest.manifestDigest});
 const samples=scanLocalBusSourceSamples(w),catalogue=localBusDoorSourceCatalogue(samples,{sourceRevision:manifest.sourceRevision}),registry=AR.createPublicMapRegistry({manifest,catalogues:[catalogue],verifyCatalogue:x=>x===catalogue}),registryPin=registry.pin();
 assert.equal(samples.length,63);assert.equal(new Set(samples.map(x=>x.stateId)).size,12);assert(samples.every(r=>r.samples.length>0));
 let baseDigest=AF.base.snapshotDigest,currentIndex=index;
 const args={index,registry,registryPin,expectedBaseDigest:baseDigest,readCurrentPins:()=>({index:currentIndex,registryPin,baseDigest})};
 const service=createDoorBusComposition(w,args);
 function endpoint(station,door){const a=registry.readObject({...registryPin,id:station.id,kind:'bus-stop'}),b=registry.readObject({...registryPin,id:door.id,kind:'public-entrance'});assert(a&&b);return {stationId:station.id,doorId:door.id,stationRecordDigest:a.recordDigest,doorRecordDigest:b.recordDigest};}
 const results=[];let positive=null;
 for(const row of samples){
  let selected=null;
  for(const r of row.samples){
   const [a,b]=r.stations;if(!a?.doors?.length||!b?.doors?.length)continue;
   const q={city:row.city,routeKey:r.routeKey,routeSourceDigest:r.routeSourceDigest,direction:0,expectedBaseDigest:baseDigest,registryDigest:registryPin.registryDigest,from:endpoint(a,a.doors[0]),to:endpoint(b,b.doors[0])};
   const result=service.prove(q);selected={q,result,a,b};
   if(result.compositeDigest){positive??=selected;break;}
  }
  results.push({cityId:row.cityId,...selected});
 }
 assert(results.every(r=>r.result&&!r.result.formalArrival&&!r.result.recommendationEligible&&r.result.operatingTransit===null&&r.result.seat===null&&r.result.fares===null));
 assert(positive,'at least one original route and both source door paths must be composed');
 for(const {q,result,a,b} of results.filter(r=>r.result.compositeDigest)){
   assert.equal(result.transport.sourceRouteKey,q.routeKey);assert.equal(result.transport.staticHullVerified,true);
   assert.deepEqual(result.originWalk.path[0],a.doors[0].point);assert.deepEqual(result.originWalk.path.at(-1),a.point);assert.deepEqual(result.destinationWalk.path[0],b.point);assert.deepEqual(result.destinationWalk.path.at(-1),b.doors[0].point);
   assert(result.shardPins.every(p=>index.shards.find(s=>s.districtId===p.districtId)?.digest===p.shardDigest));assert(result.transitions.every(x=>!x.exactCrossingVerified));
 }
 const {q,result}=positive;assert.deepEqual(service.prove(q),result);assert.equal(service.prove({...q,routeSourceDigest:'0'.repeat(64)}).reason,'original-bus-source-unverified');assert.equal(service.prove({...q,from:{...q.from,doorId:'foreign-door'}}).reason,'original-door-or-station-registry-pin-unverified');assert.equal(service.prove({...q,from:{...q.from,stationId:'foreign-stop'}}).reason,'original-station-unverified');
 baseDigest='0'.repeat(64);assert.equal(service.prove(q).reason,'candidate-base-or-source-pin-unverified');baseDigest=AF.base.snapshotDigest;
 currentIndex=structuredClone(index);currentIndex.shards.find(s=>s.districtId===result.shardPins[0].districtId).digest='stale';assert.equal(service.prove(q).reason,'original-route-local-pin-changed');currentIndex=index;
 assert.equal(createDoorBusComposition(w,{...args,maxCompilerWork:1}).prove(q).reason,'original-compiled-static-hull-unverified');
 const reverse=service.prove({...q,direction:1,from:q.to,to:q.from});assert(reverse.compositeDigest);assert.deepEqual(reverse.originWalk.path[0],result.destinationWalk.path.at(-1));assert.deepEqual(reverse.destinationWalk.path.at(-1),result.originWalk.path[0]);
 const reasons={};for(const r of results){const k=r.result.status==='unverified'?r.result.reason:r.result.status;reasons[k]=(reasons[k]??0)+1;}
 const covered=new Set(results.flatMap(r=>r.result.shardPins?.map(x=>x.districtId)??[])),districts=summarizeDoorBusDistrictEvidence(index,results.map(r=>r.result));assert.equal(districts.length,296);assert.equal(districts.filter(d=>d.samples.length).length,covered.size);assert(districts.every(d=>!d.completeDistrictCoverage&&!d.formalArrival));
 t.diagnostic(JSON.stringify({cities:results.length,sampledSourceRoutes:samples.reduce((n,r)=>n+r.samples.length,0),registryOriginalMarkers:catalogue.records.length,results:reasons,compositeDistrictPins:covered.size,otherDistrictsUnverified:296-covered.size,positiveRoute:q.routeKey,positiveOriginDoor:q.from.doorId,positiveDestinationDoor:q.to.doorId,positivePoseCount:result.transport.poseCount,apronReviewCount:results.filter(r=>r.result.originWalk?.apronRoadSamples||r.result.destinationWalk?.apronRoadSamples).length,sharedBoundaryReviewCount:results.filter(r=>r.result.transitions?.length).length}));
});
