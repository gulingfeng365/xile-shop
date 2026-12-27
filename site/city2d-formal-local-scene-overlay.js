import {sampleFormalVisualPlan} from './city2d-formal-local-scene-render.js?v=formal-committed-scene-density-v2';
import {createCommittedSceneDensityBudget,COMMITTED_DENSITY_MODE,DENSE_PLAN_LIMIT} from './city2d-committed-scene-density.js?v=committed-density-v1';
const path='/api/world/world63/society?feed=formal-local-scene';
const N=x=>Number.isSafeInteger(x)&&x>=0,S=x=>typeof x==='string'&&x.length>0&&x.length<=128;
export function createFormalLocalSceneOverlay({fetcher=(...args)=>fetch(...args),now=()=>performance.now()}={}){
 const density=createCommittedSceneDensityBudget();
 let current=null,serial=0,viewerHead=null;
 const layer=()=>({pending:false,nextAt:0,snapshot:null,unavailable:false,diagnostic:'idle',lastResult:null,controller:null});let base=layer(),committed=layer();
 const resetLayers=()=>{for(const q of [base,committed])q.controller?.abort();base=layer();committed=layer()};
 const publicReasons=new Set(['clock-paused','world-snapshot-changed','own-recent-viewport-unavailable','map-topology-unavailable','verified-map-viewport-unavailable','invalid-authoritative-scene-scope','invalid-viewport','unknown-observer-region','stale-or-remote-viewport','map-tile-mismatch','stale-world-scope','scene-changed-during-read','scene-read-unavailable','viewport-changed','map-topology-changed','scene-day-changed','schedule-clock-unavailable','presence-clock-ahead','schedule-clock-changed','committed-layer-unavailable']);
 const valid=c=>c?.active&&S(c.actorScope)&&S(c.cid)&&N(c.generation)&&c.generation>0&&N(c.worldVersion)&&Number.isFinite(c.worldMs)&&c.worldMs>=0&&Number.isFinite(c.x)&&Number.isFinite(c.y);
 const same=(a,b)=>valid(a)&&valid(b)&&a.actorScope===b.actorScope&&a.cid===b.cid&&a.generation===b.generation&&b.worldVersion>=a.worldVersion&&a.topology===b.topology&&Math.hypot(a.x-b.x,a.y-b.y)<=1000;
 // Only a matching authenticated world GET establishes the version floor. Ordinary
 // POST views replace data and omit worldVersion; same identity may retain that floor.
 function viewerContext(c){
  const matched=c&&S(c.actorScope)&&S(c.cid)&&N(c.generation)&&c.generation>0;
  if(!matched){viewerHead=null;return {...c,active:false}}
  if(viewerHead&&(viewerHead.actorScope!==c.actorScope||viewerHead.cid!==c.cid||viewerHead.generation!==c.generation))viewerHead=null;
  if(c.readScope===c.actorScope&&N(c.worldVersion)){
   if(!viewerHead||c.worldVersion>=viewerHead.worldVersion)viewerHead={actorScope:c.actorScope,cid:c.cid,generation:c.generation,worldVersion:c.worldVersion};
  }
  const time=Number.isFinite(c.worldMs)&&c.worldMs>=0?c.worldMs:Number.isSafeInteger(c.processedMs)&&c.processedMs>=0?c.processedMs:null;
  return {...c,active:!!(c.active&&viewerHead&&time!==null),worldVersion:viewerHead?.worldVersion,worldMs:time};
 }
 function clear(){density.reset();if(current){serial++;resetLayers();current=null}base.diagnostic='viewer-not-ready'}
 function rejectReason(p,c){
  if(p?.ok===true&&p.available===false)return publicReasons.has(p.reason)?p.reason:'server-scene-unavailable';
  if(p?.ok!==true||p.available!==true||p.source!=='formal-npc-visual-viewport-v1'||p.formalPresence!==false||p.writes!==0||p.actualAttendanceAdded!==0)return 'invalid-read-reply';
  if(p.viewerScope!==c.actorScope||p.viewerCid!==c.cid||p.viewerGeneration!==c.generation)return 'viewer-scope-mismatch';
  if(!N(p.scope?.worldVersion)||p.scope.worldVersion<c.worldVersion||!S(p.scope.epochId)||!N(p.scope.epochAt)||!N(p.scope.sceneRevision)||!N(p.scope.topologyRevision))return 'scene-scope-mismatch';
  if(!Number.isFinite(p.viewport?.x)||!Number.isFinite(p.viewport?.y)||Math.hypot(p.viewport.x-c.x,p.viewport.y-c.y)>1000)return 'viewport-mismatch';
  if(!Array.isArray(p.modelPlans)||p.modelPlans.length>(p.sceneDensityMode===COMMITTED_DENSITY_MODE?DENSE_PLAN_LIMIT:12)||p.sceneDensityMode===COMMITTED_DENSITY_MODE&&p.modelPlans.filter(x=>x.committedRoutine?.source!=='formal-committed-routine-visual-v1').length>12)return 'plan-shape-mismatch';
  return null;
 }
 const accepted=(p,c)=>rejectReason(p,c)===null;
 const transient=r=>r==='transport-or-json-unavailable'||r==='request-timeout'||/^http-(?:408|429|5[0-9][0-9])$/.test(r??'');
 function issue(which,c,stamp,isExtra){
  which.pending=true;which.nextAt=stamp+(isExtra?12000:8000);const request={...c},ticket=serial;
  const controller=new AbortController();which.controller=controller;let timedOut=false;
  let alarm;const deadline=new Promise((_,reject)=>{alarm=setTimeout(()=>{timedOut=true;controller.abort();reject(Error('scene-read-timeout'))},isExtra?6000:7000)});
  const handleFailure=reason=>{if(ticket!==serial||!same(request,current))return;
   // Retain the already verified, unexpired image only on transient transport
   // failure. Explicit authority/identity/viewport rejection discards it.
   if(!transient(reason)){which.snapshot=null;if(reason==='viewport-changed'||reason==='viewport-mismatch')which.nextAt=Math.min(which.nextAt,now()+2000)}
   which.unavailable=true;which.diagnostic=reason;which.lastResult=reason;
  };
  const operation=Promise.resolve().then(()=>fetcher(isExtra?path+'&layer=committed-v1':path,{method:'GET',credentials:'same-origin',cache:'no-store',signal:controller.signal,headers:{'X-Xile-Map-Mode':'national-63'}})).then(async r=>r.ok?{p:await r.json()}:{http:Number.isInteger(r.status)&&r.status>=100&&r.status<=599?r.status:0});
  Promise.race([operation,deadline]).then(({p,http})=>{
    if(ticket!==serial||!same(request,current))return;
    const reason=http?'http-'+http:rejectReason(p,request);
    const shape=isExtra?p?.sceneLayer==='committed'&&p.sceneDensityMode===COMMITTED_DENSITY_MODE&&p.modelPlans.every(x=>x.committedRoutine?.source==='formal-committed-routine-visual-v1'):p?.sceneLayer!=='committed';
    if(!reason&&shape&&Math.hypot(p.viewport.x-current.x,p.viewport.y-current.y)<=1000){for(const plan of p.modelPlans){if(Array.isArray(plan.pathPoints)){for(const pt of plan.pathPoints)if(Array.isArray(pt))Object.freeze(pt);Object.freeze(plan.pathPoints)}Object.freeze(plan)}which.snapshot={payload:p,context:request,until:now()+12000};which.unavailable=false;which.diagnostic='ready';which.lastResult='ready'}
    else handleFailure(reason??(shape?'viewport-mismatch':'layer-shape-mismatch'));
  }).catch(()=>handleFailure(timedOut?'request-timeout':'transport-or-json-unavailable')).finally(()=>{clearTimeout(alarm);which.pending=false;which.controller=null});
 }
 function validLayer(which,c,stamp){
  const s=which.snapshot;if(!s)return null;
  if(stamp>=s.until||!same(s.context,c)){which.snapshot=null;which.diagnostic='snapshot-expired';if(!same(s.context,c))which.nextAt=Math.min(which.nextAt,stamp);return null}
  const p=s.payload;
  // Preserve the original R602 model-only base semantics: the packet
  // must satisfy its own authenticated request version and same viewer,
  // topology, current nearby viewport and original 12s deadline. An
  // unrelated later world version is not itself a new position or right.
  // Committed receipts (including legacy combined dense packets) retain
  // the stricter current-world floor without exception.
  const ordinaryBase=which===base&&p.sceneLayer!=='committed'&&p.sceneDensityMode!==COMMITTED_DENSITY_MODE&&p.modelPlans.every(q=>q.formalPresence===false&&!q.committedRoutine);
  if(!accepted(p,s.context)||!ordinaryBase&&p.scope.worldVersion<c.worldVersion||Math.hypot(p.viewport.x-c.x,p.viewport.y-c.y)>1000){which.snapshot=null;which.unavailable=true;which.diagnostic='snapshot-context-mismatch';which.nextAt=Math.min(which.nextAt,stamp);return null}
  return p;
 }
 const compatible=(a,b)=>a.scope.epochId===b.scope.epochId&&a.scope.epochAt===b.scope.epochAt&&a.scope.topologyRevision===b.scope.topologyRevision&&Math.abs((a.scope.scheduleOffsetMs??0)-(b.scope.scheduleOffsetMs??0))===0&&a.viewerScope===b.viewerScope&&a.viewerCid===b.viewerCid&&a.viewerGeneration===b.viewerGeneration;
 const packets=()=>[base.snapshot?.payload,committed.snapshot?.payload].filter(Boolean);
 return {update(input){
  const c=viewerContext(input),stamp=now();density.beginFrame();if(!valid(c)){clear();return []}
  if(!same(current,c)){density.reset();serial++;resetLayers();base.diagnostic='scope-reset'}
  current={...c};
  if(!base.pending&&stamp>=base.nextAt){if(committed.pending)committed.controller?.abort();issue(base,c,stamp,false);}
  let p=validLayer(base,c,stamp),extra=validLayer(committed,c,stamp);
  // Additional layer starts only after a successful normal base response. It
  // does not run simultaneously with a base refresh; base remains prioritary.
  if(p?.sceneLayer==='base'&&p.committedLayerAvailable===true&&!base.pending&&!committed.pending&&stamp>=committed.nextAt&&stamp+1000<base.nextAt)issue(committed,c,stamp,true);
  if(extra&&(!p||!compatible(p,extra))){committed.snapshot=null;extra=null;committed.diagnostic='layer-context-mismatch'}
  if(!p)return [];
  const seen=new Set(),result=[];
  for(const packet of [extra,p].filter(Boolean)){
   const clock={...packet.scope,worldMs:Math.floor(Math.max(c.worldMs,packet.scope.worldMs??c.worldMs)),worldVersion:Math.max(c.worldVersion,packet.scope.worldVersion)};
   for(const plan of packet.modelPlans){const q=sampleFormalVisualPlan(plan,clock);if(q&&!seen.has(q.registeredCid)&&Math.hypot(q.x-c.x,q.y-c.y)<=1500){seen.add(q.registeredCid);result.push(q)}}
  }
  const dense=!!extra||p.sceneDensityMode===COMMITTED_DENSITY_MODE;const selected=density.select(result,{x:c.x,y:c.y,viewportWidth:input.viewportWidth,viewportHeight:input.viewportHeight,stamp,dense});if(dense)density.observeRenderCost(now()-stamp);return selected;
 },observeRenderCost:ms=>density.observeRenderCost(ms),clear,status:()=>{const plans=[...new Map(packets().flatMap(x=>x.modelPlans).map(x=>[x.registeredCid,x])).values()];return {...density.status(),active:!!current,pending:base.pending,ready:!!base.snapshot,unavailable:base.unavailable,diagnostic:base.diagnostic,baseLastResult:base.lastResult,committedPending:committed.pending,committedDiagnostic:committed.diagnostic,committedLastResult:committed.lastResult,committedEnabled:base.snapshot?.payload?.committedLayerAvailable===true,plans:plans.length,appendPlans:plans.filter(x=>x.admissionRange==='append').length,committedPlans:plans.filter(x=>x.committedRoutine?.source==='formal-committed-routine-visual-v1').length,rangeKnown:!!base.snapshot&&plans.every(x=>x.admissionRange==='append'||x.admissionRange==='first-batch')}}};

}

