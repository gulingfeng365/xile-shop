// R602 browser entry. The offline composer keeps the installed R602 renderer
// and substitutes its original relative import for this repository path.
import {sampleFormalVisualPlan,compileAnonymousVisualPlan,sampleAnonymousNearby} from './city2d-formal-local-scene-render.js?v=formal-scene-v5-xlrt-anonymous-v1';

const path='/api/world/world63/society?feed=formal-local-scene';
const natural=x=>Number.isSafeInteger(x)&&x>=0;
const positive=x=>natural(x)&&x>0;
const text=x=>typeof x==='string'&&x.trim().length>0&&x.length<=128;
const sameViewer=(a,b)=>a&&b&&a.actorScope===b.actorScope&&a.cid===b.cid&&a.generation===b.generation;
const nearby=(a,b)=>Number.isFinite(a?.x)&&Number.isFinite(a?.y)&&Math.hypot(a.x-b.x,a.y-b.y)<=1000;
const sameView=(a,b)=>sameViewer(a,b)&&a.topology===b.topology&&b.worldVersion>=a.worldVersion&&nearby(a,b);

// Only these server codes may cross into the status object and the DOM.
const reasons=Object.freeze({
 'clock-paused':'世界时钟暂停','world-snapshot-changed':'世界快照变化',
 'own-recent-viewport-unavailable':'近期街景定位未确认','map-topology-unavailable':'地图拓扑暂不可核验',
 'verified-map-viewport-unavailable':'地图视窗暂不可核验','invalid-authoritative-scene-scope':'场景范围核验失败',
 'invalid-viewport':'视窗核验失败','unknown-observer-region':'区域暂不可核验',
 'stale-or-remote-viewport':'视窗已变化','map-tile-mismatch':'地图地块已变化',
 'stale-world-scope':'世界范围已变化','scene-changed-during-read':'核验期间场景变化',
 'scene-read-unavailable':'场景读取暂不可用','viewport-changed':'核验期间视窗移动',
 'map-topology-changed':'地图拓扑已变化','scene-day-changed':'游戏日期已变化',
 'schedule-clock-unavailable':'日程时钟暂不可核验','presence-clock-ahead':'定位时钟需重新核对',
 'schedule-clock-changed':'日程时钟已变化'
});
const labels=Object.freeze({...reasons,
 'idle':'尚未核验','ready':'核验通过','viewer-not-ready':'街景身份未确认',
 'request-timeout':'核验请求超时','access-denied':'访问未获授权','route-missing':'街景入口暂不可用',
 'transport-unavailable':'网络暂不可用','server-busy':'服务器暂忙或超时',
 'server-scene-unavailable':'服务器场景暂不可用','invalid-read-reply':'服务回复未通过核验',
 'viewer-scope-mismatch':'当前角色范围已变化','scene-scope-mismatch':'场景版本或范围已变化',
 'viewport-mismatch':'视窗位置已变化','plan-shape-mismatch':'日程模型格式未通过核验',
 'snapshot-expired':'已有场景已过期'
});
const label=code=>Object.hasOwn(labels,code)?labels[code]:'场景暂不可核验';
const displayablePlan=q=>q!==null&&text(q?.destination?.type)&&text(q.destination.name);
const compactActivityLabels=Object.freeze({rest:'休息',self_care:'个人日常',learning:'自主学习意向（非入学）',livelihood_planning:'生计筹划（非就业）',provisioning_planning:'物资需求（非交易）',social:'社交意向（非到访）',leisure:'休闲'});
function verifiedCompactActivity(plan,scope,clock=scope){
 const a=plan?.compactActivityEvidence;
 if(!a||a.source!=='formal-compact-model-activity-evidence-v1'||!['committed-at-processed-cursor','committed-historical'].includes(a.status)||a.simulationOnly!==true||a.actualPresence!==false||a.rightsAuthority!==false||
    typeof a.modelIntent!=='string'||!Object.hasOwn(compactActivityLabels,a.modelIntent)||!natural(a.asOfWorldMs)||a.asOfWorldMs<scope.epochAt||a.asOfWorldMs>scope.worldMs||
    !natural(clock.worldMs)||clock.worldMs<a.asOfWorldMs||clock.worldMs-a.asOfWorldMs>86400000)return null;
 return Object.freeze({source:a.source,status:clock.worldVersion===scope.worldVersion?a.status:'committed-historical',modelIntent:a.modelIntent,asOfWorldMs:a.asOfWorldMs,simulationOnly:true,actualPresence:false,rightsAuthority:false});
}

