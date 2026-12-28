import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {choiceIntercityAuthority as A,createBIntercitySourceReader,applyBIntercitySourceChoice,projectBIntercitySourceCoverage} from './xl-choice-01-b-intercity.mjs';
import {choiceReadAuthority as C,createChoiceReader} from './xl-choice-01-core.mjs';
import {metre} from '../../site/city2d-grid.js';
const h=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),a='YD-YL-01-D01',b='YD-CG-01-D01',scope={epochId:'fixture',worldVersion:1,worldMs:100,actorScope:'isolated-role',regionId:b},registryDigest=h('reg'),candidateBaseDigest=h('base'),sourcePin={sourceRevision:'fixture',manifestDigest:h('manifest')};
function fixture(){
 const from={id:'home-original',districtId:a,point:[0,0],buildingRecordDigest:h('home'),entranceRecordDigest:h('home-door')},to={id:'dest-original',districtId:b,point:[100*metre,0],buildingRecordDigest:h('dest'),entranceRecordDigest:h('dest-door')};
 const station=(id,name,cityId,districtId,point)=>({id,name,cityId,districtId,point,kind:'bus-stop',recordDigest:h(id),boardingPermission:null});
 const origin=station('s1','原出发站','city-a',a,[metre,0]),destination=station('s2','原到达站','city-b',b,[98*metre,0]);
 const line={lineId:'original-line',name:'原线路',mode:'大巴',physicalId:'original-road',source:'original-source',pathDigest:h('source-path'),stationDigest:h('stations'),ownerDependencyDigest:h('dependencies')};
 const stationPagePins=[a,b].map(districtId=>({districtId,districtDigest:h(districtId)})),lineShardPins=[a,b].map(districtId=>({districtId,digest:h('shard'+districtId)})),lineSeamPins=[{seamId:'seam',revision:h('seam')}],road={id:'original-road',recordDigest:h('road')};
 const q={from,to,expectedBaseDigest:candidateBaseDigest,registryDigest,line,fromStopIndex:0,toStopIndex:1,fromStation:{id:origin.id,name:origin.name,recordDigest:origin.recordDigest},toStation:{id:destination.id,name:destination.name,recordDigest:destination.recordDigest},stationPagePins,lineShardPins,road};
 const walk=(door,s,reverse=false)=>{const path=reverse?[s.point,door.point]:[door.point,s.point];return {doorId:door.id,doorPoint:door.point,stationId:s.id,stationPoint:s.point,path,pathDigest:h(path),distanceMetres:reverse?2:1,formalArrival:false,stationMarkerOnly:true,boardingBerthVerified:false,apronRoadSamples:0}};
 const body={status:'original-station-walks-and-line-source-review-only',sourcePin,registryDigest,candidateBaseDigest,from,to,
  sourceLine:{...line,passengerSourceCatalogue:true,stationOrderOnly:true,completePhysicalRouteVerified:false,operationAuthority:null,roadOwnerPin:road},
  sourceStations:{origin,destination},stationPagePins,lineShardPins,lineSeamPins,originWalk:walk(from,origin),destinationWalk:walk(to,destination,true),localWalkingMetres:3,
  path:null,completeJourneyPath:null,sourceTransitTraversabilityVerified:false,sourceTransitLengthBetweenStations:null,recommendationEligible:false,formalArrival:false,boardingPermission:null,operatingTransit:null,fares:null,seatAvailability:null,actualDeparture:null,actualTravelTime:null,serviceCapacity:null,employmentVerified:null,indoorAdmission:null};
 let fault=null,ownerReads=0;
 const service={query:async()=>fault==='no-source'?null:q,prove:async()=>fault==='partial'?{status:'unverified',reason:'original-door-to-station-marker-connection-unverified',sourceLine:body.sourceLine,sourceStations:body.sourceStations,originWalkVerified:true,destinationWalkVerified:false}:fault==='full-fake'?{...body,completeJourneyPath:[[0,0],[1,1]],proofDigest:h(body)}:{...body,proofDigest:h(body)}};
 const reader=createBIntercitySourceReader({service,readCurrentOriginalPosition:async()=>{ownerReads++;return {authorityVerified:true,scope,...from,room:'street',vehicle:false,sceneRevision:1,outdoorOriginalPositionVerified:true,originalDoorApproachMatched:true,...(fault==='foreign-door'?{id:'other'}:{})}},
 readCurrentOriginalDestination:async()=>({authorityVerified:true,scope,...to,optionId:'offer',optionVersion:'v1'}),
 readCurrentMapPins:async()=>({authorityVerified:true,scope,sourcePin,registryDigest,candidateBaseDigest,districtPagePins:fault==='stale'?stationPagePins.map(p=>({...p,districtDigest:h('wrong')})):stationPagePins,shardPins:lineShardPins.map(p=>({districtId:p.districtId,shardDigest:p.digest})),seamPins:lineSeamPins})},A);
 return {read:()=>reader.readIntercitySource({scope,optionId:'offer',optionVersion:'v1',originId:from.id,destinationId:to.id,lineId:line.lineId,fromStopIndex:0,toStopIndex:1},A),fault:x=>fault=x,coincident:()=>{origin.point=from.point;body.originWalk={...body.originWalk,stationPoint:origin.point,path:[from.point,[metre,0],from.point],pathDigest:h([from.point,[metre,0],from.point]),distanceMetres:2};body.localWalkingMetres=4},
  option:{id:'offer',version:'v1',scope,source:'isolated-intercity-candidate',label:'synthetic',availability:'available',updatedAt:90,expiresAt:120,metrics:{totalCost:10,durationMs:5000,rideMetres:123}},ownerReads:()=>ownerReads};
}
test('exact B two-end station walks are not complete journey, fares/current travel/dynamic availability all absent',async()=>{
 const f=fixture(),r=await f.read();assert(r.ok);assert.equal(r.stationAccessMetres,3);assert.equal(r.originStationWalkMetres,1);assert.equal(r.destinationStationWalkMetres,2);assert.equal(r.completeJourneyPath,null);assert.equal(r.sourceTransitTraversabilityVerified,false);
 const p=applyBIntercitySourceChoice({option:f.option,evidence:r},A);assert.equal(p.availability,'unknown');assert.equal(p.routeStatus,'station-access-only');assert.equal(p.metrics.stationAccessMetres,3);assert.equal(p.metrics.totalCost,null);assert.equal(p.metrics.durationMs,null);assert.equal(p.metrics.rideMetres,null);assert.equal(p.metrics.walkingMetres,null);assert(!JSON.stringify(r).includes('home-original'));
});
test('missing source, stale pin, wrong original door or fake complete vehicle path denies source evidence; one verified end does not imply total',async()=>{
 for(const fault of ['no-source','stale','foreign-door','full-fake']){const f=fixture();f.fault(fault);const r=await f.read();assert(!r.ok);assert.equal(r.stationAccessMetres,null)}
 const f=fixture();f.fault('partial');const r=await f.read();assert(!r.ok);assert.equal(r.partialStationSource.originWalkVerified,true);assert.equal(r.partialStationSource.destinationWalkVerified,false);assert.equal(r.stationAccessMetres,null);
 const p=applyBIntercitySourceChoice({option:f.option,evidence:r},A);assert.equal(p.availability,'unknown');assert.equal(p.stationSource.originWalkVerified,true);assert.equal(p.metrics.stationAccessMetres,null);
});
test('station access has distinct filter/metrics, no current journey minimum or original paid-owner overwrite',async()=>{
 const f=fixture(),r=await f.read(),p=applyBIntercitySourceChoice({option:f.option,evidence:r},A);
 const source=createChoiceReader({readSnapshot:async({query})=>({authorized:true,scope,query,version:'station',complete:true,options:[p]}),readCurrentOption:async()=>({authorized:true,option:p})},C);
 const q={domain:'transport',scope,query:'intercity'};
 const s=await source.search({...q,routeFilter:'station-access-only',sortMetric:'stationAccessMetres'},C);assert.equal(s.matched,1);assert.equal(s.options[0].routeStatus,'station-access-only');assert.equal(s.lowestTotalCost,null);assert.equal(s.routeCoverage.stationAccessOnly,1);
 const current=await source.search({...q,routeFilter:'current-verified'},C);assert.equal(current.matched,0);assert(current.noCurrentRoute);assert.equal(current.lowestTotalCost,null);
 assert.equal((await source.validateSelection({...q,id:p.id,version:p.version},C)).ok,false);
 const paid={...f.option,source:'original-paid-bus-wait-offer'};assert.deepEqual(applyBIntercitySourceChoice({option:paid,evidence:r},A),paid);
});
test('public original source path coverage is not actual operation or zero station connections without complete original walking scan',async()=>{
 const lines=Array.from({length:199},(_,i)=>({lineId:'source-'+i,name:'source '+i,mode:'大巴',pathDigest:i<193?h(i):null})),transit={snapshot:sourcePin,lines},registryPin={revision:sourcePin.sourceRevision,manifestDigest:sourcePin.manifestDigest,registryDigest};
 const r=await projectBIntercitySourceCoverage({transit,sourcePin,registryPin},A);assert(r.ok);assert.equal(r.sourceLineCount,199);assert.equal(r.knownSourcePathCount,193);assert.equal(r.unknownSourcePathCount,6);assert.equal(r.twoEndSourceVerifiedCount,null);assert.equal(r.operatingTransitCount,null);
 assert.equal((await projectBIntercitySourceCoverage({transit,sourcePin,registryPin,rows:[]},A)).ok,false);
 assert.equal((await projectBIntercitySourceCoverage({transit:{...transit,lines:lines.slice(0,198)},sourcePin,registryPin},A)).ok,false);
});
test('defensive core refuses forged two-end source availability and full journey price/time',async()=>{
 const f=fixture(),r=await f.read(),p=applyBIntercitySourceChoice({option:f.option,evidence:r},A),bad={...p,availability:'available',metrics:{...p.metrics,totalCost:3,durationMs:50,rideMetres:10}};
 const d=createChoiceReader({readSnapshot:async({query})=>({authorized:true,scope,query,version:'x',complete:true,options:[bad]}),readCurrentOption:async()=>({authorized:true,option:bad})},C),q={domain:'transport',scope,query:'source'};
 const out=await d.search({...q,routeFilter:'station-access-only'},C);assert.equal(out.options[0].availability,'unknown');assert.equal(out.options[0].metrics.totalCost,null);assert.equal(out.options[0].metrics.durationMs,null);assert.equal(out.lowestTotalCost,null);
 assert.equal((await d.search({...q,routeFilter:'current-verified'},C)).matched,0);
});

test('a coincident original marker cannot masquerade as a distinct exterior door even with positive loop or partial flag',async()=>{
 const f=fixture();f.coincident();const r=await f.read();assert.equal(r.ok,false);assert.equal(r.stationAccessMetres,null);
 f.fault('partial');const partial=await f.read();assert.equal(partial.partialStationSource.originWalkVerified,false);assert.equal(partial.stationAccessMetres,null);
});
