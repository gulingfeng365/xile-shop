// Public source geometry only; no room identifiers, private floor layouts,
// title, rent, occupants, owner data or candidate conversion rights.
import {blockCoords} from '../../site/city2d-grid.js';
import {width,originY} from '../../site/city2d-region.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {project} from '../../site/city2d-nation.js';
const poly=r=>({type:'Polygon',coordinates:[[[r[0],r[1]],[r[0]+r[2],r[1]],[r[0]+r[2],r[1]+r[3]],[r[0],r[1]+r[3]],[r[0],r[1]]]]});
export function publicResidentialBuildingDirectory(map,records){
 const rows=[],unverified=[],seen=new Set();
 for(const {district,review} of records){
  const door=review?.door;if(seen.has(door))throw Error('duplicate source door');seen.add(door);
  const m=/^road-(0|[1-9]\d*)$/.exec(door??''),id=m&&Number(m[1]),cell=Number.isSafeInteger(id)?blockCoords(Math.floor(id/4)):null;
  if(!cell){unverified.push({door,district,reason:'invalid-source-id'});continue;}
  const tile=map.at(cell.i*width+420,originY(cell.j)+220),lot=tile?.lots?.find(l=>l.plotId===door),entrance=tile?.stops?.[door]?.slice(0,2);
  if(lot?.use!=='residential'||!entrance?.every(Number.isFinite)||!Number.isFinite(lot.w)||!Number.isFinite(lot.footprint)||lot.w<=0||lot.footprint<=0){unverified.push({door,district,reason:'source-door-or-footprint-missing'});continue;}
  const r=[tile.x+lot.u-lot.w/2,tile.y+lot.v-lot.footprint,lot.w,lot.footprint];
  const entranceDistrict=districtAtKm(project(...entrance)),footprintCentreDistrict=districtAtKm(project(r[0]+r[2]/2,r[1]+r[3]/2));
  if(entranceDistrict!==district||footprintCentreDistrict!==district){unverified.push({door,district,reason:'source-district-mismatch',entranceDistrict,footprintCentreDistrict});continue;}
  rows.push({id:door,district,kind:review.kind,sourceEntrance:entrance,sourceFacing:lot.facing,sourceTileKey:tile.key,footprintRectWorld:r,footprint:poly(r),sourceOnly:true,activationEligible:false});
 }
 return {scope:'source-map-public-residential-building-geometry',rows,unverified};
}
