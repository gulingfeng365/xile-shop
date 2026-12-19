// #29 offline contract only. The runtime does not import this module.
import {rail,section} from '../site/city2d-corridors.js';
import {roadVehicleFootprint,roadVehicleContact,stationaryRoadOverlap} from '../site/city2d-traffic.js';
import {arterialEdgeLane} from './city2d-arterial-edge-lane.mjs';
import {certifiedArterialSample,paintedHullMargins} from './city2d-arterial-edge-hull.mjs';

const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const abs=Math.abs;

// At fixed longitudinal x and heading, a world-y shift adds d*dy to
// the inner margin and subtracts it from the outer margin. Their mean is
// therefore the exact best possible minimum, not a sample over offsets.
export function maximumLateralMargin(pose,tile){
 const [inside,outside]=paintedHullMargins(pose,tile);
 return (inside+outside)/2;
}

export function inspectArterialPrefix(tile,from,to,elapsed,{roadLevel,onSameRoadSurface,held,solids=[]}={}){
 if(held||from?.brake||to?.brake)return {status:'retain-existing-stop'};
 if(held!==false||onSameRoadSurface!==true||!Number.isInteger(roadLevel)||tile?.network?.bridge||
    !arterialEdgeLane(tile,from,to))return {status:'not-applicable'};
 const picked=certifiedArterialSample(tile,from,to,elapsed);
 // A reject does not supply a stop/respawn command. A lane which expires
 // while this route is still active needs a real merge or an upstream gap.
 if(!picked)return {status:'no-certified-arc'};
 const at=arterialEdgeLane(tile,from,to),q=tile.avenue,d=from.d,offset=from.offset;
 const nominalHeight=x=>{const {mid,mix}=section(q,x);return mid+d*(36+(offset-36)*mix)};
 const base=x=>(d===1?0:Math.PI)+Math.atan((nominalHeight(x+2)-nominalHeight(x-2))/4);
 const a=from.x-tile.x,b=to.x-tile.x;
 const curvature=abs(rail.mid-440+d*(offset-36))*6/360**2;
 const yawResidual=abs(wrap(to.angle-base(b))-wrap(from.angle-base(a)));
 const body=roadVehicleFootprint(from),radius=Math.hypot(body.halfLength,body.halfWidth);
 const intervals=32,step=picked.fraction/intervals,dx=abs(b-a)*step;
 // Taper height has Lipschitz derivative, even at smoothstep ends. The
 // straight chord centre misses by <= M*dx^2/8. atan of the central
 // difference has angular variation <= M*dx + residual variation.
 // Expand a fixed midpoint-yaw rectangle so its swept chord includes
 // every arc corner. A known different layer cannot block. An unknown
 // level is conservative, as in the existing road-contact API.
 const padding=curvature*dx*dx/8+radius*(curvature*dx+yawResidual*step)/2+1e-6;
 let left=at(0);
 for(let i=0;i<intervals;i++){
  const mid=at((i+.5)*step),right=at((i+1)*step);
  const expanded={...body,c:Math.cos(mid.angle),s:Math.sin(mid.angle),level:roadLevel,
   halfLength:body.halfLength+padding,halfWidth:body.halfWidth+padding};
  const a={...expanded,x:left.x,y:left.y},b={...expanded,x:right.x,y:right.y};
  // Existing outward-separation exceptions are NOT a clear sweep. Check
  // current overlap first, then check ordinary fixed-heading sweep.
  if(solids.some(s=>stationaryRoadOverlap(s,a))||roadVehicleContact(solids,a,b))
   return {status:'swept-obstacle'};
  left=right;
 }
 return {status:'certified-prefix',...picked,positiveLowerBound:picked.centrelineLowerBound,padding};
}
