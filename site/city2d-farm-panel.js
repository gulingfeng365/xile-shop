import {crops,beds,cropInfo,farmTime} from './city2d-farm-crops.js';
import {towns,address} from './city2d-jobs.js';

export function farmPanel({city,data,scope,button,card,el,dialog,travel,counter,refresh}){
 const me=data?.me;
 if(!me||!towns[city]||!data.farmAccess||(!data.preview&&(!scope||scope!==data.farmAccess.scope)))return;
 const box=card(towns[city]+'农场 · 种植与收购','在农场一楼中央工作台旁操作。作物按游戏时间生长，离开后仍可回原农场收获。');
 const visit=target=>{dialog.close();travel(address(target,10))};
 button(box,'去本市农场',()=>visit(city));
 button(box,'刷新田地',()=>refresh());
 const revision=me.farmRevision??0,slots=me.farmBeds??{},basket=me.basket??{};
 const controls=[];
 let busy=false;
 const feedback=el(box,'p','');
 feedback.setAttribute('role','status');
 function action(parent,label,params,disabled){
  const b=button(parent,label,async()=>{
   if(busy||!box.isConnected||document.hidden||!dialog.open||data.paused)return;
   busy=true;for(const control of controls)control.disabled=true;
   feedback.textContent='正在核对位置与库存…';
   try{
    const result=await counter(params.op,{...params,city,revision,...(scope?{scope}:{})},'produce');
    if(box.isConnected)feedback.textContent=result?.error||result?.me?.history?.[0]||'请刷新核对结果。';
   }catch{feedback.textContent='未确认操作结果，请刷新田地。'}
  },Boolean(data.paused||disabled));
  controls.push(b);return b;
 }
 if(data.paused)feedback.textContent='世界时钟已暂停。';
 const free=[];
 for(let slot=0;slot<beds;slot++){
  const plot=slots[slot],title='田块 '+(slot+1);
  if(!plot){free.push(slot);continue}
  const t=farmTime(plot,data.trafficClock?.worldMs??data.now),c=cropInfo(plot.item);
  if(!t||!towns[plot.city]){el(box,'p',title+' · 记录待核对');continue}
  const row=el(box,'div','');
  el(row,'p',title+' · '+towns[plot.city]+' · '+c.name+' · '+t.label+
   (t.left?' · 还剩 '+Math.floor(t.left/60)+' 分 '+t.left%60+' 秒':' · 可收 '+c.yieldUnits+' 份'));
  const progress=el(row,'progress','');progress.max=plot.readyAt-plot.startedAt;
  progress.value=Math.min(progress.max,(data.trafficClock?.worldMs??data.now)-plot.startedAt);progress.setAttribute('aria-label',title+'生长进度');
  if(plot.city!==city)button(row,'回'+towns[plot.city]+'农场',()=>visit(plot.city));
  else if(!t.left)action(row,'收获'+c.name,{op:'reap',slot,item:c.name,batch:plot.batch});
 }
 if(free.length){
  el(box,'p','空田 '+free.length+' / '+beds+' · 本次种在田块 '+(free[0]+1));
  const select=el(el(box,'label','选择作物 '),'select','');
  for(const c of crops)el(select,'option',c.name+' · '+c.minutes+' 分钟').value=c.name;
  const info=el(box,'p',''),buttons=el(box,'div','');
  const choose=()=>{
   if(busy)return;
   const c=cropInfo(select.value),held=basket[c.name]??0;
   info.textContent='预计收获 '+c.yieldUnits+' 份 · 收购单价 '+c.bid+' 联邦币 · 菜篮 '+held+' 份';
   buttons.replaceChildren();
   const common={op:'plant',item:c.name,slot:free[0]};
   action(buttons,'购种并播种 · '+c.cost+' 联邦币',{...common,price:c.cost,source:'farm'},!(data.account?.deposit>=c.cost));
   action(buttons,'用菜篮 1 份留种',{...common,source:'basket',expected:held,price:0},held<1);
  };
  select.onchange=choose;choose();
 }else el(box,'p','四块田都已播种，收获后可以复种。');
 for(const c of crops){
  const held=basket[c.name];
  if(!Number.isSafeInteger(held)||held<1)continue;
  const row=el(box,'div','');
  el(row,'p',c.name+' × '+held+' · 收购价 '+c.bid+' 联邦币/份');
  for(const quantity of new Set([1,Math.min(20,held)]))
   action(row,'出售 '+quantity+' 份 · +'+c.bid*quantity+' 联邦币',{op:'deliver',item:c.name,quantity,expected:held,price:c.bid},!data.account);
 }
}
