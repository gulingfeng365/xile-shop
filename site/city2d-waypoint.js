import {rotate} from './city2d-orbit.js';
import {groundPitch} from './city2d-projection.js';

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
