// Source C residential / D workplace-public-service entrances, A's exact
// candidate source registry and original B walking proofs. No job/service,
// tenancy, indoor admission, operating capacity or actual arrival is granted.
import {createHash} from 'node:crypto';
import {blockKey,blockCoords,pixelsPerKm,metre,across,deep} from '../../site/city2d-grid.js';
import {verifyOriginalSpecializationPin} from './xl-map-02-b-commute-specialized.mjs';
import {proveWithinBlock,proveWalkingSeam} from './xl-map-02-b-seams.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace,localFootwaySpan} from '../../site/city2d-streets.js';
const sha=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const eq=(a,b)=>{try{return a!==undefined&&b!==undefined&&hash(a)===hash(b)}catch{return false}};
const pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const supported=new Set(['education','healthcare','office','retail','civic','industrial','freight-logistics','transport']);
const failure=reason=>({status:'unverified',reason,sourceOnly:true,path:null,formalArrival:false,employmentVerified:null,serviceCapacity:null,indoorAdmission:null,rights:null,recommendationEligible:false});
function seamId(a,b){return JSON.stringify([a,b].sort());}
function cross(a,b){return a[0]*b[1]-a[1]*b[0];}
function intersection(a,b,c,d){const r=b.map((x,i)=>x-a[i]),s=d.map((x,i)=>x-c[i]),q=c.map((x,i)=>x-a[i]),k=cross(r,s);if(Math.abs(k)<1e-10)return null;const u=cross(q,s)/k,t=cross(q,r)/k;if(u<=1e-8||u>=1-1e-8||t<=1e-8||t>=1-1e-8)return null;return a.map((x,i)=>x+u*r[i]);}
function sourceEndpoints(registry,registryPin,id){
 const b=registry.readObject({...registryPin,id,kind:'building'}),d=registry.readObject({...registryPin,id,kind:'public-entrance'});
 if(b?.status!=='source-record'||d?.status!=='source-record')return null;
 return {id,buildingRecordDigest:b.recordDigest,entranceRecordDigest:d.recordDigest};
}
export function createCommuteWalkingProof(world,{index,registry,registryPin,seams,expectedBaseDigest,readCurrentPins,maxNodes=1600,specializations=null}={}){
 if(index?.shards?.length!==296||!Array.isArray(seams)||!registry?.summary(registryPin)||registryPin.revision!==index.pin.sourceRevision||registryPin.manifestDigest!==index.pin.manifestDigest||!sha(expectedBaseDigest)||typeof readCurrentPins!=='function'||!Number.isSafeInteger(maxNodes)||maxNodes<1||maxNodes>5000)throw Error('explicit original A pins and bounded source navigation required');
 if(specializations&&(specializations.sourceRevision!==index.pin.sourceRevision||!sha(specializations.catalogueDigest)||typeof specializations.read!=='function'))throw Error('original specialization pin mismatch');
 const shards=new Map(index.shards.map(s=>[s.districtId,s])),pairs=new Map(seams.map(s=>[s.seamId,s])),sourcePin={...index.pin};
 if(shards.size!==296||pairs.size!==seams.length)throw Error('incomplete original source dependencies');
 function current(q){try{const p=readCurrentPins();return q?.expectedBaseDigest===expectedBaseDigest&&p.baseDigest===expectedBaseDigest&&p.registryPin.registryDigest===registryPin.registryDigest&&eq(p.index.pin,sourcePin)?p:null}catch{return null}}
 function endpoint(q,role){
  if(!sha(q?.buildingRecordDigest)||!sha(q?.entranceRecordDigest))return null;
  const b=registry.readObject({...registryPin,id:q.id,kind:'building',expectedRecordDigest:q.buildingRecordDigest}),d=registry.readObject({...registryPin,id:q.id,kind:'public-entrance',expectedRecordDigest:q.entranceRecordDigest}),owner=role==='home'?'C-residential':'D-nonresidential';
  if(b?.status!=='source-record'||d?.status!=='source-record'||!b.claims.some(c=>c.owner===owner)||!d.claims.some(c=>c.owner===owner)||b.districtIds.length!==1||!eq(b.districtIds,d.districtIds)||!pt(d.geometry.coordinates)||b.geometry.type!=='Rectangle'||d.geometry.type!=='Point')return null;
  const p=d.geometry.coordinates,tile=world.at(...p),lot=tile?.lots?.find(l=>l.plotId===q.id),marker=tile?.stops?.[q.id];
  if(!lot||!eq(marker?.slice(0,2),p)||!eq(b.geometry.coordinates,[tile.x+lot.u-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint])||b.category!==d.category||role==='home'&&(lot.use!=='residential'||b.category!=='residential')||role==='destination'&&(!supported.has(lot.use)||lot.use!==b.category)||lot.site||lot.closed)return null;
  const spec=role==='destination'?specializations?.read(q.id)??null:null;
  if(spec&&(!verifyOriginalSpecializationPin(world,spec)||spec.sourceRevision!==sourcePin.sourceRevision||spec.sourceCommit!==specializations.sourceCommit||spec.sourceCategory!==b.category||spec.districtId!==d.districtIds[0]||spec.sourceTileKey!==tile.key||!eq(spec.originalMarker,p)||!eq(spec.originalFootprint,b.geometry.coordinates)||!sha(spec.sourceDigest)||spec.activationEligible!==false))return null;
  return {id:q.id,point:p,tileKey:tile.key,districtId:d.districtIds[0],category:b.category,selectionCategory:spec?.selectionCategory??b.category,specializationPin:spec??null,buildingRecordDigest:b.recordDigest,entranceRecordDigest:d.recordDigest};
 }
 function seam(a,b){const id=seamId(a,b),item=pairs.get(id),x=shards.get(a)?.seamDependencies?.find(s=>s.seamId===id),y=shards.get(b)?.seamDependencies?.find(s=>s.seamId===id);return item&&x&&y&&x.revision===y.revision&&x.revision===item.revision&&hash(item.segments)===item.revision?item:null;}
 function prove(q,{cell=12,nodeBudget=maxNodes}={}){
  if(![4,6,8,12].includes(cell)||!Number.isSafeInteger(nodeBudget)||nodeBudget<1||nodeBudget>5000)return failure('invalid-bounded-foot-grid');
  if(!current(q)||q.registryDigest!==registryPin.registryDigest)return failure('candidate-base-or-original-source-stale');
  const from=endpoint(q.from,'home'),to=endpoint(q.to,'destination');
  if(!from||!to||from.id===to.id||distance(from.point,to.point)===0)return failure('original-home-or-destination-owner-pin-unverified');
  if(!shards.has(from.districtId)||!shards.has(to.districtId))return failure('district-pin-unverified');
  const shared=from.districtId===to.districtId?null:seam(from.districtId,to.districtId);
  if(from.districtId!==to.districtId&&!shared)return failure('nonadjacent-or-stale-boundary');
  const route=from.tileKey===to.tileKey?proveWithinBlock(world,{from,to,maxNodes:nodeBudget,cell}):proveWalkingSeam(world,{from,to,maxNodes:nodeBudget,cell,allowRoadFallback:false});
  if(!['static-local-door-edge','static-walking-seam'].includes(route.status)||route.unmarkedRoadSamples!==0||!pt(route.path?.[0])||!eq(route.path[0],from.point)||!eq(route.path.at(-1),to.point)||!(route.distanceMetres>0))return failure(route.reason??'original-path-unverified');
  // Independently classify the same original path samples. Clear off-road
  // ground does not become an authored pavement or an accessibility right.
  const surfaces={paintedFootwaySamples:0,markedZebraSamples:0,clearOffRoadSamples:0,unmarkedRoadSamples:0};
  for(let i=1;i<route.path.length;i++){
   const a=route.path[i-1],b=route.path[i],n=Math.max(1,Math.ceil(distance(a,b)));
   for(let k=0;k<=n;k++){const p=a.map((x,j)=>x+(b[j]-x)*k/n),t=world.at(...p);if(!t||blocker('street',...p,world,true))return failure('original-path-collision-changed');const place=pedestrianRoadPlace(t,...p);
    if(place==='road'){surfaces.unmarkedRoadSamples++;return failure('unmarked-original-road');}
    if(place==='zebra'){surfaces.markedZebraSamples++;continue;}
    const painted=[['horizontal',p[0]-t.x,p[1]-t.y],['vertical',p[1]-t.y,p[0]-t.x]].some(([axis,a,b])=>[-1,1].some(side=>{const span=localFootwaySpan(t,axis,a,side);return span&&b>=span[0]&&b<=span[1]}));
    if(painted)surfaces.paintedFootwaySamples++;else surfaces.clearOffRoadSamples++;
   }
  }
  let bridge=null;
  if(shared){
   // Require an actual proper intersection with A's source shared edge on
   // this exact B path. A nearby administrative seam alone is insufficient.
   const hits=[];for(let i=1;i<route.path.length;i++)for(const [k,edge] of shared.segments.entries()){
    const [a,b]=edge.map(p=>p.map(v=>v*pixelsPerKm)),hit=intersection(route.path[i-1],route.path[i],a,b);
    if(hit)hits.push({segmentIndex:k,pathSegmentIndex:i-1,point:hit});
   }
   if(hits.length!==1||blocker('street',...hits[0].point,world,true)||pedestrianRoadPlace(world.at(...hits[0].point),...hits[0].point)==='road')return failure('exact-shared-walking-boundary-unverified');
   bridge={seamId:shared.seamId,revision:shared.revision,...hits[0],staticGroundVerified:true};
  }
  const districtIds=[...new Set(route.districtTrace)].sort();if(!districtIds.includes(from.districtId)||!districtIds.includes(to.districtId)||districtIds.some(id=>!shards.has(id)||id!==from.districtId&&id!==to.districtId))return failure('unexpected-route-district');
  const shardPins=districtIds.map(id=>({districtId:id,shardDigest:shards.get(id).digest})),fresh=current(q);
  if(!fresh||shardPins.some(p=>fresh.index.shards.find(s=>s.districtId===p.districtId)?.digest!==p.shardDigest))return failure('local-walking-shard-pin-changed');
  const result={status:'static-original-commute-candidate',sourceOnly:true,sourcePin,registryDigest:registryPin.registryDigest,candidateBaseDigest:expectedBaseDigest,from,to,shardPins,sharedBoundary:bridge,path:route.path,pathDigest:hash(route.path),tileTrace:route.tileTrace,districtTrace:route.districtTrace,distanceMetres:route.distanceMetres,plannerCellUnits:cell,surfaceSamples:surfaces,unmarkedRoadSamples:0,dynamicSignalCompliance:null,actualTravelTime:null,formalArrival:false,employmentVerified:null,serviceCapacity:null,indoorAdmission:null,rights:null,recommendationEligible:false};
  return {...result,proofDigest:hash(result)};
 }
 function query(fromId,toId){const from=sourceEndpoints(registry,registryPin,fromId),to=sourceEndpoints(registry,registryPin,toId);return from&&to?{from,to,expectedBaseDigest,registryDigest:registryPin.registryDigest}:null;}
 function originalEndpointGround(id,p,tileKey){if(!pt(p))return false;const tile=world.at(...p);return tile?.key===tileKey&&tile.lots?.some(l=>l.plotId===id&&l.use)&&eq(tile.stops?.[id]?.slice(0,2),p)&&!blocker('street',...p,world,true)&&pedestrianRoadPlace(tile,...p)!=='road';}
 function sourceDestinationCategory(id,fallback){const spec=specializations?.read(id);return spec&&verifyOriginalSpecializationPin(world,spec)?spec.selectionCategory:fallback;}
 function verifyPrior(p){const {proofDigest,...body}=p??{};if(!sha(proofDigest)||hash(body)!==proofDigest||p.status!=='static-original-commute-candidate'||p.candidateBaseDigest!==expectedBaseDigest||p.registryDigest!==registryPin.registryDigest||!eq(sourcePin,p.sourcePin))return false;const q=query(p.from.id,p.to.id),fresh=q&&current(q);return !!fresh&&p.shardPins.every(r=>fresh.index.shards.find(s=>s.districtId===r.districtId)?.digest===r.shardDigest)&&q.from.buildingRecordDigest===p.from.buildingRecordDigest&&q.from.entranceRecordDigest===p.from.entranceRecordDigest&&q.to.buildingRecordDigest===p.to.buildingRecordDigest&&q.to.entranceRecordDigest===p.to.entranceRecordDigest&&(!p.sharedBoundary||p.shardPins.every(r=>fresh.index.shards.find(s=>s.districtId===r.districtId)?.seamDependencies?.some(d=>d.seamId===p.sharedBoundary.seamId&&d.revision===p.sharedBoundary.revision)))&&sourceDestinationCategory(p.to.id,p.to.category)===(p.to.selectionCategory??p.to.category)&&eq(specializations?.read(p.to.id)??null,p.to.specializationPin??null);}
 return Object.freeze({prove,query,originalEndpointGround,verifyPrior,sourceDestinationCategory,sourceEndpoint(q,role){return role==='home'||role==='destination'?endpoint(q,role):null}});
}
// National bounded nearest original C/D pairs, same block or one actual
// cardinal neighbor. Missing and blocked districts remain explicit; one
// source sample doesn't establish whole-district walkability or employment.
export function enumerateOriginalCommutePairs({index,seams,publicResidential,nonresidentialSurvey,service,additionalDestinations=[]}={}){
 if(index?.shards?.length!==296||!Array.isArray(seams)||publicResidential?.scope!=='source-map-public-residential-building-geometry'||nonresidentialSurvey?.scope!=='source-map-atlas-catalogues-and-design-settlement-samples-only'||!service?.prove||typeof service.originalEndpointGround!=='function'||!Array.isArray(additionalDestinations))throw Error('original owner directories and bounded district scan required');
 const groups=new Map(index.shards.map(s=>[s.districtId,{districtId:s.districtId,cityId:s.cityId,stateId:s.stateId,origins:0,destinations:0,destinationKinds:new Map(),pairs:[]}])) ,byTile=new Map(),adj=new Set(seams.map(s=>s.seamId));
 const destinationRows=nonresidentialSurvey.districts.flatMap(d=>d.buildings.map(r=>({...r,districtId:d.district}))).concat(additionalDestinations),seenDest=new Map();
 for(const r of destinationRows){const d={district:r.districtId};if(!groups.has(d.district)||!pt(r.originalDoorWorld)||!supported.has(r.use)||!Number.isSafeInteger(r.tileKey))continue;const signature=hash([r.id,r.use,r.tileKey,r.originalDoorWorld,d.district]);if(seenDest.has(r.id)){if(seenDest.get(r.id)!==signature)throw Error('ambiguous original destination source');continue;}seenDest.set(r.id,signature);const g=groups.get(d.district),category=service.sourceDestinationCategory(r.id,r.use);g.destinations++;g.destinationKinds.set(category,(g.destinationKinds.get(category)??0)+1);const a=byTile.get(r.tileKey)??[];a.push({id:r.id,districtId:d.district,point:r.originalDoorWorld,category,walkable:service.originalEndpointGround(r.id,r.originalDoorWorld,r.tileKey)});byTile.set(r.tileKey,a);}
 for(const c of publicResidential.rows){const g=groups.get(c.district),coord=blockCoords(c.sourceTileKey);if(!g||!coord||!pt(c.sourceEntrance))continue;g.origins++;const originWalkable=service.originalEndpointGround(c.id,c.sourceEntrance,c.sourceTileKey);
  for(const [dx,dy] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){
   const i=coord.i+dx,j=coord.j+dy;if(i<0||i>=across||j<0||j>=deep)continue;const key=blockKey(i,j);
   for(const d of byTile.get(key)??[]){if(d.id===c.id||d.districtId!==c.district&&!adj.has(seamId(c.district,d.districtId)))continue;const metres=distance(c.sourceEntrance,d.point )/metre;if(metres<=0)continue;g.pairs.push({fromId:c.id,toId:d.id,metres,sameDistrict:c.district===d.districtId,sameTile:dx===0&&dy===0,category:d.category,walkable:originWalkable&&d.walkable});}
  }
 }
 return [...groups.values()];
}
export function scanDistrictCommuteCandidates({index,seams,publicResidential,nonresidentialSurvey,service,maxPairs=12,maxProofs=3}={}){
 if(!Number.isSafeInteger(maxPairs)||maxPairs<1||maxPairs>16||!Number.isSafeInteger(maxProofs)||maxProofs<1||maxProofs>4)throw Error('bounded district scan required');
 const groups=enumerateOriginalCommutePairs({index,seams,publicResidential,nonresidentialSurvey,service});
 return groups.map(g=>{
  const candidates=g.pairs.sort((a,b)=>Number(b.walkable)-Number(a.walkable)||a.metres-b.metres||a.fromId.localeCompare(b.fromId)||a.toId.localeCompare(b.toId)),attempts=[],proofs=[];
  // Include earliest original near pair and each real destination kind, then
  // nearby other tile/district, before filling remaining nearest attempts.
  // A successful civic source does not hide a real office/health/school lead.
  const eligible=candidates.filter(p=>p.walkable),shortlist=[],seen=new Set();function add(p){if(!p||shortlist.length>=maxPairs)return;const k=p.fromId+'\0'+p.toId;if(seen.has(k))return;seen.add(k);shortlist.push(p);}
  add(eligible[0]??candidates[0]);for(const kind of ['office','retail','education','healthcare','industrial','freight-logistics','transport','civic'])add(eligible.find(p=>p.category===kind));
  add(eligible.find(p=>!p.sameDistrict));add(eligible.find(p=>!p.sameTile));for(const p of eligible){add(p);if(shortlist.length>=maxPairs)break;}
  const categories=new Set();let haveAdjacent=false;
  for(const p of shortlist){
   if(proofs.length>=maxProofs)break;
   if(categories.has(p.category)&&(!p.sameTile?haveAdjacent:true))continue;
   const query=service.query(p.fromId,p.toId),r=query?service.prove(query):failure('original-registry-entry-missing');attempts.push({fromId:p.fromId,toId:p.toId,category:p.category,status:r.status,reason:r.reason??null});
   if(r.status==='static-original-commute-candidate'){proofs.push(r);categories.add(p.category);if(!p.sameTile)haveAdjacent=true;}
  }
  const proof=proofs[0]??null,categoryCoverage=[...supported].map(category=>{
   const originalDestinationCount=g.destinationKinds.get(category)??0,nearbyPairCount=candidates.filter(p=>p.category===category).length,walkableEndpointPairCount=eligible.filter(p=>p.category===category).length,staticProofCount=proofs.filter(p=>(p.to.selectionCategory??p.to.category)===category).length;
   return {category,originalDestinationCount,nearbyPairCount,walkableEndpointPairCount,staticProofCount,status:staticProofCount?'static-source-sample-only':!originalDestinationCount?'no-original-destination-sampled':!nearbyPairCount?'no-nearby-original-pair':!walkableEndpointPairCount?'no-original-walkable-endpoint-pair':'bounded-route-unverified',actualEmployment:null,serviceOperatingCapacity:null};
  });
  return {districtId:g.districtId,cityId:g.cityId,stateId:g.stateId,categoryCoverage,originalResidentialDoors:g.origins,originalOtherDoors:g.destinations,nearbyPairCount:candidates.length,walkableEndpointPairCount:eligible.length,nearbyNeighborDistrictPairs:candidates.filter(p=>!p.sameDistrict).length,nearbyAdjacentTilePairs:candidates.filter(p=>!p.sameTile).length,attempts,status:proof?'static-source-sample-only':'unverified',reason:proof?null:eligible.length?'bounded-original-route-unverified':candidates.length?'no-original-walkable-endpoint-pair':'no-original-nearby-source-pair',proof,additionalProofs:proofs.slice(1),completeDistrictCoverage:false,formalArrival:false};
 });
}
// Local version impact only. Re-read current A public records and exact local
// shard/seam pins. Unrelated district changes don't invalidate this evidence;
// retained means no changed local dependency, never a live road guarantee.
export function compareCommuteProofDependencies(proofs,{index,registry,registryPin,specializations=null}={}){
 if(!Array.isArray(proofs)||index?.shards?.length!==296||!registry?.summary(registryPin)||registryPin.manifestDigest!==index.pin.manifestDigest||registryPin.revision!==index.pin.sourceRevision)throw Error('current A source pins required');
 const by=new Map(index.shards.map(s=>[s.districtId,s]));
 return proofs.map(p=>{
  const {proofDigest,...body}=p??{};if(p?.status!=='static-original-commute-candidate'||!sha(proofDigest)||hash(body)!==proofDigest)return {proofDigest:p?.proofDigest??null,status:'unverified',formalRouteInvalidation:false};
  const changedDistricts=p.shardPins.filter(s=>by.get(s.districtId)?.digest!==s.shardDigest).map(s=>s.districtId),changedSources=[];
  for(const d of [p.from,p.to])for(const [kind,digest] of [['building',d.buildingRecordDigest],['public-entrance',d.entranceRecordDigest]])if(!registry.readObject({...registryPin,id:d.id,kind,expectedRecordDigest:digest}))changedSources.push({id:d.id,kind});
  if(p.to.specializationPin&&(!specializations||!eq(specializations.read(p.to.id),p.to.specializationPin)))changedSources.push({id:p.to.id,kind:'D-specialization'});
  const seamChanged=p.sharedBoundary&&p.shardPins.some(s=>!by.get(s.districtId)?.seamDependencies?.some(d=>d.seamId===p.sharedBoundary.seamId&&d.revision===p.sharedBoundary.revision));
  return {proofDigest:p.proofDigest,status:changedDistricts.length||changedSources.length||seamChanged?'local-candidate-evidence-recheck-required':'retained-local-dependencies-only',changedDistricts,changedSources,seamChanged:!!seamChanged,formalRouteInvalidation:false,recommendationEligible:false};
 });
}

