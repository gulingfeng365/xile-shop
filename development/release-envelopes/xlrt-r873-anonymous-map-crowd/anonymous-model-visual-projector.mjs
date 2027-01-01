// Private projection of the EXISTING authenticated public map plan owner.
// No identity assignment, actual motion, residence, employer, attendance,
// household or model-reference coordinate is published. Socket/formal
// authority is independent. A sealed model routine lacking exact mapped
// physical geometry must stay explicitly unknown.
export const anonymousVisualSceneAuthority=Symbol('original map-plan visual-projection-only-v1');
const DAY=86400000,N=(x,m=0,M=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=m&&x<=M,K=x=>typeof x==='string'&&x.length>0&&x.length<=200&&x.trim()===x,H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const XY=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const source='admitted-npc-model-scene-v1',mode='owner-approved-anonymous-map-plan-visual-v1',enc=new TextEncoder();
const unknown=Object.freeze({status:'physical-correspondence-unknown',modelOnly:true,actualPositionVerified:false,actualActivityVerified:false});
const kinds=['public-visit','model-commute','education-visit','shop'];
const publicOrigins=['街区公共步行点','住宅片区公共步行点'];
const no=()=>({ok:false,reason:'anonymous-map-plan-unavailable',plans:[],modelOnly:true,actualPresence:false,writes:0});
function validScope(s){const off=s?.scheduleOffsetMs??0;return K(s?.epochId)&&N(s.epochAt)&&N(s.worldVersion,1)&&N(s.worldMs,s.epochAt)&&N(s.sceneRevision)&&N(s.topologyRevision)&&Number.isSafeInteger(off)&&N(s.worldMs+off)}
function geometry(p,s){
 const offset=s.scheduleOffsetMs??0;
 if(p?.source!==source||p.formalPresence!==false||p.formalResidence!==false||p.formalAssignment!==false||p.formalPurchase!==false||!K(p.registeredCid)||!N(p.ordinal,1,25000000)||p.registeredGeneration!==1||p.epochId!==s.epochId||p.epochAt!==s.epochAt||p.sceneRevision!==s.sceneRevision||p.topologyRevision!==s.topologyRevision||!N(p.worldVersion,1,s.worldVersion)||!N(p.originCity,0,62)||!['append','first-batch'].includes(p.admissionRange)||(p.scheduleOffsetMs??0)!==offset||p.calendarDay!==Math.floor((s.worldMs+offset+28800000)/DAY))return null;
 if(!publicOrigins.includes(p.originAnchor?.type)||p.originAnchor.venue!==null||p.originAnchor.confirmedHome!==false||!XY(p.originAnchor.position)||!kinds.includes(p.destination?.type)||p.destination.confirmedAssignment!==false||p.destination.confirmedEnrollment!==false||p.destination.confirmedPurchase!==false||!XY(p.destination.position))return null;
 if(!Array.isArray(p.pathPoints)||p.pathPoints.length<2||p.pathPoints.length>480||!p.pathPoints.every(XY)||dist(p.pathPoints[0],p.originAnchor.position)>1e-6||dist(p.pathPoints.at(-1),p.destination.position)>1e-6)return null;
 let total=0;for(let i=1;i<p.pathPoints.length;i++){const d=dist(p.pathPoints[i-1],p.pathPoints[i]);if(!Number.isFinite(d)||d<=0)return null;total+=d}
 if(total<10||total>1800||Math.abs(total-p.routeUnits)>1e-4||!Number.isFinite(p.pace)||p.pace<18||p.pace>38||!N(p.travelMs,1)||Math.ceil(total/p.pace*1000)!==p.travelMs||!N(p.departureLocalMs)||!N(p.returnLocalMs)||!N(p.publicWaitMs,120000,180000)||p.departureLocalMs<p.publicWaitMs||p.returnLocalMs<p.departureLocalMs+p.travelMs+2*p.publicWaitMs||p.returnLocalMs+p.travelMs+p.publicWaitMs>DAY)return null;
 return total;
}
const pathNear=(p,view)=>{for(let i=1;i<p.pathPoints.length;i++){const a=p.pathPoints[i-1],b=p.pathPoints[i],dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,t=Math.max(0,Math.min(1,((view.x-a[0])*dx+(view.y-a[1])*dy)/l));if(Math.hypot(view.x-a[0]-t*dx,view.y-a[1]-t*dy)<=1500)return true}return false};
function cosmetic(p){const c=p.cosmetic;return {color:typeof c?.color==='string'&&/^#[a-f0-9]{6}$/i.test(c.color)?c.color:'#617e72',hair:N(c?.hair,0,4)?c.hair:0}}
function secretOK(secret){return typeof secret==='string'&&enc.encode(secret).length>=32&&enc.encode(secret).length<=512}
export function createAnonymousModelSceneProjector({secret,verifyOriginalPlan,wall=Date.now}={},authority){
 if(authority!==anonymousVisualSceneAuthority||!secretOK(secret)||typeof verifyOriginalPlan!=='function'||typeof wall!=='function')throw Error('private original scene source and alias secret required');
 const key=crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 async function project(env,input,cap){
  if(cap!==anonymousVisualSceneAuthority||![mode,'owner-approved-anonymous-map-plan-visual-qa-v1'].includes(env?.WORLD63_ANONYMOUS_MODEL_CROWD)||!K(input?.viewerScope)||!validScope(input.scope)||!input?.viewport||!Number.isFinite(input.viewport.x)||!Number.isFinite(input.viewport.y)||!N(input.viewport.city,0,62)||!Array.isArray(input.plans)||input.plans.length>24||!N(input.checkedIdentities,0,24)||input.plans.length>input.checkedIdentities)return no();
  const s=input.scope,v=input.viewport,plans=[],seen=new Set(),aliases=new Set();
  for(const p of input.plans){
   const total=geometry(p,s);if(total===null||p.originCity!==v.city||!pathNear(p,v)||seen.has(p.ordinal)||!await verifyOriginalPlan(p,s,v))continue;
   seen.add(p.ordinal);
   const raw=await crypto.subtle.sign('HMAC',await key,enc.encode(JSON.stringify(['model-visual-alias-v1',input.viewerScope,s.epochId,s.epochAt,s.topologyRevision,p.calendarDay,p.registeredCid,p.ordinal])));
   const alias='mv-'+Array.from(new Uint8Array(raw).slice(0,16),n=>n.toString(16).padStart(2,'0')).join('');if(aliases.has(alias))return no();aliases.add(alias);
   plans.push(Object.freeze({source:'anonymous-original-map-plan-v1',alias,modelOnly:true,formalPresence:false,interactable:false,solid:false,positionAuthority:'model-visual-only',admissionRange:p.admissionRange,epochId:s.epochId,epochAt:s.epochAt,worldVersion:p.worldVersion,sceneRevision:s.sceneRevision,topologyRevision:s.topologyRevision,scheduleOffsetMs:p.scheduleOffsetMs??0,calendarDay:p.calendarDay,departureLocalMs:p.departureLocalMs,returnLocalMs:p.returnLocalMs,travelMs:p.travelMs,publicWaitMs:p.publicWaitMs,routeUnits:total,pace:p.pace,pathPoints:p.pathPoints.map(x=>x.slice()),cosmetic:cosmetic(p),activityReference:unknown}));
  }
  return {ok:true,source:'anonymous-original-map-plan-layer-v1',modelOnly:true,actualPresence:false,actualAttendanceAdded:0,writes:0,addedPopulation:0,checkedIdentities:input.checkedIdentities,plans,routeBudgetTruncated:input.routeBudgetTruncated===true,sealedPhysicalCorrespondence:'unknown'};
 }
 return Object.freeze({project})
}
// A future explicit sealed-source route link requires real immutable private
// correspondence plus a physically mapped model route. Category/time blocks
// alone (#1537) and geographic-coordinate aliases (#1546) are never enough.
// It is intentionally not a fallback for current visible plans.
export function createSealedRouteLinkVerifier({verifyPhysicalMapLink},authority){
 if(authority!==anonymousVisualSceneAuthority||typeof verifyPhysicalMapLink!=='function')throw Error('actual private physical link owner required');
 return async function read(env,{originalPlanDigest,sealedRoutine,expectedSource,clock},cap){
  if(cap!==anonymousVisualSceneAuthority||!H(originalPlanDigest)||!H(expectedSource?.root)||!H(expectedSource?.sealDigest)||!N(expectedSource?.sealedDay,1)||sealedRoutine?.ok!==true||sealedRoutine.modelOnly!==true||sealedRoutine.actualAssignment!==false||sealedRoutine.authorizesActualActivity!==false||sealedRoutine.root!==expectedSource.root||sealedRoutine.sealDigest!==expectedSource.sealDigest||sealedRoutine.sealedDay!==expectedSource.sealedDay||clock?.verifiedSealedDisplayDay!==expectedSource.sealedDay)return unknown;
  try{const link=await verifyPhysicalMapLink(env,{originalPlanDigest,sealedRoutine,expectedSource,clock});if(!link||link.verified!==true||link.modelOnly!==true||link.actualPositionVerified!==false||link.authorizesMovement!==false||link.originalPlanDigest!==originalPlanDigest||link.root!==expectedSource.root||link.sealDigest!==expectedSource.sealDigest||link.sealedDay!==expectedSource.sealedDay||!H(link.mappingDigest)||!H(link.physicalMapDigest)||sealedRoutine.mappingDigest!==link.mappingDigest)return unknown;
   // This provider is not mounted by the existing model source. If later
   // genuinely verified, it is only a historic model-reference route link.
   return Object.freeze({status:'verified-model-reference-route-link',modelOnly:true,actualPositionVerified:false,actualActivityVerified:false});
  }catch{return unknown}
 }
}
