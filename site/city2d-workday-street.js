// The feed already checked the current walk receipt. Never extrapolate a
// route or persist identifiers. Charge transit time against the short TTL.
export function workdaySnapshot(packet,stamp){
 const w=packet.workdayWalk;
 if(!w||packet.modelPlans.length>=12||!Number.isSafeInteger(w.x)||!Number.isSafeInteger(w.y)||
   ![1,-1].includes(w.dir)||!Number.isSafeInteger(w.ttl)||w.ttl<=0||w.ttl>2500||
   !(Math.hypot(w.x-packet.viewport.x,w.y-packet.viewport.y)<=1500))return null;
 return {x:w.x,y:w.y,dir:w.dir,until:stamp+w.ttl};
}

export function addWorkdayWalker(result,w,stamp,viewer,scope){
 if(!w||stamp>=w.until||viewer.worldVersion!==scope.worldVersion||
   Math.hypot(w.x-viewer.x,w.y-viewer.y)>1500||
   result.some(a=>Math.hypot(w.x-a.x,w.y-a.y)<32))return;
 result.push({id:'workday-street',x:w.x,y:w.y,dir:w.dir,step:0,room:'street',name:'通勤居民',
  color:'#37695f',phase:'前往上班',activity:'前往上班',intent:'commute',formalPresence:false,
  positionAuthority:'visual-only',solid:false,interactable:false});
}
