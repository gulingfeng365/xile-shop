// Opt-in protected national synthetic lifecycle panel. It never mounts
// itself, changes the actual world clock, chooses a person or sends evidence.
export const populationLifecycleEndpoint='/api/world63/occupation-lifecycle-pilot';
const scope='private-pop-lifecycle-clock-owner-v1',year=365*86400000,storageKey='xile:synthetic-pop-clock-operator-request:v1';
const ids=['pilot-student','pilot-older'],labels={'pilot-student':'匿名合成群组 A · 学习与就业资格','pilot-older':'匿名合成群组 B · 退休'};
const counts=['minor','retired','unemployed','otherInactive','unclassified',...Array.from({length:12},(_,n)=>'employed:'+n)];
const statuses={minor:'未达劳动年龄',otherInactive:'暂未参加劳动市场',unemployed:'已登记求职 · 未就业',retired:'已登记退休'};
const schools={'not-registered':'未登记','enrolled':'在学','graduated':'已完成毕业登记'};
const modes={'full-time':'全日制','part-time':'非全日制'};
const eligibility={'not-age-eligible':'尚未达到试点劳动年龄','in-full-time-education':'全日制在学，尚未进入劳动市场',
 'retirement-review-pending':'已达试点退休年龄，尚未登记','registered-seeking':'已确认求职资格，尚未聘用',
 retired:'已完成试点退休登记','labor-entry-not-registered':'劳动资格尚未登记'};
