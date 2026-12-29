// Read-only, physical points in XL-KM-SE-1. A site's id is distinct from
// the public building door used for street guidance.
import {sameRevision} from './city2d-map-contract.js';
import {deckRecords,airPin} from './city2d-rebuild-air-catalog.js';
import {expandRoof,airGap} from './city2d-rebuild-air-geometry.js';

export {airPin};
const byDistrict=new Map(),byDoor=new Map(),byId=new Map();
for(const row of deckRecords){
  if(byDistrict.has(row[0])||byDoor.has(row[2]))throw Error('duplicate helipad');
  const site=expandRoof(row);
  byDistrict.set(site.district,site);
  byDoor.set(site.door,site);
  byId.set(site.id,site);
}
export const helicopterSites=Object.freeze([...byId.values()]);
export const airSite=id=>byId.get(id)??null;
export const districtSite=id=>byDistrict.get(id)??null;
export function nearestSites(point,max=5){
  if(!Array.isArray(point)||point.length!==2||!point.every(Number.isFinite)||
     !Number.isInteger(max)||max<1)return [];
  return helicopterSites.map(site=>({site,distanceM:airGap(point,site.point)}))
    .sort((a,b)=>a.distanceM-b.distanceM).slice(0,max);
}
// Both the door and its physical placement must still match. Never draw a
// landing site on a moved or privately reused lot with a familiar id.
export function roofAt(lot,pin){
  const s=byDoor.get(lot?.id);
  if(!s||lot.source||!lot.spec||lot.spec.kind!=='service'||lot.spec.type!==s.type||
    lot.spec.levels!==s.levels||s.district!==lot.district||s.facing!==lot.facing||
    !s.rect.every((n,k)=>n===lot.rect?.[k])||!s.point.every((n,k)=>n===lot.point?.[k])||
    pin&&!sameRevision(pin,airPin))return null;
  return s;
}