const transient=new Set(['transport-unavailable','request-timeout','server-busy']);
function rejected(p,request,current){
 if(p?.ok===true&&p.available===false)
  return typeof p.reason==='string'&&Object.hasOwn(reasons,p.reason)?p.reason:'server-scene-unavailable';
 if(p?.ok!==true||p.available!==true||p.source!=='formal-npc-visual-viewport-v1'||p.formalPresence!==false||
    p.writes!==0||p.actualAttendanceAdded!==0||p.addedPopulation!==0||
    p.sceneLayer!=null||p.sceneDensityMode!=null||p.committedLayerAvailable!=null)return 'invalid-read-reply';
 if(p.viewerScope!==request.actorScope||p.viewerCid!==request.cid||p.viewerGeneration!==request.generation)
  return 'viewer-scope-mismatch';
 const s=p.scope;
 if(!positive(s?.worldVersion)||s.worldVersion<request.worldVersion||!text(s.epochId)||!natural(s.epochAt)||
    !natural(s.worldMs)||s.worldMs<s.epochAt||!natural(s.sceneRevision)||!natural(s.topologyRevision))
  return 'scene-scope-mismatch';
 if(!nearby(p.viewport,request)||!nearby(p.viewport,current))return 'viewport-mismatch';
 if(p.anonymousLayer!=null){const layer=p.anonymousLayer;if(layer?.ok!==true||layer.source!=='anonymous-original-map-plan-layer-v1'||layer.modelOnly!==true||layer.actualPresence!==false||layer.actualAttendanceAdded!==0||layer.addedPopulation!==0||layer.writes!==0||layer.sealedPhysicalCorrespondence!=='unknown'||!natural(layer.checkedIdentities)||layer.checkedIdentities>24||layer.checkedIdentities!==p.checkedIdentities||!Array.isArray(layer.plans)||layer.plans.length>layer.checkedIdentities||!Array.isArray(p.modelPlans)||p.modelPlans.length!==0||!Array.isArray(p.entities)||p.entities.length!==0||![true,false].includes(layer.routeBudgetTruncated))return 'plan-shape-mismatch';return null}
 // Keep all envelope, authority, scope and raw count checks before
 // isolating incomplete presentation fields. An untrusted non-null row
 // still invalidates the reply; only incomplete visual data may be dropped.
 if(!Array.isArray(p.modelPlans)||p.modelPlans.length>12||!p.modelPlans.every(q=>q===null||
   q?.source==='admitted-npc-model-scene-v1'&&q.committedRoutine==null&&q.formalPresence===false&&
   q.formalResidence===false&&q.formalAssignment===false&&q.formalPurchase===false&&
   text(q.registeredCid)&&q.registeredGeneration===1&&positive(q.worldVersion)&&q.worldVersion<=s.worldVersion&&
   q.epochId===s.epochId&&q.epochAt===s.epochAt&&q.sceneRevision===s.sceneRevision&&
   q.topologyRevision===s.topologyRevision)||
   p.modelPlans.length>0&&!p.modelPlans.some(displayablePlan))
  return 'plan-shape-mismatch';
 return null;
}

