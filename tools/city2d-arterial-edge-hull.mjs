// Isolated #29 lane certification, never imported by the game.
// Compare against actual painted stripe polylines, not just the centre pose.
import {rail,section} from '../site/city2d-corridors.js';
import {arterialEdgeLane} from './city2d-arterial-edge-lane.mjs';
import {arterialEdgeStep} from './city2d-arterial-edge-step.mjs';
import {roadVehicleFootprint,roadVehicleContact} from '../site/city2d-traffic.js';
export function paintedHullMargins(pose,tile){
 const o={roadVehicleFootprint,section,rail};
 const b=o.roadVehicleFootprint(pose),d=pose.d??-1,q=tile.avenue;
 const poly=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>{const l=b.halfLength*x,w=b.halfWidth*y;return [b.x-tile.x+l*b.c-w*b.s,b.y-tile.y+l*b.s+w*b.c]});
 if(poly.some(([u])=>u<0||u>840))return [-Infinity,-Infinity];
 const stripe=(u,dist)=>{const a=Math.floor(u/10)*10,f=(u-a)/10;const g=x=>{const {mid,half}=o.section(q,x);return mid+d*dist*half/o.rail.half};return (1-f)*g(a)+f*g(a+10)};
 let im=Infinity,om=Infinity;
 function check(u,v){im=Math.min(im,d*(v-stripe(u,(o.rail.inner+o.rail.outer)/2)));om=Math.min(om,d*(stripe(u,o.rail.half-3)-v));}
 for(let i=0;i<4;i++){
  const [u,v]=poly[i],[a,b]=poly[(i+1)%4];check(u,v);
  for(let x=Math.ceil(Math.min(u,a)/10)*10;x<Math.max(u,a);x+=10)if(a!==u)check(x,v+(b-v)*(x-u)/(a-u))
 }
 return [im,om]
}
export function certifiedArterialSample(tile,from,to,elapsed,solid=[]){
 if(!Number.isFinite(elapsed)||elapsed<=0||from?.lane!==1||to?.lane!==1)return null;
 const at=arterialEdgeLane(tile,from,to),radiusInfo=roadVehicleFootprint(from);
 if(!at||!radiusInfo)return null;
 const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
 const dx=to.x-from.x,dy=to.y-from.y,da=wrap(to.angle-from.angle);
 const dt=Math.min(.20,elapsed/1000),budget=dt*260;
 const ratio=Math.min(1,budget/Math.max(1e-7,Math.hypot(dx,dy)),dt*2.4/Math.max(1e-7,Math.abs(da)));
 const step=arterialEdgeStep(tile,from,to,budget,ratio);
 if(!step||step.fraction<=0)return null;
 const body=p=>roadVehicleFootprint({...from,...p});
 const q=tile.avenue,dir=from.d,lane=from.offset;
 const coefficient=Math.abs(rail.mid-440+dir*(lane-36));
 const height=u=>{const {mid,mix}=section(q,u);return tile.y+mid+dir*(36+(lane-36)*mix)};
 const heading=u=>(dir===1?0:Math.PI)+Math.atan((height(u+2)-height(u-2))/4);
 const a=from.x-tile.x,b=to.x-tile.x;
 const drift=Math.abs((to.y-height(b))-(from.y-height(a)));
 const yawResidual=Math.abs(wrap(to.angle-heading(b))-wrap(from.angle-heading(a)));
 const r=Math.hypot(radiusInfo.halfLength,radiusInfo.halfWidth);
 const yawVariation=Math.abs(dx)*coefficient*6/360**2+yawResidual;
 const xVariation=Math.abs(dx)+r*yawVariation;
 const yVariation=Math.abs(dx)*coefficient*1.5/360+drift+r*yawVariation;
 // Exact Lipschitz bound of the painted 10-unit polyline, based on the
 // smoothstep derivative. Bound y and x of every rotating body point.
 const roadHalfAtNarrow=section(q,q.edge===-1?0:840).half;
 const stripeSlope=(Math.abs(rail.mid-440)+(rail.half-roadHalfAtNarrow)*(rail.half-3)/rail.half)*1.5/360;
 const maxVariation=yVariation+stripeSlope*xVariation;
 const samples=120,gap=step.fraction/samples,margins=[Infinity,Infinity];
 let prior=null;
 for(let i=0;i<=samples;i++){
  const p={...from,...at(i*gap)},b=body(p);
  const clear=paintedHullMargins(p,tile);
  for(let j=0;j<2;j++)margins[j]=Math.min(margins[j],clear[j]);
  if(prior&&roadVehicleContact(solid,prior,b))return null;
  prior=b;
 }
 const lower=margins.map(m=>m-maxVariation*gap/2);
 if(lower.some(m=>!(m>0)))return null;
 return {...step,margins,centrelineLowerBound:lower,route:from.route};
}
