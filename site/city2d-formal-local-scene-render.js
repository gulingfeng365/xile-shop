// Client-only deterministic visual projection of a server-authorized model
// plan. It never creates a collision body, assignment, home, route receipt,
// attendance, enrollment, or purchase; a real NPC service must use its own
// authoritative position and state. No network/database access per frame.
const DAY=86400000,MOD=(x,n)=>((x%n)+n)%n;
const N=x=>Number.isSafeInteger(x)&&x>=0,S=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const XY=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite);
const source='admitted-npc-model-scene-v1';
export function sampleFormalVisualPlan(plan,clock){
 if(plan?.source!==source||plan.formalPresence!==false||plan.formalResidence!==false||plan.formalAssignment!==false||plan.formalPurchase!==false||
 !S(plan.registeredCid)||!N(plan.ordinal)||plan.ordinal<1||plan.registeredGeneration!==1||!N(plan.epochAt)||!S(plan.epochId)||
 plan.epochId!==clock?.epochId||plan.epochAt!==clock.epochAt||plan.sceneRevision!==clock.sceneRevision||plan.topologyRevision!==clock.topologyRevision||
 !N(clock.worldMs)||clock.worldMs<clock.epochAt||!N(clock.worldVersion)||clock.worldVersion<plan.worldVersion||Math.floor((clock.worldMs+28800000)/DAY)!==plan.calendarDay||
 !Array.isArray(plan.pathPoints)||plan.pathPoints.length<2||plan.pathPoints.length>480||!plan.pathPoints.every(XY)||
 !N(plan.departureLocalMs)||!N(plan.returnLocalMs)||!N(plan.travelMs)||plan.travelMs<=0||
 !Number.isFinite(plan.pace)||plan.pace<18||plan.pace>38||plan.returnLocalMs<plan.departureLocalMs+plan.travelMs||plan.returnLocalMs+plan.travelMs>DAY)return null;
 const local=MOD(clock.worldMs+28800000,DAY),back=local>=plan.returnLocalMs&&local<plan.returnLocalMs+plan.travelMs;
 if(!back&&(local<plan.departureLocalMs||local>=plan.departureLocalMs+plan.travelMs))return null;
 const pts=back?[...plan.pathPoints].reverse():plan.pathPoints,len=[0];
 for(let i=1;i<pts.length;i++)len.push(len.at(-1)+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
 const total=len.at(-1);
 if(total<10||total>1800||Math.abs(total-plan.routeUnits)>1e-4||Math.ceil(total/plan.pace*1000)!==plan.travelMs)return null;
 const f=(local-(back?plan.returnLocalMs:plan.departureLocalMs))/plan.travelMs,cursor=f*total;
 let k=1;while(k<len.length-1&&len[k]<cursor)k++;
 const a=pts[k-1],b=pts[k],g=(cursor-len[k-1])/(len[k]-len[k-1]||1);
 return {id:plan.registeredCid,registeredCid:plan.registeredCid,registeredGeneration:1,ordinal:plan.ordinal,
 source,positionAuthority:'model-visual-only',formalPresence:false,interactable:false,solid:false,room:'street',
 x:a[0]+(b[0]-a[0])*g,y:a[1]+(b[1]-a[1])*g,dir:Math.sign(b[0]-a[0])||1,step:2.2*Math.sin(cursor/4),progress:f,
 city:plan.originCity,originDistrict:plan.originDistrict,activity:back?'返回住宅片区（场景计划）':plan.phase,phase:back?'返回住宅片区（场景计划）':plan.phase,
 origin:back?plan.destination.name:'住宅片区公共步行点',destination:back?'住宅片区公共步行点':plan.destination.name,
 intent:back?'return_home':plan.destination.type,home:null,workplace:null,legalName:null,job:null,role:null,name:'登记居民 '+plan.ordinal,color:plan.cosmetic?.color,hair:plan.cosmetic?.hair,hat:false};
}
