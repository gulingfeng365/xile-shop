// Prototype only: no browser clock, endpoints, session, position writes or fares.
const EPS=1e-8;
const xy=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
export function stepVerifiedRoute(state,tick,edgeStatus){
 if(!state||state.phase!=='walking')return state;
 if(!tick||!Number.isSafeInteger(tick.at)||!Number.isSafeInteger(state.through)||
    tick.at<=state.through)return state;
 const stopped=(phase)=>({...state,phase,through:tick.at});
 if(tick.route!==state.route||tick.topology!==state.topology||
    tick.character!==state.character||!xy(state.point)||!Array.isArray(state.waypoints)||
    !Number.isInteger(state.next)||state.next<0||state.next>state.waypoints.length)return stopped('needs-replan');
 if(tick.paused!==false)return stopped('paused');
 // A delayed service wake is not evidence that traversed space was safe.
 // Advance only the bounded current slice; never catch up the missing interval.
 const seconds=Math.min((tick.at-state.through)/1000,0.25);
 if(!Number.isFinite(state.speed)||state.speed<=0||
    !Number.isFinite(state.maxStep)||state.maxStep<=0||typeof edgeStatus!=='function')return stopped('needs-replan');
 let remaining=state.speed*seconds,next=state.next,point={...state.point};
 let steps=0;
 while(remaining>EPS&&next<state.waypoints.length&&steps++<24){
   const to=state.waypoints[next];
   if(!xy(to))return {...stopped('needs-replan'),point,next};
   const distance=Math.hypot(to.x-point.x,to.y-point.y);
   if(!Number.isFinite(distance))return {...stopped('needs-replan'),point,next};
   if(distance<=EPS){next++;continue;}
   const length=Math.min(distance,state.maxStep,remaining);
   const target=length===distance?{x:to.x,y:to.y}:{x:point.x+(to.x-point.x)*length/distance,y:point.y+(to.y-point.y)*length/distance};
   // Even a route that was valid when planned is not proof this edge is clear now.
   if(edgeStatus(Object.freeze({...point}),Object.freeze({...target}),state.topology)!=='clear')
     return {...stopped('blocked'),point,next};
   point=target;remaining-=length;
   if(length===distance)next++;
 }
 return {...state,point,next,through:tick.at,phase:next===state.waypoints.length?'arrived':'walking'};
}
