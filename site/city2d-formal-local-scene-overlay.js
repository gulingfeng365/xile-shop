import {sampleFormalVisualPlan} from './city2d-formal-local-scene-render.js?v=formal-committed-scene-density-v2';
import {createCommittedSceneDensityBudget,COMMITTED_DENSITY_MODE,DENSE_PLAN_LIMIT} from './city2d-committed-scene-density.js?v=committed-density-v1';
const path='/api/world/world63/society?feed=formal-local-scene';
const N=x=>Number.isSafeInteger(x)&&x>=0,S=x=>typeof x==='string'&&x.length>0&&x.length<=128;
export function createFormalLocalSceneOverlay({fetcher=(...args)=>fetch(...args),now=()=>performance.now()}={}){
 const density=createCommittedSceneDensityBudget();
 let current=null,pending=false,nextAt=0,snapshot=null,serial=0,unavailable=false,viewerHead=null,diagnostic='idle';
 const publicReasons=new Set(['clock-paused','world-snapshot-changed','own-recent-viewport-unavailable','map-topology-unavailable','verified-map-viewport-unavailable','invalid-authoritative-scene-scope','invalid-viewport','unknown-observer-region','stale-or-remote-viewport','map-tile-mismatch','stale-world-scope','scene-changed-during-read','scene-read-unavailable','viewport-changed','map-topology-changed','scene-day-changed','schedule-clock-unavailable','presence-clock-ahead','schedule-clock-changed']);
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
 function clear(){density.reset();if(current){serial++;snapshot=null;current=null;nextAt=0;unavailable=false}diagnostic='viewer-not-ready'}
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
 return {update(input){
  const c=viewerContext(input),stamp=now();density.beginFrame();if(!valid(c)){clear();return []}
  if(!same(current,c)){density.reset();serial++;snapshot=null;nextAt=0;unavailable=false;diagnostic='scope-reset'}
  current={...c};
  if(!pending&&stamp>=nextAt){
   pending=true;nextAt=stamp+8000;const request={...c},ticket=serial;
   Promise.resolve().then(()=>fetcher(path,{method:'GET',credentials:'same-origin',cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63'}})).then(async r=>r.ok?{p:await r.json()}:{http:Number.isInteger(r.status)&&r.status>=100&&r.status<=599?r.status:0}).then(({p,http})=>{
    if(ticket===serial&&same(request,current)){
     const reason=http?'http-'+http:rejectReason(p,request);
     if(!reason&&Math.hypot(p.viewport.x-current.x,p.viewport.y-current.y)<=1000){for(const plan of p.modelPlans){if(Array.isArray(plan.pathPoints)){for(const pt of plan.pathPoints)if(Array.isArray(pt))Object.freeze(pt);Object.freeze(plan.pathPoints)}Object.freeze(plan)}snapshot={payload:p,context:request,until:now()+12000};unavailable=false;diagnostic='ready'}else{snapshot=null;unavailable=true;diagnostic=reason??'viewport-mismatch'}
    }
   }).catch(()=>{if(ticket===serial&&same(request,current)){snapshot=null;unavailable=true;diagnostic='transport-or-json-unavailable'}}).finally(()=>{pending=false});
  }
  if(!snapshot||stamp>=snapshot.until||!same(snapshot.context,c)){if(snapshot)diagnostic='snapshot-expired';snapshot=null;return []}
  const p=snapshot.payload;if(!accepted(p,snapshot.context)||p.scope.worldVersion<c.worldVersion||Math.hypot(p.viewport.x-c.x,p.viewport.y-c.y)>1000){snapshot=null;unavailable=true;diagnostic='snapshot-context-mismatch';return []}
  const clock={...p.scope,worldMs:Math.floor(Math.max(c.worldMs,p.scope.worldMs??c.worldMs)),worldVersion:Math.max(c.worldVersion,p.scope.worldVersion)},seen=new Set(),result=[];
  for(const plan of p.modelPlans){
   const q=sampleFormalVisualPlan(plan,clock);
   if(q&&!seen.has(q.registeredCid)&&Math.hypot(q.x-c.x,q.y-c.y)<=1500){seen.add(q.registeredCid);result.push(q)}
  }const selected=density.select(result,{x:c.x,y:c.y,viewportWidth:input.viewportWidth,viewportHeight:input.viewportHeight,stamp,dense:p.sceneDensityMode===COMMITTED_DENSITY_MODE});if(p.sceneDensityMode===COMMITTED_DENSITY_MODE)density.observeRenderCost(now()-stamp);return selected;
 },observeRenderCost:ms=>density.observeRenderCost(ms),clear,status:()=>({...density.status(),active:!!current,pending,ready:!!snapshot,unavailable,diagnostic,plans:snapshot?.payload?.modelPlans.length??0,appendPlans:snapshot?.payload?.modelPlans.filter(x=>x.admissionRange==='append').length??0,committedPlans:snapshot?.payload?.modelPlans.filter(x=>x.committedRoutine?.source==='formal-committed-routine-visual-v1').length??0,rangeKnown:!!snapshot&&snapshot.payload.modelPlans.every(x=>x.admissionRange==='append'||x.admissionRange==='first-batch')})};
}

// A compact, explicitly model-only readout. Unknown or stale is not zero.
export function formatFormalLocalSceneStatus(v,visible=0,appendVisible=0,committedVisible=0){
 if(!v?.active)return '居民日程推演：当前街景定位未确认（只读）';
 if(!v.ready)return v.pending?'居民日程推演：正在核对当前街景':'居民日程推演：当前未获有效场景（不代表无人）';
 const range=v.rangeKnown?' · 追加范围可见 '+appendVisible+' / 计划 '+v.appendPlans:' · 范围来源暂未核对';
 const committed=v.committedPlans>0?' · 已提交日程可见 '+committedVisible+' / 计划 '+v.committedPlans:''; return '居民日程推演：可见 '+visible+' / 计划 '+v.plans+range+committed+'（非正式在场、住所或岗位）';
}
