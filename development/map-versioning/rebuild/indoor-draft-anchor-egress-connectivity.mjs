// Static source-only indoor native anchor connectivity delta for existing floors.
// Never read actual player poses or authorize a position,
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
const radius=8,close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<1e-7;
const clear=(s,f,p)=>floorClear(s,f,p,p,radius);

function axes(s,a,b){
 const obstacles=[...a.walls,...a.fixtures.map(f=>f.rect),...b.walls,...b.fixtures.map(f=>f.rect)];
 const range=(i,end)=>[...new Set([radius,end-radius,...obstacles.flatMap(r=>[Math.min(end-radius,Math.max(radius,r[i]-radius)),Math.min(end-radius,Math.max(radius,r[i]+r[i+2]+radius))])])].sort((x,y)=>x-y);
 return {xs:range(0,s.frontage),ys:range(1,s.depth)};
}
function graph(s,plan,axes){
 const {xs,ys}=axes,cols=xs.length-1,rows=ys.length-1,n=cols*rows;
 const centers=Array.from({length:n},(_,i)=>{const x=i%cols,y=Math.floor(i/cols);return [(xs[x]+xs[x+1])/2,(ys[y]+ys[y+1])/2];});
 const allowed=centers.map(p=>clear(s,plan,p)),edges=Array.from({length:n},()=>[]);
 function link(i,j){if(allowed[i]&&allowed[j]&&floorClear(s,plan,centers[i],centers[j],radius)){edges[i].push(j);edges[j].push(i);}}
 for(let i=0;i<n;i++)if(allowed[i]){if(i%cols+1<cols)link(i,i+1);if(i+cols<n)link(i,i+cols);}
 // Exact point on a grid boundary may contact multiple open cells.
 // Only actual native-translucent continuous segments are attached.
 function seeds(point){
  if(!clear(s,plan,point))return [];
  const [a,b]=point,ix=[],iy=[];
  for(let i=0;i<cols;i++)if(a>=xs[i]&&a<=xs[i+1])ix.push(i);
  for(let j=0;j<rows;j++)if(b>=ys[j]&&b<=ys[j+1])iy.push(j);
  return iy.flatMap(j=>ix.map(i=>j*cols+i)).filter(k=>allowed[k]&&floorClear(s,plan,point,centers[k],radius));
 }
 function flood(start){
  const seen=new Uint8Array(n),q=[];for(const k of start)if(!seen[k]){seen[k]=1;q.push(k);}
  for(let i=0;i<q.length;i++)for(const k of edges[q[i]])if(!seen[k]){seen[k]=1;q.push(k);}
  return seen;
 }
 function reachableAt(point,seen){return seeds(point).some(k=>seen[k]);}
 const components=[];const seen=new Uint8Array(n);
 for(let i=0;i<n;i++)if(allowed[i]&&!seen[i]){const ids=[i];seen[i]=1;for(let q=0;q<ids.length;q++)for(const k of edges[ids[q]])if(!seen[k]){seen[k]=1;ids.push(k);}components.push(ids.length);}
 return {centers,allowed,edges,seeds,flood,reachableAt,components};
}
function compare(s,a,b,level){
 const gr=axes(s,a,b),{xs,ys}=gr,cols=xs.length-1,old=graph(s,a,gr),next=graph(s,b,gr);
 const anchors=[...(level===1?[['entry',a.entry]]:[]),...(a.core?[['core',a.core]]:[])];
 ck(anchors.length>0&&eq(a.entry,b.entry)&&eq(a.core,b.core),'old anchor changed');
 const scopes=[];
 for(const [key,point]of [...anchors,['any-native-exit-or-core',null]]){
  const os=point?old.seeds(point):anchors.flatMap(([,q])=>old.seeds(q)),ns=point?next.seeds(point):anchors.flatMap(([,q])=>next.seeds(q));
  const O=old.flood(os),N=next.flood(ns);
  const sums={oldReachable:0,newReachable:0,oldReachableStillReachable:0,oldReachableNewBlocked:0,oldReachableNewClearUnreachable:0,newReachablePreviouslyNotReachable:0};
  const isolated=[];
  for(let i=0;i<O.length;i++){
   const x=i%cols,y=Math.floor(i/cols),r=[xs[x],ys[y],xs[x+1]-xs[x],ys[y+1]-ys[y]],m=r[2]*r[3]/metre**2;
   if(O[i])sums.oldReachable+=m;
   if(N[i])sums.newReachable+=m;
   if(O[i]&&N[i])sums.oldReachableStillReachable+=m;
   if(O[i]&&!next.allowed[i])sums.oldReachableNewBlocked+=m;
   if(O[i]&&next.allowed[i]&&!N[i]){sums.oldReachableNewClearUnreachable+=m;isolated.push(r);}
   if(N[i]&&!O[i])sums.newReachablePreviouslyNotReachable+=m;
  }
  ck(close(sums.oldReachable,sums.oldReachableStillReachable+sums.oldReachableNewBlocked+sums.oldReachableNewClearUnreachable),'old reach classification mismatch');
  const edge={oldReachableNewClearUnreachable:0,oldReachableNewBlocked:0,oldReachableStillReachable:0},examples=[];
  function test(point){if(!old.reachableAt(point,O))return;if(!clear(s,b,point)){edge.oldReachableNewBlocked++;return;}if(!next.reachableAt(point,N)){edge.oldReachableNewClearUnreachable++;if(examples.length<32)examples.push(point);return;}edge.oldReachableStillReachable++;}
  for(const x of xs)for(const y of ys)test([x,y]);
  for(const x of xs)for(let j=0;j<ys.length-1;j++)test([x,(ys[j]+ys[j+1])/2]);
  for(const y of ys)for(let i=0;i<xs.length-1;i++)test([(xs[i]+xs[i+1])/2,y]);
  scopes.push({scope:key,anchorPoint:point,originalSeedCells:os.length,candidateSeedCells:ns.length,m2:sums,oldReachableNewClearUnreachableOpenRectangles:isolated,edgeAndVertexCounts:edge,unreachableEdgeExamples:examples});
 }
 const areaA=measureFloor(s,a),areaB=measureFloor(s,b),measuredOldFree=old.allowed.reduce((n,v,i)=>{const x=i%cols,y=Math.floor(i/cols);return n+(v?(xs[x+1]-xs[x])*(ys[y+1]-ys[y])/metre**2:0)},0),measuredNewFree=next.allowed.reduce((n,v,i)=>{const x=i%cols,y=Math.floor(i/cols);return n+(v?(xs[x+1]-xs[x])*(ys[y+1]-ys[y])/metre**2:0)},0);
 ck(close(measuredOldFree,areaA.walkableM2)&&close(measuredNewFree,areaB.walkableM2),'native clear-cell union differs');
 return {level,localFrame:[s.frontage,s.depth],originalComponents:old.components.length,candidateComponents:next.components.length,oldFreeM2:measuredOldFree,newFreeM2:measuredNewFree,originalAnchors:anchors,scopes,actualOccupancy:null};
}
export function reviewIndoorDraftAnchorConnectivity({packBytes}){
 ck(national&&metre===24,'national static source required');for(const [path,h]of Object.entries(pins))ck(sha(readFileSync(new URL('../../../'+path,import.meta.url)))===h,'wrong source spine '+path);
 ck(sha(packBytes)===lineage.rawSHA,'wrong compact source pack');const p=JSON.parse(packBytes);ck(p.header.sourceOnly===true&&p.header.mayActivate===false&&p.header.signedMapChanged===false&&p.header.profileCount===37&&p.header.originalLotCount===12341,'wrong source scope');
 const pairs=new Map(),profiles=[];
 for(const profile of p.profiles){const s=profile.originalSignedSpec;ck(hash(s)===profile.oldSpecSHA,'old spec SHA differs');const refs=[];
  for(const f of profile.changedExistingFloors){const a=serviceFloor(s,f.level),b=p.floorObjects[f.candidateFloorObjectSHA];ck(hash(a)===f.originalNativeFloorSHA&&hash(b)===f.candidateFloorObjectSHA,'candidate native floor differs');
   const key=f.originalNativeFloorSHA+'/'+f.candidateFloorObjectSHA;let d=pairs.get(key);if(!d){d={key,...compare(s,a,b,f.level)};pairs.set(key,d);}else ck(d.level===f.level&&eq(d.localFrame,[s.frontage,s.depth]),'pair anchor scope differs');
   refs.push({level:f.level,pairKey:key});
  }profiles.push({oldSpecSHA:profile.oldSpecSHA,type:s.type,sourceLots:profile.originalExpectedLots,refs});
 }
 ck(profiles.length===37&&profiles.reduce((n,p)=>n+p.refs.length,0)===38,'wrong original bindings');
 const weighted={oldReachableM2:0,newReachableM2:0,oldReachableNewBlockedM2:0,oldReachableNewClearUnreachableM2:0,edgeOrVertexNewClearUnreachableProbes:0};
 for(const p of profiles)for(const f of p.refs){const d=pairs.get(f.pairKey),scope=d.scopes.find(q=>q.scope==='any-native-exit-or-core');weighted.oldReachableM2+=scope.m2.oldReachable*p.sourceLots;weighted.newReachableM2+=scope.m2.newReachable*p.sourceLots;weighted.oldReachableNewBlockedM2+=scope.m2.oldReachableNewBlocked*p.sourceLots;weighted.oldReachableNewClearUnreachableM2+=scope.m2.oldReachableNewClearUnreachable*p.sourceLots;weighted.edgeOrVertexNewClearUnreachableProbes+=scope.edgeAndVertexCounts.oldReachableNewClearUnreachable;}
 return {scope:'source-only-native-indoor-anchor-connectivity-not-actual-migration',lineage,inputSourceStatus:lineage.sourceMerge===null?'exact-source-candidate-pending-independent-merge':'independently-reviewed-source-merge',sourcePins:pins,sourceOnly:true,mayActivate:false,signedMapChanged:false,formalWriteAuthorized:false,actualPlayerPositionsRead:false,actualPlayerConflictCount:null,originalLotReferences:12341,profiles,uniqueConnectivityPairs:[...pairs.values()],weighted,formalPositionAuthority:null,normalPositionSaveMustRemainNonBlocking:true,automaticReprojectionAllowed:false,actualRouteOrOccupancyAcceptance:null};
}
