import {candidateRuralHouseTile} from './city2d-rural-housing.js?v=rural-feeder-typed-ruralFeederTyped595v1';
import {districtAtKm} from './city2d-district-infill-geography.js';
import {ruralHousingSites,ruralHousingFootprints} from './city2d-rural-housing-manifest.js';
const index=new Map(ruralHousingSites.map(s=>[s.key,s]));
if(index.size!==ruralHousingSites.length)throw Error('duplicate rural map tile');
function insideRing(r,[x,y]){let v=false;for(let i=0,j=r.length-1;i<r.length;j=i++){
 const [a,b]=r[j],[u,w]=r[i];if(a===u&&b===w)continue;
 if(Math.abs((x-a)*(w-b)-(y-b)*(u-a))<1e-9&&x>=Math.min(a,u)-1e-9&&x<=Math.max(a,u)+1e-9&&y>=Math.min(b,w)-1e-9&&y<=Math.max(b,w)+1e-9)return null;
 if((b>y)!==(w>y)&&x<(u-a)*(y-b)/(w-b)+a)v=!v
}return v}
function insideFootprint(p,s){
 if(districtAtKm(p)!==s.district)return false;
 let count=0;for(const poly of ruralHousingFootprints[s.source]??[]){
  const shell=insideRing(poly[0],p);if(shell===null)return false;if(!shell)continue;
  const holes=poly.slice(1).map(r=>insideRing(r,p));if(holes.includes(null))return false;
  if(!holes.includes(true))count++;
 }return count===1
}
export function ruralHousingSiteCount(){return index.size}
export function mountVerifiedRuralHousing(original,world){
 const entry=index.get(original?.key);
 if(!entry||!world?.venues)return original;
 const t=candidateRuralHouseTile(original,entry.spec,world,insideFootprint);
 if(!t)return original;
 // This proof was surveyed against all same-district design polygons,
 // not simply the chosen footprint. Any live mismatch fails closed.
 const signature=r=>[r.door,r.doorPoint,r.landing,r.footprint];
 if(JSON.stringify(t.ruralHousingCandidate.receipts.map(signature))!==JSON.stringify(entry.receipts))return original;
 for(const r of t.ruralHousingCandidate.receipts)if(world.venues.has(r.door))return original;
 for(const l of t.lots)if(l.ruralSettlement===entry.spec.source)world.venues.set(l.plotId,l);
 return t
}
