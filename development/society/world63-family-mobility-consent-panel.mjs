// Private family portal. Never posts on load/refresh; only a deliberately
// confirmed opaque action returned by the authenticated original owner.
const prefix='/api/world/world63/society/family-vehicles/';
const screens=new WeakMap();
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const modes={work:'工作通勤',home:'回家',school:'上学',shopping:'购物',escort:'接送家人','long-distance':'跨城出行'};
const currency=n=>nat(n)?n.toLocaleString('zh-CN')+' 联邦币':'待核验';
function node(doc,tag,txt,css=''){
 const n=doc.createElement(tag);n.textContent=txt;n.style.cssText='margin:0 0 .5rem;'+css;return n;
}
export function unmountFamilyConsent(root){
 screens.get(root)?.abort();screens.delete(root);root.replaceChildren();
}
export async function mountFamilyConsent(root,{onChange}={}){
 if(!root?.ownerDocument)return false;
 unmountFamilyConsent(root);const controller=new AbortController(),{signal}=controller;
 screens.set(root,controller);const live=()=>!signal.aborted&&screens.get(root)===controller,doc=root.ownerDocument;
 const call=async(path,actionRef)=>{
  const headers={'X-Xile-Map-Mode':'national-63'};
  if(actionRef)headers['Content-Type']='application/json';
  const r=await fetch(prefix+path,{method:actionRef?'POST':'GET',headers,credentials:'same-origin',mode:'same-origin',
   redirect:'error',cache:'no-store',signal,body:actionRef?JSON.stringify({actionRef}):undefined});
  if(!live())throw Error('inactive');
  if(r.status===404)return null;
  if(!r.ok)throw Error('unavailable');
  return r.json();
 };
 const section=(title,box)=>{
  const card=node(doc,'section','','padding:.7rem;background:#f4f8f5;border:1px solid #dce7e0;border-radius:10px;overflow-wrap:anywhere');
  card.append(node(doc,'h3',title,'font-size:1rem;color:#183e32'));box.append(card);return card;
 };
 const say=(card,text,status=false)=>{
  const p=node(doc,'p',text,'line-height:1.45');if(status)p.setAttribute('role','status');card.append(p);return p;
 };
 const action=(card,path,offer,label,consent,done)=>{
  if(!offer||typeof offer.actionRef!=='string'||!/^[a-f0-9]{64}$/.test(offer.actionRef))return;
  const line=node(doc,'label',consent,'display:block;line-height:1.45');
  const check=doc.createElement('input');check.type='checkbox';check.style.cssText='margin-right:.5rem;width:1.2rem;height:1.2rem;vertical-align:middle';
  line.prepend(check);card.append(line);
  const btn=node(doc,'button',label,'display:block;min-height:44px;width:100%;box-sizing:border-box;white-space:normal;background:#145e50;color:white;border:none;border-radius:8px;cursor:pointer;font:inherit');
  btn.type='button';btn.disabled=true;card.append(btn);const status=say(card,'',true);let pending=false;
  const enable=()=>{btn.disabled=pending||!check.checked;btn.style.opacity=btn.disabled?'.55':'1'};
  check.onchange=enable;enable();
  btn.onclick=async()=>{
   if(!live()||pending||btn.disabled||!card.isConnected)return;
   pending=true;enable();status.textContent='正在核对本次本人确认…';
   try{
    const result=await call(path,offer.actionRef);
    if(!result?.ok)throw Error('unavailable');
    if(live()){status.textContent=done;check.disabled=true;onChange?.()}
   }catch{if(live()){pending=false;enable();status.textContent='本次未确认，请刷新核验；不要重复提交其他申请。'}}
  };
 };
 const box=node(doc,'div','','display:grid;gap:.5rem;min-width:0;font:1rem/1.45 system-ui,sans-serif;color:#163e32');
 root.replaceChildren(box);
 const configs=[
  ['enrollment','本户正式资格',(card,data)=>{
   const e=data?.enrollment;if(!e?.verified){say(card,'正式家庭关系待核验，不能创建临时家庭或购车权利。');return}
   say(card,'正式家庭成员：'+(nat(e.householdMemberCount)?e.householdMemberCount:'待核验')+' 人');
   say(card,'本人账户：'+(e.accountReady?'可用':'待核验')+' · 驾驶资格：'+(e.licenceReady?'已核验':'未核验'));
  }],
  ['application','自愿购车申请',(card,data)=>{
   const a=data?.application;if(!data?.ready||!a){say(card,'暂无可核验的户内预算、出行、车行及停车联合报价。');return}
   if(typeof a.name!=='string'||!nat(a.priceLimit)||a.priceLimit<=0){say(card,'报价数据待核验。');return}
   say(card,a.name+' · 申请价格上限 '+currency(a.priceLimit));
   if(a.payment==='bank'&&a.finance)say(card,'拟申请原银行贷款 '+currency(a.finance.principal)+'，'+a.finance.weeks+' 周，利息上限 '+currency(a.finance.maximumInterest)+'。');
   else say(card,'全款申请。');
   action(card,'application',a,'本人提交购车申请','我确认申请上述条件。现在不扣款、不放贷，仍需后续正式车款确认。','购车申请已登记，未扣款。');
  }],
  ['driver-licence','驾驶资格',(card,data)=>{
   const a=data?.offer;if(!data?.ready||!a){say(card,'未取得真实驾驶资格来源。租车、成年或单次停车不等于驾驶资格。');return}
   say(card,'已核验原驾驶资格或游戏内完成的考试结果。');
   action(card,'driver-licence',a,'本人确认驾驶资格','我确认使用已核验的本次驾驶资格。','驾驶资格确认已登记。');
  }],
  ['member-consent','本人用车',(card,data)=>{
   const a=data?.offer;if(!data?.ready||!a){say(card,'暂无本人已核验的车辆、出行目的及车位授权。');return}
   say(card,'本人出行：'+(modes[a.purpose]??'已核验活动')+'。');
   action(card,'member-consent',a,'确认本人用车计划','我确认只安排本人用车，不代表其他家庭成员同意。','本人用车计划已登记，尚未提车。');
  }]
 ];
 // The original session/topology verification can be expensive. Load
 // enrollment once, then other owner routes only on explicit expansion.
 // A missing route never hides the other actual weight-limited results.
 const loads=configs.map(([path,title,paint])=>{
  const card=section(title,box);
  let target=card,loaded=false;
  const load=async()=>{
   if(loaded||!live())return;loaded=true;
   const loading=say(target,'正在核对…');
   try{const data=await call(path);if(!live())return;loading.remove();if(data===null)say(target,'本项尚未正式开放。');else paint(target,data)}
   catch{if(live()){loaded=false;loading.textContent='暂时无法核验，请关闭后重新展开。'}}
  };
  if(path==='enrollment')return load;
  const details=doc.createElement('details'),summary=node(doc,'summary','展开核验','min-height:44px;cursor:pointer;line-height:2.4');
  details.append(summary);card.append(details);target=details;
  details.addEventListener('toggle',()=>{if(details.open)void load()});
  return null;
 });
 for(const load of loads)if(load)await load();
 return live();
}
