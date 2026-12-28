// Candidate-only door review for old mapped points on a carriageway.
// No mutations, no authorization, no production save or address mapping.
import {frontLayout} from '../../site/city2d-art.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {districtAccessInventory,localDoorAccess} from './xl-map-02-b-access.mjs';
const vectors={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]};
export function reviewRoadFacingDoors(world){
  return districtAccessInventory(world).flatMap(row=>row.doors.filter(d=>d.status==='unverified').map(old=>{
    const base={districtId:row.districtId,id:old.id,prior:old.origin,reviewRequired:true};
    const fail=reason=>({...base,status:'unverified',reason,candidate:null});
    if(!old.origin)return fail('missing-origin');
    const tile=world.at(...old.origin),lot=tile?.lots?.find(l=>l.plotId===old.id);
    if(!lot||!vectors[lot.facing]||blocker('street',...old.origin,world,true)||pedestrianRoadPlace(tile,...old.origin)!=='road')return fail('not-clear-road-facing-door');
    const f=frontLayout(lot).door,dir=vectors[lot.facing],wall=[tile.x+f.x,tile.y+f.y];
    // Check each point outward from the original building's walking-clearance
    // margin (8 units). Do not jump over an obstruction to a possible footway.
    for(let n=9;n<=48;n++){
      const p=wall.map((v,i)=>v+n*dir[i]);
      if(world.at(...p)?.key!==tile.key||blocker('street',...p,world,true))return fail('facade-approach-blocked');
      if(pedestrianRoadPlace(tile,...p))continue;
      if(Math.hypot(p[0]-old.origin[0],p[1]-old.origin[1])>48)continue;
      const copy={...tile,stops:{...tile.stops,[old.id]:[...p,...tile.stops[old.id].slice(2)]}};
      const access=localDoorAccess(world,copy,old.id);
      if(access.status==='local-road-edge')return {...base,status:'candidate-local-road-edge',candidate:p,wall,facing:lot.facing,access};
    }
    return fail('no-nearby-facade-access-proof');
  }));
}
