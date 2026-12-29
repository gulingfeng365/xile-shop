// Anonymous visual-only sampler of server-approved original public routes.
// No additional location, identity or path is generated. Compile once per
// scoped response; each frame uses binary search and no route reversal/copy.
const DAY=86400000,N=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=min&&n<=max,S=x=>typeof x==='string'&&x.length>0&&x.length<=200,XY=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),MOD=(x,n)=>((x%n)+n)%n;
const unknown={status:'physical-correspondence-unknown',modelOnly:true,actualPositionVerified:false,actualActivityVerified:false};
const keys=['source','alias','modelOnly','formalPresence','interactable','solid','positionAuthority','admissionRange','epochId','epochAt','worldVersion','sceneRevision','topologyRevision','scheduleOffsetMs','calendarDay','departureLocalMs','returnLocalMs','travelMs','publicWaitMs','routeUnits','pace','pathPoints','cosmetic','activityReference'];
const strict=(p,k)=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===k.length&&k.every(x=>Object.hasOwn(p,x));
export function compileAnonymousVisualPlan(p){
 if(!strict(p,keys)||p.source!=='anonymous-original-map-plan-v1'||!/^mv-[a-f0-9]{32}$/.test(p.alias)||p.modelOnly!==true||p.formalPresence!==false||p.interactable!==false||p.solid!==false||p.positionAuthority!=='model-visual-only'||!['append','first-batch'].includes(p.admissionRange)||!S(p.epochId)||!N(p.epochAt)||!N(p.worldVersion,1)||!N(p.sceneRevision)||!N(p.topologyRevision)||!Number.isSafeInteger(p.scheduleOffsetMs)||!N(p.calendarDay)||!N(p.departureLocalMs)||!N(p.returnLocalMs)||!N(p.travelMs,1)||!N(p.publicWaitMs,120000,180000)||p.departureLocalMs<p.publicWaitMs||p.returnLocalMs<p.departureLocalMs+p.travelMs+2*p.publicWaitMs||p.returnLocalMs+p.travelMs+p.publicWaitMs>DAY||!Number.isFinite(p.pace)||p.pace<18||p.pace>38||!Array.isArray(p.pathPoints)||p.pathPoints.length<2||p.pathPoints.length>480||!p.pathPoints.every(XY)||!strict(p.activityReference,Object.keys(unknown))||Object.keys(unknown).some(k=>unknown[k]!==p.activityReference[k]))return null;
 if(!strict(p.cosmetic,['color','hair'])||!/^#[a-f0-9]{6}$/i.test(p.cosmetic.color)||!N(p.cosmetic.hair,0,4))return null;
 const pts=p.pathPoints.map(q=>q.slice()),lengths=[0];for(let i=1;i<pts.length;i++){const d=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);if(!Number.isFinite(d)||d<=0)return null;lengths.push(lengths.at(-1)+d)}
 const total=lengths.at(-1);if(total<10||total>1800||Math.abs(total-p.routeUnits)>1e-4||Math.ceil(total/p.pace*1000)!==p.travelMs)return null;
 const {pathPoints,cosmetic,activityReference,...safe}=p;
 return Object.freeze({...safe,cosmetic:Object.freeze({...cosmetic}),activityReference:Object.freeze({...activityReference}),pts:Object.freeze(pts.map(Object.freeze)),lengths:Object.freeze(lengths),total});
}
function lowerBound(a,x){let lo=1,hi=a.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(a[mid]<x)lo=mid+1;else hi=mid}return lo}
export function sampleAnonymousVisualPlan(p,clock){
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
export function sampleAnonymousNearby(compiled,clock,view){
 if(!Array.isArray(compiled)||compiled.length>24||!Number.isFinite(view?.x)||!Number.isFinite(view?.y))return [];
 const result=[],seen=new Set();
 for(const p of compiled){const q=sampleAnonymousVisualPlan(p,clock);if(!q||seen.has(q.id)||Math.hypot(q.x-view.x,q.y-view.y)>1500)continue;seen.add(q.id);result.push(q)}
 result.sort((a,b)=>Math.hypot(a.x-view.x,a.y-view.y)-Math.hypot(b.x-view.x,b.y-view.y)||a.id.localeCompare(b.id));const spaced=[];for(const q of result)if(!spaced.some(p=>Math.hypot(q.x-p.x,q.y-p.y)<20))spaced.push(q);return spaced;
}
