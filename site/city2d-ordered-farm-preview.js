import {outdoorFarmTrial} from './city2d-farm-sites.js';
const field=outdoorFarmTrial.id;
const seedFixtureOrigin='https://farm-seed-integration.invalid';
const route='/api/world/society/farm-backpack';
const seedPath='/api/world/society/ordered-seed';
const safe=n=>Number.isSafeInteger(n)&&n>=0;
// Mount onto the original preview user's #pocket / #inventory. A caller must
// explicitly supply a detached transport, and the official map is never wired.
export function mountOrderedFarmBackpack(document,{request,origin,official=true,newId=()=>crypto.randomUUID()}={}){
 if(official!==false||origin!==seedFixtureOrigin||typeof request!=='function')return false;
 const open=document.getElementById('pocket'),bag=document.getElementById('inventory');
 if(!open||!bag)return false;
 const panel=document.createElement('section');
 panel.hidden=true;panel.dataset.orderedFarmBackpack='';bag.append(panel);
 let serial=0;
 const node=(tag,label)=>{const e=document.createElement(tag);e.textContent=label;return e};
 const render=async (body=null)=>{
  const ticket=++serial;panel.hidden=false;
  panel.replaceChildren(node('p','读取室外示范田…'));
  let data;
  try{data=await (await request(route,body)).json()}catch{data=null}
  if(ticket!==serial||!bag.open)return;
  const value=data?.state;
  const progress=Number.isInteger(data?.percent)&&data.percent>=0&&data.percent<=100;
  const exact=data?.site===field&&safe(data?.startedAt)&&progress;
  const timed=exact&&safe(data.readyAt)&&safe(data.worldMs)&&data.readyAt>data.startedAt&&data.worldMs>=data.startedAt;
  const remaining=timed?Math.ceil(Math.max(0,data.readyAt-data.worldMs)/1000):null;
  const countdown=remaining>0?' 距成熟还需 '+Math.floor(remaining/60)+' 分 '+(remaining%60)+' 秒（游戏时间）。':'';
  const label=value==='harvested'?'已收获，小麦已放进背包。':
   value==='not-at-plot'?'请徒步回到原示范田。':
   exact&&value==='growing'?'小麦生长进度：'+data.percent+'%。'+countdown:
   exact&&value==='paused'?'世界时钟已暂停。小麦生长进度：'+data.percent+'%。'+countdown:
   exact&&value==='ripe'&&data.percent===100?'该地块的小麦已成熟。':'未能确认这块示范田的作物。';
  panel.replaceChildren(node('p',label));
  if(exact&&['paused','growing'].includes(value)){
   const refresh=node('button','更新生长进度');refresh.type='button';
   refresh.onclick=()=>{if(!bag.open||ticket!==serial||refresh.disabled)return;refresh.disabled=true;return render()};
   panel.append(refresh)
  }
  if(value!=='ripe'||!exact||data.percent!==100)return;
  const harvest=node('button','收获室外小麦');harvest.type='button';
  harvest.onclick=()=>{
   if(!bag.open||ticket!==serial||harvest.disabled)return;
   harvest.disabled=true;
   return render({site:field,startedAt:data.startedAt,request:newId()});
  };
  panel.append(harvest)
 };
 open.addEventListener('click',()=>{if(bag.open)return render()});
 bag.addEventListener('isolatedFarmChanged',()=>{if(bag.open)return render()});
 bag.addEventListener('close',()=>{++serial;panel.hidden=true;panel.replaceChildren()});
 return true;
}

export function mountManagedSeedFarm(document,{
 request=(path,body)=>fetch(path,{cache:'no-store',credentials:'same-origin',method:body?'POST':'GET',
  ...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})}),
 newId=()=>crypto.randomUUID()
}={}){
 if(document.documentElement?.dataset.orderedFarmPreview!=='memory-v1')return false;
 if(!mountOrderedFarmBackpack(document,{request,origin:seedFixtureOrigin,official:false,newId}))return false;
 const open=document.getElementById('pocket'),bag=document.getElementById('inventory');
 const pane=document.createElement('section');
 pane.dataset.managedSeedShelf='';pane.hidden=true;bag.append(pane);
 let generation=0,payRequest=null;
 const make=(tag,label)=>{const n=document.createElement(tag);n.textContent=label;return n};
 async function paint(message=''){
  const current=++generation;pane.hidden=false;
  pane.replaceChildren(make('p','读取隔离种子与场地…'));
  let owned,fieldRead;
  try{
   const [inventory,spot]=await Promise.all([request(seedPath),request(route)]);
   if(inventory.ok)owned=await inventory.json();
   fieldRead=await spot.json();
  }catch{/* Render no action on any uncertain response. */}
  if(current!==generation||!bag.open)return;
  if(!owned||!safe(owned.price)||owned.price<=0||!fieldRead){
   pane.replaceChildren(make('p','暂不能核实种子或场地。'));return
  }
  pane.replaceChildren(make('p',message||(owned.order?'已持有一份有付款记录的小麦种子。':'背包没有已付未使用的小麦种子。')));
  function action(label,body){
   const b=make('button',label);b.type='button';
   b.onclick=async()=>{
    if(!bag.open||current!==generation||b.disabled)return;
    b.disabled=true;
    let ok=false;
    try{ok=(await request(seedPath,body())).ok}catch{/* Keep the same buy ID if it is retried. */}
    if(!bag.open||current!==generation)return;
    if(ok&&label.startsWith('购买'))payRequest=null;
    if(ok&&label.startsWith('播种')){
     bag.dispatchEvent(new Event('isolatedFarmChanged'));
     await paint('已在原地块使用一份种子。成长状态已更新。');return
    }
    await paint(ok?'已购买一份种子。':'尚未确认操作。请核对当前位置和种子再试。')
   };
   pane.append(b)
  }
  if(!owned.order)action('购买一份小麦种子 · '+owned.price+' 联邦币（隔离）',
   ()=>({op:'buy',request:payRequest??=newId()}));
  else if(fieldRead.state==='crop-unverified')action('播种一份已购小麦种子',
   ()=>({op:'sow',order:owned.order,request:newId()}));
  else if(fieldRead.state==='not-at-plot')pane.append(make('p','请到原室外示范田后再使用。'))
 }
 open.addEventListener('click',()=>{if(bag.open)return paint()});
 bag.addEventListener('close',()=>{++generation;pane.hidden=true;pane.replaceChildren()});
 return true
}
