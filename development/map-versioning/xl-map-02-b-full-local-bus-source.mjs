// Full original authored local bus source catalogue, not generated routes or
// actual operation. Reuse original compiler and original A source marker pins.
import {createHash} from 'node:crypto';
import {mapCities} from '../../site/city2d-cities.js';
import {territories} from '../../site/city2d-territories.js';
import {width,originY} from '../../site/city2d-region.js';
import {pixelsPerKm,metre} from '../../site/city2d-grid.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {physicalBusWork,surveyBusBerth} from '../../site/city2d-physical-bus.js';
import {readCityBusSourceSpecs} from './xl-map-02-b-transit-transfer.mjs';
import {routeSourceDigest} from './xl-map-02-b-door-bus-composition.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const district=p=>districtAtKm(p.map(v=>v/pixelsPerKm)),cityByDistrict=new Map(territories.filter(t=>t.tier==='district').map(t=>[t.id,t.parentId]));
const auth={sourceOnly:true,formalArrival:false,formalWriteAuthorized:false,recommendationEligible:false,actualOperatingTransit:null,actualBoardingPermission:null,actualSeatAvailability:null,actualFare:null,actualTravelTime:null,actualVehicleState:null};
function marker(world,specStop,cityId,registry,registryPin,shards){
 const t=world.at(specStop.i*width+300,originY(specStop.j)+200),id='stop'+t?.key,m=t?.stops?.[id],p=m?.slice(0,2);
 if(!t||!pt(p)||m[2]!=='公交站'||m[3]!=='查看公交站牌')return {status:'original-source-map-marker-unverified',sourceStopName:specStop.name,point:null};
 const districtId=district(p),r=registry.readObject({...registryPin,kind:'bus-stop',id}),validDistrict=shards.has(districtId)&&cityByDistrict.get(districtId)===cityId;
 const registryVerified=validDistrict&&r?.status==='source-record'&&eq(r.geometry.coordinates,p)&&r.districtIds.includes(districtId);
 const berth=surveyBusBerth(world,specStop);
 return {status:validDistrict?(registryVerified?'original-source-marker-A-pinned':r?'original-source-marker-A-mismatch':'original-source-marker-A-missing'):'original-source-marker-admin-unverified',id,sourceStopName:specStop.name,point:p,tileKey:t.key,districtId,cityId,originalRegistryDigest:registryVerified?r.recordDigest:null,originalBerth:berth?{vehiclePoint:[berth.x,berth.y],footPoint:[berth.footX,berth.footY],vehicleDoor:[berth.doorX,berth.doorY],heading:berth.angle,staticOriginalHullVerified:true}:null};
}
export function createFullLocalBusSourceReview(world,{index,registry,registryPin,readCurrentPins,maxCompilerWork=30000}={}){
 if(index?.shards?.length!==296||!registry?.summary(registryPin)||registryPin.revision!==index.pin.sourceRevision||registryPin.manifestDigest!==index.pin.manifestDigest||typeof readCurrentPins!=='function'||!Number.isSafeInteger(maxCompilerWork)||maxCompilerWork<1||maxCompilerWork>80000)throw Error('exact original A pins and compiler budget required');
 const revision={sourceRevision:index.pin.sourceRevision,manifestDigest:index.pin.manifestDigest,registryDigest:registryPin.registryDigest},shards=new Map(index.shards.map(s=>[s.districtId,s])),specs=new Map();
 for(const [city,c] of mapCities.entries())for(const spec of readCityBusSourceSpecs(city)){if(specs.has(spec.key))throw Error('ambiguous original authored route key');specs.set(spec.key,{cityId:c.id,city,spec});}
 function fresh(ids=[]){try{const p=readCurrentPins();return eq(p.indexPin,index.pin)&&eq(p.registryPin,registryPin)&&ids.every(id=>p.shardDigests?.[id]===shards.get(id)?.digest)}catch{return false}}
 function query(routeKey){const r=specs.get(routeKey);return r?{routeKey,cityId:r.cityId,routeSourceDigest:routeSourceDigest(r.spec),revision}:null}
 function trace(leg,cityId){
  const ids=[],transitions=[],unknown=[];
  for(const [i,p] of leg.poses.entries()){
   const prev=leg.poses[i-1],points=[...(prev?[[(prev.x+p.x)/2,(prev.y+p.y)/2]]:[]),[p.x,p.y]];
   for(const point of points){const id=district(point);if(!shards.has(id)||cityByDistrict.get(id)!==cityId){unknown.push({point,reason:'original-sampled-pose-admin-unverified'});continue}if(ids.at(-1)!==id){const old=ids.at(-1);if(old){const seamId=JSON.stringify([old,id].sort()),a=shards.get(old).seamDependencies?.find(s=>s.seamId===seamId),b=shards.get(id).seamDependencies?.find(s=>s.seamId===seamId);transitions.push({from:old,to:id,seamId,sharedSeamRevision:a&&b&&a.revision===b.revision?a.revision:null,sourceSamplePoint:point,exactBoundaryCrossingVerified:false});}ids.push(id)}}
  }
  return {districtTrace:ids,shardPins:[...new Set(ids)].sort().map(districtId=>({districtId,shardDigest:shards.get(districtId).digest})),transitions,unknownAdminSamples:unknown};
 }
 function review(q){
  const r=specs.get(q?.routeKey),base={routeKey:q?.routeKey??null,cityId:q?.cityId??null,...auth};
  if(!r||!eq(q,query(q.routeKey))||!fresh())return {...base,status:'original-route-source-pin-unverified',endpoints:null,legs:null};
  const endpoints=r.spec.stops.map(s=>marker(world,s,r.cityId,registry,registryPin,shards));
  if(!fresh(endpoints.map(e=>e.districtId).filter(id=>shards.has(id))))return {...base,status:'original-route-local-source-pin-stale',endpoints:null,legs:null};
  const work=physicalBusWork(world,r.spec);
  let n=0,next,compilerError=false;try{next=work.next();while(!next.done&&n<maxCompilerWork){n++;next=work.next()}if(!next.done)work.return()}catch{compilerError=true;}
  const compiled=!compilerError&&next?.done?next.value:null;
  const status=compilerError?'original-compiler-source-error':next.done?compiled?'original-compiler-static-circuit-observed':'original-compiler-static-circuit-unverified':'original-compiler-budget-unknown';
  const legs=compiled?.legs?.map((leg,i)=>{
   const from=compiled.stations[i],to=compiled.stations[1-i],poses=leg.poses.map(p=>[p.x,p.y,p.angle]),deps=trace(leg,r.cityId),endpointsAgree=!!(endpoints[i].originalBerth&&endpoints[1-i].originalBerth&&eq(endpoints[i].originalBerth.footPoint,[from.footX,from.footY])&&eq(endpoints[1-i].originalBerth.footPoint,[to.footX,to.footY])&&dist(poses[0],[from.x,from.y])<.01&&dist(poses.at(-1),[to.x,to.y])<.01);
   return {direction:i,poseCount:poses.length,sourceGeometryDigest:hash(poses),sourceDistanceMetres:leg.length/metre,originalStaticHullVerified:true,originalSourceBerthAgreement:endpointsAgree,compiledFrom:{vehiclePoint:[from.x,from.y],footPoint:[from.footX,from.footY]},compiledTo:{vehiclePoint:[to.x,to.y],footPoint:[to.footX,to.footY]},...deps,actualTravelTime:null};
  })??null;
  const ids=[...new Set([...endpoints.map(e=>e.districtId).filter(id=>shards.has(id)),...(legs??[]).flatMap(l=>l.shardPins.map(s=>s.districtId))])];
  if(!fresh(ids))return {...base,status:'original-route-local-source-pin-stale',endpoints:null,legs:null};
  const result={...base,status,routeSourceDigest:q.routeSourceDigest,revision,endpoints,legs,compilerWorkSteps:n,bothAOriginalMarkersPinned:endpoints.every(e=>e.status==='original-source-marker-A-pinned'),bothOriginalBerthsVerified:endpoints.every(e=>e.originalBerth),bothOriginalStaticLegs:!!(legs?.length===2&&legs.every(l=>l.originalStaticHullVerified)),staticCrossingAdminReviewRequired:!!legs?.some(l=>l.transitions.length||l.unknownAdminSamples.length),actualOperatingCapacity:null};
  return {...result,routeReviewDigest:hash(result)};
 }
 function markerCatalogue(reviews,{sourceCommit}={}){
  if(!/^[0-9a-f]{40}$/.test(sourceCommit??'')||reviews.length!==specs.size||new Set(reviews.map(r=>r.routeKey)).size!==specs.size)throw Error('complete original authored route review required');
  const records=new Map();for(const r of reviews){
   const current=specs.get(r.routeKey);
   if(!current||!r.routeReviewDigest||!eq(r.revision,revision)||r.routeSourceDigest!==routeSourceDigest(current.spec)||r.cityId!==current.cityId||!fresh(r.endpoints?.map(e=>e.districtId).filter(id=>shards.has(id))??[]))throw Error('original route review pin required');
   const {routeReviewDigest,...body}=r;if(hash(body)!==routeReviewDigest||!eq(r.endpoints,current.spec.stops.map(s=>marker(world,s,current.cityId,registry,registryPin,shards))))throw Error('original route review altered');
   for(const e of r.endpoints??[]){if(!pt(e.point)||!shards.has(e.districtId)||e.status==='original-source-marker-admin-unverified')continue;const row={id:e.id,kind:'bus-stop',category:'bus',districtIds:[e.districtId],geometry:{type:'Point',frame:'world-units',coordinates:e.point},districtCoverage:'mapped-district',evidenceStatus:'source-map-marker'};if(records.has(e.id)&&!eq(records.get(e.id),row))throw Error('ambiguous original marker geometry');records.set(e.id,row);}}
  return {owner:'B-local-bus-source',scope:'existing-original-authored-local-bus-marker-all-routes',sourceCommit,sourceRevision:revision.sourceRevision,records:[...records.values()].sort((a,b)=>a.id.localeCompare(b.id))};
 }
 function missingMarkerCatalogue(reviews,options){
  const complete=markerCatalogue(reviews,options),missing=new Set(reviews.flatMap(r=>r.endpoints.filter(e=>e.status==='original-source-marker-A-missing').map(e=>e.id)));
  return {...complete,scope:'existing-original-authored-local-bus-marker-A-archive-gap-only',records:complete.records.filter(r=>missing.has(r.id))};
 }
 return Object.freeze({revision,routeKeys:[...specs.keys()],query,review,markerCatalogue,missingMarkerCatalogue});
}

