import {sampleFormalVisualPlan} from './city2d-formal-local-scene-render.js?v=formal-committed-scene-density-v2';
import {createCommittedSceneDensityBudget,COMMITTED_DENSITY_MODE,DENSE_PLAN_LIMIT} from './city2d-committed-scene-density.js?v=committed-density-v1';
const path='/api/world/world63/society?feed=formal-local-scene';
const N=x=>Number.isSafeInteger(x)&&x>=0,S=x=>typeof x==='string'&&x.length>0&&x.length<=128;
export function createFormalLocalSceneOverlay({fetcher=(...args)=>fetch(...args),now=()=>performance.now()}={}){
 const density=createCommittedSceneDensityBudget();
 let current=null,serial=0,viewerHead=null;
 const layer=()=>({pending:false,nextAt:0,snapshot:null,unavailable:false,diagnostic:'idle',controller:null});let base=layer(),committed=layer();
 const resetLayers=()=>{for(const q of [base,committed])q.controller?.abort();base=layer();committed=layer()};
 const publicReasons=new Set(['clock-paused','world-snapshot-changed','own-recent-viewport-unavailable','map-topology-unavailable','verified-map-viewport-unavailable','invalid-authoritative-scene-scope','invalid-viewport','unknown-observer-region','stale-or-remote-viewport','map-tile-mismatch','stale-world-scope','scene-changed-during-read','scene-read-unavailable','viewport-changed','map-topology-changed','scene-day-changed','schedule-clock-unavailable','presence-clock-ahead','schedule-clock-changed','committed-layer-unavailable']);
 const valid=c=>c?.active&&S(c.actorScope)&&S(c.cid)&&N(c.generation)&&c.generation>0&&N(c.worldVersion)&&Number.isFinite(c.worldMs)&&c.worldMs>=0&&Number.isFinite(c.x)&&Number.isFinite(c.y);
 const same=(a,b)=>valid(a)&&valid(b)&&a.actorScope===b.actorScope&&a.cid===b.cid&&a.generation===b.generation&&b.worldVersion>=a.worldVersion&&a.topology===b.topology&&Math.hypot(a.x-b.x,a.y-b.y)<=1000;
 // Only a matching authenticated world GET establishes the version floor. Ordinary
 // POST views replace data and omit worldVersion; same identity may retain that floor.
 const sameViewer=(a,b)=>a&&b&&a.actorScope===b.actorScope&&a.cid===b.cid&&a.generation===b.generation;
 function viewerContext(c){
  if(!c?.active||!S(c.actorScope)||!S(c.cid)||!N(c.generation)||!c.generation)return null;
  if(!sameViewer(c,viewerHead))viewerHead=null;
  // A command response omits both fields. A partial or stale GET cannot
  // stand in for one and must not silently reuse the previous actor.
  if(c.readScope!=null||c.worldVersion!=null){
   if(c.readScope!==c.actorScope||!N(c.worldVersion)||!c.worldVersion||viewerHead&&c.worldVersion<viewerHead.worldVersion)return null;
   viewerHead={actorScope:c.actorScope,cid:c.cid,generation:c.generation,worldVersion:c.worldVersion};
  }
  if(!viewerHead||viewerHead.needsRead)return null;
  const time=Number.isFinite(c.worldMs)&&c.worldMs>=0?c.worldMs:Number.isSafeInteger(c.processedMs)&&c.processedMs>=0?c.processedMs:null;
  return {...c,worldVersion:viewerHead.worldVersion,worldMs:time};
 }
 function clear(){viewerHead=null;density.reset();if(current){serial++;resetLayers();current=null}base.diagnostic='viewer-not-ready'}
 function rejectReason(p,c){
  if(p?.ok===true&&p.available===false)return publicReasons.has(p.reason)?p.reason:'server-scene-unavailable';
  if(p?.ok!==true||p.available!==true||p.source!=='formal-npc-visual-viewport-v1'||p.formalPresence!==false||p.writes!==0||p.actualAttendanceAdded!==0)return 'invalid-read-reply';
  if(p.viewerScope!==c.actorScope||p.viewerCid!==c.cid||p.viewerGeneration!==c.generation)return 'viewer-scope-mismatch';
  if(!N(p.scope?.worldVersion)||p.scope.worldVersion<c.worldVersion||!S(p.scope.epochId)||!N(p.scope.epochAt)||!N(p.scope.sceneRevision)||!N(p.scope.topologyRevision))return 'scene-scope-mismatch';
  if(!Number.isFinite(p.viewport?.x)||!Number.isFinite(p.viewport?.y)||Math.hypot(p.viewport.x-c.x,p.viewport.y-c.y)>1000)return 'viewport-mismatch';
  if(!Array.isArray(p.modelPlans)||p.modelPlans.length>(p.sceneDensityMode===COMMITTED_DENSITY_MODE?DENSE_PLAN_LIMIT:12)||p.sceneDensityMode===COMMITTED_DENSITY_MODE&&p.modelPlans.filter(x=>x?.committedRoutine?.source!=='formal-committed-routine-visual-v1').length>12)return 'plan-shape-mismatch';
  return null;
 }
 const accepted=(p,c)=>rejectReason(p,c)===null;
 const transient=r=>r==='transport-or-json-unavailable'||r==='request-timeout'||/^http-(?:408|429|5[0-9][0-9])$/.test(r??'');
 function issue(which,c,stamp,isExtra){
  which.pending=true;which.nextAt=stamp+(isExtra?12000:8000);const request={...c},ticket=serial;
  const controller=new AbortController();which.controller=controller;let timedOut=false;
  // Aborting a signal alone cannot settle a stalled fetch or JSON reader.
  const stopped=new Promise((_,reject)=>controller.signal.addEventListener('abort',()=>reject(Error('scene-read-stopped')),{once:true}));
  const alarm=setTimeout(()=>{timedOut=true;controller.abort()},isExtra?6000:7000);
  const handleFailure=reason=>{if(ticket!==serial||!same(request,current))return;
   // Retain the already verified, unexpired image only on transient transport
   // failure. Explicit authority/identity/viewport rejection discards it.
   if(!transient(reason)){which.snapshot=null;if(reason==='viewport-changed'||reason==='viewport-mismatch')which.nextAt=Math.min(which.nextAt,now()+2000)}
   which.unavailable=true;which.diagnostic=reason;
  };
  const operation=Promise.resolve().then(async()=>{
    controller.signal.throwIfAborted();
    const r=await fetcher(isExtra?path+'&layer=committed-v1':path,{method:'GET',credentials:'same-origin',cache:'no-store',signal:controller.signal,headers:{'X-Xile-Map-Mode':'national-63'}});
    return r.ok?{p:await r.json()}:{http:Number.isInteger(r.status)&&r.status>=100&&r.status<=599?r.status:0};
  });
  Promise.race([operation,stopped]).then(({p,http})=>{
    if(ticket!==serial||!same(request,current))return;
    const reason=http?'http-'+http:rejectReason(p,request);
    if(reason)return handleFailure(reason);
    const shape=isExtra?p.sceneLayer==='committed'&&p.sceneDensityMode===COMMITTED_DENSITY_MODE&&p.modelPlans.every(x=>x?.committedRoutine?.source==='formal-committed-routine-visual-v1'):p.sceneLayer!=='committed';
    if(!shape)return handleFailure('layer-shape-mismatch');
    if(Math.hypot(p.viewport.x-current.x,p.viewport.y-current.y)>1000)return handleFailure('viewport-mismatch');
    // Check the unfiltered packet and layer first. A missing destination or
    // committed phase can otherwise interrupt sampling of every other walk.
    const modelPlans=p.modelPlans.filter(plan=>typeof plan?.destination?.type==='string'&&
     typeof plan.destination.name==='string'&&(!plan.committedRoutine||typeof plan.phase==='string'));
    if(p.modelPlans.length&&!modelPlans.length)return handleFailure('plan-shape-mismatch');
    for(const plan of modelPlans){
     if(Array.isArray(plan.pathPoints)){for(const pt of plan.pathPoints)if(Array.isArray(pt))Object.freeze(pt);Object.freeze(plan.pathPoints)}
     Object.freeze(plan)
    }
    which.snapshot={payload:{...p,modelPlans},context:request,until:now()+12000};which.unavailable=false;which.diagnostic='ready';
  }).catch(()=>handleFailure(timedOut?'request-timeout':'transport-or-json-unavailable')).finally(()=>{clearTimeout(alarm);which.pending=false;which.controller=null});
 }
 function validLayer(which,c,stamp){
  const s=which.snapshot;if(!s)return null;
  if(stamp>=s.until||!same(s.context,c)){which.snapshot=null;which.diagnostic='snapshot-expired';if(!same(s.context,c))which.nextAt=Math.min(which.nextAt,stamp);return null}
  const p=s.payload;
  if(!accepted(p,s.context)||p.scope.worldVersion<c.worldVersion||Math.hypot(p.viewport.x-c.x,p.viewport.y-c.y)>1000){which.snapshot=null;which.unavailable=true;which.diagnostic='snapshot-context-mismatch';which.nextAt=Math.min(which.nextAt,stamp);return null}
  return p;
 }
 const compatible=(a,b)=>a.scope.epochId===b.scope.epochId&&a.scope.epochAt===b.scope.epochAt&&a.scope.topologyRevision===b.scope.topologyRevision&&Math.abs((a.scope.scheduleOffsetMs??0)-(b.scope.scheduleOffsetMs??0))===0&&a.viewerScope===b.viewerScope&&a.viewerCid===b.viewerCid&&a.viewerGeneration===b.viewerGeneration;
 const packets=()=>[base.snapshot?.payload,committed.snapshot?.payload].filter(Boolean);
 return {update(input){
  const c=viewerContext(input),stamp=now();density.beginFrame();if(!valid(c)){
   // Keep only the same active viewer's lower bound across repeated
   // regressions. No old packet or POST can re-establish that view.
   const floor=input?.active&&sameViewer(input,viewerHead)?{...viewerHead,needsRead:true}:null;
   clear();viewerHead=floor;return [];
  }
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
 },observeRenderCost:ms=>density.observeRenderCost(ms),clear,status:()=>{const plans=[...new Map(packets().flatMap(x=>x.modelPlans).map(x=>[x.registeredCid,x])).values()];return {...density.status(),active:!!current,pending:base.pending,ready:!!base.snapshot,unavailable:base.unavailable,diagnostic:base.diagnostic,committedPending:committed.pending,committedDiagnostic:committed.diagnostic,plans:plans.length,appendPlans:plans.filter(x=>x.admissionRange==='append').length,committedPlans:plans.filter(x=>x.committedRoutine?.source==='formal-committed-routine-visual-v1').length,rangeKnown:!!base.snapshot&&plans.every(x=>x.admissionRange==='append'||x.admissionRange==='first-batch')}}};

}

// A compact, explicitly model-only readout. Unknown or stale is not zero.
export function formatFormalLocalSceneStatus(v,visible=0,appendVisible=0,committedVisible=0){
 if(!v?.active)return '居民日程推演：当前街景定位未确认（只读）';
 if(!v.ready)return v.pending?'居民日程推演：正在核对当前街景':'居民日程推演：当前未获有效场景（不代表无人）';
 const range=v.rangeKnown?' · 追加范围可见 '+appendVisible+' / 计划 '+v.appendPlans:' · 范围来源暂未核对';
 const committed=v.committedPlans>0?' · 已提交日程可见 '+committedVisible+' / 计划 '+v.committedPlans:''; return '居民日程推演：可见 '+visible+' / 计划 '+v.plans+range+committed+'（非正式在场、住所或岗位）';
}
