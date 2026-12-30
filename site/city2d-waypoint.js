import {groundPitch} from './city2d-projection.js';

// Same pure basis as orbit.rotate; do not load the full painter for a cue.
function rotate(x,y,a){
 const c=Math.cos(a),s=Math.sin(a);
 return [x*c-y*s,x*s+y*c].map(n=>Math.abs(n)<1e-9?0:n)
}

const labels=['右','右下','下','左下','左','左上','上','右上'];
const arrows=Array.from('→↘↓↙←↖↑↗');
export function screenBearing(dx,dy,{yaw=0,heading=null}={}){
 if(![dx,dy,yaw].every(Number.isFinite)||!(dx||dy))return null;
 const eye=Number.isFinite(heading);
 // Invert the same first-person input basis, or use the same orbital ground
 // projection as camera.apply. Arrow sectors are taken in screen coordinates.
 const [sx,sy]=rotate(dx,dy,eye?-heading-Math.PI/2:yaw);
 const py=sy*(eye||!yaw?1:groundPitch);
 const sector=(8+Math.round(Math.atan2(py,sx)*4/Math.PI))%8;
 return {arrow:arrows[sector],direction:labels[sector]}
}

// The direction cue follows the point the walking integrator will actually
// approach next. The final marker still owns the straight-line distance.
export function walkingSegmentBearing(x,y,path,view){
 if(!Number.isFinite(x)||!Number.isFinite(y)||!Array.isArray(path))return null;
 for(let i=0;i<Math.min(32,path.length);i++){
  const point=path[i];
  if(!point||!Number.isFinite(point[0])||!Number.isFinite(point[1]))continue;
  const dx=point[0]-x,dy=point[1]-y;
  if(Math.hypot(dx,dy)>.25)return screenBearing(dx,dy,view);
 }
 return null
}
