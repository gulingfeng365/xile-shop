// Client-only deterministic visual projection of a server-authorized model
// plan. It never creates a collision body, assignment, home, route receipt,
// attendance, enrollment, or purchase; a real NPC service must use its own
// authoritative position and state. No network/database access per frame.
const DAY=86400000,MOD=(x,n)=>((x%n)+n)%n;
const N=x=>Number.isSafeInteger(x)&&x>=0,S=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const XY=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite);
const source='admitted-npc-model-scene-v1',geometryCache=new WeakMap();
function planGeometry(points){
 if(!Array.isArray(points)||points.length<2||points.length>480)return null;
 const cached=geometryCache.get(points);if(cached)return cached;
 if(!points.every(XY))return null;const prefix=[0];for(let i=1;i<points.length;i++)prefix.push(prefix.at(-1)+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
 const value={prefix,total:prefix.at(-1)};if(Object.isFrozen(points)&&points.every(Object.isFrozen))geometryCache.set(points,value);return value;
}
export function sampleFormalVisualPlan(plan,clock){
 const offset=clock?.scheduleOffsetMs??0;
 if(!Number.isSafeInteger(offset)||!Number.isSafeInteger((clock?.worldMs??-1)+offset)||(clock?.worldMs??-1)+offset<0||(plan?.scheduleOffsetMs??0)!==offset)return null;
 if(plan?.source!==source||plan.formalPresence!==false||plan.formalResidence!==false||plan.formalAssignment!==false||plan.formalPurchase!==false||
 !S(plan.registeredCid)||!N(plan.ordinal)||plan.ordinal<1||plan.registeredGeneration!==1||!N(plan.epochAt)||!S(plan.epochId)||
 plan.epochId!==clock?.epochId||plan.epochAt!==clock.epochAt||plan.sceneRevision!==clock.sceneRevision||plan.topologyRevision!==clock.topologyRevision||
 !N(clock.worldMs)||clock.worldMs<clock.epochAt||!N(clock.worldVersion)||clock.worldVersion<plan.worldVersion||Math.floor((clock.worldMs+offset+28800000)/DAY)!==plan.calendarDay||
 !Array.isArray(plan.pathPoints)||plan.pathPoints.length<2||plan.pathPoints.length>480||
 !N(plan.departureLocalMs)||!N(plan.returnLocalMs)||!N(plan.travelMs)||plan.travelMs<=0||!N(plan.publicWaitMs)||plan.publicWaitMs<120000||plan.publicWaitMs>180000||
 !Number.isFinite(plan.pace)||plan.pace<18||plan.pace>38||plan.departureLocalMs<plan.publicWaitMs||plan.returnLocalMs<plan.departureLocalMs+plan.travelMs+2*plan.publicWaitMs||plan.returnLocalMs+plan.travelMs+plan.publicWaitMs>DAY)return null;
 const local=MOD(clock.worldMs+offset+28800000,DAY),depart=plan.departureLocalMs,ret=plan.returnLocalMs,travel=plan.travelMs,wait=plan.publicWaitMs;
 // Wait only at the already verified route endpoints, for a bounded 2–3
 // game minutes. These are public visual pauses, never proof of being
 // inside a home, school, business, workplace or any actual transaction.
 const publicStreet=plan.originAnchor?.type==='街区公共步行点',publicPoint=publicStreet?'街区公共步行点':'住宅片区公共步行点';let back=false,waiting=false,phase=plan.phase,intent=plan.destination.type,f;
 if(local>=depart-wait&&local<depart){waiting=true;f=0;phase='出发前在公共步行点等候（场景计划）';intent='model_wait_departure'}
 else if(local>=depart&&local<depart+travel)f=(local-depart)/travel;
 else if(local>=depart+travel&&local<depart+travel+wait){waiting=true;f=1;phase='到达目的地公共入口短停（场景计划）';intent='model_wait_arrival'}
 else if(local>=ret-wait&&local<ret){waiting=true;back=true;f=0;phase='返程前在公共入口等候（场景计划）';intent='model_wait_return'}
 else if(local>=ret&&local<ret+travel){back=true;f=(local-ret)/travel;phase=publicStreet?'返回街区公共步行点（场景计划）':'返回住宅片区（场景计划）';intent=publicStreet?'model_public_return':'return_home'}
 else if(local>=ret+travel&&local<ret+travel+wait){waiting=true;back=true;f=1;phase=publicStreet?'返回街区公共步行点短停（场景计划）':'返回住宅片区公共点短停（场景计划）';intent='model_wait_return_arrival'}
 else return null;
 const pts=plan.pathPoints,geometry=planGeometry(pts);if(!geometry)return null;const {prefix:len,total}=geometry;
 if(total<10||total>1800||Math.abs(total-plan.routeUnits)>1e-4||Math.ceil(total/plan.pace*1000)!==plan.travelMs)return null;
 const traveled=f*total,cursor=back?total-traveled:traveled;
 let lo=1,hi=len.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(len[mid]<cursor)lo=mid+1;else hi=mid}const k=lo;
 const a=pts[k-1],b=pts[k],g=(cursor-len[k-1])/(len[k]-len[k-1]||1);
 const routine=plan.committedRoutine;
 const verifiedRoutine=routine?.source==='formal-committed-routine-visual-v1'&&routine.simulationOnly===true&&routine.actualLocation===false&&routine.rightsAuthority===false&&N(routine.asOfWorldMs)&&routine.asOfWorldMs<=clock.worldMs&&clock.worldMs-routine.asOfWorldMs<=DAY&&S(routine.label)&&/^[a-f0-9]{64}$/.test(routine.tickHash);
 if(routine&&!verifiedRoutine)return null;
 if(verifiedRoutine&&!phase.startsWith(routine.label))phase=routine.label+' · '+phase;
 return {id:plan.registeredCid,registeredCid:plan.registeredCid,registeredGeneration:1,ordinal:plan.ordinal,
 source,admissionRange:plan.admissionRange==='append'||plan.admissionRange==='first-batch'?plan.admissionRange:null,positionAuthority:'model-visual-only',formalPresence:false,interactable:false,solid:false,room:'street',
 x:a[0]+(b[0]-a[0])*g,y:a[1]+(b[1]-a[1])*g,dir:Math.sign((back?-1:1)*(b[0]-a[0]))||1,step:waiting?0:2.2*Math.sin(traveled/4),progress:f,waiting,visualStage:waiting?'public-plan-wait':'planned-walk',
 city:plan.originCity,originDistrict:plan.originDistrict,activity:phase,phase,
 origin:back?plan.destination.name:publicPoint,destination:back?publicPoint:plan.destination.name,
 ...(verifiedRoutine?{committedRoutine:routine}:{}),intent,home:null,workplace:null,legalName:null,job:null,role:null,name:'登记居民 '+plan.ordinal,color:plan.cosmetic?.color,hair:plan.cosmetic?.hair,hat:false};
}
