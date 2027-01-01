// Private, opt-in client. Never import a bootstrap, cache an account or send
// price/clock/position/identity proof. A new view follows every command.
const endpoint='/api/world/world63/pop-health-team';
const stamp=ms=>new Date(ms+28800000).toISOString().slice(11,19);
const reasons={
 'stock-unavailable':'药房库存不足','supplies-unavailable':'候诊或服务物资不足',
 'patient-funds-insufficient':'患者余额不足','staff-unavailable':'本班人员不足',
 'clear-route-required':'接待路线暂不可通行','missed-staff-shift':'本班签到时间已过',
 'no-approved-funded-offer':'当前没有符合条件的岗位','doctor-shift-unavailable':'医生未到岗',
 'payroll-evidence-unavailable':'当前没有完整的工时凭据'
};
export function mountHealthService(host,{admitted=false,fetcher=globalThis.fetch,isActive=()=>true}={}){
 if(admitted!==true||!host?.ownerDocument||!host.appendChild||typeof fetcher!=='function')return null;
 const doc=host.ownerDocument;
 const add=(parent,tag,text='')=>{
  const el=doc.createElement(tag);el.textContent=text;parent.appendChild(el);return el;
 };
 const button=(parent,text,handler)=>{
  const b=add(parent,'button',text);b.type='button';b.onclick=handler;return b;
 };
 const root=add(host,'section');root.setAttribute('aria-label','中心医院独立试点');root.dataset.healthTeam='1';
 add(root,'h3','中心医院 · 门诊协作');
 add(root,'p','独立居民演练。使用试点联邦币和独立时钟，正式账号不受影响。');
 const status=add(root,'p','正在核对岗位和服务记录…');status.setAttribute('role','status');
 const actions=add(root,'div'),report=add(root,'div');
 const wages=add(root,'details'),paySummary=add(wages,'summary','工资明细'),payRows=add(wages,'div');
 wages.dataset.healthPayroll='1';
 const history=add(root,'details');const summary=add(history,'summary','勤务记录'),entries=add(history,'ol');
 const refresh=button(root,'重新核对',()=>run());
 let busy=false,halt=false,removed=false;
 const live=()=>!removed&&isActive()&&root.isConnected;
 const output=text=>add(report,'p',text);
 const activeView=v=>v?.ok===true&&v.formal===false&&v.synthetic===true&&v.clock==='private-discrete-test-clock';
 function show(v){
  if(!live())return;
  const {next,patient:p,resources:c,staffing:s,worker:w}=v;
  const posted=s.stationed.filter(r=>r.onDuty).length+(w?.confirmedOnDuty?1:0);
  const op=next?.action;
  root.dataset.operation=op??(v.completed?'completed':'blocked');
  status.textContent=stamp(v.worldMs)+' · '+(v.completed?'本班门诊已归档':next?
   next.role+' · '+next.label:(reasons[v.blocked]??'当前缺少可验证的服务凭据'));
  report.replaceChildren();
  output('岗位 '+s.assigned+'/'+s.offers+' · 在岗 '+posted+' 人');
  if(next?.wageOffer)output('本班报价 '+next.wageOffer+' 联邦币，完工凭证审核后方可结算。');
  if(w)output(w.role+'通勤 '+w.walkedMetres.toFixed(1)+' 米 · 经过 '+w.doors+' 道门');
  const where=p.closedAt?'服务已结束':v.charged?'已收费':p.waiting?'候诊中':p.phase==='arrived'?'已到院':p.phase==='home'?'在家':'前往医院';
  output('患者'+where+' · 步行 '+p.walkedMetres.toFixed(1)+' 米 · 经过 '+p.doors+' 道门');
  output('挂号单 '+c.forms+' · 护理包 '+c.nursingKits+' · 检验包 '+c.labPacks+' · 药品 '+c.stock);
  output('余额 '+p.balance+' · 已支付 '+v.charged+' · 医院入账 '+v.clinicCash+' 联邦币');
  const reserved=v.payroll.reduce((n,r)=>n+(r.status==='held'?r.amount:0),0);
  output('工资已结 '+v.paidWages+' · 已预留 '+reserved+' · 可用经费 '+(v.budget-reserved)+' 联邦币');
  paySummary.textContent='工资明细 · 已结 '+v.settled+'/'+s.offers+' 人';
  payRows.replaceChildren();
  for(const row of v.payroll){
   const item=add(payRows,'p',row.role+' · '+stamp(row.start).slice(0,5)+'–'+stamp(row.end).slice(0,5)+
    ' · '+(row.status==='paid'?'已结':'预留')+' '+row.amount+' 联邦币');
   item.dataset.payrollStatus=row.status;
  }
  if(!v.payroll.length)add(payRows,'p','签到后按本班合同预留，核验完整四小时勤务和岗位服务后结算。');
  const list=[...v.readiness,...v.records];
  summary.textContent='查看勤务记录（'+list.length+'）';entries.replaceChildren();
  for(const rec of list)add(entries,'li',stamp(rec.at)+' '+rec.role+' · '+rec.label);
  actions.replaceChildren();
  if(!op||!v.capabilities.includes(op))return;
  const continuous=op==='advance-commute'||op==='patient-step'||(op==='advance-work'&&!!p.closedAt);
  const go=button(actions,continuous?'继续至本段结束':next.label,()=>run(next,continuous));go.dataset.healthAction=op;
  if(continuous)button(actions,'走一步',()=>run(next,false));
 }
 async function request(q){
  const response=await fetcher(endpoint,{credentials:'same-origin',cache:'no-store',redirect:'error',
   method:q?'POST':'GET',headers:{'X-Xile-Map-Mode':'national-63',...(q?{'Content-Type':'application/json'}:{})},
   ...(q?{body:JSON.stringify(q)}:{})});
  if(!response.ok)throw Error('unavailable');
  const {pilot}=await response.json();if(!activeView(pilot))throw Error('changed');
  return pilot;
 }
 async function run(next,continuous=false){
  if(busy||!live())return;
  busy=true;halt=false;refresh.disabled=true;
  try{
   // Stop at each actor, work or service boundary. Never auto-hire,
   // sign in, dispense, pay or reserve any funds.
   let v;
   for(let i=0;i<32&&!halt&&live();i++){
    actions.replaceChildren();
    if(continuous)button(actions,'暂停',()=>{halt=true});
    if(next){
     const {action,selection}=next;
     await request({action,selection,requestId:crypto.randomUUID()});
     if(!live())return;
    }
    v=await request();
    if(!live())return;
    if(!continuous||v.next?.action!==next.action||v.next.selection!==next.selection)break;
    status.textContent=stamp(v.worldMs)+' · '+next.role+' · '+next.label;
   }
   if(v)show(v);
  }catch{
   if(live()){
    root.dataset.operation='retry';status.textContent='当前操作未确认，请重新核对服务记录。';
    payRows.replaceChildren();paySummary.textContent='工资待核对';
    actions.replaceChildren();report.replaceChildren();entries.replaceChildren();summary.textContent='待核对勤务记录';
   }
  }finally{busy=false;refresh.disabled=false}
 }
 const remove=()=>{removed=true;halt=true;root.remove()};
 run();
 return Object.freeze({remove,refresh:()=>run()});
}
