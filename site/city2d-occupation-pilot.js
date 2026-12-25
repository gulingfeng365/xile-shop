// Optional isolated POP pilot. This module must be reached only from an
// intentionally requested owner view; authorization remains with the gateway.
export const occupationPilotEndpoint='/api/world/world63/pop-pilot';
const iso='isolated-nonplayer-v1';
const localId=/^local-\d{1,5}--?\d{1,5}-\d{1,3}$/;
const validCount=n=>Number.isSafeInteger(n)&&n>=0;
const clean=(s,max=120)=>typeof s==='string'&&s.trim()&&s.trim().length<=max?s.trim():null;
const stateLabel={
 'eligible-offer':'有可申请试点岗位','no-eligible-offer':'暂无可申请岗位',
 'employed-in-pilot':'试点已就业','placed-awaiting-identity-binding':'岗位已暂置，仍待身份绑定',
 'awaiting-identity-binding':'仍待身份绑定','seeking':'试点求职中'
};
const actionKeys=['seek-work','start-commute','advance-commute','wait-for-shift','check-in'];
const actionLabels={'seek-work':'找工作（仅隔离试点）','start-commute':'开始隔离通勤','advance-commute':'推进通勤（模拟 8 秒）','wait-for-shift':'等待排班（模拟最多 10 分钟）','check-in':'工作点签到（隔离）'};
const retryLabels={'seek-work':'重试同一找工作请求','start-commute':'重试同一开始通勤请求','advance-commute':'重试同一推进通勤请求','wait-for-shift':'重试同一等待排班请求','check-in':'重试同一签到请求'};
const phases={'home-interior':'住宅内','street':'街道步行','work-interior':'工作单位内','arrived':'已到工作点'};
const metric=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const fmt=n=>new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}).format(n);
export function normalizeOccupationPilotScene(scene,id){
 if(!scene||scene.localId!==id||scene.formal!==false||scene.clock!=='private-discrete-test-clock'||
    !Object.hasOwn(phases,scene.phase)||!clean(scene.room,100)||
    !Array.isArray(scene.position)||scene.position.length!==2||!scene.position.every(Number.isFinite)||
    !metric(scene.walkedMetres)||!metric(scene.routeMetres)||scene.walkedMetres>scene.routeMetres+0.01||
    !validCount(scene.waitMs)||!validCount(scene.seq)||!validCount(scene.crossedDoors)||
    !validCount(scene.sceneRevision)||typeof scene.confirmedOnDuty!=='boolean'||
    scene.confirmedOnDuty&&scene.phase!=='arrived'||scene.waitingForShift===true&&(scene.phase!=='arrived'||scene.scheduledNow!==false||scene.confirmedOnDuty)||
    scene.externalTrafficSimulated!==false)return null;
 return {phase:scene.phase,room:clean(scene.room,100),position:[...scene.position],walked:scene.walkedMetres,
  routeMetres:scene.routeMetres,waitMs:scene.waitMs,seq:scene.seq,crossedDoors:scene.crossedDoors,
  revision:scene.sceneRevision,onDuty:scene.confirmedOnDuty,
  waitingForShift:typeof scene.waitingForShift==='boolean'?scene.waitingForShift:null,
  scheduledNow:typeof scene.scheduledNow==='boolean'?scene.scheduledNow:null};
}
export function normalizeOccupationPilot(raw){
 if(!raw||raw.scope!==iso||raw.formal!==false||raw.synthetic!==true||raw.ok!==true||
    !Array.isArray(raw.actors)||raw.actors.length<1||raw.actors.length>4)return null;
 const capabilities=Array.isArray(raw.capabilities)?raw.capabilities:[],seen=new Set(),actors=[];
 for(const a of raw.actors){
  if(!a||a.formal!==false||a.ok!==true||typeof a.localId!=='string'||!localId.test(a.localId)||
     !clean(a.name)||!clean(a.state,80)||seen.has(a.localId))return null;
  seen.add(a.localId);
  const suppliedOffer=a.offer??(a.state==='eligible-offer'&&a.jobLabel?{role:a.jobLabel,wagePerShift:a.wageOffer,currency:a.currency}:null);
  const offer=suppliedOffer&&clean(suppliedOffer.role,80)&&validCount(suppliedOffer.wagePerShift)&&suppliedOffer.currency==='联邦币'
   ?{role:clean(suppliedOffer.role),wagePerShift:suppliedOffer.wagePerShift,currency:suppliedOffer.currency}:null;
  // Only this exact explicitly exported capability can expose a button.
  const localCaps=Array.isArray(a.capabilities)?a.capabilities:null;
  const seek=capabilities.includes('seek-work')&&(!localCaps||localCaps.includes('seek-work'))&&a.state==='eligible-offer'&&offer!==null;
  const scene=normalizeOccupationPilotScene(a.scene,a.localId),actions=seek?['seek-work']:[];
  if(a.state==='employed-in-pilot'&&localCaps){
   const allow=op=>localCaps.includes(op)&&capabilities.includes(op);
   if(a.scene===null&&allow('start-commute'))actions.push('start-commute');
   if(scene&&scene.phase!=='arrived'&&!scene.onDuty&&allow('advance-commute'))actions.push('advance-commute');
   if(scene&&scene.phase==='arrived'&&!scene.onDuty&&scene.waitingForShift===true&&scene.scheduledNow===false&&allow('wait-for-shift'))actions.push('wait-for-shift');
   if(scene&&scene.phase==='arrived'&&!scene.onDuty&&scene.waitingForShift===false&&scene.scheduledNow===true&&allow('check-in'))actions.push('check-in');
  }
  actors.push({id:a.localId,name:clean(a.name),state:clean(a.state,80),seek,actions,scene,sceneReason:clean(a.sceneReason,120),
   occupation:clean(a.occupation,80)??null,jobLabel:a.state!=='eligible-offer'?clean(a.jobLabel,80):null,
   reason:clean(a.reason,160),phase:clean(a.phase??raw.phase,80),offer,
   actualWagesPaid:validCount(a.actualWagesPaid)?a.actualWagesPaid:null});
 }
 const geography=raw.geography&&raw.geography.formalDistrictId===null&&clean(raw.geography.warning,320)?{warning:clean(raw.geography.warning,320),
  modelDistrict:clean(raw.geography.modelCopyDistrictId,120),physicalSite:clean(raw.geography.physicalWorksiteName,100),
  physicalRoom:clean(raw.geography.physicalRoom,100),candidateDistrict:clean(raw.geography.physicalCandidateDistrictId,100),sourceVersion:validCount(raw.geography.sourceWorldVersion)?raw.geography.sourceWorldVersion:null}:null;
 return {actors,seek:actors.some(a=>a.seek),geography};
}
// This enum is deliberately coarse and never contains response data.
export function occupationPilotProjectionIssue(raw){
 if(!raw||typeof raw!=='object')return 'missing-pilot';
 if(raw.ok!==true)return 'runtime-not-ok';
 if(raw.scope!==iso||raw.formal!==false||raw.synthetic!==true)return 'scope-or-mode';
 if(!Array.isArray(raw.actors)||raw.actors.length<1||raw.actors.length>4)return 'actor-list';
 const ids=new Set();
 for(const a of raw.actors){
  if(!a||a.ok!==true||a.formal!==false)return 'actor-mode';
  if(typeof a.localId!=='string'||!localId.test(a.localId))return 'actor-selector-format';
  if(ids.has(a.localId))return 'duplicate-actor';
  if(!clean(a.name)||!clean(a.state,80))return 'actor-display-fields';
  ids.add(a.localId);
 }
 return 'schema-rejected';
}
const explicitPilotDiagnostic=typeof location!=='undefined'&&new URLSearchParams(location.search).getAll('pop-pilot').length===1&&new URLSearchParams(location.search).get('pop-pilot')==='1';
function pilotDiagnostic(stage,code){
 if(explicitPilotDiagnostic)console.warn('[POP pilot]',stage,code);
}
export function createOccupationPilotClient(send=fetch){
 let lastRead=null;
 const common={credentials:'same-origin',cache:'no-store'};
 const headers={'X-Xile-Map-Mode':'national-63'};
 return {
  async read(){
   try{
    const res=await send(occupationPilotEndpoint,{...common,headers});
    lastRead={status:res.status,authorized:res.status===200,issue:null};
    pilotDiagnostic('GET HTTP',res.status);
    if(res.status!==200)return null;
    let data;
    try{data=await res.json()}catch{
     lastRead.issue='json-parse';pilotDiagnostic('GET rejected',lastRead.issue);return null;
    }
    const view=normalizeOccupationPilot(data?.pilot);
    if(!view){lastRead.issue=occupationPilotProjectionIssue(data?.pilot);pilotDiagnostic('GET rejected',lastRead.issue);}
    else pilotDiagnostic('GET schema','accepted');
    return view;
   }catch{lastRead={status:0,authorized:false,issue:'transport'};pilotDiagnostic('GET failed','transport');return null}
  },
  lastRead(){return lastRead?{...lastRead}:null},
  async perform(action,selection,requestId){
   if(!actionKeys.includes(action)||typeof selection!=='string'||!localId.test(selection)||typeof requestId!=='string'||! /^[a-zA-Z0-9_-]{16,96}$/.test(requestId))throw Error('invalid request');
   try{
    const res=await send(occupationPilotEndpoint,{...common,method:'POST',
     headers:{...headers,'Content-Type':'application/json'},
     body:JSON.stringify({action,requestId,selection})});
    // This is transport status only. Never project a job or money from a POST.
    if(res.status===200){
     try{
      const receipt=(await res.json())?.pilot;
      const reason=receipt?.formal===false&&receipt?.ok===false?clean(receipt.reason,80):null;
      if(reason)return {status:200,reason};
     }catch{}
    }
    return {status:res.status};
   }catch{return {status:0}}
  },
  seek(selection,requestId){return this.perform('seek-work',selection,requestId)}
 };
}
function add(doc,parent,tag,text=''){
 const node=doc.createElement(tag);if(text)node.textContent=text;parent.append(node);return node;
}
export function createOccupationPilotPanel({client=createOccupationPilotClient(),admitted=()=>true,uuid=()=>crypto.randomUUID()}={}){
 let current=null,generation=0,readPromise=null,operation=null,busy=false;
 async function fresh(afterWrite=false){
  if(afterWrite&&readPromise)await readPromise;
  readPromise??=client.read().finally(()=>{readPromise=null});
  return readPromise
 }
 function remove(){current?.group?.remove();if(current)current.group=null}
 function render(context,view,notice=''){
  if(context!==current)return;
  if(!context.host.isConnected||!admitted())return remove();
  if(!view){
   remove();
   const d=client.lastRead?.();
   if(explicitPilotDiagnostic&&d?.authorized&&d.issue){
    const note=add(context.host.ownerDocument,context.host,'small','隔离试点已接到响应，但内容尚未通过核验（'+d.issue+'）。');
    note.dataset.occupationPilotDiagnostic='';context.group=note;
   }
   return;
  }
  if(context.group?.dataset?.occupationPilotDiagnostic!==undefined){context.group.remove();context.group=null;}
  const {host}=context,doc=host.ownerDocument;
  let group=context.group;
  if(!group){
   group=add(doc,host,'details');group.dataset.occupationPilot='';
   group.style.cssText='margin:.55rem 0;min-width:0;overflow-wrap:anywhere';
   const summary=add(doc,group,'summary','隔离职业试点');summary.style.minHeight='2.75rem';
   context.group=group;context.body=add(doc,group,'div');
  }
  const {body}=context;body.replaceChildren();
  add(doc,body,'h4','专用账号 · 独立非玩家模拟');
  add(doc,body,'p','该试点只操作隔离 NPC 与模拟经济记录；不会改变真人玩家存档、实际权限或正式资产。');
  if(view.geography){
   const g=view.geography;
   add(doc,body,'small',[g.modelDistrict?'模型账区 '+g.modelDistrict:null,g.sourceVersion!==null?'来源版本 '+g.sourceVersion:null,g.physicalSite?'地图工作地点 '+g.physicalSite:null,g.physicalRoom?'工作点 '+g.physicalRoom:null,g.candidateDistrict?'地图候选辖区 '+g.candidateDistrict:null].filter(Boolean).join(' · '));
   add(doc,body,'small',g.warning);
  }
  const message=add(doc,body,'p',notice);message.setAttribute('role','status');
  const refresh=add(doc,body,'button','刷新服务器状态');refresh.type='button';refresh.disabled=busy;
  refresh.onclick=async()=>{if(!busy)await update(context)};
  if(operation){
   const actor=view.actors.find(a=>a.id===operation.selection);
   if(!actor||!actor.actions.includes(operation.action)||['advance-commute','wait-for-shift'].includes(operation.action)&&actor.scene?.seq!==operation.seq)operation=null;
  }
  for(const a of view.actors){
   const card=add(doc,body,'div');card.dataset.occupationPilotActor=a.id;
   card.style.cssText='margin:.65rem 0;min-width:0;overflow-wrap:anywhere';
   add(doc,card,'strong',a.name);
   add(doc,card,'p','当前职业：'+(a.occupation??a.jobLabel??'服务器未确认'));
   add(doc,card,'p','服务器状态：'+(stateLabel[a.state]??a.state));
   if(a.reason)add(doc,card,'small',a.reason);
   if(a.phase)add(doc,card,'p','服务器阶段：'+a.phase);
   if(a.offer&&a.state==='eligible-offer'){
    add(doc,card,'p','可申请试点岗位：'+a.offer.role);
    add(doc,card,'small','模拟岗位报价 '+a.offer.wagePerShift+' '+a.offer.currency+'/班；不是正式工资或到账证明。');
   }
   if(a.actualWagesPaid!==null)add(doc,card,'p','试点已实际结算：'+a.actualWagesPaid+' 联邦币（隔离记录，不是玩家余额）');
   if(a.sceneReason)add(doc,card,'small','场景状态：'+a.sceneReason);
   if(a.scene){
    const s=a.scene,section=add(doc,card,'div');section.dataset.pilotScene='';
    add(doc,section,'p','隔离通勤阶段：'+phases[s.phase]);
    add(doc,section,'p','实际模拟位置：'+s.room+' · 地图单位 '+s.position.map(fmt).join(', '));
    add(doc,section,'p','已模拟步行 '+fmt(s.walked)+' / '+fmt(s.routeMetres)+' 米');
    add(doc,section,'p','累计信号等待 '+fmt(s.waitMs/1000)+' 秒 · 步次 '+s.seq+' · 通过门 '+s.crossedDoors);
    add(doc,section,'p',s.onDuty?'隔离场景已核验实际到岗':'隔离场景尚未核验到岗');
    if(s.waitingForShift===true)add(doc,section,'p','提前到达，等待排班。等待不计出勤或工资；每次最多推进10分钟专用时钟，不增加步行。');
    else if(s.phase==='arrived'&&s.scheduledNow===true&&!s.onDuty)add(doc,section,'p','班次已开始，仍需在隔离工作点签到。');
    else if(s.phase==='arrived'&&s.scheduledNow===null)add(doc,section,'p','班次状态未核验，不能签到。');
    add(doc,section,'small','移动推进是专用测试时钟的8秒物理步；排班等候由服务器推进，不是官网自然时间。不模拟外部车辆，不是实际授课或工资结算。');
   }
   for(const op of a.actions){
    const retry=operation?.selection===a.id&&operation?.action===op;
    const action=add(doc,card,'button',retry?retryLabels[op]:actionLabels[op]);
    action.type='button';action.disabled=busy||!!operation&&!retry;
    action.onclick=async()=>{
     if(context!==current)return;
     if(busy)return;
     if(!admitted())return remove();
     operation??={selection:a.id,action:op,requestId:uuid(),seq:a.scene?.seq};
     if(operation.selection!==a.id||operation.action!==op)return;
     busy=true;render(context,view,'正在提交试点请求，结果以服务器重新读取为准。');
     try{
      const result=await client.perform(operation.action,operation.selection,operation.requestId);
      const refreshed=await fresh(true);
      if(result.reason||result.status>=400&&result.status<500)operation=null;
      busy=false;
      if(context!==current){if(current)await update(current);return}
      if(!refreshed)return remove();
      const detail=result.status===200?(result.reason?'服务端未接受：'+result.reason+'；以下为重新读取的状态。':'已收到回执；以下为重新读取的服务器状态。'):
       result.status===0||result.status>=500?'提交结果未能核实；如还可申请，可重试同一请求。':'该请求未获接受；以下为服务器状态。';
      render(context,refreshed,detail);
     }catch{busy=false;if(context===current)await update(context)}
    };
   }
  }
 }
 async function update(context){
  if(!admitted())return remove();
  const v=await fresh();
  if(context===current&&context.host.isConnected&&admitted())render(context,v);
 }
 return {
  async mount(host){
   if(!admitted())return;
   const context={host,group:null,body:null,epoch:++generation};
   current=context;
   try{await update(context)}catch{pilotDiagnostic('mount failed','render-or-read');if(context===current)remove()}
  },
  clear(){
   generation++;remove();current=null;operation=null;
  }
 }
}
