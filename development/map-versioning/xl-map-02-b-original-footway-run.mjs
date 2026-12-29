// Original exterior door -> exact same-side original native footway sample.
// No newly drawn footway, hypothetical road widening, entry/arrival rights.
import {createHash} from 'node:crypto';
import {blockCoords,metre,pixelsPerKm} from '../../site/city2d-grid.js';
import {width,originY} from '../../site/city2d-region.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {blocker} from '../../site/city2d-geometry.js';
import {layout,roadCenter,localFootwaySpan,pedestrianRoadPlace,pedestrianWalkingPenalty} from '../../site/city2d-streets.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {districtAccessInventory,localDoorAccess} from './xl-map-02-b-access.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),pt=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),district=p=>districtAtKm(p.map(v=>v/pixelsPerKm));
const auth={sourceOnly:true,candidateOnly:true,formalArrival:false,formalWriteAuthorized:false,activationEligible:false,constructionEligible:false,actualLandRights:null,actualRoadClearance:null,actualTravelTime:null,actualAccessPermission:null};
function center(tile,axis,a){return axis==='horizontal'?layout(tile).cy:tile.fourLane?420:roadCenter(tile,a);}
function local(tile,axis,p){return axis==='horizontal'?[p[0]-tile.x,p[1]-tile.y]:[p[1]-tile.y,p[0]-tile.x];}
function worldPoint(tile,axis,a,b){return axis==='horizontal'?[tile.x+a,tile.y+b]:[tile.x+b,tile.y+a];}
function sourceSide(tile,axis,p){const [a,b]=local(tile,axis,p);return Math.sign(b-center(tile,axis,a));}
function sweep(a,b,visit){const n=Math.max(1,Math.ceil(dist(a,b)));for(let i=0;i<=n;i++)if(!visit(a.map((v,k)=>v+(b[k]-v)*i/n)))return false;return true;}
function validRun(tile,axis,side,run){return ['horizontal','vertical'].includes(axis)&&[-1,1].includes(side)&&Array.isArray(run)&&run.length===2&&run.every(Number.isFinite)&&run[0]>=0&&run[1]>run[0]&&run[1]<=(axis==='horizontal'?width:layout(tile).end)&&run[1]-run[0]<=840;}
function clearSameSide(world,tile,axis,side,id,p){const t=world.at(...p);return !!t&&t.key===tile.key&&district(p)===id&&sourceSide(tile,axis,p)===side&&!blocker('street',...p,world,true)&&pedestrianRoadPlace(tile,...p)!=='road';}
function runSamples(world,tile,axis,side,run,id){
 const n=Math.max(1,Math.ceil(run[1]-run[0])),samples=[],targets=[];let nativeSpan=0,clearAlong=0;
 for(let i=0;i<=n;i++){const a=run[0]+(run[1]-run[0])*i/n,span=localFootwaySpan(tile,axis,a,side);if(!span){samples.push({along:a,span:null,clearTargets:[]});continue}nativeSpan++;
  const points=[(span[0]+span[1])/2,span[0]+8,span[1]-8].filter((v,j,l)=>v>=span[0]+8&&v<=span[1]-8&&l.indexOf(v)===j).map(b=>worldPoint(tile,axis,a,b)).filter(p=>clearSameSide(world,tile,axis,side,id,p));
  if(points.length)clearAlong++;for(const p of points)targets.push({point:p,along:a,side,sourceSpan:span});
  samples.push({along:a,span,clearTargets:points});
 }
 return {sampleCount:samples.length,nativeSpan,clearAlong,runDigest:hash(samples),targets};
}
export function createOriginalFootwayRunReviewer(world,{index,registry,registryPin,readCurrentPins,maxNodes=2400,maxTargets=8}={}){
 if(index?.shards?.length!==296||!registry?.summary(registryPin)||registryPin.revision!==index.pin.sourceRevision||registryPin.manifestDigest!==index.pin.manifestDigest||typeof readCurrentPins!=='function'||!Number.isSafeInteger(maxNodes)||maxNodes<1||maxNodes>5000||!Number.isSafeInteger(maxTargets)||maxTargets<1||maxTargets>12)throw Error('exact original A source pins and bounded original path budget required');
 const sourcePin={sourceRevision:index.pin.sourceRevision,manifestDigest:index.pin.manifestDigest,registryDigest:registryPin.registryDigest},shards=new Map(index.shards.map(s=>[s.districtId,s.digest]));
 function fresh(id){try{const p=readCurrentPins();return eq(p.indexPin,index.pin)&&eq(p.registryPin,registryPin)&&p.shardDigests?.[id]===shards.get(id)}catch{return false}}
 function rawDoor({id,districtId,tileKey,tileFrame}){
  if(!shards.has(districtId)||!fresh(districtId)||!Number.isSafeInteger(tileKey))return null;
  if(tileFrame!==null&&tileFrame!==undefined&&(!Number.isSafeInteger(tileFrame.i)||!Number.isSafeInteger(tileFrame.j)||world.at(tileFrame.i*width+300,originY(tileFrame.j)+200)?.key!==tileKey))return null;
  const b=registry.readObject({...registryPin,id,kind:'building'}),e=registry.readObject({...registryPin,id,kind:'public-entrance'}),point=e?.geometry.coordinates,c=tileFrame??blockCoords(tileKey);
  let t=pt(point)?world.at(...point):null;if(!t||t.key!==tileKey){if(!c||!Number.isSafeInteger(c.i)||!Number.isSafeInteger(c.j))return null;t=world.at(c.i*width+300,originY(c.j)+200);}
  if(t?.key!==tileKey)return null;
  const lot=t.lots?.find(l=>l.plotId===id&&l.use&&!l.site),p=t.stops?.[id]?.slice(0,2);
  if(!lot||!pt(p)||world.at(...p)?.key!==t.key||district(p)!==districtId)return null;
  const rectangle=[t.x+lot.u-lot.w/2,t.y+lot.v-lot.footprint,lot.w,lot.footprint],registryVerified=b?.status==='source-record'&&e?.status==='source-record'&&b.districtIds.includes(districtId)&&e.districtIds.includes(districtId)&&eq(b.geometry.coordinates,rectangle)&&eq(e.geometry.coordinates,p);
  return {tile:t,id,point:p,rectangle,districtId,originalPublicRegistryVerified:!!registryVerified,buildingRecordDigest:registryVerified?b.recordDigest:null,entranceRecordDigest:registryVerified?e.recordDigest:null};
 }
 function query(req){
  const o=rawDoor(req??{});if(!o||!validRun(o.tile,req.axis,req.side,req.run))return null;
  const d=runSamples(world,o.tile,req.axis,req.side,req.run,o.districtId),originSide=sourceSide(o.tile,req.axis,o.point),local=localDoorAccess(world,o.tile,o.id),value={scope:'original-same-side-footway-run-query-v1',id:o.id,districtId:o.districtId,tileKey:o.tile.key,tileFrame:req.tileFrame??null,axis:req.axis,side:req.side,run:req.run.slice(),originalDoor:o.point,originalRect:o.rectangle,originSide,originalPublicRegistryVerified:o.originalPublicRegistryVerified,buildingRecordDigest:o.buildingRecordDigest,entranceRecordDigest:o.entranceRecordDigest,sourcePin:{...sourcePin,shardDigest:shards.get(o.districtId)},originalGeometryDigest:hash([o.tile.key,o.tile.x,o.tile.y,o.tile.dy,o.tile.boxes,o.tile.streetLights?.map(q=>q.base)??[],o.point,o.rectangle,d.runDigest]),originalRunDigest:d.runDigest,runSampleCount:d.sampleCount,nativeFootwaySpanSamples:d.nativeSpan,clearFootwayTargetAlongSamples:d.clearAlong,oldLocalFirstEdge:local.path?{status:local.status,origin:local.origin,endpoint:local.path.at(-1),distanceMetres:local.distanceMetres}: {status:local.status,origin:local.origin,endpoint:null}};
  return {...value,requestDigest:hash(value)};
 }
 function prove(q){
  const deny=(reason,partial={})=>({scope:'original-same-side-footway-run-proof-v1',status:'unverified',reason,requestDigest:q?.requestDigest??null,path:null,...auth,...partial});
  if(!q||!fresh(q.districtId)||!eq(q,query(q)))return deny('source-request-or-current-pin-unverified');
  if(!q.originalPublicRegistryVerified)return deny('original-public-door-registry-pin-unverified',{rawOriginalMarkerVerified:true,rawOriginalSide:q.originSide,requestedSide:q.side});
  if(q.originSide!==q.side)return deny('original-door-not-requested-native-side',{rawOriginalSide:q.originSide,requestedSide:q.side});
  const o=rawDoor(q),tile=o.tile,run=runSamples(world,tile,q.axis,q.side,q.run,q.districtId);
  if(!clearSameSide(world,tile,q.axis,q.side,q.districtId,o.point))return deny('original-door-ground-or-side-unverified');
  if(!run.targets.length)return deny('no-original-clear-native-footway-target-in-requested-run');
  run.targets.sort((a,b)=>dist(o.point,a.point)-dist(o.point,b.point)||a.along-b.along);
  const cache=new Map(),costCache=new Map(),passable=(x,y)=>{const key=x+','+y;if(!cache.has(key))cache.set(key,clearSameSide(world,tile,q.axis,q.side,q.districtId,[x,y]));return cache.get(key);},costAt=(x,y)=>{const key=x+','+y;if(!costCache.has(key))costCache.set(key,pedestrianWalkingPenalty(world.at(x,y),x,y));return costCache.get(key);},seen=new Set();let attempts=0;
  for(const target of run.targets){const bucket=Math.round(target.along/12)+','+Math.round(local(tile,q.axis,target.point)[1]/8);if(seen.has(bucket)||eq(o.point,target.point))continue;seen.add(bucket);if(attempts>=maxTargets)break;attempts++;
   const result=findFootPath(o.point,target.point,{width:world.w,cell:8,maxNodes,passable,costAt,edgePassable:(x,y,u,v)=>sweep([x,y],[u,v],p=>passable(...p)),lazySweep:true});
   if(!result?.length)continue;const path=[o.point,...result,target.point].filter((p,i,l)=>!i||!eq(p,l[i-1]));let sourceSamples=0,zebraSamples=0,length=0,good=true;
   for(let i=1;i<path.length;i++){length+=dist(path[i-1],path[i]);if(!sweep(path[i-1],path[i],p=>{if(!clearSameSide(world,tile,q.axis,q.side,q.districtId,p))return false;sourceSamples++;if(pedestrianRoadPlace(tile,...p)==='zebra')zebraSamples++;return true})){good=false;break}}
   if(!good||!eq(path[0],q.originalDoor)||!eq(path.at(-1),target.point)||!fresh(q.districtId))continue;
   const value={scope:'original-same-side-footway-run-proof-v1',status:'static-original-same-side-footway-point-only',requestDigest:q.requestDigest,sourcePin:q.sourcePin,originalGeometryDigest:q.originalGeometryDigest,originalRunDigest:q.originalRunDigest,id:q.id,districtId:q.districtId,tileKey:q.tileKey,axis:q.axis,side:q.side,run:q.run,originalDoor:q.originalDoor,originalDoorBuildingRecordDigest:q.buildingRecordDigest,originalDoorEntranceRecordDigest:q.entranceRecordDigest,originalTarget:target,path,pathDigest:hash(path),distanceMetres:length/metre,sourceSamples,markedZebraSamples:zebraSamples,ordinaryUnmarkedRoadSamples:0,allSamplesOnRequestedSameNativeSide:true,attempts,completeRunTraversabilityVerified:false,...auth};
   return {...value,proofDigest:hash(value)};
  }
  return deny('bounded-original-same-side-footway-path-unverified',{attempts,nativeFootwaySpanSamples:run.nativeSpan,clearFootwayTargetAlongSamples:run.clearAlong});
 }
 // Verification of an existing original source receipt without a new
 // planner search. Revalidate exact current source query and every supplied
 // original segment/target against native geometry. A digest by itself is
 // not authority and no alternate public path is generated.
 function verifyProofReceipt(q,p){
  if(!q||!p||!fresh(q.districtId)||!eq(q,query(q))||!q.originalPublicRegistryVerified||q.originSide!==q.side)return false;
  const {proofDigest,...body}=p;if(!proofDigest||hash(body)!==proofDigest||p.scope!=='original-same-side-footway-run-proof-v1'||p.status!=='static-original-same-side-footway-point-only'||p.requestDigest!==q.requestDigest||!eq(p.sourcePin,q.sourcePin)||p.originalGeometryDigest!==q.originalGeometryDigest||p.originalRunDigest!==q.originalRunDigest||p.id!==q.id||p.districtId!==q.districtId||p.tileKey!==q.tileKey||p.axis!==q.axis||p.side!==q.side||!eq(p.run,q.run)||!eq(p.originalDoor,q.originalDoor)||p.originalDoorBuildingRecordDigest!==q.buildingRecordDigest||p.originalDoorEntranceRecordDigest!==q.entranceRecordDigest||p.formalArrival!==false||p.activationEligible!==false||p.completeRunTraversabilityVerified!==false||p.actualRoadClearance!==null||p.actualLandRights!==null)return false;
  const o=rawDoor(q),t=o?.tile,target=p.originalTarget,path=p.path;
  if(!t||!target||!pt(target.point)||target.side!==q.side||target.along<q.run[0]||target.along>q.run[1]||!Array.isArray(path)||path.length<2||!path.every(pt)||!eq(path[0],q.originalDoor)||!eq(path.at(-1),target.point)||hash(path)!==p.pathDigest)return false;
  const [a]=local(t,q.axis,target.point),span=localFootwaySpan(t,q.axis,target.along,q.side);if(Math.abs(a-target.along)>1e-6||!span||!eq(span,target.sourceSpan))return false;
  // Reconstruct the exact world-point from a native source span instead
  // of subtracting large world coordinates back into a fractional bent
  // local span (subtraction can lose a tiny ulp at the 8-unit margin).
  const exactNativeTargets=[(span[0]+span[1])/2,span[0]+8,span[1]-8].filter(v=>v>=span[0]+8&&v<=span[1]-8).map(v=>worldPoint(t,q.axis,target.along,v));
  if(!exactNativeTargets.some(p=>eq(p,target.point)))return false;
  let n=0,z=0,length=0;for(let i=1;i<path.length;i++){if(eq(path[i-1],path[i]))return false;length+=dist(path[i-1],path[i]);if(!sweep(path[i-1],path[i],x=>{if(!clearSameSide(world,t,q.axis,q.side,q.districtId,x))return false;n++;if(pedestrianRoadPlace(t,...x)==='zebra')z++;return true}))return false}
  return n===p.sourceSamples&&z===p.markedZebraSamples&&p.ordinaryUnmarkedRoadSamples===0&&p.allSamplesOnRequestedSameNativeSide===true&&Math.abs(length/metre-p.distanceMetres)<1e-9&&fresh(q.districtId);
 }
 function verifySourceReceipt(q,p){
  if(p?.proofDigest)return verifyProofReceipt(q,p);
  return !!(q&&p&&fresh(q.districtId)&&eq(q,query(q))&&!q.originalPublicRegistryVerified&&p.scope==='original-same-side-footway-run-proof-v1'&&p.status==='unverified'&&p.reason==='original-public-door-registry-pin-unverified'&&p.requestDigest===q.requestDigest&&p.path===null&&p.rawOriginalMarkerVerified===true&&p.rawOriginalSide===q.originSide&&p.requestedSide===q.side&&p.activationEligible===false);
 }
 function validDistrictCheckpoint(r,row,minAlongSeparation,axisFilter){if(!r||r.scope!==(minAlongSeparation?'national-original-same-side-footway-distant-district-v1':'national-original-same-side-footway-district-v1')||(r.minAlongSeparation??0)!==minAlongSeparation||(r.axisFilter??null)!==axisFilter||r.districtId!==row.districtId||r.sourceSampleDigest!==hash(row)||!eq(r.sourcePin,{...sourcePin,shardDigest:shards.get(row.districtId)})||!fresh(row.districtId))return false;const {districtReviewDigest,...body}=r;return hash(body)===districtReviewDigest;}
 function sampleDistricts({readCheckpoint,onDistrict,minAlongSeparation=0,axisFilter=null}={}){
  if(!Number.isSafeInteger(minAlongSeparation)||minAlongSeparation<0||minAlongSeparation>240)throw new RangeError('invalid original along-separation sample');if(axisFilter!==null&&!['horizontal','vertical'].includes(axisFilter))throw new RangeError('invalid original axis filter');
  const rows=districtAccessInventory(world),outputs=[];
  for(const row of rows){const old=readCheckpoint?.(row.districtId);if(old){if(!validDistrictCheckpoint(old,row,minAlongSeparation,axisFilter))throw Error('stale original footway district checkpoint');outputs.push(old);continue;}
   const base={scope:minAlongSeparation?'national-original-same-side-footway-distant-district-v1':'national-original-same-side-footway-district-v1',...(minAlongSeparation?{minAlongSeparation}:{}),...(axisFilter?{axisFilter}:{}),sourcePin:{...sourcePin,shardDigest:shards.get(row.districtId)},sourceSampleDigest:hash(row)};
   const emit=d=>{const result={...d,districtReviewDigest:hash(d)};outputs.push(result);onDistrict?.(result)};
   if(!row.sample){emit({...base,districtId:row.districtId,stateId:row.stateId,cityId:row.cityId,tileKey:null,originalNativeRunCandidates:0,queries:[],proof:null,status:'no-original-district-source-sample-unknown',...auth});continue}
   const t=world.at(row.sample.i*width+300,originY(row.sample.j)+200),nearest=[];
   // Exact original native span shortlist over original tile/door. The
   // route verifier independently sweeps the selected source point paths.
   for(const d of row.doors){if(d.status!=='local-road-edge'||!pt(d.origin))continue;const raw=rawDoor({id:d.id,districtId:row.districtId,tileKey:t.key,tileFrame:{i:row.sample.i,j:row.sample.j}});if(!raw?.originalPublicRegistryVerified)continue;
    for(const axis of axisFilter?[axisFilter]:['horizontal','vertical']){const side=sourceSide(t,axis,raw.point);if(!side)continue;const along=local(t,axis,raw.point)[0],limit=axis==='horizontal'?width:layout(t).end;
     for(let a=0;a+24<=limit;a+=24){if(minAlongSeparation&&Math.max(a-along,along-(a+24),0)<minAlongSeparation)continue;const p=a+12,span=localFootwaySpan(t,axis,p,side);if(!span)continue;const target=worldPoint(t,axis,p,(span[0]+span[1])/2);if(clearSameSide(world,t,axis,side,row.districtId,target))nearest.push({id:d.id,districtId:row.districtId,tileKey:t.key,tileFrame:{i:row.sample.i,j:row.sample.j},axis,side,run:[a,a+24],distance:dist(raw.point,target),along});}
    }
   }
   nearest.sort((a,b)=>a.distance-b.distance||a.id.localeCompare(b.id)||a.axis.localeCompare(b.axis)||a.run[0]-b.run[0]);
   const queries=[],seen=new Set();let proof=null;for(const r of nearest){const bucket=r.id+'\0'+r.axis;if(seen.has(bucket))continue;seen.add(bucket);if(queries.length>=3)break;const {distance,along,...request}=r,q=query(request);if(!q)continue;const p=prove(q);queries.push({query:q,result:p});if(p.proofDigest){proof=p;break}}
   const d={...base,districtId:row.districtId,stateId:row.stateId,cityId:row.cityId,tileKey:t.key,originalNativeRunCandidates:nearest.length,queries,proof:proof??null,status:proof?'one-original-same-side-source-path-observed':nearest.length?'original-bounded-source-path-unknown':'no-original-native-run-or-A-source-door-sample-unknown',...auth};emit(d);
  }
  return outputs;
 }
 return Object.freeze({sourcePin,query,prove,verifyProofReceipt,verifySourceReceipt,sampleDistricts});
}

