import {crops,beds,cropInfo,farmTime,farmSeedSource,outdoorFarm,farmLotSite} from './city2d-farm-crops.js';
import {towns,address} from './city2d-jobs.js';

// Draw directly from the same confirmed lot used by the harvest button.
function bedArt(parent,crop,stage){
 const canvas=document.createElement('canvas');
 canvas.width=300;canvas.height=100;canvas.style.cssText='position:static;pointer-events:none;touch-action:auto;display:block;width:100%;height:auto;border-radius:9px;margin:3px 0';
 canvas.setAttribute('aria-hidden','true');parent.append(canvas);
 const g=canvas.getContext('2d');
 if(!g)return;
 g.fillStyle='#b9d69b';g.fillRect(0,0,300,100);
 const oval=(x,y,w,h,color,angle=0)=>{
  g.beginPath();g.ellipse(x,y,w,h,angle,0,Math.PI*2);g.fillStyle=color;g.fill();
 };
 const index=crops.indexOf(crop),family=Math.floor(index/4);
 const colors=['#d2ec93','#ffd947','#ec5734','#79bc44','#e8d458','#c53631','#ff9d23','#ffb09a',
  '#e7b968','#be8c83','#f78e24','#ffd637','#f4ce72','#ac5141','#f5cb58','#ede4bf'];
 for(let r=0;r<2;r++){
  const base=49+r*41;
  g.fillStyle='#855333';g.fillRect(6,base-27,288,33);
  g.fillStyle='#ac7447';g.fillRect(7,base-27,286,25);
  for(let k=0;k<6;k++){
   const x=28+k*48+(r?3:0);
   oval(x,base-4,17,4,'#704326');
   if(!crop)continue;
   const y=base-10-stage*6;
   g.fillStyle=family===1?'#704326':'#3b6e39';g.fillRect(x-2,y,4,base-y);
   for(let j=0;j<=stage;j++){
    const side=j%2?1:-1;
    oval(x+side*6,y+4*j,7+stage,3+stage/2,j%2?'#59993f':'#326d3a',side*.52);
   }
   if(family===1&&stage>0)oval(x,y,9+stage*2,7+stage,'#478041');
   if(stage>=3){
    const color=stage===4?colors[index]:'#b4ce69';
    if(family===3||index===11){
     for(let j=0;j<5;j++)oval(x+(j%2?3:-3),y-3+3*j,3,5,color,j%2 ? .5 : -.5);
    }else for(const side of [-1,1]){
     oval(x+side*6,family===2?base-6:y+2,stage+1,stage+2,color);
    }
   }
  }
 }
}

