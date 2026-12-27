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
const academicKeys=['prepare-class','advance-teacher','start-student','advance-student','perform-lesson'];
const payrollKeys=['hold-shift','advance-work','settle-wage'];
const actionKeys=['seek-work','start-commute','advance-commute','wait-for-shift','check-in',...academicKeys,...payrollKeys];
export const pilotStageLimits=Object.freeze({'advance-work':18,'advance-student':48,'advance-teacher':8});
const actionLabels={'seek-work':'找工作（仅隔离试点）','start-commute':'开始隔离通勤','advance-commute':'推进通勤（模拟 8 秒）','wait-for-shift':'等待排班（模拟最多 10 分钟）','check-in':'工作点签到（隔离）','hold-shift':'保留隔离班次工资','advance-work':'推进真实隔离工作（单步）','settle-wage':'结算隔离工资（单次确认）','prepare-class':'准备课堂','advance-teacher':'推进教师实际通勤','start-student':'开始隔离学生通勤','advance-student':'推进学生实际通勤','perform-lesson':'记录真实隔离授课'};
const retryLabels={'seek-work':'重试同一找工作请求','start-commute':'重试同一开始通勤请求','advance-commute':'重试同一推进通勤请求','wait-for-shift':'重试同一等待排班请求','check-in':'重试同一签到请求','hold-shift':'重试同一班次保留请求','advance-work':'重试同一工作步骤','settle-wage':'重试同一工资结算请求','prepare-class':'重试同一课堂准备请求','advance-teacher':'重试同一教师步次','start-student':'重试同一学生通勤请求','advance-student':'重试同一学生步次','perform-lesson':'重试同一授课请求'};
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

function academicPerson(raw){
 if(!raw||typeof raw.localId!=='string'||!localId.test(raw.localId)||!clean(raw.phase,80)||!clean(raw.room,100)||
    ![raw.x,raw.y].every(Number.isFinite)||!metric(raw.walkedMetres)||!Array.isArray(raw.visitedRooms)||
    raw.visitedRooms.length>4||raw.visitedRooms.some(room=>!clean(room,100)))return null;
 return {id:raw.localId,phase:clean(raw.phase,80),room:clean(raw.room,100),position:[raw.x,raw.y],walked:raw.walkedMetres,visited:raw.visitedRooms.map(room=>clean(room,100))};
}
export function normalizePilotAcademic(raw,id){
 if(!raw||raw.ok!==true||raw.formal!==false||raw.clock!=='private-discrete-test-clock'||
    ![raw.worldMs,raw.motionMs,raw.sceneRevision].every(validCount)||
    typeof raw.payable!=='boolean'||typeof raw.completedShift!=='boolean'||!raw.capabilities||typeof raw.capabilities!=='object')return null;
 const teacher=academicPerson(raw.teacher),student=raw.student===null?null:academicPerson(raw.student);
 if(!teacher||teacher.id!==id||raw.student!==null&&(!student||student.id===id))return null;
 let lesson=null;
 if(raw.lesson!==null){
  const l=raw.lesson;
  if(!l||!student||l.service!=='授课'||l.teacherRole!=='instructor'||l.studentRole!=='attendee'||
     !validCount(l.startedAt)||!validCount(l.endsAt)||l.endsAt<=l.startedAt||l.startedAt>raw.worldMs||
     !['active','elapsed-unclosed','completed'].includes(l.phase)||typeof l.completed!=='boolean'||typeof l.payable!=='boolean'||
     l.phase==='active'&&raw.worldMs>=l.endsAt||l.phase==='elapsed-unclosed'&&raw.worldMs<l.endsAt)return null;
  lesson={phase:l.phase,start:l.startedAt,end:l.endsAt,completed:l.completed,payable:l.payable};
 }
 const capabilities=academicKeys.filter(action=>raw.capabilities[action]===true);
 if(raw.historicalOnly===true&&raw.currentDuty!==false)return null;
 return {teacher,student,lesson,worldMs:raw.worldMs,motionMs:raw.motionMs,revision:raw.sceneRevision,payable:raw.payable,completedShift:raw.completedShift,
  historicalOnly:raw.historicalOnly===true,currentDuty:typeof raw.currentDuty==='boolean'?raw.currentDuty:null,capabilities:raw.historicalOnly===true?[]:capabilities};
}
const academicPhases={...phases,'desk-prep':'正在备课','teaching-transit':'前往教室','classroom-ready':'教师已在课堂位置','teaching':'正在授课'};
const payrollStages={'verified-exact-checkin':'已核验签到，待保留班次','funded-test-shift':'隔离班次已保留','funded-not-at-confirmed-worksite':'班次已保留，当前位置待核验',
 'eligible-for-isolated-wage':'已具备隔离工资结算证据','required-evidence-incomplete':'所需班次证据未齐',
 'test-wage-paid':'隔离工资已结算','no-held-test-shift':'尚无保留班次','test-shift-covered':'试点工时已覆盖','working-test-step':'试点工作中'};