// Durable national representative observation: all district source pins,
// selected actual native target and exact proof digest; it never substitutes
// whole-run geometric connectivity or a formal road survey.
export function compactOriginalFootwayNationalSummary(summary,rows){
 if(!summary?.scope?.startsWith('national-original-same-side-footway-')||summary.districtCount!==296||summary.districts?.length!==296||rows?.length!==296)throw Error('complete original national footway source summary required');
 const by=new Map(summary.districts.map(r=>[r.districtId,r])),counts={},sideAxis={},distances=[],samples={sourceSamples:0,markedZebraSamples:0,ordinaryUnmarkedRoadSamples:0};
 if(by.size!==296||new Set(rows.map(r=>r.districtId)).size!==296)throw Error('duplicate original district summary');
 const dRows=rows.map(r=>{const e=by.get(r.districtId),{districtReviewDigest,...d}=r;if(!e||hash(d)!==districtReviewDigest||e.districtReviewDigest!==districtReviewDigest||r.activationEligible!==false)throw Error('original footway district receipt digest mismatch');
  const p=r.proof;counts[r.status]=(counts[r.status]??0)+1;
  if(p){const {proofDigest,...v}=p;if(hash(v)!==proofDigest||e.proofDigest!==proofDigest||p.completeRunTraversabilityVerified!==false||p.ordinaryUnmarkedRoadSamples!==0||p.allSamplesOnRequestedSameNativeSide!==true)throw Error('original selected footway source proof invalid');
   sideAxis[p.axis+':'+p.side]=(sideAxis[p.axis+':'+p.side]??0)+1;distances.push(p.distanceMetres);for(const k of Object.keys(samples))samples[k]+=p[k];
  }
  return [r.districtId,r.stateId,r.cityId,r.tileKey,r.sourceSampleDigest,districtReviewDigest,r.status,r.originalNativeRunCandidates,r.queries.length,p?.proofDigest??null,p?.id??null,p?.axis??null,p?.side??null,p?.run??null,p?.originalTarget?.point??null,p?.distanceMetres??null,p?.sourceSamples??null];
 });
 if(distances.length!==summary.provedDistrictSamples)throw Error('original source proof count mismatch');
 const {districts,...top}=summary;
 return {...top,scope:summary.scope+'-durable',sourceSummaryDigest:hash(summary),actualObservedAxisSides:sideAxis,pathSampleTotals:samples,observedStaticDistanceRangeMetres:distances.length?[Math.min(...distances),Math.max(...distances)]:null,districtColumns:['districtId','stateId','cityId','tileKey','sourceSampleDigest','districtReviewDigest','status','candidateRuns','queryAttempts','proofDigest','originalDoorId','axis','side','requestedRun','originalTargetPoint','staticDistanceMetres','sourceSamples'],districts:dRows};
}

// Reused by independent longitudinal native-run source evidence; these are
// the original source coordinate helpers, not new public map records.
export {worldPoint as originalFootwayWorldPoint,local as originalFootwayLocalPoint,sourceSide as originalNativeRoadSide,clearSameSide as originalClearSameSide};
