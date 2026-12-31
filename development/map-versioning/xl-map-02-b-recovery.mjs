// XL-MAP-02 B: read-only recovery dependencies. These records can be handed
// to the original saved-pose/rights owner. They never migrate a saved pose,
// provide arrival authority or promise safe movement amidst live traffic.
import {districtAtKm} from '../../site/city2d-district-infill-geography.js';
import {pixelsPerKm} from '../../site/city2d-grid.js';
import {frontLayout} from '../../site/city2d-art.js';
import {blocker} from '../../site/city2d-geometry.js';
import {pedestrianRoadPlace} from '../../site/city2d-streets.js';
import {reviewRoadFacingDoors} from './xl-map-02-b-door-review.mjs';
import {localDoorAccess} from './xl-map-02-b-access.mjs';

const vectors={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]};
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const same=(a,b)=>point(a)&&point(b)&&a[0]===b[0]&&a[1]===b[1];
const districtAt=p=>districtAtKm(p.map(v=>v/pixelsPerKm));
const reasons=['missing-original-door','foreign-district','original-door-changed','candidate-invalid','candidate-no-local-egress','recovery-geometry-unverified'];
function failed(id,reason){if(!reasons.includes(reason))throw new Error('unknown recovery reason');return {id,status:'unverified',reason,path:null,formalArrival:false};}
// Verify exact old point and candidate in the same current mapped district and
// original tile. Path may leave the old legacy road point but may not reenter
// a road once clear of it. A road egress geometry proof is not a traffic lease.
export function verifyRecoveryDependency(world,review){
  const {id,districtId,prior,candidate}=review??{};
  if(!point(prior)||typeof id!=='string')return failed(id,'missing-original-door');
  const t=world.at(...prior),l=t?.lots?.find(l=>l.plotId===id);
  if(!l||!t.stops?.[id])return failed(id,'missing-original-door');
  if(!same(t.stops[id].slice(0,2),prior))return failed(id,'original-door-changed');
  if(districtAt(prior)!==districtId)return failed(id,'foreign-district');
  const f=frontLayout(l).door,dir=vectors[l.facing],wall=[t.x+f.x,t.y+f.y];
  if(!point(candidate)||review.status!=='candidate-local-road-edge'||!dir||!same(review.wall,wall)||
      l.facing!==review.facing||Math.hypot(candidate[0]-prior[0],candidate[1]-prior[1])>48||
      !same(candidate,wall.map((v,i)=>v+dir[i]*Math.hypot(candidate[0]-wall[0],candidate[1]-wall[1]))))
    return failed(id,'candidate-invalid');
  const depth=Math.hypot(candidate[0]-wall[0],candidate[1]-wall[1]);
  if(depth<9||depth>48||pedestrianRoadPlace(t,...candidate)||districtAt(candidate)!==districtId||
     world.at(...candidate)?.key!==t.key||blocker('street',...candidate,world,true))return failed(id,'candidate-invalid');
  // Recheck from the actual wall, and the declared local egress, without
  // trusting arbitrary supplied waypoints from old saves.
  for(let n=9;n<=depth;n++){
    const p=wall.map((v,i)=>v+n*dir[i]);
    if(world.at(...p)?.key!==t.key||districtAt(p)!==districtId||blocker('street',...p,world,true))return failed(id,'candidate-invalid');
  }
  const copy={...t,stops:{...t.stops,[id]:[...candidate,...t.stops[id].slice(2)]}};
  if(localDoorAccess(world,copy,id).status!=='local-road-edge')return failed(id,'candidate-no-local-egress');
  const pathProof=pts=>{
    let start=prior,leftRoad=false;
    if(pedestrianRoadPlace(t,...prior)!=='road'||blocker('street',...prior,world,true))return false;
    for(const end of pts){
      const n=Math.hypot(end[0]-start[0],end[1]-start[1]),steps=Math.ceil(n);
      if(end[0]!==start[0]&&end[1]!==start[1])return false;
      for(let step=1;step<=steps;step++){
        const p=start.map((v,i)=>v+(end[i]-v)*step/steps);
        if(world.at(...p)?.key!==t.key||districtAt(p)!==districtId||blocker('street',...p,world,true))return false;
        const road=pedestrianRoadPlace(t,...p);
        if(!road)leftRoad=true;else if(leftRoad)return false;
      }
      start=end;
    }
    return leftRoad&&same(start,candidate);
  };
  const corners=[[prior[0],candidate[1]],[candidate[0],prior[1]]];
  const path=corners.map(c=>[c,candidate].filter((p,i)=>!same(p,i?c:prior))).find(pathProof);
  if(!path)return failed(id,'recovery-geometry-unverified');
  return {id,districtId,tileKey:t.key,prior,candidate,path,status:'geometry-only',
    requires:['original-saved-pose-owner','current-world-and-revision','same-role-and-original-door','dynamic-traffic-and-crossing','explicit-migration-review'],formalArrival:false};
}
// Report the first blocking physical sample from the original facade. Never
// fabricate an alternate door when the real front is blocked.
export function classifyBlockedFacade(world,review){
  const {id,districtId,prior}=review;
  const unresolved=s=>({id,districtId,reason:s,point:null,unitOffset:null});
  if(!point(prior))return unresolved('missing-origin');
  const t=world.at(...prior),l=t?.lots?.find(l=>l.plotId===id);
  if(!l||!vectors[l.facing]||!same(t.stops?.[id]?.slice(0,2),prior))return unresolved('missing-original-door');
  const f=frontLayout(l).door,dir=vectors[l.facing],wall=[t.x+f.x,t.y+f.y];
  for(let n=9;n<=48;n++){
    const p=wall.map((v,i)=>v+n*dir[i]);
    const reason=world.at(...p)?.key!==t.key?'different-tile':districtAt(p)!==districtId?'different-district':blocker('street',...p,world,true);
    if(reason)return {id,districtId,reason,point:p,unitOffset:n};
  }
  return unresolved('no-proved-candidate');
}
export function reviewRecoveryDependencies(world){
  const reviews=reviewRoadFacingDoors(world);
  return {recoveries:reviews.filter(r=>r.candidate).map(r=>verifyRecoveryDependency(world,r)),
    blocked:reviews.filter(r=>!r.candidate).map(r=>classifyBlockedFacade(world,r))};
}