export function createFormalLocalSceneOverlay({fetcher=(...args)=>fetch(...args),now=()=>performance.now(),
 schedule=setTimeout,cancel=clearTimeout}={}){
 let current=null,viewer=null,pending=null,snapshot=null,nextAt=0,diagnostic='idle',lastResult=null;
 function clear(){
  const old=pending;
  // An abort need not cancel server work or a stalled response body.
  // Keep the existing launch deadline across view/identity resets; never retain scene data.
  pending=null;current=null;viewer=null;snapshot=null;lastResult=null;diagnostic='viewer-not-ready';
  old?.stop();
 }
 function context(c){
  if(!c?.active||!text(c.actorScope)||!text(c.cid)||!positive(c.generation)||
     !Number.isFinite(c.x)||!Number.isFinite(c.y))return null;
  const worldMs=Number.isFinite(c.worldMs)&&c.worldMs>=0?c.worldMs:c.processedMs;
  if(!Number.isFinite(worldMs)||worldMs<0)return null;
  if(!sameViewer(c,viewer))clear();
  // Only a matching authenticated GET establishes the floor. A POST may
  // omit both fields but cannot establish or change the viewer.
  if(c.readScope!=null||c.worldVersion!=null){
   if(c.readScope!==c.actorScope||!positive(c.worldVersion)||viewer&&c.worldVersion<viewer.worldVersion)return null;
   viewer={actorScope:c.actorScope,cid:c.cid,generation:c.generation,worldVersion:c.worldVersion};
  }
  if(!viewer||viewer.needsRead)return null;
  return {...viewer,worldMs,x:c.x,y:c.y,topology:c.topology};
 }
 async function load(signal){
  const r=await fetcher(path,{method:'GET',credentials:'same-origin',cache:'no-store',signal,
   headers:{'X-Xile-Map-Mode':'national-63'}});
  if(!r.ok){
   if(r.status===401||r.status===403)return {reason:'access-denied'};
   if(r.status===404)return {reason:'route-missing'};
   if(r.status===408||r.status===429||r.status>=500&&r.status<600)return {reason:'server-busy'};
   return {reason:'invalid-read-reply'};
  }
  try{return {packet:await r.json()}}catch{return {reason:'invalid-read-reply'}}
 }
 async function issue(request,stamp){
  const controller=new AbortController(),job={request};
  pending=job;nextAt=stamp+8000;
  // Some fetchers cannot abort a stalled response body. Finish the local
  // operation in either case and ensure old completions never clear a new one.
  let alarm;
  const deadline=new Promise(resolve=>{
   job.stop=()=>{resolve({reason:'request-timeout'});controller.abort()};
   alarm=schedule(job.stop,7000);
  });
  try{
   const read=load(controller.signal).catch(()=>({reason:'transport-unavailable'}));
   const {packet,reason}=await Promise.race([read,deadline]);
   if(pending!==job||!sameView(request,current))return;
   const result=now()-stamp>=7000?'request-timeout':reason??rejected(packet,request,current);
   diagnostic=lastResult=result??'ready';
   if(result){
    if(!transient.has(result))snapshot=null;
    return;
   }
   // Keep only public model data. Never retain server entity lists.
   if(packet.anonymousLayer){const plans=packet.anonymousLayer.plans.map(compileAnonymousVisualPlan);if(plans.some(p=>!p||p.epochId!==packet.scope.epochId||p.epochAt!==packet.scope.epochAt||p.sceneRevision!==packet.scope.sceneRevision||p.topologyRevision!==packet.scope.topologyRevision||p.worldVersion>packet.scope.worldVersion)||new Set(plans.map(p=>p.alias)).size!==plans.length){snapshot=null;diagnostic=lastResult='plan-shape-mismatch';return}snapshot={request,scope:packet.scope,viewport:packet.viewport,plans,anonymous:true,checkedIdentities:packet.anonymousLayer.checkedIdentities,routeBudgetTruncated:packet.anonymousLayer.routeBudgetTruncated,omittedPlans:0,until:now()+12000};return}
   const plans=packet.modelPlans.filter(displayablePlan);
   snapshot={request,scope:packet.scope,viewport:packet.viewport,plans,
    omittedPlans:packet.modelPlans.length-plans.length,until:now()+12000};
  }finally{
   cancel(alarm);
   if(pending===job)pending=null;
  }
 }
 function update(input){
  const c=context(input),stamp=now();
  if(!c){
   // Remember the version floor only for this still active identity. A
   // second stale read or a bare POST cannot recreate a valid viewer.
   const floor=input?.active&&sameViewer(viewer,input)?{...viewer,needsRead:true}:null;
   clear();viewer=floor;return [];
  }
  if(current&&(!sameView(current,c)||pending&&!sameView(pending.request,c)||snapshot&&!sameView(snapshot.request,c))){
   const head=viewer;clear();viewer=head;
  }
  current=c;
  if(snapshot&&(stamp>=snapshot.until||!nearby(snapshot.viewport,c))){
   snapshot=null;diagnostic='snapshot-expired';
  }
  if(!pending&&stamp>=nextAt)void issue(c,stamp);
  if(!snapshot)return [];
  const {scope,plans}=snapshot;
  const clock={...scope,worldMs:Math.floor(Math.max(c.worldMs,scope.worldMs)),worldVersion:Math.max(c.worldVersion,scope.worldVersion)};
  if(snapshot.anonymous)return sampleAnonymousNearby(plans,clock,c);
  const seen=new Set(),result=[];
  for(const plan of plans){
   const q=sampleFormalVisualPlan(plan,clock);
   if(q&&!seen.has(q.registeredCid)&&Math.hypot(q.x-c.x,q.y-c.y)<=1500){seen.add(q.registeredCid);const evidence=verifiedCompactActivity(plan,scope,clock);if(evidence){const prefix=(evidence.status==="committed-historical"?"历史已提交模型：":"已提交模型：")+compactActivityLabels[evidence.modelIntent]+" · ";result.push({...q,activity:prefix+q.activity,phase:prefix+q.phase,compactActivityEvidence:evidence})}else result.push(q)}
  }
  return result;
 }
 function status(){
  const plans=snapshot?.plans??[];
  const clock=snapshot&&current?{...snapshot.scope,worldMs:Math.floor(Math.max(current.worldMs,snapshot.scope.worldMs)),worldVersion:Math.max(current.worldVersion,snapshot.scope.worldVersion)}:null;
  if(snapshot?.anonymous)return {anonymousModel:true,sealedPhysicalCorrespondence:'unknown',routeBudgetTruncated:snapshot.routeBudgetTruncated,checkedIdentities:snapshot.checkedIdentities,active:!!current,pending:!!pending,ready:true,unavailable:!!lastResult&&lastResult!=='ready',diagnostic,baseLastResult:lastResult,plans:plans.length,omittedPlans:0,appendPlans:plans.filter(p=>p.admissionRange==='append').length,rangeKnown:true};
  const evidence=clock?plans.map(p=>verifiedCompactActivity(p,snapshot.scope,clock)).filter(Boolean):[];
  return {compactActivityPlans:evidence.length,compactActivityHistorical:evidence.filter(x=>x.status==='committed-historical').length,compactActivityUnknown:plans.length-evidence.length,active:!!current,pending:!!pending,ready:!!snapshot,unavailable:!!lastResult&&lastResult!=='ready',
   diagnostic,baseLastResult:lastResult,plans:plans.length,omittedPlans:snapshot?.omittedPlans??0,
   appendPlans:plans.filter(p=>p.admissionRange==='append').length,
   rangeKnown:!!snapshot&&plans.every(p=>p.admissionRange==='append'||p.admissionRange==='first-batch')};
 }
 return {update,clear,status};
}

