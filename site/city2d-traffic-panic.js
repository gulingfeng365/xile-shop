// Nearby civilian traffic startles when a street gunshot or explosion goes off.
export const GUNSHOT_HEAR_RADIUS=380;
export const GUNSHOT_PANIC_MS=5000;
export const TRAFFIC_ACCEL=65;
export const TRAFFIC_CRUISE=92;
export const TRAFFIC_PANIC_SCALE=1.45;

export function createGunshotPanic(){
 let events=[];
 return {
  hear(x,y,at=performance.now(),radius=GUNSHOT_HEAR_RADIUS){
   if(![x,y,at].every(Number.isFinite))return;
   events.push({x,y,at,radius,until:at+GUNSHOT_PANIC_MS});
   events=events.filter(e=>at-e.at<GUNSHOT_PANIC_MS+2000);
  },
  sample(vehicle,now=performance.now()){
   if(!vehicle)return null;
   events=events.filter(e=>now<=e.until+500);
   let best=null;
   for(const e of events){
    if(now>e.until)continue;
    const d=Math.hypot((vehicle.x??0)-e.x,(vehicle.y??0)-e.y);
    if(d<=e.radius&&(!best||d<best.d))best={...e,d};
   }
   if(!best)return null;
   return {
    panic:true,
    hazard:true,
    cue:best.d<140?'快开走!':'受惊!',
    until:best.until,
    from:{x:best.x,y:best.y},
    scale:TRAFFIC_PANIC_SCALE
   };
  }
 };
}

export function rampSpeed(current,target,dt,accel=TRAFFIC_ACCEL){
 const from=Math.max(0,Number(current)||0);
 const goal=Math.max(0,Number(target)||0);
 const step=Math.max(0,accel)*Math.max(0,dt);
 if(from<goal)return Math.min(goal,from+step);
 return Math.max(goal,from-step*1.4);
}