// Compact durable original route geometry evidence and source marker catalogues.
// Pose arrays remain reproducible through the exact original compiler; record
// geometry digest and both directional pose counts, not modeled travel time.
export function compactFullLocalBusSourceSummary(report){
 if(report?.scope!=='full-original-local-bus-source-review-v1'||report.reviews?.length!==report.routes||new Set(report.reviews.map(r=>r.routeKey)).size!==report.routes)throw Error('complete original route summary required');
 for(const r of report.reviews){const {routeReviewDigest,...v}=r;if(hash(v)!==routeReviewDigest)throw Error('original route observation digest mismatch');}
 const {reviews,sourceCatalogue,missingMarkerCatalogue,...top}=report;
 if(!sourceCatalogue||!missingMarkerCatalogue||sourceCatalogue.records.length!==report.sourceMarkers||missingMarkerCatalogue.records.length!==report.originalARegistryGap.length)throw Error('complete original marker source catalogue required');
 return {...top,scope:'full-original-local-bus-source-durable-summary-v1',sourceSummaryDigest:hash(report),sourceCatalogueDigest:hash(sourceCatalogue),missingMarkerCatalogueDigest:hash(missingMarkerCatalogue),sourceCatalogue,missingMarkerCatalogue,
  routeColumns:['routeKey','cityId','routeSourceDigest','routeReviewDigest','status','bothAOriginalMarkersPinned','bothOriginalBerthsVerified','bothOriginalStaticLegs','compilerWorkSteps','endpoints','legs'],
  endpointColumns:['id','sourceStopName','point','tileKey','districtId','status','originalRegistryDigest','originalBerth'],
  legColumns:['direction','poseCount','sourceGeometryDigest','sourceDistanceMetres','originalStaticHullVerified','originalSourceBerthAgreement','compiledFrom','compiledTo','districtTrace','shardPins','transitions','unknownAdminSamples'],
  routeRows:reviews.map(r=>[r.routeKey,r.cityId,r.routeSourceDigest,r.routeReviewDigest,r.status,r.bothAOriginalMarkersPinned,r.bothOriginalBerthsVerified,r.bothOriginalStaticLegs,r.compilerWorkSteps,r.endpoints.map(e=>[e.id,e.sourceStopName,e.point,e.tileKey,e.districtId,e.status,e.originalRegistryDigest,e.originalBerth]),r.legs?.map(l=>[l.direction,l.poseCount,l.sourceGeometryDigest,l.sourceDistanceMetres,l.originalStaticHullVerified,l.originalSourceBerthAgreement,l.compiledFrom,l.compiledTo,l.districtTrace,l.shardPins,l.transitions,l.unknownAdminSamples])??null]),...auth};
}