export function summarizeNationwideCommuteCoverage(index,rows){
 if(index?.shards?.length!==296||!Array.isArray(rows)||rows.length!==296)throw Error('all district rows required');
 const cities=new Map(),states=new Map(),by=new Map(rows.map(r=>[r.districtId,r]));
 if(by.size!==296)throw Error('duplicate national district evidence');
 for(const s of index.shards){const r=by.get(s.districtId);if(!r||r.cityId!==s.cityId||r.stateId!==s.stateId||r.formalArrival!==false)throw Error('original national scope mismatch');for(const [key,id] of [[cities,s.cityId],[states,s.stateId]]){const g=key.get(id)??{id,districtCount:0,districtsWithStaticSamples:0,unknownDistricts:0,categorySampleCounts:{}};g.districtCount++;if(r.proof)g.districtsWithStaticSamples++;else g.unknownDistricts++;for(const x of r.categoryCoverage)if(x.staticProofCount)g.categorySampleCounts[x.category]=(g.categorySampleCounts[x.category]??0)+x.staticProofCount;key.set(id,g);}}
 if(cities.size!==63||states.size!==12)throw Error('incomplete original national hierarchy');
 const finish=g=>[...g.values()].map(r=>({...r,status:r.districtsWithStaticSamples?'some-original-source-samples-only':'unverified',formalArrival:false,actualServiceCapacity:null,employmentVerified:null,completeCoverage:false}));
 return {districtCount:296,cityCount:63,stateCount:12,cities:finish(cities),states:finish(states),completeNationalCoverage:false};
}