export function formatFormalLocalSceneStatus(v,visible=0,appendVisible=0){
 if(!v?.active)return '居民日程推演：当前街景定位未确认（只读）';
 const result=v.pending?'核验中（上次：'+label(v.baseLastResult??'idle')+'）':label(v.diagnostic);
 if(v?.anonymousModel)return '匿名公共路径模型：可见 '+visible+' / 已核验路径 '+v.plans+'（非正式位置；封存活动的物理对应未知） · 检查 '+v.checkedIdentities+(v.routeBudgetTruncated?'（本次预算已到）':'')+' · 基础：'+result;
 if(!v.ready)return '居民日程推演：'+(v.pending?'正在核对当前街景':'当前未获有效场景（不代表无人）')+' · 基础：'+result;
 const range=v.rangeKnown?' · 追加范围可见 '+appendVisible+' / 计划 '+v.appendPlans:' · 范围来源暂未核对';
 const omitted=v.omittedPlans>0?' · '+v.omittedPlans+' 条计划格式待核验':'';
 const activity=natural(v.compactActivityPlans)&&natural(v.compactActivityUnknown)&&v.compactActivityPlans+v.compactActivityUnknown===v.plans?' · 已提交模型活动 '+v.compactActivityPlans+' / '+v.plans+'（未知 '+v.compactActivityUnknown+'）':'';
 return '居民日程推演：可见 '+visible+' / 计划 '+v.plans+range+omitted+activity+' · 基础：'+result+'（非正式在场、住所或岗位）';
}
