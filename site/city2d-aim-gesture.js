import {fireJoystickZone,dragAimPoint} from './city2d-combat-controls.js';

// Keep the trigger engaged through small finger tremors. Pulling inward
// releases it, and the centre is always a cancel zone after a drag.
export function aimZone(dx,dy,radius,previous){
 const z=fireJoystickZone({dx,dy,radius});
 if(previous==='trigger'&&z.zone==='aim'&&z.dist>=z.trigger-Math.min(5,radius*.085))return 'trigger';
 return z.zone
}

// The map projection includes camera yaw, zoom and pitch. Reproject two
// points at the same instant so translation and zoom don't change reach.
export function relativeAim(pos,start,delta,project,range){
 const {dx,dy}=delta;
 const a=project({clientX:start.x,clientY:start.y});
 const b=project({clientX:start.x+dx,clientY:start.y+dy});
 const u=b[0]-a[0],v=b[1]-a[1],mag=Math.hypot(u,v);
 if(!Number.isFinite(mag)||mag<1e-6)return dragAimPoint(pos,dx,dy,range);
 const scale=Math.hypot(dx,dy)/mag;
 return dragAimPoint(pos,u*scale,v*scale,range)
}
