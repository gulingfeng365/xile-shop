import {contains} from './city2d-rebuild-block.js';
import {rectangle} from './city2d-map-contract.js';

const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
const valid=(a,b,r)=>point(a)&&point(b)&&Number.isFinite(r)&&r>=0;

// Continuous segment vs an axis-aligned solid. The old actor uses an
// eight-unit square margin. A long tick cannot skip over a thin partition.
// Tangency is blocked, as in city2d-geometry.inside.
export function clip(rect,a,b,margin=0) {
  let from=0,to=1;
  for(let i=0;i<2;i++){
    const step=b[i]-a[i],lo=rect[i]-margin-a[i],hi=rect[i]+rect[i+2]+margin-a[i];
    if(!step){if(lo>0||hi<0)return null;continue}
    from=Math.max(from,(step>0?lo:hi)/step);
    to=Math.min(to,(step>0?hi:lo)/step);
    if(from>to)return null;
  }
  return [from,to];
}

export function blockClear(block,from,to=from,radius=8) {
  if(!block||!valid(from,to,radius)||!contains(block.envelope,...from)||!contains(block.envelope,...to))return false;
  return !block.lots.some(b=>clip(b.rect,from,to,radius))&&
    !block.stations?.some(s=>clip(s.rect,from,to,radius));
}

export function floorClear(spec,plan,from,to=from,radius=8) {
  if(!plan||!spec||!valid(from,to,radius))return false;
  const box=[0,0,spec.frontage,spec.depth];
  return contains(box,...from,radius)&&contains(box,...to,radius)&&
    !plan.walls.some(w=>clip(w,from,to,radius))&&
    !plan.fixtures.some(f=>clip(f.rect,from,to,radius));
}

function local([x,y,w,h],angle,p) {
  const dx=p[0]-x-w/2,dy=p[1]-y-h/2,co=Math.cos(angle),si=Math.sin(angle);
  return [dx*co+dy*si+w/2,-dx*si+dy*co+h/2];
}
function bounds(object,a,b,r){
  const {rect,angle=0}=object;
  if(!rectangle(rect)||!Number.isFinite(angle))throw Error('invalid physical boundary');
  return angle?clip([0,0,rect[2],rect[3]],local(rect,angle,a),local(rect,angle,b),r):clip(rect,a,b,r);
}
function lake({ellipse:[x,y,rx,ry]},a,b,r){
  if(![x,y,rx,ry].every(Number.isFinite)||rx<=0||ry<=0)throw Error('invalid water surface');
  const u=(a[0]-x)/(rx+r),v=(a[1]-y)/(ry+r);
  const dx=(b[0]-a[0])/(rx+r),dy=(b[1]-a[1])/(ry+r);
  const A=dx*dx+dy*dy,B=u*dx+v*dy,C=u*u+v*v-1;
  if(!A)return C<=0?[0,1]:null;
  const delta=B*B-A*C;
  if(delta<0)return null;
  const lo=Math.max(0,(-B-Math.sqrt(delta))/A),hi=Math.min(1,(-B+Math.sqrt(delta))/A);
  return lo<=hi?[lo,hi]:null;
}

// The bridge must cover the entire wet interval at the travelled elevation.
// Disconnected spans cannot turn a gap into dry ground. Vehicles use relative
// motion across this tick; changing heading requires a new sample.
export function terrainClear({solids=[],vehicles=[],water=[],bridges=[]},a,b=a,{radius=8,level=0}={}) {
  if(!valid(a,b,radius)||!Number.isFinite(level))return false;
  const here=o=>(o.level??0)===level;
  for(const s of solids)if(here(s)&&bounds(s,a,b,radius))return false;
  for(const car of vehicles){
    const motion=car.motion??[0,0];
    if(!point(motion)||here(car)&&bounds(car,a,[b[0]-motion[0],b[1]-motion[1]],radius))return false;
  }
  let spans;
  for(const w of water){
    if(!here(w))continue;
    const wet=w.ellipse?lake(w,a,b,radius):bounds(w,a,b,radius);
    if(!wet)continue;
    spans??=bridges.filter(o=>here(o)&&o.open===true&&o.rect[2]>2*radius&&o.rect[3]>2*radius)
      .map(o=>bounds(o,a,b,-radius)).filter(Boolean).sort((p,q)=>p[0]-q[0]);
    let covered=false,end=wet[0];
    for(const [start,stop] of spans){
      if(start>end)break;
      if(stop>=end)end=stop;
      if(end>=wet[1]&&stop>=wet[0]){covered=true;break}
    }
    if(!covered)return false;
  }
  return true;
}
