// Client-only deterministic visual projection of a server-authorized model
// plan. It never creates a collision body, assignment, home, route receipt,
// attendance, enrollment, or purchase; a real NPC service must use its own
// authoritative position and state. No network/database access per frame.
const DAY=86400000,MOD=(x,n)=>((x%n)+n)%n;
const N=x=>Number.isSafeInteger(x)&&x>=0,S=x=>typeof x==='string'&&x.length>0&&x.length<=128;
const XY=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite);
const source='admitted-npc-model-scene-v1';
export function sampleFormalVisualPlan(plan,clock){
 const offset=clock?.scheduleOffsetMs??0;
 if(!Number.isSafeInteger(offset)||!Number.isSafeInteger((clock?.worldMs??-1)+offset)||(clock?.worldMs??-1)+offset<0||(plan?.scheduleOffsetMs??0)!==offset)return null;
 if(plan?.source!==source||plan.formalPresence!==false||plan.formalResidence!==false||plan.formalAssignment!==false||plan.formalPurchase!==false||
 !S(plan.registeredCid)||!N(plan.ordinal)||plan.ordinal<1||plan.registeredGeneration!==1||!N(plan.epochAt)||!S(plan.epochId)||
 plan.epochId!==clock?.epochId||plan.epochAt!==clock.epochAt||plan.sceneRevision!==clock.sceneRevision||plan.topologyRevision!==clock.topologyRevision||
 !N(clock.worldMs)||clock.worldMs<clock.epochAt||!N(clock.worldVersion)||clock.worldVersion<plan.worldVersion||Math.floor((clock.worldMs+offset+28800000)/DAY)!==plan.calendarDay||
 !Array.isArray(plan.pathPoints)||plan.pathPoints.length<2||plan.pathPoints.length>480||!plan.pathPoints.every(XY)||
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
 const pts=back?[...plan.pathPoints].reverse():plan.pathPoints,len=[0];
 for(let i=1;i<pts.length;i++)len.push(len.at(-1)+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
 const total=len.at(-1);
 if(total<10||total>1800||Math.abs(total-plan.routeUnits)>1e-4||Math.ceil(total/plan.pace*1000)!==plan.travelMs)return null;
 const cursor=f*total;
 let k=1;while(k<len.length-1&&len[k]<cursor)k++;
 const a=pts[k-1],b=pts[k],g=(cursor-len[k-1])/(len[k]-len[k-1]||1);
 return {id:plan.registeredCid,registeredCid:plan.registeredCid,registeredGeneration:1,ordinal:plan.ordinal,
 source,admissionRange:plan.admissionRange==='append'||plan.admissionRange==='first-batch'?plan.admissionRange:null,positionAuthority:'model-visual-only',formalPresence:false,interactable:false,solid:false,room:'street',
 x:a[0]+(b[0]-a[0])*g,y:a[1]+(b[1]-a[1])*g,dir:Math.sign(b[0]-a[0])||1,step:waiting?0:2.2*Math.sin(cursor/4),progress:f,waiting,visualStage:waiting?'public-plan-wait':'planned-walk',
 city:plan.originCity,originDistrict:plan.originDistrict,activity:phase,phase,
 origin:back?plan.destination.name:publicPoint,destination:back?publicPoint:plan.destination.name,
 intent,home:null,workplace:null,legalName:null,job:null,role:null,name:'登记居民 '+plan.ordinal,color:plan.cosmetic?.color,hair:plan.cosmetic?.hair,hat:false};
}

const __xlrtAnonymousVisual=(()=>{
// Anonymous visual-only sampler of server-approved original public routes.
// No additional location, identity or path is generated. Compile once per
// scoped response; each frame uses binary search and no route reversal/copy.
const DAY=86400000,N=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max,S=x=>typeof x==='string'&&x.length>0&&x.length<=200,XY=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),MOD=(x,n)=>((x%n)+n)%n;
const unknown={status:'physical-correspondence-unknown',modelOnly:true,actualPositionVerified:false,actualActivityVerified:false};
const keys=['source','alias','modelOnly','formalPresence','interactable','solid','positionAuthority','admissionRange','epochId','epochAt','worldVersion','sceneRevision','topologyRevision','scheduleOffsetMs','calendarDay','departureLocalMs','returnLocalMs','travelMs','publicWaitMs','routeUnits','pace','pathPoints','cosmetic','activityReference'];
const strict=(p,k)=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===k.length&&k.every(x=>Object.hasOwn(p,x));
function compileAnonymousVisualPlan(p){
 if(!strict(p,keys)||p.source!=='anonymous-original-map-plan-v1'||!/^mv-[a-f0-9]{32}$/.test(p.alias)||p.modelOnly!==true||p.formalPresence!==false||p.interactable!==false||p.solid!==false||p.positionAuthority!=='model-visual-only'||!['append','first-batch'].includes(p.admissionRange)||!S(p.epochId)||!N(p.epochAt)||!N(p.worldVersion,1)||!N(p.sceneRevision)||!N(p.topologyRevision)||!Number.isSafeInteger(p.scheduleOffsetMs)||!N(p.calendarDay)||!N(p.departureLocalMs)||!N(p.returnLocalMs)||!N(p.travelMs,1)||!N(p.publicWaitMs,120000,180000)||p.departureLocalMs<p.publicWaitMs||p.returnLocalMs<p.departureLocalMs+p.travelMs+2*p.publicWaitMs||p.returnLocalMs+p.travelMs+p.publicWaitMs>DAY||!Number.isFinite(p.pace)||p.pace<18||p.pace>38||!Array.isArray(p.pathPoints)||p.pathPoints.length<2||p.pathPoints.length>480||!p.pathPoints.every(XY)||!strict(p.activityReference,Object.keys(unknown))||Object.keys(unknown).some(k=>unknown[k]!==p.activityReference[k]))return null;
 if(!strict(p.cosmetic,['color','hair'])||!/^#[a-f0-9]{6}$/i.test(p.cosmetic.color)||!N(p.cosmetic.hair,0,4))return null;
 const pts=p.pathPoints.map(q=>q.slice()),lengths=[0];for(let i=1;i<pts.length;i++){const d=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);if(!Number.isFinite(d)||d<=0)return null;lengths.push(lengths.at(-1)+d)}
 const total=lengths.at(-1);if(total<10||total>1800||Math.abs(total-p.routeUnits)>1e-4||Math.ceil(total/p.pace*1000)!==p.travelMs)return null;
 const {pathPoints,cosmetic,activityReference,...safe}=p;
 return Object.freeze({...safe,cosmetic:Object.freeze({...cosmetic}),activityReference:Object.freeze({...activityReference}),pts:Object.freeze(pts.map(Object.freeze)),lengths:Object.freeze(lengths),total});
}
function lowerBound(a,x){let lo=1,hi=a.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(a[mid]<x)lo=mid+1;else hi=mid}return lo}
function sampleAnonymousVisualPlan(p,clock){
 const offset=clock?.scheduleOffsetMs??0;
 if(!p||p.scopeInvalid||p.scheduleOffsetMs!==offset||p.epochId!==clock?.epochId||p.epochAt!==clock.epochAt||p.sceneRevision!==clock.sceneRevision||p.topologyRevision!==clock.topologyRevision||!N(clock.worldVersion,p.worldVersion)||!N(clock.worldMs,p.epochAt)||!N(clock.worldMs+offset)||Math.floor((clock.worldMs+offset+28800000)/DAY)!==p.calendarDay)return null;
 const local=MOD(clock.worldMs+offset+28800000,DAY),depart=p.departureLocalMs,ret=p.returnLocalMs,travel=p.travelMs,wait=p.publicWaitMs;let back=false,waiting=false,f;
 if(local>=depart-wait&&local<depart){waiting=true;f=0}
 else if(local>=depart&&local<depart+travel)f=(local-depart)/travel;
 else if(local>=depart+travel&&local<depart+travel+wait){waiting=true;f=1}
 else if(local>=ret-wait&&local<ret){waiting=true;back=true;f=0}
 else if(local>=ret&&local<ret+travel){back=true;f=(local-ret)/travel}
 else if(local>=ret+travel&&local<ret+travel+wait){waiting=true;back=true;f=1}
 else return null;
 const cursor=(back?1-f:f)*p.total,k=lowerBound(p.lengths,cursor),a=p.pts[k-1],b=p.pts[k],g=(cursor-p.lengths[k-1])/(p.lengths[k]-p.lengths[k-1]);
 return {id:p.alias,anonymousModel:true,modelOnly:true,source:p.source,admissionRange:p.admissionRange,positionAuthority:'model-visual-only',formalPresence:false,interactable:false,solid:false,room:'street',x:a[0]+(b[0]-a[0])*g,y:a[1]+(b[1]-a[1])*g,dir:(Math.sign((b[0]-a[0])*(back?-1:1))||1),step:waiting?0:2.2*Math.sin(f*p.total/4),progress:f,waiting,visualStage:waiting?'public-plan-wait':'planned-walk',activity:'匿名公共路径场景推演（非正式活动）',name:'匿名居民模型',color:p.cosmetic.color,hair:p.cosmetic.hair,hat:false};
}
function sampleAnonymousNearby(compiled,clock,view){
 if(!Array.isArray(compiled)||compiled.length>24||!Number.isFinite(view?.x)||!Number.isFinite(view?.y))return [];
 const result=[],seen=new Set();
 for(const p of compiled){const q=sampleAnonymousVisualPlan(p,clock);if(!q||seen.has(q.id)||Math.hypot(q.x-view.x,q.y-view.y)>1500)continue;seen.add(q.id);result.push(q)}
 result.sort((a,b)=>Math.hypot(a.x-view.x,a.y-view.y)-Math.hypot(b.x-view.x,b.y-view.y)||a.id.localeCompare(b.id));const spaced=[];for(const q of result)if(!spaced.some(p=>Math.hypot(q.x-p.x,q.y-p.y)<20))spaced.push(q);return spaced;
}

return {compileAnonymousVisualPlan,sampleAnonymousVisualPlan,sampleAnonymousNearby};})();
export const {compileAnonymousVisualPlan,sampleAnonymousVisualPlan,sampleAnonymousNearby}=__xlrtAnonymousVisual;
