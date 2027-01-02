import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {choiceBRouteAuthority as A,createBChoiceRouteReader,applyBRouteChoice,projectBPositionFromOriginalScene} from './xl-choice-01-b-route.mjs';
import {choiceReadAuthority as C,createChoiceReader} from './xl-choice-01-core.mjs';
import {metre} from '../../site/city2d-grid.js';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const a='YD-XL-XLC-YX',b='YD-XL-XLC-SQ',scope={epochId:'fixture',worldVersion:1,worldMs:100,regionId:b,actorScope:'isolated-role'},baseDigest=h('base'),registryDigest=h('registry'),sourcePin={sourceRevision:'fixture-rev',manifestDigest:h('manifest')};
function fixture({across=true,graphMode=false}={}){
 const s={...scope,regionId:across?b:a},origin={id:'original-home',districtId:a,point:[0,0],buildingRecordDigest:h('home-building'),entranceRecordDigest:h('home-door')},
 destination={id:'original-business',districtId:s.regionId,point:[3*metre,0],buildingRecordDigest:h('dest-building'),entranceRecordDigest:h('dest-door')};
 const shardPins=[...new Set([a,s.regionId])].map(id=>({districtId:id,shardDigest:h(id+'shard')})),districtPagePins=[...new Set([a,s.regionId])].map(id=>({districtId:id,districtDigest:h(id+'district')}));
 const edgeShardPins=shardPins.map(x=>({districtId:x.districtId,digest:x.shardDigest})),edgeDigest=h('edge'),road={id:'original-road',recordDigest:h('road')},edgeId='original-edge';
 const path=[[0,0],[metre,0],[2*metre,0],[3*metre,0]],piece=p=>({path:p,pathDigest:h(p)}),connectors=[{districtId:a,...piece(path.slice(0,2))},{districtId:b,...piece(path.slice(2))}];
 const common={sourcePin,registryDigest,candidateBaseDigest:baseDigest,path,pathDigest:h(path),distanceMetres:3,actualTravelTime:null,formalArrival:false,recommendationEligible:false};
 let body=across?{...common,status:'complete-static-original-cross-district-candidate-only',origin,destination,connectors,edgeEvidence:{edgeId,edgeDigest,road,districtPagePins,edgeShardPins,sourceBoundaryPath:path.slice(1,3)}}
 :{...common,status:'static-original-commute-candidate',from:origin,to:destination,shardPins};
 const graphDigest=h('graph'),graphPins=[{districtId:a,graphDigest}];
 if(graphMode)body={...common,status:'static-original-graph-commute-candidate',from:origin,to:destination,districtId:a,graphDigest,shardDigest:shardPins[0].shardDigest,districtPageDigest:districtPagePins[0].districtDigest,baseGraphDigest:h('basegraph'),nodeIds:[origin.id,'original-between',destination.id],edgeProofPins:[{from:origin.id,to:'original-between',kind:'static-local-door-edge',sourceEdgeDigest:h('edge1')},{from:'original-between',to:destination.id,kind:'static-walking-seam',sourceEdgeDigest:h('edge2')}],edgeKinds:['static-local-door-edge','static-walking-seam'],hopCount:2,crossBlockHops:1,multihop:true,surfaceSamples:{unmarkedRoad:0},dynamicSignalCompliance:null,employmentVerified:null,serviceCapacity:null,rights:null,indoorAdmission:null,attachmentPins:[]};
 const proof=()=>({...body,proofDigest:h(body)});
 let graphBad=false,graphAbsent=false,move=false,wrongDest=false,badPin=false,partial=false,broken=false,dynamic=false,positionReads=0;
 const local={query:async()=>({from:origin,to:destination,expectedBaseDigest:baseDigest,registryDigest}),prove:async()=>proof(),verifyPrior:async()=>true},
 cross={query:async()=>({from:origin,to:destination,expectedBaseDigest:baseDigest,registryDigest,edgeId,edgeDigest,road,districtPagePins,edgeShardPins}),prove:async()=>partial?{status:'source-boundary-edge-chain-only',path:null}:broken?{...proof(),path:[path[0],path.at(-1)]}:proof()};
 const graphService={query:async()=>graphAbsent?null:{from:origin,to:destination,expectedBaseDigest:baseDigest,registryDigest,districtId:a,graphDigest,shardDigest:shardPins[0].shardDigest,districtPageDigest:districtPagePins[0].districtDigest},prove:async()=>graphBad?{...proof(),edgeProofPins:[]}:proof()};
 const reader=createBChoiceRouteReader({localService:local,crossService:cross,graphService,
 readCurrentOriginalPosition:async()=>{positionReads++;return {authorityVerified:true,scope:s,...origin,room:'street',vehicle:false,outdoorOriginalPositionVerified:true,originalDoorApproachMatched:true,sceneRevision:1,point:move&&positionReads%2===0?[1,0]:origin.point}},
 readCurrentOriginalDestination:async()=>({authorityVerified:true,scope:s,...destination,optionId:'offer',optionVersion:'v1',...(wrongDest?{id:'different-door'}:{})}),
 readCurrentMapPins:async()=>({authorityVerified:true,scope:s,sourcePin,registryDigest,candidateBaseDigest:baseDigest,shardPins,graphPins:badPin?[{districtId:a,graphDigest:h('changedgraph')}]:graphPins,districtPagePins:badPin?districtPagePins.map(x=>({...x,districtDigest:h('wrong')})):districtPagePins}),
 readCurrentDynamicWalkingRoute:async q=>dynamic?{...q,authorityVerified:true,currentTraversalVerified:true,dynamicSignalCompliance:true,routeMetres:3,estimatedDurationMs:2000}:null},A);
 const read=()=>reader.readRoute({scope:s,domain:'shopping',optionId:'offer',optionVersion:'v1',originId:origin.id,destinationId:destination.id,edgeId:across?edgeId:null,graphRequired:graphMode},A);
 const option={id:'offer',version:'v1',scope:s,source:'synthetic-original-quote',label:'fixture',availability:'available',updatedAt:90,expiresAt:120,metrics:{totalCost:9,metres:99}};
 return {read,option,scope:s,move:()=>move=true,wrongDest:()=>wrongDest=true,badPin:()=>badPin=true,partial:()=>partial=true,broken:()=>broken=true,dynamic:()=>dynamic=true,graphBad:()=>graphBad=true,graphAbsent:()=>graphAbsent=true};
}
test('synthetic exact B two connectors + original edge continuity gives static distance only, not actual traversal or business availability',async()=>{
 const f=fixture(),r=await f.read();assert(r.ok);assert.equal(r.status,'static-only');assert.equal(r.staticRouteMetres,3);assert.equal(r.currentRouteMetres,null);assert.equal(r.currentDurationMs,null);assert.equal(r.formalArrival,false);assert(!JSON.stringify(r).includes('original-home'));
 const p=applyBRouteChoice({domain:'shopping',option:f.option,route:r},A);assert.equal(p.metrics.staticRouteMetres,3);assert.equal(p.metrics.metres,null);assert.equal(p.availability,'unknown');assert.equal(p.metrics.totalCost,9);
 const optional=applyBRouteChoice({domain:'shopping',option:f.option,route:r,routeRequired:false},A);assert.equal(optional.availability,'available');assert.equal(optional.metrics.metres,null);
});
test('missing source boundary connector or wrong A/page/path/actual exterior point/target cannot inherit static or dynamic distance',async()=>{
 for(const mutate of ['partial','broken','badPin','wrongDest','move']){
  const f=fixture();f[mutate]();const r=await f.read();assert(!r.ok,mutate);assert.equal(r.staticRouteMetres,null,mutate);assert.equal(r.currentDurationMs,null);
 }
});
test('independent synthetic current dynamic owner only binds exact same static path, route does not grant business permission',async()=>{
 const f=fixture({across:false});f.dynamic();const r=await f.read();assert(r.ok);assert.equal(r.status,'current-verified');assert.equal(r.currentDurationMs,2000);assert.equal(r.formalArrival,false);
 const p=applyBRouteChoice({domain:'shopping',option:f.option,route:r},A);assert.equal(p.availability,'available');assert.equal(p.metrics.metres,3);
 const noStock=applyBRouteChoice({domain:'shopping',option:{...f.option,availability:'unknown'},route:r},A);assert.equal(noStock.availability,'unknown');
});
test('same original static route distance may compare only as explicitly static raw sort; no available minimum or dynamic fastest',async()=>{
 const f=fixture(),r=await f.read(),p=applyBRouteChoice({domain:'shopping',option:f.option,route:r},A);
 const q={...p,id:'offer-2',metrics:{...p.metrics,staticRouteMetres:4,totalCost:8}};
 const reader=createChoiceReader({readSnapshot:async({query})=>({authorized:true,scope:f.scope,query,version:'fixture',complete:true,options:[q,p]}),readCurrentOption:async()=>null},C);
 const v=await reader.search({domain:'shopping',scope:f.scope,query:'walk',mode:'self',sortMetric:'staticRouteMetres'},C);assert(v.ok);assert.equal(v.options[0].id,'offer');assert.equal(v.lowestTotalCost,null);assert(v.options.every(x=>x.availability==='unknown'&&x.metrics.metres===null));
 const locked=await reader.search({domain:'shopping',scope:f.scope,query:'walk',filters:{metres:10}},C);assert.equal(locked.matched,0);assert.equal(locked.uncertainFilterCount,2);assert.equal(locked.lowestTotalCost,null);
});
test('verified synthetic walking readiness does not reopen a closed business, or overwrite delivery/virtual fulfilment and original paid bus terms',async()=>{
 const f=fixture({across:false});f.dynamic();const r=await f.read(),closed=applyBRouteChoice({domain:'shopping',option:{...f.option,availability:'unavailable'},route:r},A);
 assert.equal(closed.availability,'unavailable');assert.equal(closed.metrics.totalCost,9);assert.equal(closed.metrics.metres,3);
 for(const fulfillment of ['delivery','virtual-inventory']){
  const source={...f.option,fulfillment,metrics:{totalCost:50,deliveryFee:12}};assert.deepEqual(applyBRouteChoice({domain:'shopping',option:source,route:r},A),source);
 }
 const bus={...f.option,source:'original-paid-bus-wait-offer',metrics:{totalCost:4,rideMetres:603.67931699}};
 assert.deepEqual(applyBRouteChoice({domain:'transport',option:bus,route:r},A),bus);
});
test('original authoritative-scene projection requires exact role generation, independent pedestrian footing and exact B entrance, never vehicle/presence cache',()=>{
 const actor={authorized:true,scope,id:'role',cid:'cid',generation:2},scene={source:'authoritative-scene',id:'role',cid:'cid',generation:2,epochId:scope.epochId,worldVersion:scope.worldVersion,sampleWorldMs:scope.worldMs,sceneRevision:1,room:'street',position:[0,0]},
 footing={authorityVerified:true,scope,id:'role',cid:'cid',generation:2,sceneRevision:1,mode:'walk',vehicle:false,outdoorGroundVerified:true,position:[0,0]},
 entrance={authorityVerified:true,id:'door',districtId:a,point:[0,0],buildingRecordDigest:h('b'),entranceRecordDigest:h('e')};
 const q={scope,actor,scene,footing,entrance};const r=projectBPositionFromOriginalScene(q,A);
 assert(r&&r.vehicle===false&&r.originalDoorApproachMatched);assert(!Object.hasOwn(r,'cid'));assert(!Object.hasOwn(r,'generation'));
 assert.equal(projectBPositionFromOriginalScene({...q,scene:{...scene,generation:1}},A),null);
 assert.equal(projectBPositionFromOriginalScene({...q,scene:{...scene,source:'online-nearby-display'}},A),null);
 assert.equal(projectBPositionFromOriginalScene({...q,footing:{...footing,vehicle:true}},A),null);
 assert.equal(projectBPositionFromOriginalScene({...q,entrance:{...entrance,point:[1,0]}},A),null);
 assert.equal(projectBPositionFromOriginalScene({...q,footing:null},A),null);
});

test('exact graph required: correct multihop chain exposes only sanitized static provenance; absent or stale graph never falls back',async()=>{
 const f=fixture({across:false,graphMode:true}),r=await f.read();assert(r.ok);assert.equal(r.proofKind,'same-district-graph');assert.equal(r.hopCount,2);assert.equal(r.crossBlockHops,1);assert.equal(r.currentDurationMs,null);assert(!JSON.stringify(r).includes('original-between'));
 const p=applyBRouteChoice({domain:'shopping',option:f.option,route:r},A);assert.equal(p.availability,'unknown');assert.equal(p.routeProof.pathDigest,r.pathDigest);
 for(const mutate of ['graphBad','graphAbsent','badPin','move']){const x=fixture({across:false,graphMode:true});x[mutate]();assert.equal((await x.read()).ok,false,mutate)}
});
