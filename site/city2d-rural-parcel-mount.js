// Stable, lazy rural physical settlement parcel mounting. Geometry only.
// Existing title/lease/occupancy is never created by this module.
import {blockCoords,blockKey} from './city2d-grid.js';
import {width,originY} from './city2d-region.js';
import {project} from './city2d-nation.js';
import {districtAtKm} from './city2d-district-infill-geography.js';
import {candidateRuralHouseTile} from './city2d-rural-housing.js?v=rural-feeder-typed-ruralFeederTyped595v1';
import {validateCertifiedRuralFeeder,ruralFeederRoadPoint,ruralFeederRoadEdge,ruralFeederTileMid} from './city2d-rural-feeder.js?v=rural-feeder-typed-ruralFeederTyped595v1-ruralParcelBatch603v1';
import {ruralFeederMountBusy} from './city2d-rural-feeder-mount.js?v=rural-feeder-typed-ruralFeederTyped595v1-ruralParcelBatch603v1';
import {ruralParcelSettlements} from './city2d-rural-parcel-manifest.js?v=rural-parcel-batch-ruralParcelBatch603v1-ruralParcel6504v1-ruralParcel16822v1';
const byKey=new Map(),byHome=new Map(),bySource=new Map(),active=new WeakSet(),worldState=new WeakMap();
function state(world){let s=worldState.get(world);const revision=world.busGroundRevision?.();if(!s||revision!==s.revision){s={revision,roots:new Map(),edges:new Map(),deferred:new Set()};worldState.set(world,s)}return s}
function insideRing(r,[x,y]){let v=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const[a,b]=r[j],[u,w]=r[i];if(a===u&&b===w)continue;if(Math.abs((x-a)*(w-b)-(y-b)*(u-a))<1e-9&&x>=Math.min(a,u)-1e-9&&x<=Math.max(a,u)+1e-9&&y>=Math.min(b,w)-1e-9&&y<=Math.max(b,w)+1e-9)return null;if((b>y)!==(w>y)&&x<(u-a)*(y-b)/(w-b)+a)v=!v}return v}
function within(p,s){if(districtAtKm(p)!==s.spec.district)return false;let count=0;for(const poly of s.footprints){const outer=insideRing(poly[0],p);if(outer===null)return false;if(!outer)continue;const holes=poly.slice(1).map(r=>insideRing(r,p));if(holes.includes(null))return false;if(!holes.includes(true))count++}return count===1}
const signature=r=>[r.door,r.doorPoint,r.landing,r.footprint,r.profile,r.grossAreaM2,r.actualBedPlaces,r.actualRooms,r.storeys];
// Compact v2 receipts preserve every exact point relative to immutable world grid
// origin (physical tile can shift for actual terrain); no fake geometry hash, no massive repeated absolute coordinate data.
function compactSignature(r,t,key,profile){const slot=Number(r.door.slice(5))-key*4;if(!Number.isInteger(slot)||slot<0||slot>3||r.door!=='road-'+(key*4+slot)||r.profile!==profile)return null;const q=blockCoords(key);if(!q)return null;const ox=q.i*width,oy=originY(q.j),rel=p=>[p[0]-ox,p[1]-oy];return[slot,...rel(r.doorPoint),...rel(r.landing),...r.footprint.flatMap(rel),Math.round(r.grossAreaM2*576),r.actualBedPlaces,r.actualRooms,r.storeys]}
for(const z of ruralParcelSettlements){if(bySource.has(z.spec.source)||!Array.isArray(z.rootPath)||!Array.isArray(z.tree)||!Array.isArray(z.parcels))throw Error('invalid rural settlement index');
 const start=z.rootPath[0],directions=z.rootPath[1],point=(i,j)=>ruralFeederTileMid(i,j);let [i,j]=start,route=[{key:blockKey(i,j),ij:[i,j],point:point(i,j)}];for(const c of directions){if(c==='N')j--;else if(c==='S')j++;else if(c==='E')i++;else if(c==='W')i--;else throw Error('invalid rural link direction');route.push({key:blockKey(i,j),ij:[i,j],point:point(i,j)})}
 const parents=new Map(z.tree);if(parents.size!==z.tree.length||parents.get(route[0].key)!==null)throw Error('invalid rural route tree');
 const d={...z,parents,proof:{source:z.spec.source,kind:z.spec.kind,district:z.spec.district,link:z.spec.link,path:route,existingRoadPoint:route.at(-1).point,rightsAssigned:false}};
 bySource.set(z.spec.source,d);for(const p of z.parcels){const[key,profile,proof]=p;if(byKey.has(key)||!parents.has(key)||!Array.isArray(proof))throw Error('duplicate rural parcel key');for(const sig of proof){const door=z.format===2?Number.isInteger(sig[0])&&sig[0]>=0&&sig[0]<=3?'road-'+(key*4+sig[0]):null:sig[0],home=door&&door+'#101';if(!home||byHome.has(home))throw Error('duplicate rural physical home');byHome.set(home,key)}byKey.set(key,{d,key,profile,proof})}
}
function rootVerified(world,d,s){const memo=s.roots.get(d.spec.source);if(memo!==undefined&&s.revision!==undefined)return memo;const ok=validateCertifiedRuralFeeder(world,d.spec,d.proof,p=>within(p,d));if(s.revision!==undefined&&world.busGroundRevision?.()===s.revision)s.roots.set(d.spec.source,ok);return ok}
function localVerified(world,e,s){const d=e.d,path=[],seen=new Set();let k=e.key;for(;k!=null;k=d.parents.get(k)){if(path.length>1600||seen.has(k)||!d.parents.has(k))return false;seen.add(k);const q=blockCoords(k);if(!q||blockKey(q.i,q.j)!==k)return false;let p=ruralFeederTileMid(q.i,q.j);if(!within(project(...p),d)||!ruralFeederRoadPoint(world,p))return false;path.push({key:k,p,i:q.i,j:q.j})}
 if(path.at(-1)?.key!==d.proof.path[0].key)return false;for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i];if(Math.abs(a.i-b.i)+Math.abs(a.j-b.j)!==1)return false;const edgeKey=[Math.min(a.key,b.key),Math.max(a.key,b.key)].join(':');let ok=s.edges.get(edgeKey);if(ok===undefined||s.revision===undefined){ok=ruralFeederRoadEdge(world,a.p,b.p);if(s.revision!==undefined)s.edges.set(edgeKey,ok)}if(!ok)return false}return true}
