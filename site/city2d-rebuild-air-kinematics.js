// Exact, frame-independent kinematics. All lengths are metres (or radians
// when used for yaw), speeds are per world second. Convert to the nationwide
// inter-city service cadence at one boundary, never multiply clock samples.
import {serviceRate} from './city2d-rail-time.js';

export const motionDuration=seconds=>Math.ceil(seconds*1000/serviceRate);
export const motionSeconds=ms=>ms*serviceRate/1000;
const eps=1e-7;
export function speedProfile(distance,initial,limit,accel,brake,final=0){
  if(![distance,initial,limit,accel,brake,final].every(Number.isFinite)||
     distance<0||initial<0||limit<=0||final<0||accel<=0||brake<=0)
    throw Error('invalid air speed profile');
  const in2=initial**2,out2=final**2;
  if(distance+eps<Math.max((out2-in2)/(2*accel),(in2-out2)/(2*brake)))
    throw Error('insufficient braking distance');
  const peak=Math.min(Math.max(limit,initial,final),
    Math.sqrt((2*distance*accel*brake+in2*brake+out2*accel)/(accel+brake)));
  const up=Math.max(0,(peak-initial)/accel),down=Math.max(0,(peak-final)/brake);
  const toPeak=up*(initial+peak)/2,toFinal=down*(final+peak)/2;
  const flat=Math.max(0,distance-toPeak-toFinal);
  const cruise=flat&&peak?flat/peak:0,duration=up+cruise+down;
  return {distance,initial,final,peak,accel,brake,up,down,toPeak,duration};
}
export function speedAt(q,t){
  if(!Number.isFinite(t))throw Error('invalid air profile time');
  t=Math.max(0,t);
  const {duration,distance,up,down,accel,brake,initial,peak,final,toPeak}=q;
  if(t>=duration)return {distance,speed:final,accel:0};
  if(t<up)return {distance:t*(initial+accel*t/2),speed:initial+accel*t,accel};
  const left=duration-t;
  if(left<down)return {distance:distance-left*(final+brake*left/2),speed:final+brake*left,accel:-brake};
  return {distance:toPeak+(t-up)*peak,speed:peak,accel:0};
}
export const radians=degrees=>degrees*Math.PI/180;
