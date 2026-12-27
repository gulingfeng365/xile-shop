// Candidate inter-settlement feeder certification, no land/wallet/ownership writes.
// Use the original real country road surfaces. Unproved links remain missing.
import {column,row,width,originY} from './city2d-region.js';
import {streetInset,blockKey,pixelsPerKm,national} from './city2d-grid.js';
import {project,roadTier,inland} from './city2d-nation.js';
import {blocker} from './city2d-geometry.js';
import {driveSurface} from './city2d-drive-ground.js';
import {onRoad} from './city2d-streets.js';
import {candidateRuralHouseTile} from './city2d-rural-housing.js?v=rural-feeder-typed-ruralFeederTyped595v1';
const kinds=new Set(['village','hamlet','dispersed']);
const mid=(i,j)=>[i*width+420,originY(j)+280+streetInset(j)];
const dim=([x,y])=>[column(x),row(y)];
const finite=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const segmentDistance=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t)};
const inCorridor=(p,path)=>path.slice(1).some((b,k)=>segmentDistance(p,path[k],b)<=.065);
function clearRoadPoint(world,p){
 const t=world.at(...p);
 return !!t&&!t.lake&&!t.water&&!t.harbor&&!t.terminal&&!t.network?.tunnel&&!t.network?.closed&&inland(...project(...p))&&onRoad(t,...p)&&driveSurface(t,...p)==='paved'&&!blocker('street',...p,world,true);
}
function edge(world,a,b){
 const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/12)); // 0.5 m samples
 for(let j=0;j<=n;j++){const p=[a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n];if(!clearRoadPoint(world,p))return false}
 return true
}
// A bounded initial feeder to a current verified grade-0 road, not the
// whole unbuilt design route. Every admitted centreline edge is actual map.
export function certifyRuralFeeder(world,spec,pointWithin){
 if(!national||!spec||!kinds.has(spec.kind)||typeof spec.source!=='string'||typeof spec.link!=='string'||!Array.isArray(spec.path)||spec.path.length<2||spec.path.length>128||!spec.path.every(finite)||typeof pointWithin!=='function'||!pointWithin(spec.path[0],spec))return null;
 const km=spec.path.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-spec.path[i][0],p[1]-spec.path[i][1]),0);
 if(!(km>0&&km<=10.1)||roadTier(...spec.path.at(-1))!==0)return null;
 const start=dim(spec.path[0].map(x=>x*pixelsPerKm)),a0=mid(...start);
 if(!pointWithin(project(...a0),spec)||!clearRoadPoint(world,a0))return null;
 const tiles=new Map([[blockKey(...start),{ij:start,point:a0,previous:null}]]),queue=[blockKey(...start)],edgeCache=new Map();
 let end=null;
 while(queue.length&&tiles.size<=Math.min(3200,Math.max(500,Math.ceil(km*250)))){
  const k=queue.shift(),q=tiles.get(k),t=world.at(...q.point);
  if(t?.roadTier===0&&roadTier(...project(...q.point))===0){end=k;break}
  for(const [di,dj] of [[0,-1],[1,0],[0,1],[-1,0]]){
   const ij=[q.ij[0]+di,q.ij[1]+dj],key=blockKey(...ij),p=mid(...ij);if(tiles.has(key)||!inCorridor(project(...p),spec.path))continue;
   const id=[Math.min(key,k),Math.max(key,k)].join(':');if(!edgeCache.has(id))edgeCache.set(id,edge(world,q.point,p));if(!edgeCache.get(id))continue;
   tiles.set(key,{ij,point:p,previous:k});queue.push(key)
  }
 }
 if(end==null)return null;
 const path=[];for(let k=end;k!=null;k=tiles.get(k).previous){const q=tiles.get(k);path.unshift({key:k,ij:q.ij,point:q.point})}
 // Existing graded start is a no-op, not a new feeder.
 if(path.length<2||world.at(...a0)?.roadTier===0)return null;
 return {source:spec.source,kind:spec.kind,district:spec.district,link:spec.link,path,roadM:path.slice(1).reduce((n,p,i)=>n+Math.hypot(p.point[0]-path[i].point[0],p.point[1]-path[i].point[1])/pixelsPerKm*1000,0),existingRoadPoint:path.at(-1).point,rightsAssigned:false}
}
export function validateCertifiedRuralFeeder(world,spec,proof,pointWithin){
 if(!Array.isArray(spec?.path)||spec.path.length<2||spec.path.length>128||!spec.path.every(finite)||roadTier(...spec.path.at(-1))!==0||!pointWithin(spec.path[0],spec)||!proof||proof.source!==spec.source||proof.kind!==spec.kind||proof.link!==spec.link||proof.district!==spec.district||proof.rightsAssigned!==false||!Array.isArray(proof.path)||proof.path.length<2)return false;
 // Repeat only the actually used path and ensure current map topology still
 // supports it. No "road" flag from client, public receipt or stale proposal.
 if(proof.path.length>3200)return false;
 const designLength=spec.path.slice(1).reduce((n,p,i)=>n+Math.hypot(p[0]-spec.path[i][0],p[1]-spec.path[i][1]),0);const townChain=spec.routeMethod==="verified-town-chain-v1"&&typeof spec.viaTown==="string"&&/^YD-[A-Z0-9-]+\/town\/[0-9]+$/.test(spec.viaTown);if(!(designLength>0&&designLength<=(townChain?30.1:10.1)))return false;
 const seen=new Set(),first=dim(spec.path[0].map(x=>x*pixelsPerKm));
 for(let j=0;j<proof.path.length;j++){
  const p=proof.path[j],prev=proof.path[j-1];if(!p||!Array.isArray(p.ij)||p.ij.length!==2||!p.ij.every(Number.isSafeInteger)||!finite(p.point)||p.key!==blockKey(...p.ij)||seen.has(p.key)||p.point.some((v,k)=>v!==mid(...p.ij)[k])||!inCorridor(project(...p.point),spec.path)||!j&&p.ij.some((v,k)=>v!==first[k])||j&&Math.abs(p.ij[0]-prev.ij[0])+Math.abs(p.ij[1]-prev.ij[1])!==1)return false;
  const t=world.at(...p.point);if(t?.key!==p.key||!clearRoadPoint(world,p.point)||j>0&&!edge(world,prev.point,p.point))return false;seen.add(p.key)
 }
 const end=proof.path.at(-1);if(world.at(...end.point)?.roadTier!==0||roadTier(...project(...end.point))!==0)return false;

 return true
}
export function candidateFeederHouse(world,spec,proof,pointWithin){
 if(!validateCertifiedRuralFeeder(world,spec,proof,pointWithin))return null;
 const start=proof.path[0],original=world.at(...start.point);
 if(!original?.wilderness||original.roadTier===0||original.lots?.some(l=>l.use||l.site||l.rebuilt||l.firm!=null))return null;
 const candidate=Object.create(Object.getPrototypeOf(original),Object.getOwnPropertyDescriptors(original));
 candidate.roadTier=0;candidate.ruralFeeder={source:proof.source,link:proof.link,existingSurface:true,rightsAssigned:false};
 const t=candidateRuralHouseTile(candidate,{...spec,i:start.ij[0],j:start.ij[1]},world,pointWithin);
 return t?{tile:t,proof}:null
}

// Reuse one actual road geometry certification implementation for local parcels.
export const ruralFeederRoadPoint=clearRoadPoint;
export const ruralFeederRoadEdge=edge;
export const ruralFeederTileMid=(i,j)=>mid(i,j);
