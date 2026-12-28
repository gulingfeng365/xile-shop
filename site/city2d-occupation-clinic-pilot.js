// Standalone optional clinic UI. No self-mount, registration, or default
// production route. A protected, explicitly requested server owner must mount it.
const scope='isolated-nonplayer-v1',clock='private-discrete-test-clock';
const local=/^local-\d{1,5}--?\d{1,5}-\d{1,3}$/;
const reqId=/^[a-zA-Z0-9_-]{16,96}$/;
const clean=(v,n=100)=>typeof v==='string'&&v.length>0&&v.length<=n?v:null;
const whole=(v,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const metric=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const phases={'not-started':'尚未出发','home-interior':'住宅内','street':'街道步行','work-interior':'医院内','arrived':'已到接诊点'};
const labels={'patient-start':'开始隔离患者就医','patient-step':'推进就医通勤（8秒物理步）',care:'确认一次隔离接诊'};
export const clinicPilotActions=Object.freeze(Object.keys(labels));
export const clinicBatchLimit=48;
function capabilityList(v){
 if(!Array.isArray(v)||v.length>clinicPilotActions.length||new Set(v).size!==v.length||v.some(x=>!clinicPilotActions.includes(x)))return null;
 return [...v];
}
function identity(v){return typeof v==='string'&&local.test(v)}
function normalizeService(v){
 if(v===null)return null;
 if(!v||v.label!=='接诊'||!whole(v.price)||v.paidWage!==false||v.completedShift!==false)return null;
 return {label:v.label,price:v.price};
}
export function normalizeClinicOwner(v,selection){
 if(!v||v.ok!==true||v.formal!==false||v.clock!==clock)return null;
 const {doctor:d,patient:p,unit:u}=v;
 if(!d||!identity(d.localId)||d.localId!==selection||!clean(d.room)||![d.x,d.y].every(Number.isFinite)||d.confirmedOnDuty!==true||
    !p||!identity(p.localId)||p.localId===d.localId||!Object.hasOwn(phases,p.phase)||!metric(p.walkedMetres)||
    !whole(p.health,100)||!whole(p.energy,100)||!whole(p.balance)||
    !u||!clean(u.employerId)||!whole(u.stock)||!whole(u.cash)||u.currency!=='联邦币'||u.ledger!=='isolated-clinic-only')return null;
 if(p.phase==='not-started'?(p.room!==null||p.x!==null||p.y!==null||p.walkedMetres!==0):(!clean(p.room)||![p.x,p.y].every(Number.isFinite)))return null;
 if(p.phase==='arrived'&&(p.room!==d.room||p.x===d.x&&p.y===d.y))return null;
 const service=normalizeService(v.service);
 if(v.service!==null&&!service)return null;
 return {doctor:{id:d.localId,room:d.room,position:[d.x,d.y]},patient:{id:p.localId,phase:p.phase,room:p.room,position:[p.x,p.y],walked:p.walkedMetres,health:p.health,energy:p.energy,balance:p.balance},
 unit:{stock:u.stock,cash:u.cash},service};
}
export function normalizeClinicPilot(envelope){
 if(!envelope||envelope.ok!==true||envelope.scope!==scope||!identity(envelope.doctorSelection))return null;
 if(envelope.formal!==undefined&&envelope.formal!==false)return null;
 const clinic=normalizeClinicOwner(envelope.clinic,envelope.doctorSelection),caps=capabilityList(envelope.capabilities);
 const carePrice=whole(envelope.carePrice)&&envelope.carePrice>0?envelope.carePrice:null;
 if(!clinic||!caps)return null;
 const {patient:p,unit:u}=clinic;
 // Caps are authoritative. The UI may remove contradictory actions but never add any.
 const actions=caps.filter(a=>a==='patient-start'?p.phase==='not-started':a==='patient-step'?!['not-started','arrived'].includes(p.phase):p.phase==='arrived'&&u.stock>0&&carePrice!==null&&p.balance>=carePrice);
 return {...clinic,actions,carePrice};
}
function readEndpoint(path){
 // Explicit same-origin API endpoint only; block URL credentials, redirects, queries.
 if(typeof path!=='string'||!/^\/api\/world\/world63\/[a-z0-9-]{1,60}$/.test(path))throw Error('explicit clinic API path required');
 return path;
}
export function createClinicPilotClient({endpoint,send=fetch}={}){
 const url=readEndpoint(endpoint),common={credentials:'same-origin',cache:'no-store',redirect:'error',headers:{Accept:'application/json','X-Xile-Map-Mode':'national-63'}};
 let lastStatus=0;
 return Object.freeze({
 async read(){try{
  const r=await send(url,common);lastStatus=r.status;if(r.status!==200)return null;
  return normalizeClinicPilot(await r.json());
 }catch{lastStatus=0;return null}},
 lastReadStatus(){return lastStatus},
 async perform(action,selection,requestId){
  if(!clinicPilotActions.includes(action)||!identity(selection)||!reqId.test(requestId))throw Error('invalid clinic request');
  try{
   const r=await send(url,{...common,method:'POST',headers:{...common.headers,'Content-Type':'application/json'},body:JSON.stringify({action,selection,requestId})});
   if(r.status!==200)return {status:r.status};
   const b=await r.json();
   // A transport OK is insufficient; only exact protected action owner projection.
   const receipt=normalizeClinicOwner(b?.clinic,selection);
   if(b?.ok===true&&b.scope===scope&&receipt)return {status:200,accepted:true,receipt};
   if(b?.scope===scope&&b?.clinic?.ok===false&&b.clinic.formal===false)return {status:200,rejected:true};
   return {status:200};
  }catch{return {status:0}}
 }});
}
const sameActors=(a,b)=>a&&b&&a.doctor.id===b.doctor.id&&a.patient.id===b.patient.id;
const samePoint=(a,b)=>a.position.every((x,i)=>x===b.position[i]);
const samePatient=(a,b)=>a.phase===b.phase&&a.room===b.room&&samePoint(a,b)&&a.walked===b.walked&&a.health===b.health&&a.energy===b.energy&&a.balance===b.balance;
function sameState(a,b){return sameActors(a,b)&&samePatient(a.patient,b.patient)&&a.unit.stock===b.unit.stock&&a.unit.cash===b.unit.cash}
export function confirmClinicAction(before,after,action,receipt){
 if(!sameActors(before,after)||!sameActors(before,receipt)||!sameState(after,receipt))return false;
 const a=before.patient,b=after.patient;
 if(action==='patient-start')return a.phase==='not-started'&&b.phase==='home-interior'&&b.room!==null;
 if(action==='patient-step')return b.walked>=a.walked&&(b.walked>a.walked||b.phase!==a.phase||b.room!==a.room||!samePoint(a,b));
 if(action==='care'){
  const price=receipt.service?.price;
  return a.phase==='arrived'&&b.phase==='arrived'&&receipt.service?.label==='接诊'&&whole(price)&&price>0&&
    price===before.carePrice&&a.balance-b.balance===price&&after.unit.cash-before.unit.cash===price&&before.unit.stock-after.unit.stock===1&&
    b.health>=a.health&&b.energy>=a.energy;
 }
 return false;
}
export async function runClinicJourney({client,selection,uuid,canContinue=()=>true,update=()=>{},pause=()=>new Promise(r=>setTimeout(r,30))}){
 let view=await client.read(),completed=0,pending=null,reason='unavailable';
 while(view&&view.doctor.id===selection&&completed<clinicBatchLimit&&canContinue()){
  if(!view.actions.includes('patient-step')){reason='stage-ended';break}
  const before=view;
  pending={action:'patient-step',selection,requestId:uuid(),before};
  update({view,completed,pending,reason:'working'});
  if(!canContinue()){pending=null;reason='stopped';break}
  let result;try{result=await client.perform(pending.action,selection,pending.requestId)}catch{result={status:0}}
  try{view=await client.read()}catch{view=null}
  const definitive=!!result.rejected||result.status>=400&&result.status<500;
  const confirmed=result.accepted===true&&confirmClinicAction(before,view,pending.action,result.receipt);
  if(confirmed){pending=null;completed++;reason='step-confirmed'}
  else{if(definitive||result.accepted&&view&&sameState(view,result.receipt))pending=null;reason=definitive?'rejected':'unconfirmed';update({view,completed,pending,reason});break}
  update({view,completed,pending,reason});
  if(!view.actions.includes('patient-step')){reason='stage-ended';break}
  if(!canContinue()){reason='stopped';break}
  if(completed<clinicBatchLimit)await pause();
 }
 if(completed===clinicBatchLimit)reason='limit';
 else if(!canContinue()&&reason!=='unconfirmed')reason='stopped';
 return {view,completed,pending,reason};
}
const format=n=>new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}).format(n);
const pos=p=>p.room===null?'当前无场景位置':p.room+' · 地图单位 '+p.position.map(format).join(', ');
const batchMessage=r=>'连续步行已核验 '+r.completed+'/'+clinicBatchLimit+' 步。'+({'working':'正在提交一步。','step-confirmed':'已回读实际位置。','stopped':'已停止，已提交步骤仍核验。','stage-ended':'本阶段结束。接诊须单独确认。','limit':'达到本次上限。','unconfirmed':'未确认前进；已停止。','rejected':'服务器拒绝。','unavailable':'未获授权或服务不可用。'}[r.reason]??'');
function add(doc,parent,tag,text){
 const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;parent.append(e);return e;
}
export function createClinicPilotPanel({client,admitted=()=>false,uuid=()=>crypto.randomUUID()}={}){
 if(!client?.read||!client?.perform)throw Error('special isolated clinic client required');
 let context=null,busy=false,batch=null,pending=null,receipt=null;
 function isCurrent(c){return context===c&&c.host.isConnected&&admitted()===true}
 function remove(c){c.group?.remove();c.group=null;}
 function render(c,view,notice=''){
  if(!isCurrent(c)){remove(c);return}
  const doc=c.host.ownerDocument;
  if(!view){
   const status=client.lastReadStatus?.();
   if(c.group&&(status===0||status>=500)){
    c.body.replaceChildren();c.controls.replaceChildren();c.stop=null;
    add(doc,c.body,'p','隔离服务器暂无法读取；未核验状态已隐藏。');
    const button=add(doc,c.body,'button','重新读取隔离服务器状态');button.type='button';button.disabled=busy;
    button.onclick=async()=>{if(!busy)render(c,await client.read())};
   }else remove(c);
   return
  }
  if(!c.group){
   const group=add(doc,c.host,'details');group.dataset.occupationClinicPilot='';group.style.cssText='min-width:0;max-width:100%;overflow-wrap:anywhere;margin:.6rem 0';
   add(doc,group,'summary','隔离医生接诊试点').style.minHeight='2.75rem';
   c.group=group;c.controls=add(doc,group,'div');c.controls.style.cssText='position:sticky;top:0;z-index:2;background:#f5efdd';
   c.body=add(doc,group,'div');c.stop=null;
  }
  if(batch){
   if(!c.stop){c.stop=add(doc,c.controls,'button','停止连续步行（已提交步次仍核验）');c.stop.type='button';c.stop.onclick=()=>{batch.stopped=true;c.stop.disabled=true;c.stop.textContent='正在停止…'}}
   c.stop.disabled=batch.stopped;
  }else if(c.stop){c.stop.remove();c.stop=null}
  const b=c.body;b.replaceChildren();
  add(doc,b,'h4','专用测试账号 · 非玩家隔离医疗');
  add(doc,b,'p','使用真实游戏接诊机制和专用测试时钟；不是现实医疗建议，也不改变真人玩家健康、物品、钱包或正式医院账本。');
  add(doc,b,'p',notice).setAttribute('role','status');
  add(doc,b,'p','医生：工作点签到已核验 · '+pos(view.doctor));
  add(doc,b,'h4','隔离患者');
  add(doc,b,'p','就医阶段：'+phases[view.patient.phase]+' · '+pos(view.patient));
  add(doc,b,'p','已模拟步行 '+format(view.patient.walked)+' 米（每步专用时钟8秒，非自然时间）');
  const patient=add(doc,b,'div');patient.dataset.clinicPatient='';
  add(doc,patient,'p','生命值 '+view.patient.health+'/100；体力 '+view.patient.energy+'/100');
  add(doc,patient,'p','隔离患者余额 '+format(view.patient.balance)+' 联邦币');
  const unit=add(doc,b,'div');unit.dataset.clinicUnit='';
  add(doc,unit,'h4','独立试点医院账本');
  add(doc,unit,'p','药品实存 '+format(view.unit.stock)+'；接诊后现金 '+format(view.unit.cash)+' 联邦币');
  add(doc,unit,'small','项目仅核验隔离医院现金、患者余额和现有护理机制，不是正式企业盈亏或医生工资。');
  const actual=receipt&&sameState(view,receipt)?receipt.service:view.service;
  if(actual)add(doc,b,'p','已核验接诊回执：患者本次支出 '+format(actual.price)+' 联邦币，医院收入匹配；本动作不结算工资，也不确认整个班次。');
  const button=(label,handler)=>{const e=add(doc,b,'button',label);e.type='button';e.style.cssText='min-height:40px;max-width:100%;white-space:normal';e.disabled=busy;e.onclick=handler;return e};
  button('刷新隔离服务器状态',async()=>{if(!busy)render(c,await client.read())});
  if(pending){button('重试同一请求（不重复发起新消费）',()=>single(c,pending));return}
  if(view.patient.phase==='arrived'&&view.unit.stock>0&&view.carePrice===null)add(doc,b,'small','服务器尚未确认单次接诊价格，禁止发起护理消费。');
  for(const op of view.actions){
   let label=labels[op];
   if(op==='care')label+='（'+format(view.carePrice)+' 联邦币，仅一次护理消费）';
   button(label,async()=>{
    if(!isCurrent(c)||busy)return;
    await single(c,{action:op,selection:view.doctor.id,requestId:uuid(),before:view});
   });
  }
  if(view.actions.includes('patient-step'))button('连续推进本阶段（最多48次真实步行）',async()=>{
   if(!isCurrent(c)||busy)return;
   busy=true;batch={stopped:false};render(c,view);
   const r=await runClinicJourney({client,selection:view.doctor.id,uuid,canContinue:()=>isCurrent(c)&&!!batch&&!batch.stopped,update:s=>{pending=s.pending;render(c,s.view,batchMessage(s))}});
   batch=null;busy=false;pending=r.pending;render(c,r.view,batchMessage(r));
  });
 }
 async function single(c,op){
  if(!isCurrent(c)||busy)return;
  busy=true;const previous=pending,latest=await client.read();
  if(!isCurrent(c)){busy=false;return}
  if(!latest||latest.doctor.id!==op.selection||(!previous&&!latest.actions.includes(op.action))){
   busy=false;render(c,latest,'服务器未开放该动作。');return
  }
  // On uncertain retry use same ID and original pre-action snapshot, never re-charge.
  pending={...op,before:previous?.before??latest};render(c,latest,'请求正在核验。');
  let result;try{result=await client.perform(op.action,op.selection,op.requestId)}catch{result={status:0}}
  let after;try{after=await client.read()}catch{after=null}
  const confirmed=result.accepted===true&&confirmClinicAction(pending.before,after,op.action,result.receipt);
  const definitive=result.rejected||result.status>=400&&result.status<500;
  if(confirmed){if(op.action==='care')receipt=result.receipt;pending=null}
  else if(definitive||result.accepted&&after&&sameState(after,result.receipt))pending=null;
  busy=false;render(c,after,confirmed?'实际服务端状态已核验。':definitive?'服务器拒绝，没有确认新动作。':pending?'结果不明确，仅允许重试同一请求。':'服务器确认请求但未核验预期状态变化。');
 }
 return Object.freeze({
 async mount(host){if(!host?.isConnected||admitted()!==true)return false;if(context)throw Error('clinic panel already mounted');const c={host,group:null};context=c;const view=await client.read();if(!isCurrent(c))return false;render(c,view);return !!view},
 unmount(){if(batch)batch.stopped=true;if(context){remove(context);context=null}}
 });
}