const lastChoice=new WeakMap();
export function farmPanel({city,data,scope,button,card,el,dialog,travel,online,sync,current,reading,fieldMode=false}){
 const me=data?.me;
 if(!me||!towns[city]||!data.farmAccess||(!data.preview&&(!scope||scope!==data.farmAccess.scope)))return;
 const outside=fieldMode&&city===outdoorFarm.city;
 const site=outside?outdoorFarm.id:'indoor';
 const farm=data.firms?.[city*12+10],open=farm?.open&&!farm.sealed;
 const box=card(towns[city]+(outside?'室外农田 · 种植与收获':'农场 · 种植与收购'),outside?'在实际田边使用菜篮种子，回原田收获。购种和收购仍在农场柜台。':'在农场一楼展示台旁操作。作物按游戏时间生长，离开后仍可回原农场收获。');
 const visit=target=>{dialog.close();travel(address(target,10))};
 button(box,'去本市农场柜台',()=>visit(city));
 const retry=button(box,'刷新田地',()=>sync());
 const revision=me.farmRevision??0,slots=me.farmBeds??{},basket=me.basket??{};
 const controls=new Set();
 const grid=el(box,'div','');
 grid.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:8px 0';
 const worldMs=data.trafficClock?.worldMs??data.now;
 const rate=data.trafficClock?.rate??50;
 const openedAt=performance.now();
 let next=Infinity;
 let busy=false;
 const feedback=el(box,'p','');
 feedback.setAttribute('role','status');
 function action(parent,label,params,disabled){
  const b=button(parent,label,async()=>{
   if(busy||!box.isConnected||document.hidden||!dialog.open||data.paused)return;
   busy=true;
   box.dataset.farmPending='1';
   retry.focus({preventScroll:true});
   for(const control of controls)control.disabled=true;
   feedback.textContent='正在核对位置与库存…';
   let interrupted=false,resumed=false;
   const visibility=()=>{
    if(document.hidden){interrupted=true;resumed=false}
    else if(interrupted)resumed=true;
   };
   document.addEventListener('visibilitychange',visibility);
   const stillOpen=()=>box.isConnected&&dialog.open&&!document.hidden;
   try{
    // Hold the current card while a pending read drains. Do not queue money
    // commands behind an unrelated request or post after the user leaves.
    const visible=()=>stillOpen()&&!interrupted;
    const until=performance.now()+5000;
    while(reading()&&visible()&&performance.now()<until)await new Promise(resolve=>setTimeout(resolve,80));
    if(!visible())return;
    const refreshed=(!data.preview&&online.confirmedFooting())||await online.refresh();
    if(!visible())return;
    if(!refreshed||!current(data,scope)||(!data.preview&&!online.confirmedFooting())){
     feedback.textContent='位置或田块状态已变化，未提交。请刷新田地。';return;
    }
    const result=await sync({type:'produce',...params,city,revision,...(outside?{site}:{}),...(scope?{scope}:{})});
    if(box.isConnected)feedback.textContent=result?.error||result?.me?.history?.[0]||'请刷新核对结果。';
   }catch{feedback.textContent='未确认操作结果，请刷新田地。'}
   finally{
    document.removeEventListener('visibilitychange',visibility);
    delete box.dataset.farmPending;
    // The ordinary foreground read is suppressed while this card is held.
    // If the player left and returned before preflight/POST settled, recover
    // from a fresh server read, never resume an abandoned produce command.
    if(resumed&&stillOpen()){
     const until=performance.now()+5000;
     while(reading()&&stillOpen()&&performance.now()<until)await new Promise(resolve=>setTimeout(resolve,80));
     if(stillOpen()&&!reading()&&current(data,scope))void sync();
    }
   }
  },Boolean(data.paused||disabled));
  controls.add(b);return b;
 }
 if(data.paused)feedback.textContent='世界时钟已暂停。';
 const free=[];
 for(let slot=0;slot<beds;slot++){
  const plot=slots[slot],title='田块 '+(slot+1);
  const row=el(grid,'div','');
  row.style.cssText='background:#fffaf0;border-radius:11px;padding:8px;min-width:0';
  if(!plot){free.push(slot);el(row,'b',title+' · 空闲');bedArt(row,null,0);continue}
  const t=farmTime(plot,worldMs),c=cropInfo(plot.item);
  if(!t||!towns[plot.city]){el(row,'p',title+' · 记录待核对');continue}
  el(row,'b',title+' · '+c.name);bedArt(row,c,t.stage);
  el(row,'small',towns[plot.city]+' · '+t.label);
  const remaining=el(row,'small',t.left?'':'可收 '+c.yieldUnits+' 份');
  if(t.left){
   const clock=()=>{
    if(!box.isConnected||!dialog.open)return;
    const seconds=Math.max(0,Math.ceil((plot.readyAt-worldMs-(data.paused?0:(performance.now()-openedAt)*rate))/1000));
    remaining.textContent=seconds?'剩 '+Math.floor(seconds/60)+' 分 '+seconds%60+' 秒（游戏时间）':'等待服务器确认成熟';
    if(seconds&&!data.paused&&!document.hidden)setTimeout(clock,1000);
   };
   clock();
  }
  if(t.left)next=Math.min(next,plot.startedAt+(t.stage+1)*c.minutes*15000);
  const progress=el(row,'progress','');progress.style.cssText='width:100%;accent-color:#266d4f';
  progress.max=plot.readyAt-plot.startedAt;
  progress.value=Math.min(progress.max,worldMs-plot.startedAt);progress.setAttribute('aria-label',title+'生长进度');
  if(plot.city!==city)button(row,'回'+towns[plot.city]+'农场',()=>visit(plot.city));
  else if(farmLotSite(plot)!==site)el(row,'p',farmLotSite(plot)===outdoorFarm.id?'请到室外农田收获':'请回农场一楼收获');
  else if(!t.left)action(row,'收获'+c.name,{op:'reap',slot,item:c.name,batch:plot.batch});
 }
 // Schedule a fresh read at a stage boundary, never unlock on a timer.
 if(Number.isFinite(next)&&!data.paused){
  const update=()=>{
   if(!box.isConnected||!dialog.open||busy)return;
   if(document.hidden||document.activeElement?.tagName==='SELECT'||!current(data,scope)){
    setTimeout(update,1500);return;
   }
   void sync();
  };
  if(rate>0)setTimeout(update,Math.max(1500,Math.ceil((next-worldMs)/rate)+200));
 }
 if(!open)el(box,'p','农场暂停交易，成熟的作物仍可收获。');
 const bankReason=!data.account?'请先在游戏银行开通虚拟卡':data.account.frozen?'游戏银行账户已冻结':'';
 if(bankReason)el(box,'p',bankReason+'。购种和出售需要可用的银行账户。');
 if(free.length){
  el(box,'p','空田 '+free.length+' / '+beds+' · 本次种在田块 '+(free[0]+1));
  const select=el(el(box,'label','选择作物 '),'select','');
  select.style.maxWidth='100%';
  for(const c of crops){
   const hint=!open?'暂停交易':farmSeedSource(farm,c.name)?c.cost+' 币':basket[c.name]>0?'仅可留种':'缺种';
   el(select,'option',c.name+' · '+c.minutes+' 分钟 · '+hint).value=c.name;
  }
  const saved=lastChoice.get(dialog);
  if(saved&&saved.scope===scope&&saved.city===city)select.value=saved.item;
  const info=el(box,'p',''),buttons=el(box,'div','');
  info.setAttribute('aria-live','polite');
  const choose=()=>{
   if(busy)return;
   const c=cropInfo(select.value),held=basket[c.name]??0;
   lastChoice.set(dialog,{scope,city,item:c.name});
   const supply=farmSeedSource(farm,c.name),noSeed=!supply;
   info.textContent='预计收获 '+c.yieldUnits+' 份 · 收购单价 '+c.bid+' 联邦币 · 菜篮 '+held+' 份';
   if(open){
    if(noSeed)info.textContent+=held>0?' · 农场缺种，可用菜篮留种':' · 农场缺种，请换作物或到摊位购买同种食材留种';
    else if(supply.kind==='reserve')info.textContent+=' · 使用整箱回购库存补种，价格不变';
    if(!bankReason&&!noSeed&&data.account.deposit<c.cost)
     info.textContent+=' · 银行存款还差 '+(c.cost-data.account.deposit)+' 联邦币';
   }
   for(const old of buttons.children)controls.delete(old);
   buttons.replaceChildren();
   const common={op:'plant',item:c.name,slot:free[0]};
   if(!outside)action(buttons,'购种并播种 · '+c.cost+' 联邦币',{...common,price:c.cost,source:'farm'},!open||noSeed||data.account?.frozen||!(data.account?.deposit>=c.cost));
   action(buttons,'用菜篮 1 份留种',{...common,source:'basket',expected:held,price:0},!open||held<1);
  };
  select.onchange=choose;choose();
 }else el(box,'p','四块田都已播种，收获后可以复种。');
 if(!outside)for(const c of crops){
  const held=basket[c.name];
  if(!Number.isSafeInteger(held)||held<1)continue;
  const row=el(box,'div','');
  row.setAttribute('role','group');row.setAttribute('aria-label',c.name+'收购');
  el(row,'p',c.name+' × '+held+' · 收购价 '+c.bid+' 联邦币/份');
  const limit=Math.min(held,20);
  const affordable=Number.isSafeInteger(farm?.cash)&&farm.cash>=0?Math.min(limit,Math.floor(farm.cash/c.bid)):0;
  if(open&&affordable<limit)el(row,'small',affordable?'农场现可收购 '+affordable+' 份':'农场收购资金不足，请稍后再试');
  if(held>20)el(row,'small','每次最多出售 20 份');
  if(held>=3&&held<=21){
   const quantity=held-1;
   action(row,'留种 1 份，卖出 '+quantity+' 份 · +'+c.bid*quantity+' 联邦币',{op:'deliver',item:c.name,quantity,expected:held,price:c.bid},!open||!!bankReason||quantity>affordable);
  }
  for(const quantity of new Set([1,...(affordable>1&&affordable!==held-1?[affordable]:[]),limit]))
   action(row,'出售 '+quantity+' 份 · +'+c.bid*quantity+' 联邦币',{op:'deliver',item:c.name,quantity,expected:held,price:c.bid},!open||!!bankReason||quantity>affordable);
 }
}
