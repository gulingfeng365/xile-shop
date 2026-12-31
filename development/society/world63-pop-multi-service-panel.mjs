// Shared rendered browser UI for four synthetic occupational services; this
// function serializes into the protected server-served page. It does not embed
// accounts, secrets, administrator controls, or accept a browser-selected role.
export function sectorClient(){
 const root=document.querySelector('main'),status=root.querySelector('output'),buttons=root.querySelector('section'),state=root.querySelector('pre'),refresh=root.querySelector('button');
 const endpoint=location.pathname.slice(0,-3),sector=endpoint.split('/').at(-1);
 const roles={admin:{clerk:'办事员',resident:'居民'},judicial:{clerk:'书记员',reviewer:'法官',visitor:'材料提交人'},finance:{teller:'银行柜员',applicant:'居民'},construction:{worker:'建筑工',inspector:'项目经理'}};
 const choiceNames={register:'登记申请',amend:'更正申请',copy:'复印申请',complete:'材料齐全',incomplete:'缺签名',mismatch:'数据不符',match:'账目相符',wrongOwner:'账户归属不符',duplicateLine:'重复账目行',trainingFloorA:'培训地面 A',trainingFloorB:'培训地面 B'};
 const actionNames={'walk-clerk':'继续步行到岗','walk-resident':'继续步行到窗口',walk:'继续步行', 'check-in':'到岗签到','sign-in':'到岗签到',submit:'提交申请',review:'独立复核',lodge:'立卷',archive:'归档','submit-statement':'提交对账单',reconcile:'核对对账单',assign:'分派作业',clear:'清理地面',prepare:'准备黏结材料',lay:'铺一块地砖',inspect:'独立验收'};
 const phases={'home-interior':'从住所出发',street:'街道步行中','work-interior':'进入楼内',arrived:'已到工位/窗口'};
 const decisions={'returned-incomplete':'缺材料已退回','accepted-for-review':'已受理（不签发许可）',lodged:'已立卷','returned-for-correction':'已退补','reviewed-for-archive':'已复核待归档','archived-training-transcript':'训练文书已归档',returned:'未通过','verified-training-statement':'训练对账已通过','awaiting-reconciliation':'等待核验',unassigned:'未分派',assigned:'已分派',cleared:'已清理',prepared:'已备料',laying:'铺设中','awaiting-inspection':'等待验收',accepted:'已验收'};
 const issues={'statement-not-signed':'缺签名','source-mismatch':'材料来源不符','closing-balance-mismatch':'结余不符','wrong-account-holder':'账户归属不符','duplicate-voucher-line':'凭证有重复明细','insufficient-exercise-funds':'试点资金不足'};
 const available={admin:{clerk:['walk-clerk','check-in','review'],resident:['walk-resident','submit']},judicial:{clerk:['walk','sign-in','lodge','archive'],reviewer:['walk','sign-in','review'],visitor:['walk']},finance:{teller:['walk','sign-in','reconcile'],applicant:['walk','submit-statement']},construction:{worker:['walk','sign-in','clear','prepare','lay'],inspector:['walk','sign-in','assign','inspect']}};
 const dutyKey=(v,k)=>sector==='admin'?k==='clerk'&&!!v.attendance:!!v.onDuty?.[k]||sector==='finance'&&k==='teller'&&!!v.attendance;
 const arrived=(v,k)=>v.people?.[k]?.phase==='arrived';
 const caseKeys=Object.keys(choiceNames);
 let busy=false,current=null;
 // No optimistic state updates; only server-confirmed current revision.
 const valid=d=>d?.ok===true&&d.synthetic===true&&d.formal===false&&d.profession===sector&&Object.hasOwn(roles[sector]||{},d.role)&&Number.isSafeInteger(d.view?.seq)&&d.view.seq>=0&&d.view.formal===false&&d.view.people&&Array.isArray(d.actions)&&d.actions.every(a=>available[sector][d.role].includes(a));
 function allow(v,k,a,c){
  if(a==='walk'||a==='walk-clerk'||a==='walk-resident')return !arrived(v,k);
  if(a==='check-in'||a==='sign-in')return arrived(v,k)&&!dutyKey(v,k);
  if(sector==='admin'){
   if(!arrived(v,'resident')||!arrived(v,'clerk')||!v.attendance)return false;
   if(a==='submit')return !v.queue.some(r=>r.kind===c)&&!v.receipts.some(r=>r.id.endsWith(':'+c));
   if(a==='review')return v.supplies>0&&v.queue[0]?.kind===c;
  }else if(sector==='judicial'){
   if(!arrived(v,'visitor')||!dutyKey(v,k))return false;
   const x=v.docket[c];return a==='lodge'?!x&&v.caseSlots>0:a==='review'?x?.state==='lodged':a==='archive'&&x?.state==='reviewed-for-archive';
  }else if(sector==='finance'){
   if(!arrived(v,'applicant')||!arrived(v,'teller')||!v.attendance)return false;
   const x=v.cases[c];return a==='submit-statement'?!x:a==='reconcile'&&x?.state==='awaiting-reconciliation';
  }else if(sector==='construction'){
   if(!dutyKey(v,k))return false;
   const j=v.jobs[c],s=j?.stage;if(!j)return false;
   if(a==='assign')return dutyKey(v,'worker')&&s==='unassigned'&&v.stock.tile>=j.wanted.tiles&&v.stock.adhesive>=j.wanted.adhesive&&!Object.values(v.jobs).some(x=>!['unassigned','accepted'].includes(x.stage));
   return a==='clear'?s==='assigned':a==='prepare'?s==='cleared':a==='lay'?['prepared','laying'].includes(s):a==='inspect'&&s==='awaiting-inspection';
  }
  return false;
 }
 function render(d){
  const v=d.view,k=d.role,lines=[v.site,'目前操控：'+roles[sector][k],'仅限本试点合成人员、离散时钟及独立记录，不影响正式游戏。'];
  for(const [r,p] of Object.entries(v.people)){
   lines.push((roles[sector][r]||r)+'：'+(phases[p.phase]||'未知位置')+' · '+Number(p.walkedMetres||0).toFixed(1)+' 米 · '+Number(p.doors||0)+' 道门'+(dutyKey(v,r)?' · 已签到':''));
  }
  if(sector==='admin'){
   lines.push('排队 '+v.queue.length+' 件 · 剩余文具 '+v.supplies+' 份 · 工时 '+v.minutesUsed+' 分钟');
   for(const item of v.queue)lines.push('待办理：'+(choiceNames[item.kind]||item.kind));
   for(const item of v.receipts)lines.push('回执：'+(choiceNames[item.id.split(':').at(-1)]||'申请')+' · '+(decisions[item.decision]||'已记录')+(item.missing.length?' · 缺 '+item.missing.join('、'):''));
   if(!v.supplies)lines.push('本批次文具已经用完，剩余申请保留在队列。');
  }else if(sector==='judicial'){
   lines.push('剩余案卷额度 '+v.caseSlots+' · 已记录 '+v.events.length+' 道程序');
   for(const [id,r] of Object.entries(v.docket))lines.push(choiceNames[id]+'：'+decisions[r.state]+(r.reason?' · '+(issues[r.reason]||'退补'):''));
   lines.push('训练文书没有任何正式司法效力。');
  }else if(sector==='finance'){
   lines.push('合成账户余额 '+v.balance+' 联邦币 · 单位费用收入 '+v.officeFees+' 联邦币 · 工时 '+v.staffMinutes+' 分钟');
   for(const [id,r] of Object.entries(v.cases))lines.push(choiceNames[id]+'：'+decisions[r.state]+(r.reason?' · '+(issues[r.reason]||'未通过'):'')+(r.fee!==undefined?' · 费用 '+r.fee+' 联邦币':''));
  }else{
   lines.push('地砖 '+v.stock.tile+' 块 · 黏结剂 '+v.stock.adhesive+' 份 · 合成成本 '+v.materialsUsedCost+' 联邦币 · 工时 '+v.staffMinutes+' 分钟');
   for(const [id,j] of Object.entries(v.jobs))lines.push(choiceNames[id]+'：'+decisions[j.stage]+' · 地砖 '+j.tiles+'/'+j.wanted.tiles+(j.stage==='unassigned'&&v.stock.tile<j.wanted.tiles?' · 已缺材料':''));
   lines.push('训练工位不变更正式房产权属。');
  }
  state.textContent=lines.join('\n');buttons.replaceChildren();
  for(const a of d.actions){
   const cs=d.choices?.[a];for(const c of Array.isArray(cs)?cs:[undefined]){
    if(c!==undefined&&!caseKeys.includes(c)||!allow(v,k,a,c))continue;
    const b=document.createElement('button');b.type='button';b.dataset.popAction=a;if(c!==undefined)b.dataset.popChoice=c;b.textContent=actionNames[a]+(c===undefined?'':' · '+choiceNames[c]);b.onclick=()=>call(a,c);buttons.append(b);
   }
  }
  if(!buttons.children.length){const p=document.createElement('p');p.textContent='没有当前可执行动作；若正在等候其他测试角色，请稍后刷新。';buttons.append(p)}
 }
 async function call(action,choice){
  if(busy)return;busy=true;refresh.disabled=true;buttons.inert=true;
  try{
   if(action&&(!current||!allow(current.view,current.role,action,choice)))return;
   const data=action&&{action,revision:current.view.seq,...(choice===undefined?{}:{choice})};
   const response=await fetch(endpoint,{method:data?'POST':'GET',credentials:'same-origin',redirect:'error',cache:'no-store',headers:{'X-Xile-Map-Mode':'national-63',...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});
   const v=await response.json();
   if(!response.ok||!valid(v)||current&&v.role!==current.role){current=null;buttons.replaceChildren();state.textContent='此试点状态需要重新读取。';status.textContent='未执行或权限已变更；请刷新核对。';return;}
   current=v;render(v);status.textContent=data?'服务器已记录。':'服务器状态已读取。';
  }catch{current=null;buttons.replaceChildren();status.textContent='连接中断，请刷新确认，不自动重发。';}
  finally{busy=false;refresh.disabled=false;buttons.inert=false;}
 }
 refresh.onclick=()=>call();call();
}

// Self-contained official-origin pilot panel, no external assets or shared city bundle edits.
const names={utility:'公共照明维护培训',hospitality:'餐饮服务试点',research:'科研资料核算试点',logistics:'物流转运站',admin:'政务窗口',judicial:'司法文书',finance:'金融对账',media:'传媒采编',manufacturing:'制造作业',construction:'建筑维修'};
function client(){
 const root=document.querySelector('main'),status=root.querySelector('output'),controls=root.querySelector('section'),state=root.querySelector('pre'),endpoint=location.pathname.slice(0,-3);
 const cn={baker:'面包师',cashier:'收银员',researcher:'研究员',collect:'采集合成资料',accept:'接待订餐',prepare:'制作套餐',deliver:'交付套餐',warehouse:'仓管员',courier:'快递员',dispatcher:'调度员',sort:'分拣',handoff:'交接',sign:'签收',issue:'发货柜台',clerk:'办事员／书记员',resident:'办事居民',visitor:'提交人',reviewer:'复核员',applicant:'申请人',teller:'柜员',operator:'操作工',inspector:'质检员',reporter:'记者',editor:'编辑',reader:'读者','service-task':'前往工作柜台',newsdesk:'新闻柜台','walk-clerk':'步行到岗','walk-resident':'步行到窗口',walk:'继续步行','check-in':'签到','sign-in':'签到',submit:'提交材料',review:'复核',lodge:'受理',archive:'归档','submit-statement':'提交对账单',reconcile:'核对账目',register:'登记',amend:'更正',copy:'复印',complete:'材料齐全',incomplete:'材料不全',mismatch:'不一致',match:'相符',wrongOwner:'所有人不符',duplicateLine:'重复明细',listen:'采集素材',file:'提交稿件','start-commute':'开始通勤','advance-commute':'继续通勤','seek-work':'应聘','wait-for-shift':'等候上岗',receive:'领料',mill:'加工',inspect:'质检',ship:'出库'};
 let current=null,options=[],busy=false;
 function discard(message){
  current=null;options=[];controls.replaceChildren();state.textContent='';status.textContent=message;
 }
 async function call(action,choice){
  if(busy||(action&&!current))return;busy=true;controls.inert=true;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{
   const data=action&&{action,...(choice===undefined?{}:(current.profession==='research'&&action==='submit'?{answer:choice}:{choice})),...((current.profession==='manufacturing'||(['media','logistics','hospitality','research'].includes(current.profession)&&['start-commute','advance-commute','check-in','wait-for-shift','service-task'].includes(action)))?{requestId:crypto.randomUUID()}:['media','logistics','hospitality','research'].includes(current.profession)?{}:{revision:current.view.seq})};
   controls.replaceChildren();state.textContent='';options=[];status.textContent='正在核对当前状态…';
   const r=await fetch(endpoint,{signal:controller.signal,method:data?'POST':'GET',credentials:'same-origin',cache:'no-store',redirect:'error',headers:{'X-Xile-Map-Mode':'national-63',...(data?{'Content-Type':'application/json','X-Xile-Expected-Role':current.role}:{})},...(data?{body:JSON.stringify(data)}:{})}),v=await r.json();
   if(!r.ok||v?.ok!==true||v.formal!==false||v.synthetic!==true||
      v.profession!==endpoint.split('/').at(-1)||typeof v.role!=='string'||!v.role||
      v.view?.ok!==true||v.view.formal!==false||!Array.isArray(v.actions)){
    discard('无法确认当前状态。请刷新核对回执，不自动重发。');return;
   }
   if(current&&current.role!==v.role){discard('角色已变更。请刷新查看当前状态。');return}
   current=v;status.textContent=(cn[v.role]||v.role)+' · '+(data?'操作已记录':'当前状态');
   options=v.profession==='media'&&v.role==='reporter'&&action==='listen'&&Array.isArray(v.view.options)?v.view.options:[];
   if(v.profession==='admin'){
    const who=v.view.people||{};state.textContent=Object.entries(who).map(([k,p])=>(cn[k]||k)+'：'+({'arrived':'已到窗口','home-interior':'在家中','street':'在路上','work-interior':'正在进入办公区'}[p.phase]||p.phase)+'，已走 '+Number(p.walkedMetres).toFixed(1)+' 米').join('\n')+'\n签到：'+(v.view.attendance?'已签到':'未签到')+'  排队：'+v.view.queue.length+'  剩余文具：'+v.view.supplies+'\n'+v.view.receipts.map(x=>(cn[x.kind]||x.kind)+'：'+(x.decision==='returned-incomplete'?'材料不全已退回':'已受理')).join('\n');
   }else if(['logistics','media','hospitality','research'].includes(v.profession)){
    const view=v.view,lines=[],scene=view.scene;if(scene){const phase=scene.phase||scene.state;if(phase)lines.push('行程状态：'+({'walking':'步行中','arrived':'已抵达','working':'工作中','waiting':'等候中'}[phase]||phase));if(scene.confirmedOnDuty)lines.push('已签到');if(Number.isFinite(scene.walkedMetres))lines.push('已走 '+scene.walkedMetres.toFixed(1)+' 米');}
    else if(v.role!=='reader')lines.push('可以查看当前业务，或从住所开始通勤。');
    if(v.profession==='logistics'&&view.bill){lines.push('运单：'+view.bill+'　数量：'+view.units,'进度：'+({manifest:'待收货',received:'已收货',sorted:'已分拣','in-custody':'快递员已领件',signed:'已签收'}[view.stage]||view.stage)+'　回执：'+view.stamps);if(view.cargo)lines.push('在途：'+view.cargo.courier+'　已送达：'+view.cargo.recipient);if(view.syntheticMoney)lines.push('试点账目：收入 '+view.syntheticMoney.recognizedRevenue+'，成本 '+view.syntheticMoney.recognizedCost+' 联邦币');}
    if(v.profession==='media'){if(view.prompt)lines.push('采访素材：'+view.prompt);if(view.label)lines.push(view.label);if(view.published?.label)lines.push(view.published.label);else if(v.role==='reader')lines.push('暂无已审发的新闻。');}
    if(v.profession==='hospitality'||v.profession==='research'){
     const stages={'awaiting-order':'等待接待',accepted:'已受理',prepared:'已制作',delivered:'已交付',waiting:'等待采集',collected:'已采集',submitted:'待审核',approved:'通过交付',rejected:'审核退回'};
     lines.push('进度：'+(stages[view.stage]||view.stage));if(view.portions)lines.push(view.portions+'份套餐');if(view.samples)lines.push('合成资料：'+view.samples.map(x=>x.count).join('、'));if(view.claim!==null&&view.claim!==undefined)lines.push('提交平均值：'+view.claim);
     if(view.syntheticMoney)lines.push('试点收入 '+view.syntheticMoney.revenue+' · 成本 '+view.syntheticMoney.cost+' 联邦币');
    }
    state.textContent=lines.join('\n')||'请刷新查看当前业务状态。';
   }else state.textContent=JSON.stringify(v.view,null,2);
   controls.replaceChildren();for(const a of v.actions){if(v.profession==='research'&&a==='submit'){const label=document.createElement('label'),input=document.createElement('input'),b=document.createElement('button');label.textContent='三张合成资料平均值：';input.type='number';input.min='0';input.max='100000';input.required=true;label.style.maxWidth='100%';input.style.maxWidth='95%';label.append(input);controls.append(label);b.textContent='提交平均值报告';b.onclick=()=>{if(current===v&&input.value!==''&&input.checkValidity()&&Number.isInteger(input.valueAsNumber))call(a,input.valueAsNumber)};controls.append(b);continue;}const vals=v.choices?.[a]||(a==='file'?options:[undefined]);for(const c of vals){const b=document.createElement('button');b.type='button';b.textContent=(v.profession==='logistics'&&a==='receive'?'收货':cn[a]||a)+(c===undefined?'':' · '+(v.profession==='logistics'&&c==='receive'?'收件柜台':cn[c]||c));b.onclick=()=>{if(current===v)call(a,c)};controls.append(b)}}
  }catch{discard('网络中断。请刷新核对回执，不自动重发。')}finally{clearTimeout(timer);busy=false;controls.inert=false}
 }
 root.querySelector('button').onclick=()=>call();call();
}
export function pilotPanel(m){
 const n=crypto.randomUUID().replaceAll('-','');
 const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+names[m.name]+' · 独立试点</title><style nonce="'+n+'">body{font:16px system-ui;max-width:48rem;margin:1.5rem auto;padding:0 1rem}button{padding:.65rem;margin:.25rem;max-width:100%;min-height:44px}section{display:flex;flex-wrap:wrap;gap:.25rem}pre{font:inherit;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}output{display:block}</style><main><h1>'+names[m.name]+'</h1><p>独立合成试点，仅记录测试人物和本试点回执，不改变正式玩家或机构。</p><button>刷新</button><output aria-live="polite"></output><pre aria-label="试点状态"></pre><section></section></main><script nonce="'+n+'">('+(Object.hasOwn({admin:1,judicial:1,finance:1,construction:1},m.name)?sectorClient:client).toString()+')()</script></html>';
 return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; connect-src 'self'; style-src 'nonce-"+n+"'; script-src 'nonce-"+n+"'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}});
}

