import {arterialEdgeLane} from './city2d-arterial-edge-lane.mjs';
import {rail,section} from '../site/city2d-corridors.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const deriv=x=>6*x*(1-x);
// Eight subintervals bound arc length with slope maxima rather than summing
// chords (a lower bound). This is an offline geometry-only candidate.
const parts=8,epsilon=1e-7;
export function arterialEdgeStep(tile,from,to,distance,maxFraction=1){
 if(!Number.isFinite(distance)||distance<0||!Number.isFinite(maxFraction)||maxFraction<0||maxFraction>1)return null;
 const poseAt=arterialEdgeLane(tile,from,to);
 if(!poseAt)return null; // straight/unsupported/same-position: existing caller
 if(distance<=epsilon||maxFraction===0)return {fraction:0,pose:poseAt(0),upperDistance:0};
 const q=tile.avenue,dx=to.x-from.x,ax=from.x-tile.x,bx=to.x-tile.x;
 const height=x=>{const {mid,mix}=section(q,x);return tile.y+mid+from.d*(36+(from.offset-36)*mix)};
 const drift=((to.y-height(bx))-(from.y-height(ax)))/dx;
 // Within the taper (and zero outside), the geometric part of dy/dx
 // is C*smoothstep'(u). y's real endpoint residual adds constant drift.
 const edgeDirection=q.edge===-1?1:-1;
 const slope=edgeDirection*(rail.mid-440+from.d*(from.offset-36))/360;
 const parameter=x=>clamp((q.edge===-1?x:840-x)/360);
 const upper=f=>{
  const step=dx*f/parts;
  let sum=0;
  for(let k=0;k<parts;k++){
   const a=parameter(ax+k*step),b=parameter(ax+(k+1)*step);
   const maxS=Math.max(Math.abs(drift+slope*deriv(a)),Math.abs(drift+slope*deriv(b)),
    (a-.5)*(b-.5)<=0?Math.abs(drift+slope*1.5):0);
   sum+=Math.abs(step)*Math.hypot(1,maxS);
  }
  return sum
 };
 let low=0,high=maxFraction;
 const budget=distance-epsilon;
 if(upper(high)<=budget)low=high;
 else for(let k=0;k<22;k++){
  const mid=(low+high)/2;
  if(upper(mid)<=budget)low=mid;else high=mid
 }
 return {fraction:low,pose:poseAt(low),upperDistance:upper(low)}
}