export function normalizePilotPayroll(raw){
 if(!raw||raw.ok!==true||raw.formal!==false||!clean(raw.stage,100)||!Array.isArray(raw.capabilities))return null;
 const number=k=>validCount(raw[k])?raw[k]:null;
 return {stage:clean(raw.stage,100),remainingMs:number('remainingMs'),workedMs:number('workedMs'),verifiedIntervals:number('verifiedIntervals'),paid:number('paid'),
  reason:clean(raw.reason,160),capabilities:payrollKeys.filter(action=>raw.capabilities.includes(action))};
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
  const academic=normalizePilotAcademic(a.academic,a.localId),payroll=normalizePilotPayroll(a.payroll);
  const permitted=op=>!!localCaps&&localCaps.includes(op)&&capabilities.includes(op);
  if(academic&&!academic.historicalOnly&&a.state==='employed-in-pilot'&&!academic.lesson)for(const op of academic.capabilities){
   if(!permitted(op))continue;
   const teacher=academic.teacher,student=academic.student;
   if(op==='prepare-class'&&teacher.phase!=='arrived')continue;
   if(op==='advance-teacher'&&!['desk-prep','teaching-transit'].includes(teacher.phase))continue;
   if(op==='start-student'&&student!==null)continue;
   if(op==='advance-student'&&(!student||!['home-interior','street','work-interior'].includes(student.phase)))continue;
   if(op==='perform-lesson'&&(teacher.phase!=='classroom-ready'||student?.phase!=='arrived'))continue;
   actions.push(op);
  }
  if(payroll&&a.state==='employed-in-pilot')for(const op of payroll.capabilities){
   if(!permitted(op))continue;
   if(op==='hold-shift'&&payroll.stage!=='verified-exact-checkin')continue;
   if(op==='settle-wage'&&(payroll.stage!=='eligible-for-isolated-wage'||payroll.paid>0))continue;
   if(op==='advance-work'&&(!['funded-test-shift','working-test-step'].includes(payroll.stage)||payroll.remainingMs===null||payroll.remainingMs<=0))continue;
   actions.push(op);
  }
  actors.push({id:a.localId,name:clean(a.name),state:clean(a.state,80),seek,actions,scene,academic,academicUnavailable:a.academic!=null&&!academic,payroll,sceneReason:clean(a.sceneReason,120),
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
      const reason=receipt?.formal===false&&receipt?.ok===false?(clean(receipt.reason??receipt.code,80)??'server-rejected'):null;
      if(reason)return {status:200,reason};
      if(receipt?.formal===false&&receipt?.ok===true)return {status:200,accepted:true};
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
function progressToken(a,op){
 if(!a)return null;
 if(op==='advance-commute'||op==='wait-for-shift')return a.scene?.seq??null;
 if(op==='advance-work')return a.payroll?JSON.stringify([a.payroll.remainingMs,a.payroll.workedMs,a.payroll.verifiedIntervals,a.payroll.stage]):null;
 if(op==='advance-teacher'||op==='advance-student')return a.academic?JSON.stringify([a.academic.worldMs,a.academic.motionMs,a.academic.revision,a.academic.teacher.phase,a.academic.student?.phase]):null;
 return null;
}
function actualBatchProgress(before,after,op){
 if(!before||!after)return false;
 if(op==='advance-work'){
  const a=before.payroll,b=after.payroll;
  return !!a&&!!b&&((a.remainingMs!==null&&b.remainingMs!==null&&b.remainingMs<a.remainingMs)||
   (a.workedMs!==null&&b.workedMs!==null&&b.workedMs>a.workedMs)||
   (a.verifiedIntervals!==null&&b.verifiedIntervals!==null&&b.verifiedIntervals>a.verifiedIntervals)||
   (a.remainingMs!==null&&a.remainingMs>0&&b.stage==='eligible-for-isolated-wage'&&b.workedMs!==null&&b.verifiedIntervals!==null));
 }
 if(op==='advance-teacher'||op==='advance-student'){
  const a=before.academic,b=after.academic;
  return !!a&&!!b&&b.revision>a.revision&&b.motionMs>a.motionMs;
 }
 return false;
}
function progressConfirmed(before,after,op){
 if(!after||!after.actions.includes(op))return true;
 const stamp=progressToken(after,op);
 return before!==null&&stamp!==null&&before!==stamp;
}
// Every iteration rechecks the last authorized view. No scheduled/timer
// execution, no advance by elapsed wall time, and no automatic wage settlement.
export async function runOccupationPilotStage({selection,action,read,perform,uuid,canContinue=()=>true,onUpdate=()=>{},pause=()=>new Promise(r=>setTimeout(r,30))}){
 const limit=Object.hasOwn(pilotStageLimits,action)?pilotStageLimits[action]:0;
 if(!limit)throw Error('unsupported continuous pilot action');
 let view=await read(),completed=0,pending=null,reason='stage-unavailable';
 while(view&&completed<limit&&canContinue()){
  const actor=view.actors.find(a=>a.id===selection);
  if(!actor?.actions.includes(action)){reason='stage-ended';break}
  const stamp=progressToken(actor,action);
  if(stamp===null){reason='unverified-progress';break}
  const beforeCaps=actor.actions.slice();
  pending={selection,action,requestId:uuid(),stamp};
  // Never launch a POST after a stop or a detached/unauthorized modal.
  if(!canContinue()){pending=null;reason='stopped';break}
  onUpdate({view,completed,pending,reason:'working',limit});
  if(!canContinue()){pending=null;reason='stopped';break}
  let result;
  try{result=await perform(action,selection,pending.requestId)}catch{result={status:0}}
  // Always attempt a fresh GET after each issued request, including failures.
  try{view=await read(true)}catch{view=null}
  const next=view?.actors.find(a=>a.id===selection);
  const definitive=result.reason||result.status>=400&&result.status<500;
  const confirmed=!!view&&actualBatchProgress(actor,next,action);
  const capClosed=!!view&&!!next&&!next.actions.includes(action);
  if(confirmed||definitive||capClosed&&result.accepted===true)pending=null;
  if(result.status===200&&result.accepted===true&&!result.reason&&confirmed){
   completed++;reason=next?.actions.includes(action)?'step-confirmed':'stage-ended';
  }else{
   reason=definitive?'rejected':confirmed?'recheck-confirmed-stop':capClosed&&result.accepted===true?'stage-ended':'unconfirmed';
   onUpdate({view,completed,pending,reason,limit});
   break;
  }
  onUpdate({view,completed,pending,reason,limit});
  if(reason==='stage-ended'||!canContinue()){if(!canContinue())reason='stopped';break}
  // A newly exposed independent action is a phase boundary, even if the
  // prior advance capability remains. The person must choose the next phase.
  if(next.actions.some(op=>op!==action&&!beforeCaps.includes(op))){reason='next-phase';break}
  if(completed<limit)await pause();
 }
 if(completed===limit)reason='limit';
 else if(!canContinue()&&reason!=='unconfirmed')reason='stopped';
 return {view,completed,pending,reason,limit};
}
const batchNotice=(r)=>'本次连续推进已核验 '+r.completed+'/'+r.limit+' 步。'+({
 'working':'正在提交下一步。','step-confirmed':'步骤已由服务器确认。','stage-ended':'本阶段结束，请选择下一项。',
 'next-phase':'服务器已开放下一阶段，已暂停。','limit':'达到本次上限，须再次明确操作。',
 'stopped':'已停止；已经提交的请求仍会核验。','rejected':'服务器拒绝，已停止。',
 'unconfirmed':'结果不明，已停止；可重试同一请求。','unverified-progress':'缺少可核验的进度字段，已停止。',
 'recheck-confirmed-stop':'回读已变化但提交回执异常，已停止。','stage-unavailable':'当前无可核验的阶段。'
}[r.reason]??'已停止。');
export function createOccupationPilotPanel({client=createOccupationPilotClient(),admitted=()=>true,uuid=()=>crypto.randomUUID()}={}){
 let current=null,generation=0,readPromise=null,operation=null,busy=false,batch=null;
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
   context.group=group;
   context.controls=add(doc,group,'div');context.controls.dataset.pilotBatchControls='';
   context.controls.style.cssText='position:sticky;top:0;z-index:2;background:#f5efdd;min-width:0';
   context.stopButton=null;context.body=add(doc,group,'div');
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
  if(batch){
   // A stable control outside the frequently redrawn result body: a real
   // user must be able to click Stop even during rapid step confirmations.
   if(!context.stopButton){
    const stop=add(doc,context.controls,'button','停止连续推进（已提交请求仍核验）');stop.type='button';context.stopButton=stop;
    stop.onclick=()=>{if(batch){batch.stopped=true;stop.disabled=true;stop.textContent='正在停止…'}};
   }
   const text=batch.stopped?'正在停止…':'停止连续推进（已提交请求仍核验）';
   if(context.stopButton.textContent!==text)context.stopButton.textContent=text;
   context.stopButton.disabled=batch.stopped;
  }else if(context.stopButton){context.stopButton.remove();context.stopButton=null;}
  const refresh=add(doc,body,'button','刷新服务器状态');refresh.type='button';refresh.disabled=busy;
  refresh.onclick=async()=>{if(!busy)await update(context)};
  if(operation){
   const actor=view.actors.find(a=>a.id===operation.selection);
   if(progressConfirmed(operation.stamp,actor,operation.action))operation=null;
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
   if(!a.payroll&&a.actualWagesPaid!==null)add(doc,card,'p','试点已实际结算：'+a.actualWagesPaid+' 联邦币（隔离记录，不是玩家余额）');
   if(a.sceneReason)add(doc,card,'small','场景状态：'+a.sceneReason);
   if(a.scene){
    const s=a.scene,section=add(doc,card,'div');section.dataset.pilotScene='';
    add(doc,section,'p','隔离通勤阶段：'+phases[s.phase]);
    add(doc,section,'p',(a.academic||a.academicUnavailable?'通勤记录位置（当前课堂位置见下，如已核验）：':'实际模拟位置：')+s.room+' · 地图单位 '+s.position.map(fmt).join(', '));
    add(doc,section,'p','已模拟步行 '+fmt(s.walked)+' / '+fmt(s.routeMetres)+' 米');
    add(doc,section,'p','累计信号等待 '+fmt(s.waitMs/1000)+' 秒 · 步次 '+s.seq+' · 通过门 '+s.crossedDoors);
    add(doc,section,'p',a.academic?.historicalOnly?'历史通勤签到记录；班次已结束，不代表当前在岗':s.onDuty?(a.academic?'隔离通勤签到记录已核验':'隔离场景已核验实际到岗'):'隔离场景尚未核验到岗');
    if(s.waitingForShift===true)add(doc,section,'p','提前到达，等待排班。等待不计出勤或工资；每次最多推进10分钟专用时钟，不增加步行。');
    else if(s.phase==='arrived'&&s.scheduledNow===true&&!s.onDuty)add(doc,section,'p','班次已开始，仍需在隔离工作点签到。');
    else if(s.phase==='arrived'&&s.scheduledNow===null)add(doc,section,'p','班次状态未核验，不能签到。');
    add(doc,section,'small','移动推进是专用测试时钟的8秒物理步；排班等候由服务器推进，不是官网自然时间。不模拟外部车辆，不是实际授课或工资结算。');
   }
   if(a.academicUnavailable)add(doc,card,'small','课堂记录当前未能核验；独立工资状态仍以服务器回读为准。');
   if(a.academic){
    const ac=a.academic,area=add(doc,card,'div');area.dataset.pilotAcademic='';
    add(doc,area,'h4','隔离真实课堂活动');
    if(ac.historicalOnly)add(doc,area,'p','历史课堂记录；班次已结束，不代表当前在岗。');
    for(const [label,who] of [['教师',ac.teacher],['学生',ac.student]]){
     if(!who){add(doc,area,'p',label+'场景尚未返回。');continue}
     const row=add(doc,area,'p',label+'：'+(academicPhases[who.phase]??who.phase)+' · '+who.room+' · 地图单位 '+who.position.map(fmt).join(', ')+' · 已走 '+fmt(who.walked)+' 米');
     row.dataset.pilotAcademicPerson=label;
    }
    if(ac.lesson){
     const l=ac.lesson,section=add(doc,area,'div');section.dataset.pilotLesson='';
     add(doc,section,'p','已记录实际隔离授课事件（教师与学生已核验在席）。');
     add(doc,section,'p','课程时钟长度 '+fmt((l.end-l.start)/60000)+' 分钟 · 已经过 '+fmt(Math.max(0,ac.worldMs-l.start)/60000)+' 分钟。');
     add(doc,section,'p',l.completed?'服务器确认课程完整结束':l.phase==='active'?'课程仍在进行，不能称已完整结束':'课程时钟已到结束点，尚未确认完整闭环');
     add(doc,section,'small','授课不等于工资到账。班次结束可早于课程结束。');
    }else add(doc,area,'p','尚无已核验的授课事件。');
    add(doc,area,'small','以上为隔离场景和专用测试时钟，非官网自然耗时或正式教学。');
   }
   if(a.payroll){
    const w=a.payroll,area=add(doc,card,'div');area.dataset.pilotPayroll='';
    add(doc,area,'h4','隔离工时与工资');
    add(doc,area,'p','班次状态：'+(payrollStages[w.stage]??w.stage));
    if(w.reason)add(doc,area,'small',w.reason);
    if(w.workedMs!==null)add(doc,area,'p','已核验工时 '+fmt(w.workedMs/60000)+' 分钟');
    if(w.remainingMs!==null)add(doc,area,'p','班次剩余 '+fmt(w.remainingMs/60000)+' 分钟');
    if(w.verifiedIntervals!==null)add(doc,area,'p','已核验独立工作区间 '+w.verifiedIntervals+' 段');
    if(w.paid!==null)add(doc,area,'p','隔离账本已实际结算 '+fmt(w.paid)+' 联邦币（非玩家余额）');
    else add(doc,area,'p','工资到账尚未核验。');
    add(doc,area,'small','只核对服务器实际班次，保留班次或推进测试时钟并不等于结算工资。');
   }
   for(const op of a.actions){
    const retry=operation?.selection===a.id&&operation?.action===op;
    const action=add(doc,card,'button',retry?retryLabels[op]:actionLabels[op]);
    action.type='button';action.disabled=busy||!!operation&&!retry;
    action.onclick=async()=>{
     if(context!==current)return;
     if(busy)return;
     if(!admitted())return remove();
     operation??={selection:a.id,action:op,requestId:uuid(),stamp:progressToken(a,op)};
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
    if(pilotStageLimits[op]){
     const go=add(doc,card,'button','连续推进本阶段：'+actionLabels[op]+'（最多 '+pilotStageLimits[op]+' 次）');
     go.type='button';go.disabled=busy||!!operation;
     go.onclick=async()=>{
      if(context!==current||busy||operation||!admitted())return;
      const run={stopped:false};batch=run;busy=true;
      render(context,view,'正在核验连续推进的当前权限。');
      try{
       const result=await runOccupationPilotStage({selection:a.id,action:op,read:()=>fresh(true),perform:(verb,id,req)=>client.perform(verb,id,req),uuid,
        canContinue:()=>!run.stopped&&context===current&&context.host.isConnected&&admitted(),
        onUpdate:r=>{operation=r.pending;if(context===current&&r.view)render(context,r.view,batchNotice(r))}});
       operation=result.pending;busy=false;batch=null;
       if(context===current){if(result.view)render(context,result.view,batchNotice(result));else remove()}
       else if(current)await update(current);
      }catch{busy=false;batch=null;if(context===current)await update(context)}
     };
    }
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
   generation++;if(batch)batch.stopped=true;remove();current=null;if(!busy)operation=null;
  }
 }
}
