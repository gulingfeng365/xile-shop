// Original native junction source review. Independent marked-crossing path,
// not a repair of a missing longitudinal footway or an actual traffic right.
import {createHash} from 'node:crypto';
import {metre,localLane,pixelsPerKm} from '../../site/city2d-grid.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {blocker} from '../../site/city2d-geometry.js';
import {layout,roadCenter,streetZebraOffset,localFootwaySpan,pedestrianRoadPlace,pedestrianWalkingPenalty} from '../../site/city2d-streets.js';
import {findFootPath} from '../../site/city2d-journey-guide.js';
import {originalFootwayWorldPoint} from './xl-map-02-b-original-footway-run.mjs';
import {reviewOriginalNativeGapSurvivingSubruns} from './xl-map-02-b-native-footway-gap-review.mjs';
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const auth={sourceOnly:true,candidateOnly:true,originalFullRunStillUnknown:true,actualRoadClearance:null,actualLandRights:null,actualTrafficOperation:null,actualSignalPermission:null,formalArrival:false,formalWriteAuthorized:false,activationEligible:false,originalMapModified:false};
function sweep(a,b,fn){const n=Math.max(1,Math.ceil(distance(a,b)));for(let i=0;i<=n;i++)if(!fn(a.map((v,j)=>v+(b[j]-v)*i/n)))return false;return true;}
export function reviewOriginalNativeJunctionCrossing(world,{reviewer,query:q,pointProof:p,gapReceipt,subrunReview}={}){
 const fail=reason=>({scope:'original-native-junction-marked-crossing-review-v1',status:'unverified',reason,...auth});
 const actual=reviewOriginalNativeGapSurvivingSubruns(world,{reviewer,query:q,pointProof:p,gapReceipt});
 if(!actual.reviewDigest||!eq(actual,subrunReview)||actual.sourceGapClassification!=='original-vertical-junction-envelope-exclusions-observed'||q.axis!=='vertical'||q.run[0]!==504||q.run[1]!==528)return fail('original-native-gap-and-surviving-subrun-receipt-unverified');
 const tile=world.at(...q.originalDoor),{cx,cy}=layout(tile),side=q.side,sub=actual.subruns[0],anchor=sub?.point;
 if(!anchor?.proofDigest||!reviewer.verifyProofReceipt(sub.query,anchor)||!tile||tile.fourLane||tile.avenue||tile.network?.spine)return fail('original-same-side-south-native-anchor-unverified');
 const source=anchor.originalTarget.point,north=[cy-localLane-24,cy-localLane],south=[cy+localLane,cy+localLane+24],sameSide=(x,y)=>Math.sign(x-tile.x-roadCenter(tile,y-tile.y))===side;
 const minCross=cx+side*24,maxCross=cx+side*240,frame={along:[north[0]-8,south[1]+8],cross:[Math.min(minCross,maxCross),Math.max(minCross,maxCross)]};
 const passable=(x,y)=>world.at(x,y)?.key===tile.key&&districtAtKm([x/pixelsPerKm,y/pixelsPerKm])===q.districtId&&x-tile.x>=frame.cross[0]&&x-tile.x<=frame.cross[1]&&y-tile.y>=frame.along[0]&&y-tile.y<=frame.along[1]&&sameSide(x,y)&&!blocker('street',x,y,world,true)&&pedestrianRoadPlace(tile,x,y)!=='road';
 // Enumerate actual source classifier strip, including the unmarked
 // approaches. No width or paint is invented from a nominal crossing.
 const stripeCenter=cx+side*streetZebraOffset,strip=[];let markedSamples=0,ordinarySamples=0;
 for(let cross=stripeCenter-12;cross<=stripeCenter+12;cross++){const samples=[];for(let along=north[1];along<=south[0];along++){const point=originalFootwayWorldPoint(tile,'vertical',along,cross),kind=pedestrianRoadPlace(tile,...point),clear=passable(...point);if(kind==='zebra')markedSamples++;if(kind==='road')ordinarySamples++;samples.push([along,kind,clear]);}const segments=[];for(const [along,kind,clear] of samples){const last=segments.at(-1);if(last&&last[1]===along-1&&last[2]===kind&&last[3]===clear)last[1]=along;else segments.push([along,along,kind,clear]);}strip.push({cross,segments});}
 const targets=[];for(let along=north[1];along>=north[0];along-=4){const span=localFootwaySpan(tile,'vertical',along,side);if(!span)continue;for(const cross of [(span[0]+span[1])/2,span[0]+8,span[1]-8]){const point=originalFootwayWorldPoint(tile,'vertical',along,cross);if(cross>=span[0]+8&&cross<=span[1]-8&&passable(...point))targets.push({along,cross,sourceSpan:span,point});}}
 targets.sort((a,b)=>distance(source,a.point)-distance(source,b.point));let connection=null,attempts=0;const attemptedTargets=[];
 const cache=new Map(),pass=(x,y)=>{const k=x+','+y;if(!cache.has(k))cache.set(k,passable(x,y));return cache.get(k)};
 for(const target of targets.slice(0,12)){
  attempts++;const raw=findFootPath(source,target.point,{width:world.w,cell:4,maxNodes:5000,costAt:(x,y)=>pedestrianWalkingPenalty(tile,x,y),passable:pass,edgePassable:(x,y,u,v)=>sweep([x,y],[u,v],v=>pass(...v)),lazySweep:true});if(!raw?.length){attemptedTargets.push({target,status:'bounded-source-path-not-found'});continue;}
  const path=[source,...raw,target.point].filter((v,i,l)=>!i||!eq(v,l[i-1]));let samples=0,zebra=0,crossesCenter=false,length=0,valid=true;
  for(let i=1;i<path.length;i++){length+=distance(path[i-1],path[i]);if(!sweep(path[i-1],path[i],v=>{if(!pass(...v))return false;const kind=pedestrianRoadPlace(tile,...v);samples++;if(kind==='zebra')zebra++;if(Math.abs(v[1]-tile.y-cy)<=1&&kind==='zebra')crossesCenter=true;return true;})){valid=false;break;}}
  if(!valid||!crossesCenter||!zebra||!eq(path[0],source)||!eq(path.at(-1),target.point)){attemptedTargets.push({target,status:'bounded-path-final-marked-sweep-unverified'});continue;}
  attemptedTargets.push({target,status:'static-source-marked-path-verified'});
  connection={status:'static-original-marked-junction-source-connection-observed',target,path,pathDigest:hash(path),sourceSamples:samples,markedZebraSamples:zebra,ordinaryUnmarkedRoadSamples:0,distanceMetres:length/metre};break;
 }
 const stripOrdinaryAlong=[...new Set(strip.flatMap(c=>c.segments.filter(s=>s[2]==='road').flatMap(s=>Array.from({length:s[1]-s[0]+1},(_,i)=>s[0]+i))))].sort((a,b)=>a-b);
 const body={scope:'original-native-junction-marked-crossing-review-v1',status:connection?'original-marked-junction-source-connection-observed':'original-marked-junction-source-connection-unverified',reason:connection?null:'bounded-original-marked-junction-connection-unverified',districtId:q.districtId,id:q.id,tileKey:q.tileKey,side,sourcePin:q.sourcePin,oldRun:q.run,oldGapReviewDigest:gapReceipt.reviewDigest,subrunReviewDigest:actual.reviewDigest,sourceAnchor:anchor.originalTarget,sourceAnchorProofDigest:anchor.proofDigest,sourceStripeCenterLocal:stripeCenter,frame,northNativeTargetBand:north,southNativeTargetBand:south,stripCrossColumns:strip.length,stripAlongSamplesPerColumn:south[0]-north[1]+1,stripMarkedSamples:markedSamples,stripOrdinaryRoadSamples:ordinarySamples,stripOrdinaryAlong,stripDigest:hash(strip),strip,clearNorthNativeTargetCount:targets.length,clearNorthNativeTargets:targets,attempts,attemptedTargets,connection,...auth};return {...body,reviewDigest:hash(body)};
}

// Exact current original source re-review; never accepts digest alone.
export function verifyOriginalNativeJunctionCrossingReceipt(world,{receipt,...inputs}={}){if(!receipt?.reviewDigest)return false;return eq(reviewOriginalNativeJunctionCrossing(world,inputs),receipt);}
