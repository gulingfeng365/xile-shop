// Mount only in the authenticated map. Unmount on logout or character
// change. An interrupted POST is reconciled by its original opaque reference.
const path='/api/world/world63/society/family-vehicles/finance';
const screens=new WeakMap();
const valid=n=>Number.isSafeInteger(n)&&n>=0;
const amount=n=>{if(!valid(n))throw Error();return n.toLocaleString('zh-CN')+' 联邦币'};
const requireValue=v=>{if(!v)throw Error()};
const choice={advance:'预还一期',due:'补缴到期款',payoff:'提前结清'};
const duration=ms=>{
 requireValue(valid(ms)&&ms>0);
 const minutes=Math.floor(ms/60000),days=Math.floor(minutes/1440),hours=Math.floor(minutes/60)%24;
 return [days&&days+' 天',hours&&hours+' 小时',minutes%60&&minutes%60+' 分钟'].filter(Boolean).join(' ')||'不足一分钟';
};
export function unmountFamilyFinance(root){
 screens.get(root)?.abort();screens.delete(root);root.replaceChildren();
}
export async function mountFamilyFinance(root,{onChange,road}={}){
 if(!root?.ownerDocument)return false;
 unmountFamilyFinance(root);
 const controller=new AbortController(),{signal}=controller;
 screens.set(root,controller);
 const active=()=>!signal.aborted&&screens.get(root)===controller;
 const load=async actionRef=>{
  requireValue(active());
  const headers={'X-Xile-Map-Mode':'national-63'};
  if(actionRef)headers['Content-Type']='application/json';
  const response=await fetch(path,{method:actionRef?'POST':'GET',headers,credentials:'same-origin',mode:'same-origin',
   redirect:'error',cache:'no-store',signal,body:actionRef?JSON.stringify({actionRef}):undefined});
  const v=await response.json();
  requireValue(active()&&(response.ok||!actionRef&&response.status===409&&v.offer===null&&v.bill===null&&
   v.withdrawal&&!v.parking));
  return v;
 };
 const paint=({offer,bill,withdrawal,parking=[]},message='')=>{
  requireValue(active()&&!(offer&&bill)&&Array.isArray(parking)&&parking.length<=8);
  const doc=root.ownerDocument,box=doc.createElement('section');
  box.lang='zh-CN';box.setAttribute('aria-label','车款与还款');
  box.style.cssText='box-sizing:border-box;width:100%;min-width:0;padding:1rem;color:#143d35;background:#f3f8f5;'+
   'font:1rem/1.55 system-ui,sans-serif;overflow-wrap:anywhere;border-radius:12px;font-variant-numeric:tabular-nums';
  const add=(tag,text,css='')=>{
   const n=doc.createElement(tag);n.textContent=text;
   n.style.cssText='margin:0 0 .65rem;'+css;box.append(n);return n;
  };
  const status=add('p',message,'font-weight:600');
  status.setAttribute('role','status');
  const buttons=[];
  let check=null,pending=false;
  const waitingForFoot=!!(road&&offer?.footing===null);
  const enable=()=>buttons.forEach(({b,gate,foot})=>{
   b.disabled=pending||foot&&waitingForFoot||!!gate&&!gate.checked;b.style.opacity=b.disabled?'.55':'1';
  });
  const action=(text,ref,done,gate=check,foot=!!offer)=>{
   requireValue(typeof ref==='string'&&/^[a-f0-9]{64}$/.test(ref));
   const button=add('button',text,'display:block;width:100%;min-height:46px;padding:.65rem;border-radius:8px;'+
    'border:1px solid #145e50;font:inherit;background:#145e50;color:white;white-space:normal;cursor:pointer');
   buttons.push({b:button,gate,foot});button.type='button';
   button.addEventListener('click',async()=>{
    if(!active()||pending||button.disabled||box.parentNode!==root)return;
    pending=true;enable();
    let atCounter=!!(foot&&offer?.footing&&road);
    status.textContent=atCounter?'正在原地核对到店位置…':'正在核对本次交易…';
    try{
     if(atCounter){
      await road.confirmPosition(offer.footing,load);
      requireValue(active()&&box.parentNode===root&&(!gate||gate.checked));
      atCounter=false;status.textContent='位置已核对，正在办理购车…';
     }
     const response=await load(ref);requireValue(response.ok===true);
     requireValue(response.stationary!==true);
     try{paint(await load(),done)}
     catch{
      if(active()&&box.parentNode===root)status.textContent=done+' 其他账单请刷新后核验。';
     }
     if(active()&&typeof onChange==='function')onChange();
    }catch{
     if(active()&&box.parentNode===root){
      pending=false;enable();
      status.textContent=atCounter?'到店位置未确认，本次未提交购车。请在车行重新打开车款。':
       '结果待核对。请刷新账单，或用原订单重试。';
     }
    }
   });
   return button;
  };
  if(offer){
   const {name,total,monthlyCost,loan,actionRef}=offer;
   requireValue(typeof name==='string'&&name&&valid(total)&&total>0);
   add('h3',name);
   add('p','含税费与保险 '+amount(total),'font-size:1.25rem;font-weight:700');
   add('p','预计每月用车 '+amount(monthlyCost)+'。车辆交付后停在车行，须本人到店确认。');
   if(road&&Object.hasOwn(offer,'footing')){
    add('p',waitingForFoot?'请先沿地图步行至车行，在正式步行位置核验后重新打开车款。':
     '可先阅读条款。点击确认后，将核对原地步行位置再提交这笔订单。');
   }
   if(loan){
    const {principal,down,termWeeks,periods,aprBps,totalDue,installment,lastInstallment}=loan;
    requireValue(loan.kind==='bank'&&[4,8,12].includes(termWeeks)&&aprBps===1200&&
     valid(principal)&&principal>=20&&principal<=1000&&down+principal===total&&
     valid(periods)&&periods>0&&periods<=termWeeks&&totalDue===(periods-1)*installment+lastInstallment);
    add('p','首付 '+amount(down)+' · 银行贷款 '+amount(principal));
    add('p','年利率 12% · '+termWeeks+' 个自然周。每周 '+amount(installment)+'，末期 '+amount(lastInstallment)+
     '。按期共还 '+amount(totalDue)+'，含利息 '+amount(totalDue-principal)+'。');
    const label=add('label','我同意银行放款并转存支付车款，结清前车辆不可转让。','display:block;padding:.5rem 0');
    check=doc.createElement('input');check.type='checkbox';check.style.cssText='width:1.2rem;height:1.2rem;vertical-align:middle;margin-right:.5rem';
    check.addEventListener('change',enable);label.prepend(check);
   }
   action(loan?'原地确认贷款购车':'原地确认全款购车',actionRef,'已完成购车，请在车行提车。');
  }else if(bill){
   requireValue(valid(bill.outstanding)&&bill.outstanding>0&&Array.isArray(bill.options)&&bill.options.length>0&&bill.options.length<=2);
   add('h3','购车贷款');
   add('p','当前结清金额 '+amount(bill.outstanding),'font-size:1.25rem;font-weight:700');
   add('p','本金 '+amount(bill.principal)+' · 已还 '+amount(bill.paid));
   const date=new Date(bill.nextDueAt);requireValue(Number.isFinite(+date));
   add('p',bill.dueNow?'已到期 '+amount(bill.dueNow):'下次到期 '+date.toLocaleString('zh-CN',{hour12:false})+'（本地时间）');
   add('p','确认后从本人存款还款，结清后解除车辆转让限制。');
   for(const o of bill.options){
    requireValue(Object.hasOwn(choice,o.kind)&&o.amount>0&&o.amount<=bill.outstanding);
    action((o.kind==='payoff'&&bill.dueNow>=bill.outstanding?'结清':choice[o.kind])+' '+amount(o.amount),
     o.actionRef,o.kind==='payoff'?'贷款已结清。':'还款已入账。');
   }
  }else{
   requireValue(offer===null&&bill===null);
   if(withdrawal)add('p','购车条件有变，暂时无法成交。可以稍后刷新，也可以撤回申请。');
   else if(!parking.length)add('p','暂无待确认车款或未结清的购车贷款。');
  }
  for(const {actionRef,town,publicCode,amount:fee,payWithin,remaining} of parking){
   requireValue(typeof town==='string'&&town&&/^[A-Z0-9][A-Z0-9-]{1,15}$/.test(publicCode)&&
    fee>0&&remaining>=payWithin);
   add('h3',town+' · 市政标线位 '+publicCode,'margin-top:1rem;padding-top:.85rem;border-top:1px solid #accac0');
   add('p','本期 '+amount(fee)+' · 计入公库','font-size:1.15rem;font-weight:700');
   add('p','按本次读取的游戏时间，缴费期限还剩 '+duration(payWithin)+'，许可还剩 '+duration(remaining)+
    '。期限固定，不自动续费。实际停放仍需自行驶入空位。');
   const label=add('label','我同意从本人存款单独支付这笔车位费。','display:block;padding:.5rem 0');
   const gate=doc.createElement('input');gate.type='checkbox';
   gate.style.cssText='width:1.2rem;height:1.2rem;vertical-align:middle;margin-right:.5rem';
   gate.addEventListener('change',enable);label.prepend(gate);
   action('缴纳车位费 '+amount(fee),actionRef,'车位费已入账。',gate,false);
  }
  if(withdrawal){
   requireValue(typeof withdrawal.name==='string'&&withdrawal.name&&withdrawal.actionRef!==offer?.actionRef);
   const details=add('details','','margin-top:1rem;border-top:1px solid #accac0');
   const open=add('summary','撤回购车申请','box-sizing:border-box;min-height:46px;padding:.75rem 0;cursor:pointer');
   const note=add('p',withdrawal.name+'。撤回后需重新申请，不会产生车款，也不会退还已付的车位费。');
   const cancel=action('确定撤回',withdrawal.actionRef,'购车申请已撤回，未扣车款。',null,false);
   cancel.style.cssText+=';color:#83392e;border-color:#b39083;background:white';
   details.append(open,note,cancel);
  }
  enable();root.replaceChildren(box);
 };
 root.textContent='正在核对车款…';
 try{paint(await load());return true}
 catch{if(active())root.textContent='车款待核验，请稍后刷新。';return false}
}
