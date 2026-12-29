// B: search only real adjacent-block alternative door pairs after an earlier
// static seam required a carriageway. Do not substitute destinations or
// claim the original rejected pair is now safe.
import {proveWalkingSeam} from './xl-map-02-b-seams.mjs';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
function existingDoors(world,tile){
  return (tile?.lots??[]).filter(l=>l.use&&typeof l.plotId==='string').map(l=>{
    const s=tile.stops?.[l.plotId];
    const point=Array.isArray(s)?s.slice(0,2):null;
    if(!point||point.length!==2||!point.every(Number.isFinite)||world.at(...point)?.key!==tile.key||
       blocker('street',...point,world,true)||pedestrianRoadPlace(tile,...point)==='road')return null;
    const districtId=districtAtKm(point.map(v=>v/pixelsPerKm));
    return districtId?{id:l.plotId,point,tileKey:tile.key,districtId}:null;
  }).filter(Boolean);
}
export function reviewSeamAlternatives(world,priorRows,{maxPairs=12,maxNodes=1600}={}){
  if(!Number.isSafeInteger(maxPairs)||maxPairs<1||maxPairs>16)throw new RangeError('invalid pair budget');
  return priorRows.flatMap(row=>row.edges.filter(e=>e.status==='static-geometry-seam-road-approval-required').map(old=>{
    const {from,to}=old,first=world.at(...from.point),second=world.at(...to.point);
    const fail=(reason,attempted=0)=>({districtId:row.districtId,direction:old.direction,original:{from:from.id,to:to.id},status:'unverified',reason,attempted,alternative:null});
    if(!first||!second||first.key!==row.sample.key||second.key!==old.targetTile||from.tileKey!==first.key||to.tileKey!==second.key)return fail('original-boundary-unverified');
    // Revalidate original candidate source in current map before searching.
    const source=existingDoors(world,first),target=existingDoors(world,second);
    const isSame=(a,b)=>a.id===b.id&&a.point[0]===b.point[0]&&a.point[1]===b.point[1]&&a.districtId===b.districtId;
    if(!source.some(s=>isSame(s,from))||!target.some(t=>isSame(t,to)))return fail('original-door-changed');
    const pairs=source.flatMap(a=>target.filter(b=>a.id!==from.id||b.id!==to.id).map(b=>({from:a,to:b,d:Math.hypot(a.point[0]-b.point[0],a.point[1]-b.point[1])})));
    pairs.sort((a,b)=>a.d-b.d||a.from.id.localeCompare(b.from.id)||a.to.id.localeCompare(b.to.id));
    let attempted=0;
    for(const pair of pairs.slice(0,maxPairs)){
      attempted++;
      const alternative=proveWalkingSeam(world,{...pair,maxNodes,allowRoadFallback:false});
      if(alternative.status==='static-walking-seam'){
        return {districtId:row.districtId,direction:old.direction,original:{from:from.id,to:to.id},
          status:'alternate-door-pair-review-required',attempted,alternative,originalPairStillUnverified:true};
      }
    }
    return fail('no-alternative-under-budget',attempted);
  }));
}
