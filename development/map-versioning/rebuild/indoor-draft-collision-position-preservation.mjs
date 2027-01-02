// Static source-only geometry collision delta for original native indoor
// source drafts. Never read actual player poses or authorize a position,
// reset a saved coordinate, install a candidate floor, or alter rights.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {national,metre} from '../../../site/city2d-grid.js';
import {serviceFloor} from '../../../site/city2d-rebuild-services.js';
import {floorClear} from '../../../site/city2d-rebuild-physics.js';
import {measureFloor} from '../../../site/city2d-rebuild-area.js';
import {hash} from './artifact.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b),ck=(a,m)=>{if(!a)throw Error(m)};
const lineage={pr:2554,head:'2cb60f06c961a93803e932634bc7a21bccf39b3a',sourceMerge:null,rawSHA:'40d598489a0671e22ee26c29c54167d6e5618e407c4d7007c9881fe986c9de22'};
const pins={'site/city2d-grid.js':'0e557c0ef0b01c1e2603ff207a95dbedd1dcca157d4fc905ba22f7a7f99e46bb','site/city2d-rebuild-services.js':'1d0afa7cbb589b5f42239b22c0826599acb5a6cd25c2552ce39024cb0765468d','site/city2d-rebuild-physics.js':'da549375f6f5f247389088101fd3bd26faebe20db6011f3e09f197b320482744','site/city2d-rebuild-area.js':'3e6bc7934963e2cb68311acb6a39b29f92152516f73c2b894ce6bdf459632fed','development/map-versioning/rebuild/artifact.mjs':'0a297dbbaeefef7ae83933d12893bfb581869ab3e45f076e342727a442a116bf'};
function verifySourcePins(){ck(national&&metre===24,'national static source required');for(const [path,h]of Object.entries(pins))ck(sha(readFileSync(new URL('../../../'+path,import.meta.url)))===h,'wrong source spine '+path);}
const radius=8,close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-7;
const clear=(s,f,p)=>floorClear(s,f,p,p,radius);
function legalStatus(s,a,b,point){
 const before=clear(s,a,point),after=clear(s,b,point);
 return {before,after,state:before&&after?'same-coordinate-geometry-clear':before&&!after?'new-geometry-overlap-preserve-reached-coordinate':!before&&after?'old-geometry-not-clear-native-owner-review':'both-blocked-native-owner-review',saveMustRemainNonBlocking:true,automaticReprojectionAllowed:false,formalPositionAcceptedByThisProof:false,actualTraversal:null};
}
function axes(s,a,b){
 const obstacles=[...a.walls,...a.fixtures.map(f=>f.rect),...b.walls,...b.fixtures.map(f=>f.rect)];
 const range=(i,end)=>[...new Set([radius,end-radius,...obstacles.flatMap(r=>[Math.min(end-radius,Math.max(radius,r[i]-radius)),Math.min(end-radius,Math.max(radius,r[i]+r[i+2]+radius))])])].sort((x,y)=>x-y);
 return {xs:range(0,s.frontage),ys:range(1,s.depth)};
}
function statusAt(s,a,b,point){const q=legalStatus(s,a,b,point);return q.before?(q.after?'freeBoth':'oldFreeNewBlocked'):(q.after?'oldBlockedNewFree':'blockedBoth');}
// Cells are open rectangles for measure only. Boundary tangency is NOT
// classified by these rectangles; the old and new native floorClear
// predicates must classify any supplied point, including exact edge.
function compactCells(rows,xs,ys,wanted){
 const active=new Map(),result=[];
 for(let j=0;j<ys.length-1;j++){
  const runs=[];for(let i=0;i<xs.length-1;){if(rows[j][i]!==wanted){i++;continue;}let k=i+1;while(k<xs.length-1&&rows[j][k]===wanted)k++;runs.push([i,k]);i=k;}
  const next=new Map();for(const [i,k]of runs){const key=i+'/'+k,old=active.get(key);if(old){old[3]=ys[j+1]-old[1];next.set(key,old);}else next.set(key,[xs[i],ys[j],xs[k]-xs[i],ys[j+1]-ys[j]]);}
  for(const [key,r]of active)if(!next.has(key))result.push(r);
  active.clear();for(const [key,r]of next)active.set(key,r);
 }
 result.push(...active.values());return result;
}
function delta(s,a,b){
 const {xs,ys}=axes(s,a,b),rows=[],squareUnits={freeBoth:0,oldFreeNewBlocked:0,oldBlockedNewFree:0,blockedBoth:0};
 for(let j=0;j<ys.length-1;j++){const row=[];for(let i=0;i<xs.length-1;i++){const p=[(xs[i]+xs[i+1])/2,(ys[j]+ys[j+1])/2],status=statusAt(s,a,b,p);row.push(status);squareUnits[status]+=(xs[i+1]-xs[i])*(ys[j+1]-ys[j]);}rows.push(row);}
 const before=measureFloor(s,a),after=measureFloor(s,b),m2=Object.fromEntries(Object.entries(squareUnits).map(([k,v])=>[k,v/metre**2]));
 ck(close(m2.freeBoth+m2.oldFreeNewBlocked,before.walkableM2)&&close(m2.freeBoth+m2.oldBlockedNewFree,after.walkableM2),'native measured actor area mismatch');
 const loss=compactCells(rows,xs,ys,'oldFreeNewBlocked'),gain=compactCells(rows,xs,ys,'oldBlockedNewFree'),area=r=>r[2]*r[3]/metre**2;
 ck(close(loss.reduce((n,r)=>n+area(r),0),m2.oldFreeNewBlocked)&&close(gain.reduce((n,r)=>n+area(r),0),m2.oldBlockedNewFree),'compact delta mismatch');
 const edges={freeBoth:0,oldFreeNewBlocked:0,oldBlockedNewFree:0,blockedBoth:0};
 for(const x of xs)for(const y of ys)edges[statusAt(s,a,b,[x,y])]++;
 for(const x of xs)for(let j=0;j<ys.length-1;j++)edges[statusAt(s,a,b,[x,(ys[j]+ys[j+1])/2])]++;
 for(const y of ys)for(let i=0;i<xs.length-1;i++)edges[statusAt(s,a,b,[(xs[i]+xs[i+1])/2,y])]++;
 return {radiusGameUnits:radius,cellCount:(xs.length-1)*(ys.length-1),edgeAndVertexProbeCounts:edges,exactOpenCellAreaM2:m2,oldWalkableM2:before.walkableM2,newWalkableM2:after.walkableM2,oldFreeNewBlockedOpenRectangles:loss,oldBlockedNewFreeOpenRectangles:gain,edgeMembershipRequiresNativePredicate:true,actualPlayerConflictCount:null,actualSavedPositionsRead:false};
}
export function reviewIndoorDraftCollisionDeltas({packBytes}){
 verifySourcePins();
 ck(lineage.sourceMerge===null||typeof lineage.sourceMerge==='string'&&lineage.sourceMerge.length===40,'invalid source provenance');
 ck(sha(packBytes)===lineage.rawSHA,'wrong compact source pack');
 const p=JSON.parse(packBytes);ck(p.header.sourceOnly===true&&p.header.mayActivate===false&&p.header.signedMapChanged===false&&p.header.profileCount===37&&p.header.originalLotCount===12341&&p.header.distinctExactFloorObjects===8,'wrong source scope');
 const pairs=new Map(),profiles=[];
 for(const spec of p.profiles){const s=spec.originalSignedSpec;ck(hash(s)===spec.oldSpecSHA,'old spec SHA differs');const refs=[];
  for(const f of spec.changedExistingFloors){const a=serviceFloor(s,f.level),b=p.floorObjects[f.candidateFloorObjectSHA];ck(hash(a)===f.originalNativeFloorSHA&&hash(b)===f.candidateFloorObjectSHA,'candidate/old native floor differs');
   const key=f.originalNativeFloorSHA+'/'+f.candidateFloorObjectSHA;let d=pairs.get(key);
   if(!d){d={key,originalFloorSHA:f.originalNativeFloorSHA,candidateFloorSHA:f.candidateFloorObjectSHA,localFrame:[s.frontage,s.depth],...delta(s,a,b)};pairs.set(key,d);}else ck(eq(d.localFrame,[s.frontage,s.depth]),'duplicate collision pair different frame');
   refs.push({level:f.level,pairKey:key});
  }profiles.push({oldSpecSHA:spec.oldSpecSHA,type:s.type,sourceLots:spec.originalExpectedLots,refs});
 }
 ck(profiles.length===37&&profiles.reduce((n,p)=>n+p.refs.length,0)===38,'wrong binding inventory');
 const aggregate={oldFreeNewBlockedM2:0,oldBlockedNewFreeM2:0,oldWalkableM2:0,newWalkableM2:0};
 for(const p of profiles)for(const r of p.refs){const d=pairs.get(r.pairKey);aggregate.oldFreeNewBlockedM2+=d.exactOpenCellAreaM2.oldFreeNewBlocked*p.sourceLots;aggregate.oldBlockedNewFreeM2+=d.exactOpenCellAreaM2.oldBlockedNewFree*p.sourceLots;aggregate.oldWalkableM2+=d.oldWalkableM2*p.sourceLots;aggregate.newWalkableM2+=d.newWalkableM2*p.sourceLots;}
 return {scope:'static-native-indoor-collision-delta-not-position-migration',lineage,inputSourceStatus:lineage.sourceMerge===null?'exact-source-candidate-pending-independent-merge':'independently-reviewed-source-merge',sourcePins:pins,originalMapPin:p.header.originalMapPin,sourceOnly:true,mayActivate:false,signedMapChanged:false,formalWriteAuthorized:false,actualPlayerPositionsRead:false,actualPlayerConflictCount:null,originalLotReferences:12341,profiles,uniqueCollisionPairs:[...pairs.values()],aggregate,ownerRequired:{retainedReachedCoordinate:true,manualReconnectOrRecheck:false,normalPositionSaveMustRemainNonBlocking:true,noFreezeDuringSync:true,autoReprojectToEntryCore:false,realExistingPoseReviewRequired:true,actualCutoverPolicyApproval:null,formalPositionAuthority:null}};
}

