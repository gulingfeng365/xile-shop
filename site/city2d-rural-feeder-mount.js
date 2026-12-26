// Sparse candidate extension. A mapped home only appears if its entire
// recorded feeder still physically joins a current real road. No fake route,
 // no player title, no residence allocation and no alter-existing road.
import {candidateFeederHouse,validateCertifiedRuralFeeder} from './city2d-rural-feeder.js?v=rural-feeder-typed-ruralFeederTyped595v1-ruralParcelBatch603v1-ruralLongFeeder10kmV1-ruralVerifiedTownChainV1';
import {districtAtKm} from './city2d-district-infill-geography.js';
import {ruralFeederSites,ruralFeederFootprints} from './city2d-rural-feeder-manifest.js?v=rural-feeder-typed-ruralFeederTyped595v1';
const byStart=new Map(ruralFeederSites.map(s=>[s.proof.path[0].key,s]));
const bySource=new Map(ruralFeederSites.map(s=>[s.spec.source,s]));
if(byStart.size!==ruralFeederSites.length||bySource.size!==ruralFeederSites.length)throw Error('duplicate rural feeder start');
const active=new WeakSet();
const signature=x=>[x.door,x.doorPoint,x.landing,x.footprint,x.profile,x.grossAreaM2,x.actualBedPlaces,x.actualRooms,x.storeys];
function insideRing(r,[x,y]){let v=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[j],[u,w]=r[i];if(a===u&&b===w)continue;if(Math.abs((x-a)*(w-b)-(y-b)*(u-a))<1e-9&&x>=Math.min(a,u)-1e-9&&x<=Math.max(a,u)+1e-9&&y>=Math.min(b,w)-1e-9&&y<=Math.max(b,w)+1e-9)return null;if((b>y)!==(w>y)&&x<(u-a)*(y-b)/(w-b)+a)v=!v}return v}
function within(p,s){if(districtAtKm(p)!==s.district)return false;let count=0;for(const poly of ruralFeederFootprints[s.source]??[]){const outer=insideRing(poly[0],p);if(outer===null)return false;if(!outer)continue;const holes=poly.slice(1).map(r=>insideRing(r,p));if(holes.includes(null))return false;if(!holes.includes(true))count++}return count===1}
export function ruralFeederSiteCount(){return byStart.size}
export function mountVerifiedRuralFeederHousing(original,world){
 const e=byStart.get(original?.key);if(!e||!world?.venues||active.has(world))return original;
 const view={w:world.w,h:world.h,top:world.top,venues:world.venues,at:(x,y)=>x>=original.x&&x<original.x+840&&y>=original.y&&y<original.y+560+original.dy?original:world.at(x,y)};
 active.add(world);
 try{
  const result=candidateFeederHouse(view,e.spec,e.proof,within);if(!result)return original;
  const t=result.tile;if(JSON.stringify(t.ruralHousingCandidate.receipts.map(signature))!==JSON.stringify(e.receipts))return original;
  if(t.ruralHousingCandidate.receipts.some(r=>world.venues.has(r.door)))return original;
  for(const l of t.lots)if(l.ruralSettlement===e.spec.source)world.venues.set(l.plotId,l);
  t.ruralFeeder={source:e.spec.source,link:e.spec.link,actualRoadM:e.proof.roadM,existingSurface:true,rightsAssigned:false};
  return t
 }finally{active.delete(world)}
}
// An actual route owner may call this on demand. No graph edge is admitted
// without rechecking every current physical road segment after state change.
export function ruralFeederRouteFor(world,source){
 const e=bySource.get(source);if(!e||!world||active.has(world))return null;
 const before=world.busGroundRevision?.();
 if(!validateCertifiedRuralFeeder(world,e.spec,e.proof,within)||before!==world.busGroundRevision?.())return null;
 const first=world.at(...e.proof.path[0].point);if(first?.ruralFeeder?.source!==source)return null;
 return {source,link:e.spec.link,roadM:e.proof.roadM,path:e.proof.path.map(q=>q.point.slice()),rightsAssigned:false,actualRoadVerified:true}
}

// Expose only physical map recursion state.
export const ruralFeederMountBusy=world=>active.has(world);