export function ruralParcelCount(){return byKey.size}
export function shouldRetryRuralParcel(original,world){return !!original&&!!world&&byKey.has(original.key)&&!active.has(world)&&!ruralFeederMountBusy(world)&&state(world).deferred.has(original.key)}
export function mountVerifiedRuralParcel(original,world){
 const e=byKey.get(original?.key);if(!e||!world?.venues)return original;const s=state(world);
 if(active.has(world)||ruralFeederMountBusy(world)){s.deferred.add(original.key);return original}if(original.ruralParcelCandidate)return original;s.deferred.delete(original.key);
 // Existing live lot/site/works/old residence remain untouched.
 if(!original.wilderness||!original.rural||original.lots?.some(l=>l.use||l.site||l.rebuilt||l.firm!=null))return original;
 const view={w:world.w,h:world.h,top:world.top,venues:world.venues,busGroundRevision:world.busGroundRevision,at:(x,y)=>x>=original.x&&x<original.x+840&&y>=original.y&&y<original.y+560+original.dy?original:world.at(x,y)};
 active.add(world);try{
  if(!rootVerified(view,e.d,s)||!localVerified(view,e,s)||world.busGroundRevision?.()!==s.revision)return original;
  const q=blockCoords(e.key),base=Object.create(Object.getPrototypeOf(original),Object.getOwnPropertyDescriptors(original));base.roadTier=0;
  const t=candidateRuralHouseTile(base,{...e.d.spec,i:q.i,j:q.j,profile:e.profile},view,p=>within(p,e.d));if(!t||JSON.stringify(t.ruralHousingCandidate.receipts.map(r=>e.d.format===2?compactSignature(r,t,e.key,e.profile):signature(r)))!==JSON.stringify(e.proof))return original;
  if(t.ruralHousingCandidate.receipts.some(r=>world.venues.has(r.door)))return original;
  for(const l of t.lots)if(l.ruralSettlement===e.d.spec.source)world.venues.set(l.plotId,l);
  t.ruralParcelCandidate={source:e.d.spec.source,rootRoadKey:e.d.proof.path[0].key,existingSurface:true,rightsAssigned:false,physicalOnly:true,registrationPending:true,actualTenure:null,rentalListing:null};return t;
 }finally{active.delete(world)}
}

// Stable address for authoritative housing/lease owner to review. Does not claim
// that this physical house has an owner, price, listing, or recognized tenant.
export function readVerifiedRuralPhysicalAddress(world,home){
 const key=byHome.get(home),e=byKey.get(key);if(!e||!world||active.has(world))return null;const q=blockCoords(key);if(!q)return null;
 const t=world.at(...ruralFeederTileMid(q.i,q.j)),r=t?.ruralHousingCandidate?.receipts?.find(r=>r.home===home);
 if(t?.ruralParcelCandidate?.source!==e.d.spec.source||!r||!world.venues?.has(r.door))return null;
 return {home:r.home,door:r.door,district:r.district,settlement:r.settlement,doorPoint:r.doorPoint.slice(),landing:r.landing.slice(),actualBedPlaces:r.actualBedPlaces,actualRooms:r.actualRooms,profile:r.profile,grossAreaM2:r.grossAreaM2,physicalAddressVerified:true,registrationPending:true,actualTenure:null,rentalListing:null,actualOccupants:null,rightsAssigned:false}
}