const n=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const id=s=>typeof s==='string'&&/^[A-Za-z0-9_.:-]{1,72}$/.test(s);
const text=(s,max=120)=>typeof s==='string'&&s.length>0&&s.length<=max&&!/[\u0000-\u001f]/.test(s)?s:null;
const fmt=v=>new Intl.NumberFormat('zh-CN').format(v);
function cohortProjection(c,i){
 if(!c||c.id!==ids[i]||c.synthetic!==true||c.formal!==false||c.count!==1||!n(c.age,0,120)||!n(c.educationLevel,0,20)||!n(c.experience)||
  !Object.hasOwn(statuses,c.status)||!Object.hasOwn(schools,c.schooling)||!Object.hasOwn(eligibility,c.employmentEligibility)||
  (c.schooling==='not-registered'?c.schoolMode!==null:!Object.hasOwn(modes,c.schoolMode)))return null;
 // No UI-derived employment: these combinations must be mutually consistent
 // in the verified fixed scenario.
 if(c.status==='unemployed'&&c.employmentEligibility!=='registered-seeking'||c.status==='retired'&&c.employmentEligibility!=='retired'||
    c.status==='minor'&&c.employmentEligibility!=='not-age-eligible'||c.status==='otherInactive'&&!['in-full-time-education','retirement-review-pending','labor-entry-not-registered'].includes(c.employmentEligibility))return null;
 return {id:c.id,age:c.age,educationLevel:c.educationLevel,experience:c.experience,status:c.status,schooling:c.schooling,
  schoolMode:c.schoolMode,employmentEligibility:c.employmentEligibility};
}
function summary(s){
 if(!s||s.population!==25000000||s.cities!==63||s.districts!==296||s.declaredMembers!==2||
  s.formalWorkersChanged!==0||s.populationDelta!==0||s.unknownChanged!==0||s.pinnedChanged!==0||
  !s.counts||Object.keys(s.counts).length!==counts.length||!counts.every(k=>n(s.counts[k]))||
  counts.reduce((a,k)=>a+s.counts[k],0)!==s.population)return null;
 return {population:s.population,cities:s.cities,districts:s.districts,declaredMembers:2,
  unclassified:s.counts.unclassified,minor:s.counts.minor,retired:s.counts.retired,unemployed:s.counts.unemployed,otherInactive:s.counts.otherInactive,
  modeledEmployment:counts.filter(k=>k.startsWith('employed:')).reduce((a,k)=>a+s.counts[k],0)};
}
export function normalizePopulationLifecycleView(raw){
 if(!raw||raw.ok!==true||raw.scope!==scope||raw.synthetic!==true||raw.formal!==false||raw.clock!=='private-explicit-step-only'||
    !['ready','pending','finished'].includes(raw.state)||raw.totalSteps!==3||!n(raw.revision,0,3)||!n(raw.ledgerRevision,0,7)||
    !n(raw.worldMs,0,2*year)||!n(raw.clockVersion,0,3)||!Array.isArray(raw.cohorts)||raw.cohorts.length!==2)return null;
 const s=summary(raw.summary),cohorts=raw.cohorts.map(cohortProjection);
 if(!s||cohorts.some(c=>!c))return null;
 const fromRev=[0,2,5,7],worlds=[0,year,year,2*year];
 let next=null,pending=null;
 if(raw.state==='finished'){
  if(raw.revision!==3||raw.ledgerRevision!==7||raw.clockVersion!==3||raw.worldMs!==worlds[3]||raw.nextStep!==null||raw.pending!==null)return null;
 }else{
  if(raw.revision>=3||raw.nextStep?.step!==raw.revision||!text(raw.nextStep.label))return null;
  next={label:raw.nextStep.label,step:raw.revision};
  if(raw.state==='ready'){
   if(raw.pending!==null||raw.clockVersion!==raw.revision||raw.worldMs!==worlds[raw.revision]||raw.ledgerRevision!==fromRev[raw.revision])return null;
  }else{
   const p=raw.pending,start=fromRev[raw.revision],end=fromRev[raw.revision+1];
   if(!p||p.ok!==true||p.scope!==scope||p.synthetic!==true||p.formal!==false||p.state!=='pending'||!id(p.requestId)||
    p.revision!==raw.revision||p.ledgerRevision!==raw.ledgerRevision||p.clockVersion!==raw.clockVersion||p.worldMs!==raw.worldMs||
    raw.clockVersion!==raw.revision+1||raw.worldMs!==worlds[raw.revision+1]||p.planned!==end-start||!n(p.applied,0,p.planned)||p.remaining!==p.planned-p.applied||raw.ledgerRevision!==start+p.applied)return null;
   pending={requestId:p.requestId,expectedRevision:p.revision,applied:p.applied,planned:p.planned};
  }
 }
 return {state:raw.state,revision:raw.revision,ledgerRevision:raw.ledgerRevision,clockVersion:raw.clockVersion,
  worldMs:raw.worldMs,day:raw.worldMs/86400000,next,pending,summary:s,cohorts};
}
export function createPopulationLifecycleClient(send=fetch){
 const common={credentials:'same-origin',cache:'no-store'},headers={'X-Xile-Map-Mode':'national-63'};
 return {
  async read(){
   try{const r=await send(populationLifecycleEndpoint,{...common,headers});
    if(r.status!==200)return {status:r.status,view:null};
    const view=normalizePopulationLifecycleView(await r.json());return {status:view?200:502,view};
   }catch{return {status:0,view:null}}
  },
  async advance(requestId,expectedRevision){
   if(!id(requestId)||!n(expectedRevision,0,3))throw Error('invalid lifecycle request');
   try{const r=await send(populationLifecycleEndpoint,{...common,method:'POST',headers:{...headers,'Content-Type':'application/json'},
    body:JSON.stringify({op:'advance',requestId,expectedRevision})});
    // POST is only transport status. UI changes solely after fresh GET.
    let reason=null;try{const b=await r.json();reason=text(b?.reason,80)}catch{}
    return {status:r.status,reason};
   }catch{return {status:0,reason:null}}
  }
 };
}
const add=(doc,parent,tag,content='')=>{const node=doc.createElement(tag);node.textContent=content;parent.append(node);return node};
function localStore(){
 try{return sessionStorage}catch{return null}
}
function loadOperation(storage){
 try{const a=JSON.parse(storage?.getItem(storageKey)??'null');
  return a&&id(a.requestId)&&n(a.expectedRevision,0,2)?{requestId:a.requestId,expectedRevision:a.expectedRevision}:null;
 }catch{return null}
}
export function createPopulationLifecyclePanel({client=createPopulationLifecycleClient(),admitted=()=>false,
 uuid=()=>crypto.randomUUID(),storage=localStore(),onStatus=()=>{}}={}){
 let current=null,busy=false,pending=loadOperation(storage);
 function retain(p){
  pending=p;try{if(p)storage?.setItem(storageKey,JSON.stringify(p));else storage?.removeItem(storageKey)}catch{}
 }
 function remove(ctx=current){ctx?.group?.remove();if(ctx)ctx.group=null}
 function reconcile(v){
  if(v.pending){retain({requestId:v.pending.requestId,expectedRevision:v.pending.expectedRevision});return}
  if(pending&&pending.expectedRevision!==v.revision||v.state==='finished')retain(null);
 }
 function active(ctx){return ctx===current&&ctx.host.isConnected&&admitted()}
 function button(doc,host,label,disable,onclick){
  const b=add(doc,host,'button',label);b.type='button';b.disabled=disable;b.style.cssText='min-height:44px;max-width:100%;width:100%;white-space:normal;overflow-wrap:anywhere;margin:.25rem 0';b.onclick=onclick;return b;
 }
 function render(ctx,v,notice='',verified=true){
  if(!active(ctx)){remove(ctx);return}
  ctx.view=v;
  const {host}=ctx,doc=host.ownerDocument;
  if(!ctx.group){
   ctx.group=add(doc,host,'section');ctx.group.dataset.populationLifecyclePilot='';ctx.group.setAttribute('aria-label','全国独立人口生命周期试点');
   ctx.group.style.cssText='box-sizing:border-box;width:100%;max-width:100%;min-width:0;padding:.7rem;border:1px solid currentColor;border-radius:.55rem;overflow-wrap:anywhere';
  }
  const body=ctx.group;body.replaceChildren();
  add(doc,body,'h3','全国人口生命周期 · 独立合成试点');
  add(doc,body,'p','仅两组匿名合成记录；全国总量是模型基线，不是正式人口或真实就业登记。不会改变玩家、正式世界时间、职业人数或财产。');
  const state=add(doc,body,'p',notice||'服务器状态已核验。');state.setAttribute('role','status');
  if(!verified)add(doc,body,'p','上次读取仅供参考，当前状态未核实，禁止推进。');
  const stats=add(doc,body,'div');stats.dataset.lifecycleCensus='';
  stats.style.cssText='padding:.5rem 0;border-block:1px solid currentColor;min-width:0';
  add(doc,stats,'strong',fmt(v.summary.population)+' 人 · '+v.summary.cities+' 城 · '+v.summary.districts+' 区');
  add(doc,stats,'p','模型就业 '+fmt(v.summary.modeledEmployment)+'；未分类 '+fmt(v.summary.unclassified)+'。');
  add(doc,stats,'p','人口总量、未分类及锁定人数变化均为 0；正式就业人数变化 0。');
  add(doc,stats,'small','合成声明人数 '+v.summary.declaredMembers+'；旧用户和正式资产均不受影响。');
  const groups=add(doc,body,'div');groups.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr));gap:.65rem;min-width:0';
  for(const c of v.cohorts){
   const card=add(doc,groups,'article');card.dataset.lifecycleCohort=c.id;card.style.cssText='min-width:0;padding:.5rem;border:1px solid currentColor;border-radius:.35rem;overflow-wrap:anywhere';
   add(doc,card,'h4',labels[c.id]);add(doc,card,'p','年龄 '+c.age+' 岁（合成）');
   add(doc,card,'p','教育登记等级 '+c.educationLevel+'；'+schools[c.schooling]+(c.schoolMode?' · '+modes[c.schoolMode]:''));
   add(doc,card,'p','工龄登记 '+c.experience+'（未模拟实际工作或工资）');
   add(doc,card,'p','劳动状态：'+statuses[c.status]);add(doc,card,'p','资格状态：'+eligibility[c.employmentEligibility]);
  }
  const steps=add(doc,body,'div');steps.dataset.lifecycleProgress='';
  add(doc,steps,'p','已完成 '+v.revision+' / 3 阶段；持久化事件 '+v.ledgerRevision+' / 7。');
  add(doc,steps,'p','专用离散时钟：'+fmt(v.day)+' 虚拟日 · 版本 '+v.clockVersion+'。与正式游戏时间无关。');
  if(v.pending)add(doc,steps,'p','本次请求已落实 '+v.pending.applied+' / '+v.pending.planned+' 个事件，刷新后可继续同一请求。');
  if(v.next)add(doc,steps,'p','下一固定阶段：'+v.next.label);
  else add(doc,steps,'strong','三阶段试点已全部完成；没有剩余批准操作。');
  button(doc,body,'刷新服务器状态',busy,()=>{if(!busy)void update(ctx)});
  if(v.state!=='finished'){
   const label=v.pending?'继续同一请求':pending?'重试同一请求':'推进下一固定阶段';
   button(doc,body,label,busy||!verified,()=>{if(!busy&&verified)void advance(ctx,v)});
  }
 }
 async function update(ctx,notice=''){
  if(!active(ctx)){remove(ctx);return}
  if(busy)return;
  busy=true;onStatus({phase:'reading'});if(ctx.view)render(ctx,ctx.view,'正在重新读取服务器状态。',false);
  const r=await client.read();busy=false;
  if(!active(ctx))return;
  onStatus({phase:r.view?'ready':'failed',status:r.status});
  if(r.view){reconcile(r.view);render(ctx,r.view,notice,true)}
  else if(r.status===404||r.status===403||r.status===401){retain(null);remove(ctx)}
  else if(ctx.view)render(ctx,ctx.view,'服务器状态读取失败。请刷新重试。',false);
 }
 async function advance(ctx,v){
  if(!active(ctx)||busy)return;
  if(v.pending)retain({requestId:v.pending.requestId,expectedRevision:v.pending.expectedRevision});
  if(!pending||pending.expectedRevision!==v.revision)retain({requestId:uuid(),expectedRevision:v.revision});
  const op=pending;if(!op||!id(op.requestId))return;
  busy=true;onStatus({phase:'submitting'});render(ctx,v,'正在推进已授权的固定阶段，结果以服务器重新读取为准。');
  let submitted;try{submitted=await client.advance(op.requestId,op.expectedRevision)}catch{submitted={status:0}}
  const r=await client.read();busy=false;
  if(!active(ctx))return;
  onStatus({phase:r.view?'ready':'failed',status:r.status});
  if(r.view){
   reconcile(r.view);
   const uncertain=submitted.status===0||submitted.status>=500;
   const notice=uncertain?'提交回执未能核实；以下为服务器回读，若未完成可重试同一请求。':
    submitted.status===200?'已收到服务器回执；以下为重新读取的持久状态。':'服务器未接受推进；以下为重新读取的状态。';
   render(ctx,r.view,notice,true);
  }else if(r.status===401||r.status===403||r.status===404){retain(null);remove(ctx)}
  else render(ctx,v,'回读失败；请先刷新核实状态，禁止继续推进。',false);
 }
 return {
  async mount(host){if(!admitted()||!host?.ownerDocument)return;const ctx={host,group:null,view:null};current=ctx;await update(ctx)},
  refresh(){return current?update(current):Promise.resolve()},
  clear(){remove();current=null;busy=false;retain(null)}
 };
}