// A closed vocabulary only. Never echo untrusted response reasons, actor
// details, coordinates, receipt hashes, URLs, exception text or HTTP bodies.
const publicDiagnosticLabels=Object.freeze({
 'idle':'尚未核验','scope-reset':'新视窗等待核验','viewer-not-ready':'街景身份未确认','ready':'核验通过',
 'clock-paused':'世界时钟暂停','world-snapshot-changed':'世界快照变化','own-recent-viewport-unavailable':'近期街景定位未确认',
 'map-topology-unavailable':'地图拓扑暂不可核验','verified-map-viewport-unavailable':'地图视窗暂不可核验',
 'invalid-authoritative-scene-scope':'场景范围核验失败','invalid-viewport':'视窗核验失败','unknown-observer-region':'区域暂不可核验',
 'stale-or-remote-viewport':'视窗已变化','map-tile-mismatch':'地图地块已变化','stale-world-scope':'世界范围已变化',
 'scene-changed-during-read':'核验期间场景变化','scene-read-unavailable':'场景读取暂不可用','viewport-changed':'核验期间视窗移动',
 'map-topology-changed':'地图拓扑已变化','scene-day-changed':'游戏日期已变化','schedule-clock-unavailable':'日程时钟暂不可核验',
 'presence-clock-ahead':'定位时钟需重新核对','schedule-clock-changed':'日程时钟已变化','committed-layer-unavailable':'已提交日程层暂未开放或不可核验',
 'server-scene-unavailable':'服务器场景暂不可用','invalid-read-reply':'服务回复未通过核验','viewer-scope-mismatch':'当前角色范围已变化',
 'scene-scope-mismatch':'场景版本或范围已变化','viewport-mismatch':'视窗位置已变化','plan-shape-mismatch':'日程模型格式未通过核验',
 'layer-shape-mismatch':'场景层回复未通过核验','snapshot-context-mismatch':'已有场景已失效','snapshot-expired':'已有场景已过期',
 'layer-context-mismatch':'追加层范围已变化','transport-or-json-unavailable':'网络或回复暂不可用','request-timeout':'核验请求超时'
});
export function formalLocalSceneDiagnosticLabel(code){
 if(typeof code!=='string')return '尚未核验';
 if(Object.hasOwn(publicDiagnosticLabels,code))return publicDiagnosticLabels[code];
 if(code==='http-401'||code==='http-403')return '访问未获授权';
 if(code==='http-404')return '街景入口暂不可用';
 if(code==='http-408'||code==='http-429')return '服务器暂忙或超时';
 if(/^http-5[0-9]{2}$/.test(code))return '服务器暂不可核验';
 return '场景暂不可核验';
}
function layerReadout(pending,diagnostic,lastResult){
 const current=formalLocalSceneDiagnosticLabel(diagnostic);
 if(pending)return '核验中（上次：'+formalLocalSceneDiagnosticLabel(lastResult??diagnostic)+'）';
 if(lastResult&&lastResult!==diagnostic&&lastResult!=='ready')return current+'（上次：'+formalLocalSceneDiagnosticLabel(lastResult)+'）';
 return current;
}
export function formatFormalLocalSceneStatus(v,visible=0,appendVisible=0,committedVisible=0){
 if(!v?.active)return '居民日程推演：当前街景定位未确认（只读）';
 const baseStatus='基础：'+layerReadout(v.pending,v.diagnostic,v.baseLastResult);
 const extraStatus=' · 追加：'+(!v.ready?'等待基础层':v.committedEnabled===false?'未开放':layerReadout(v.committedPending,v.committedDiagnostic,v.committedLastResult));
 const diagnostics=' · '+baseStatus+extraStatus;
 if(!v.ready)return (v.pending?'居民日程推演：正在核对当前街景':'居民日程推演：当前未获有效场景（不代表无人）')+diagnostics;
 const range=v.rangeKnown?' · 追加范围可见 '+appendVisible+' / 计划 '+v.appendPlans:' · 范围来源暂未核对';
 const committed=v.committedPlans>0?' · 已提交日程可见 '+committedVisible+' / 计划 '+v.committedPlans:'';
 return '居民日程推演：可见 '+visible+' / 计划 '+v.plans+range+committed+diagnostics+'（非正式在场、住所或岗位）';
}