// Pure local geometry classification. No player identity, storage, network,
// save decision, or actual movement. Formal owner must preserve authoritative
// reached coordinates regardless of this drawing-only result; it may defer
// disputed geometry rather than moving an occupant or freezing synchronization.
export function classifyIndoorDraftCoordinate({packBytes,oldSpecSHA,level,point}){
 verifySourcePins();
 ck(sha(packBytes)===lineage.rawSHA,'wrong compact source pack');
 const p=JSON.parse(packBytes);ck(p.header.sourceOnly===true&&p.header.mayActivate===false,'not a source-only draft');
 const valid=Array.isArray(point)&&point.length===2&&point.every(Number.isFinite),row=p.profiles.find(q=>q.oldSpecSHA===oldSpecSHA),f=row?.changedExistingFloors.find(q=>q.level===level);
 const unchanged=valid?[...point]:null;
 const base={sourceOnly:true,actualPlayerPosition:false,saveMustRemainNonBlocking:true,automaticReprojectionAllowed:false,formalPositionAcceptedByThisProof:false,normalSyncMustNotFreeze:true,originalCoordinate:unchanged,replacementCoordinate:null,formalWriteAuthorized:false};
 if(!valid||!row||!f)return {...base,state:'unknown-original-coordinate-or-profile-native-owner-review',before:null,after:null};
 const s=row.originalSignedSpec,a=serviceFloor(s,level),b=p.floorObjects[f.candidateFloorObjectSHA];
 ck(hash(s)===oldSpecSHA&&hash(a)===f.originalNativeFloorSHA&&hash(b)===f.candidateFloorObjectSHA,'wrong source geometry');
 return {...base,...legalStatus(s,a,b,point)};
}
