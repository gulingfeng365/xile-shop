// Standalone explicitly requested isolated cleaning work-order panel.
// No automatic registration, default production endpoint, or formal data writes.
const scope='isolated-nonplayer-v1',clock='private-discrete-test-clock';
const local=/^local-\d{1,5}--?\d{1,5}-\d{1,3}$/;
const identity=x=>typeof x==='string'&&local.test(x);
const whole=x=>Number.isSafeInteger(x)&&x>=0;
const validText=x=>typeof x==='string'&&x.length>0&&x.length<=100;
const pair=x=>Array.isArray(x)&&x.length===2&&x.every(Number.isFinite);
const equalPoint=(a,b)=>pair(a)&&pair(b)&&a[0]===b[0]&&a[1]===b[1];
const phases={arrived:'已到隔离工作点','cleaning-transit':'前往待清洁区域','cleaning-ready':'已到待清洁区域','patch-clean':'清扫完成，废弃物待交接','disposal-transit':'带废弃物前往交接点','disposal-ready':'已到废弃物交接点','cleaning-complete':'工单交接完成'};
const labels={'cleaning-start':'开始本次隔离清洁工单','cleaning-walk':'实际步行到清洁处（8秒）','cleaning-clean':'清扫一次（消耗1次抹布，8秒）','cleaning-return':'开始携带废弃物返回交接点','cleaning-return-walk':'实际步行到交接点（8秒）','cleaning-dispose':'确认交接（消耗1个袋）'};
export const cleaningActions=Object.freeze(Object.keys(labels));
export const cleaningWalkLimit=24;
const walkOps=['cleaning-walk','cleaning-return-walk'];
function receipt(v){return v&&v.label==='清洁及废弃物交接'&&v.completedShift===false&&v.payable===false?{label:v.label}:null}
export function normalizeCleaningOwner(raw,selection,requireReceipt=true){
 if(!raw||raw.ok!==true||raw.formal!==false||raw.clock!==clock)return null;
 const {worker:w,job:j}=raw;
 if(!w||!identity(w.localId)||w.localId!==selection||w.role!=='保洁员'||w.actualWorkplace!==true||!validText(w.room)||
    !Object.hasOwn(phases,w.phase)||![w.x,w.y].every(Number.isFinite)||
    !j||!validText(j.workOrder)||j.room!==w.room||![j.dirt,j.clothCharges,j.bags,j.wasteHeld,j.wasteCollected].every(whole)||
    typeof j.completed!=='boolean'||!pair(j.patch)||!pair(j.collectionPoint)||equalPoint(j.patch,j.collectionPoint)||
    j.collectionPointKind!=='approved-synthetic-point-near-mapped-counter'||j.ledger!=='isolated-cleaning-only')return null;
 const position=[w.x,w.y],service=receipt(raw.service);
 if(raw.service!==null&&!service)return null;
 if(j.completed!==(w.phase==='cleaning-complete')||service&&!j.completed||
    ['cleaning-ready','patch-clean'].includes(w.phase)&&!equalPoint(position,j.patch)||
    ['disposal-ready','cleaning-complete'].includes(w.phase)&&!equalPoint(position,j.collectionPoint)||
    ['patch-clean','disposal-transit','disposal-ready','cleaning-complete'].includes(w.phase)&&j.dirt!==0||
    j.completed&&(j.wasteHeld!==0||j.wasteCollected<=0||requireReceipt&&!service)||
    !j.completed&&j.wasteCollected!==0)return null;
 return {worker:{id:w.localId,phase:w.phase,room:w.room,position},job:{id:j.workOrder,room:j.room,dirt:j.dirt,cloth:j.clothCharges,
  bags:j.bags,held:j.wasteHeld,collected:j.wasteCollected,completed:j.completed,patch:[...j.patch],collection:[...j.collectionPoint]},service};
}
export function normalizeCleaningPilot(v){
 if(!v||v.ok!==true||v.scope!==scope||v.formal!==false||v.kind!=='cleaning'||!identity(v.workerSelection)||
   !Array.isArray(v.capabilities)||new Set(v.capabilities).size!==v.capabilities.length||v.capabilities.length>18||v.capabilities.some(x=>typeof x!=='string'))return null;
 const state=normalizeCleaningOwner(v.cleaning,v.workerSelection);
 if(!state)return null;
 const {worker:w,job:j}=state;
 const phaseAction={arrived:'cleaning-start','cleaning-transit':'cleaning-walk','cleaning-ready':'cleaning-clean','patch-clean':'cleaning-return','disposal-transit':'cleaning-return-walk','disposal-ready':'cleaning-dispose'};
 const actions=v.capabilities.filter(op=>cleaningActions.includes(op)&&phaseAction[w.phase]===op&&!j.completed&&
   (op!=='cleaning-clean'||j.dirt>0&&j.cloth>0)&&(op!=='cleaning-return'||j.held>0)&&(op!=='cleaning-dispose'||j.held>0&&j.bags>0));
 return {...state,actions};
}
export function createCleaningPilotClient({endpoint,send=fetch}={}){
 if(typeof endpoint!=='string'||!/^\/api\/world\/world63\/[a-z0-9-]{1,60}$/.test(endpoint))throw Error('explicit same-origin API path required');
 const headers={Accept:'application/json','X-Xile-Map-Mode':'national-63'},common={headers,credentials:'same-origin',cache:'no-store',redirect:'error'};
 let status=0;return Object.freeze({
 async read(){try{const r=await send(endpoint,common);status=r.status;if(status!==200)return null;return normalizeCleaningPilot(await r.json())}catch{status=0;return null}},
 lastReadStatus(){return status},
 async perform(action,selection,requestId){
  if(!cleaningActions.includes(action)||!identity(selection)||typeof requestId!=='string'||! /^[a-zA-Z0-9_-]{16,96}$/.test(requestId))throw Error('invalid cleaning request');
  try{const r=await send(endpoint,{...common,method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({action,selection,requestId})});
   if(r.status!==200)return {status:r.status};
   const b=await r.json(),s=normalizeCleaningOwner(b?.cleaning,selection,false);
   if(b?.ok===true&&b.scope===scope&&s)return {status:200,accepted:true,receipt:s};
   if(b?.scope===scope&&b?.cleaning?.ok===false&&b.cleaning.formal===false)return {status:200,rejected:true};
   return {status:200};
  }catch{return {status:0}}
 }});
}
function sameSubject(a,b){return !!a&&!!b&&a.worker.id===b.worker.id&&a.job.id===b.job.id&&a.job.room===b.job.room&&equalPoint(a.job.patch,b.job.patch)&&equalPoint(a.job.collection,b.job.collection)}
const stockKeys=['dirt','cloth','bags','held','collected','completed'];
const sameStock=(a,b)=>stockKeys.every(k=>a[k]===b[k]);
const sameState=(a,b)=>sameSubject(a,b)&&a.worker.phase===b.worker.phase&&a.worker.room===b.worker.room&&equalPoint(a.worker.position,b.worker.position)&&sameStock(a.job,b.job);
export function confirmCleaningStep(before,after,action,receipt){
 if(!sameSubject(before,after)||!sameState(after,receipt))return false;
 const a=before.worker,b=after.worker,j=before.job,k=after.job;
 if(action==='cleaning-start')return a.phase==='arrived'&&b.phase==='cleaning-transit'&&sameStock(j,k);
 if(action==='cleaning-return')return a.phase==='patch-clean'&&b.phase==='disposal-transit'&&sameStock(j,k);
 if(action==='cleaning-walk'||action==='cleaning-return-walk'){
  const starts=action==='cleaning-walk'?'cleaning-transit':'disposal-transit',end=action==='cleaning-walk'?'cleaning-ready':'disposal-ready';
  return a.phase===starts&&[starts,end].includes(b.phase)&&sameStock(j,k)&&(b.phase!==a.phase||!equalPoint(a.position,b.position))
 }
 if(action==='cleaning-clean'){
  const removed=j.dirt-k.dirt;
  return a.phase==='cleaning-ready'&&['cleaning-ready','patch-clean'].includes(b.phase)&&equalPoint(a.position,b.position)&&
   removed>0&&removed<=25&&j.cloth-k.cloth===1&&k.held-j.held===removed&&j.bags===k.bags&&j.collected===k.collected&&!k.completed;
 }
 if(action==='cleaning-dispose')return a.phase==='disposal-ready'&&b.phase==='cleaning-complete'&&after.service?.label==='清洁及废弃物交接'&&
  equalPoint(a.position,b.position)&&j.dirt===0&&k.dirt===0&&j.cloth===k.cloth&&j.bags-k.bags===1&&k.held===0&&k.collected-j.collected===j.held&&k.completed;
 return false;
}
export async function runCleaningWalk({client,selection,action,uuid,canContinue=()=>true,update=()=>{},pause=()=>new Promise(r=>setTimeout(r,30))}){
 if(!walkOps.includes(action))throw Error('only actual walking may batch');
 let view=await client.read(),done=0,pending=null,reason='unavailable';
 while(view&&view.worker.id===selection&&done<cleaningWalkLimit&&canContinue()){
  if(!view.actions.includes(action)){reason='stage-ended';break}
  const before=view;pending={action,selection,requestId:uuid(),before};update({view,done,pending,reason:'working'});
  if(!canContinue()){pending=null;reason='stopped';break}
  let result;try{result=await client.perform(action,selection,pending.requestId)}catch{result={status:0}}
  try{view=await client.read()}catch{view=null}
  const confirmed=result.accepted===true&&confirmCleaningStep(before,view,action,result.receipt),denied=result.rejected||result.status>=400&&result.status<500;
  if(confirmed){pending=null;done++;reason='step-confirmed'}
  else{if(denied||result.accepted&&sameState(view,result.receipt))pending=null;reason=denied?'rejected':'unconfirmed';update({view,done,pending,reason});break}
  update({view,done,pending,reason});
  if(!view.actions.includes(action)){reason='stage-ended';break}
  if(!canContinue()){reason='stopped';break}
  if(done<cleaningWalkLimit)await pause();
 }
 if(done===cleaningWalkLimit)reason='limit';else if(!canContinue()&&reason!=='unconfirmed')reason='stopped';
 return {view,done,pending,reason};
}
const fmt=n=>new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}).format(n);
const pos=p=>p.map(fmt).join(', ');
const message=r=>'本段步行已核验 '+r.done+'/'+cleaningWalkLimit+' 步。'+({'working':'正在提交真实步次。','step-confirmed':'已回读位置。','stopped':'停止后不再提交步次。','stage-ended':'本段已完成；下一动作须单独确认。','limit':'本次达到上限。','rejected':'服务器拒绝。','unconfirmed':'未核验真实进度，已停止。','unavailable':'未获授权或无有效数据。'}[r.reason]??'');
function add(doc,p,tag,text){const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;p.append(e);return e}
export function createCleaningPilotPanel({client,admitted=()=>false,uuid=()=>crypto.randomUUID()}={}){
 if(!client?.read||!client?.perform)throw Error('isolated cleaning client required');
 let ctx=null,busy=false,batch=null,pending=null;
 const alive=c=>ctx===c&&c.host.isConnected&&admitted()===true;
 function remove(c){c.group?.remove();c.group=null}
 function render(c,v,notice=''){
  if(!alive(c)){remove(c);return}
  const doc=c.host.ownerDocument;
  if(!v){
   const status=client.lastReadStatus?.();
   if(c.group&&(status===0||status>=500)){c.body.replaceChildren();c.controls.replaceChildren();c.stop=null;add(doc,c.body,'p','隔离服务器暂不可读；已隐藏未核验记录。');
    const refresh=add(doc,c.body,'button','重新读取隔离服务器状态');refresh.disabled=busy;refresh.onclick=async()=>{if(!busy)render(c,await client.read())}}
   else remove(c);
   return
  }
  if(!c.group){
   c.group=add(doc,c.host,'details');c.group.dataset.occupationCleaningPilot='';c.group.style.cssText='min-width:0;max-width:100%;overflow-wrap:anywhere;margin:.6rem 0';
   add(doc,c.group,'summary','隔离保洁工单试点').style.minHeight='2.75rem';
   c.controls=add(doc,c.group,'div');c.controls.style.cssText='position:sticky;top:0;z-index:2;background:#f5efdd';c.body=add(doc,c.group,'div');c.stop=null;
  }
  if(batch){
   if(!c.stop){c.stop=add(doc,c.controls,'button','停止连续步行（已提交步次仍核验）');c.stop.type='button';c.stop.onclick=()=>{batch.stop=true;c.stop.disabled=true;c.stop.textContent='正在停止…'}}
   c.stop.disabled=batch.stop;
  }else if(c.stop){c.stop.remove();c.stop=null}
  const b=c.body;b.replaceChildren();const {worker:w,job:j}=v;
  add(doc,b,'h4','专用测试账号 · 非玩家隔离保洁');
  add(doc,b,'p','以真实游戏地图楼面、角色及到岗机制为基础；工单污渍、抹布、袋及交接点均为新独立试点记录，不是正式地图垃圾桶、污染或玩家物品。');
  add(doc,b,'p',notice).setAttribute('role','status');add(doc,b,'p','已核验隔离岗位与班次；工单完成不代表整个班次完成，也不结算工资。');
  add(doc,b,'p','当前阶段：'+phases[w.phase]);add(doc,b,'p','实际模拟位置：'+w.room+' · 地图单位 '+pos(w.position));
  add(doc,b,'p','清洁处 '+pos(j.patch)+' · 已批准的试点废弃物交接点 '+pos(j.collection));
  add(doc,b,'small','两段实际路径逐步推进，使用专用测试时钟（每步8秒），非自然耗时；服务端未提供距离，不推算。');
  const job=add(doc,b,'div');job.dataset.cleaningJob='';
  add(doc,job,'p','工单剩余污渍 '+fmt(j.dirt)+' 单位；剩余抹布 '+fmt(j.cloth)+' 次；袋 '+fmt(j.bags)+' 个');
  add(doc,job,'p','持有废弃物 '+fmt(j.held)+' 单位；已交接 '+fmt(j.collected)+' 单位');
  if(j.completed&&v.service)add(doc,job,'p','已核验持久化交接回执：清洁及废弃物交接，工单完成；不代表整班完成或工资到账。');
  const button=(label,fn)=>{const e=add(doc,b,'button',label);e.type='button';e.style.cssText='min-height:40px;max-width:100%;white-space:normal';e.disabled=busy;e.onclick=fn;return e};
  button('刷新隔离服务器状态',async()=>{if(!busy)render(c,await client.read())});
  if(pending){button('重试同一请求（不会另发消耗）',()=>single(c,pending));return}
  for(const action of v.actions){
   button(labels[action],()=>single(c,{action,selection:w.id,requestId:uuid(),before:v}));
   if(walkOps.includes(action))button('连续推进本段（最多24次真实步行）',async()=>{
    if(!alive(c)||busy)return;busy=true;batch={stop:false};render(c,v);
    const r=await runCleaningWalk({client,action,selection:w.id,uuid,canContinue:()=>alive(c)&&!!batch&&!batch.stop,update:s=>{pending=s.pending;render(c,s.view,message(s))}});
    batch=null;busy=false;pending=r.pending;render(c,r.view,message(r))
   });
  }
 }
 async function single(c,op){
  if(!alive(c)||busy)return;busy=true;const old=pending,v=await client.read();
  if(!alive(c)){busy=false;return}
  if(!v||v.worker.id!==op.selection||!old&&!v.actions.includes(op.action)){busy=false;render(c,v,'未获服务器动作资格。');return}
  pending={...op,before:old?.before??v};render(c,v,'正在核验真实请求。');
  let result,a;try{result=await client.perform(op.action,op.selection,op.requestId)}catch{result={status:0}}
  try{a=await client.read()}catch{a=null}
  const confirmed=result.accepted===true&&confirmCleaningStep(pending.before,a,op.action,result.receipt),denied=result.rejected||result.status>=400&&result.status<500;
  if(confirmed||denied||result.accepted&&sameState(a,result.receipt))pending=null;
  busy=false;render(c,a,confirmed?'服务端回读已确认实际工单状态。':denied?'服务器拒绝。':pending?'结果不明；只能重试同一请求。':'提交已确认，但未核验实际变化。');
 }
 return Object.freeze({
 async mount(host){if(!host?.isConnected||admitted()!==true)return false;if(ctx)throw Error('already mounted');const c={host,group:null};ctx=c;const v=await client.read();if(!alive(c))return false;render(c,v);return !!v},
 unmount(){if(batch)batch.stop=true;if(ctx){remove(ctx);ctx=null}}
 });
}
