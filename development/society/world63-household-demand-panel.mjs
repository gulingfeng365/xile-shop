import {householdExperienceClient} from './world63-household-demand-client.mjs';

const stages={'at-work':'面包房 · 已下班','to-counter':'前往柜台','at-counter':'面包房 · 柜台',
 purchased:'已取餐',returning:'步行回家',home:'已回到住宅',consumed:'已用餐'};
const labels={counter:'步行去柜台',walk:'继续步行',checkout:'确认购买营养餐',return:'带餐回家',consume:'用餐'};

const mounts=new WeakMap();
export function mountHouseholdPilot(host,{admitted=false,isActive=()=>true,send=(...args)=>globalThis.fetch(...args)}={}){
 mounts.get(host)?.remove();
 if(admitted!==true||!host?.ownerDocument||typeof send!=='function'||typeof isActive!=='function')return null;
 const doc=host.ownerDocument,life=new AbortController(),events={signal:life.signal};
 function add(parent,tag,text=''){
  const element=host.ownerDocument.createElement(tag);element.textContent=text;parent.append(element);return element;
 }
 const root=add(host,'section');root.dataset.householdPilot='1';root.setAttribute('aria-label','家庭消费独立试点');
 add(root,'h3','镜湖市 · 下班买餐');
 add(root,'p','合成家庭演练，从已结薪的班次开始。使用试点资产和已核准的时钟采样，正式账号不受影响。');
 const stage=add(root,'strong','正在核对家庭授权…'),info=add(root,'div'),controls=add(root,'div');
 stage.setAttribute('role','status');
 let session=null,pending=null,display=null;
 const active=()=>!life.signal.aborted&&!doc.hidden&&isActive()&&root.isConnected;
 function clear(){
  display=null;delete root.dataset.version;info.replaceChildren();controls.replaceChildren();
  stage.textContent='已暂停，返回后重新核对。';root.dataset.operation='paused';
 }
 const button=(label,fn)=>{
  const frame=display,el=add(controls,'button',label);el.type='button';
  el.onclick=()=>{if(display===frame)fn()};return el;
 };
 function show(v,client){
  display={};
  const j=v.journey,offer=v.offers?.find(o=>o.kind==='shop'),op=v.next;
  if(!j||!Object.hasOwn(stages,j.phase)||!offer||v.formal!==false||
    !(op===null&&j.phase==='consumed'||Object.hasOwn(labels,op)))throw Error('unavailable');
  stage.textContent=stages[j.phase];
  info.replaceChildren();
  const line=s=>add(info,'p',s);
  line('家庭当日已领工资 '+v.paidIncomeToday+' 联邦币');
  line('本人今日餐费 '+v.paidForFoodToday+' 联邦币');
  line('营养餐 '+offer.price+' 联邦币 · 库存 '+offer.stock+' 份');
  line('背包 '+v.meals+' 份 · 体力 '+v.energy+' / 100');
  line('同住 '+v.housing.people+' 人 · 住房容量 '+v.housing.capacity+' 人');
  line('家庭待购餐 '+v.needs.food.needed+' 人');
  line('累计步行 '+j.walkedMetres.toFixed(1)+' 米 · 经过 '+j.crossedDoors+' 道门');
  if(v.mealConsumedToday)line('这份餐食已从背包扣除，今日用餐已记录。');
  controls.replaceChildren();
  const pending=client.pendingOperation();
  if(pending){
   stage.textContent='请核对上一次操作的回执。';
   button('核对原操作',()=>run(pending));
   root.dataset.operation='retry';return;
  }
  if(op){
   const label=op==='checkout'?labels[op]+' · '+j.price+' 联邦币':labels[op];
   button(label,()=>run(op)).dataset.householdAction=op;
  }
  root.dataset.version=String(v.version);root.dataset.operation=op??'completed';
 }
 async function run(operation){
  if(pending||!session||!active())return;
  const job=pending=session,{client}=job;
  display=null;controls.replaceChildren();root.dataset.operation='loading';stage.textContent='正在核对…';
  try{
   const v=operation?await client.act(operation):await client.view();
   if(session===job&&active())show(v,client);
  }catch{
   if(session!==job||!active())return;
   clear();display={};root.dataset.operation='retry';
   stage.textContent='当前状态未确认，请重新核对。';
   if(operation&&client.pendingOperation()===operation)button('重试原操作',()=>run(operation));
   button('重新核对',()=>run());
  }finally{
   if(pending===job){pending=null;if(!active())clear()}
  }
 }
 function pause(){
  session?.controller.abort();session=pending=null;clear();
 }
 function resume(){
  if(session||!active())return;
  const current=session={controller:new AbortController()};
  current.client=householdExperienceClient({send:async(url,init)=>{
   if(session!==current||!active())throw Error('inactive');
   const response=await send(url,{...init,signal:current.controller.signal});
   if(session!==current||!active())throw Error('inactive');
   return response;
  }});
  run();
 }
 const panel=Object.freeze({remove(){
  if(life.signal.aborted)return;
  pause();life.abort();mounts.delete(host);root.remove();
 }});
 mounts.set(host,panel);
 doc.addEventListener('visibilitychange',()=>doc.hidden?pause():resume(),events);
 doc.defaultView.addEventListener('pagehide',pause,events);
 doc.defaultView.addEventListener('pageshow',e=>{if(e.persisted)resume()},events);
 if(doc.hidden)pause();else resume();
 return panel;
}
