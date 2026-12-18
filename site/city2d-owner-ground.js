// The backpack entry is private, backed by the same official owner session.
const endpoint='/api/world/world63/society/owner-ground-visual';
export function ownerGroundBackpack({allowed,scope,visible,close,effect,notice,fetcher=fetch}){
 let host=null,key=null,last=null,requested=false,busy=false,ticket=0,pending=null;
 const value=reply=>reply?.source==='owner-ground-visual-v1'&&reply.scope===key&&
  (reply.item===null||reply.item?.name==='地面试射器'&&Number.isInteger(reply.item.remaining)&&
   reply.item.remaining>=0&&reply.item.remaining<=24&&typeof reply.item.equipped==='boolean');
 const current=(k,t)=>ticket===t&&visible()&&allowed()&&scope()===k;
 function clear(){
  ++ticket;key=null;last=null;requested=false;busy=false;pending=null;
  if(host){host.replaceChildren();host.hidden=true;delete host.dataset.groundState}
 }
 function render(){
  if(!host||!last||!visible()||!allowed()||scope()!==key)return;
  const item=last.item,stamp=[item?.remaining,item?.equipped,busy].join(':');
  if(host.dataset.groundState===stamp)return;
  host.dataset.groundState=stamp;host.hidden=false;host.replaceChildren();
  const row=document.createElement('li');
  row.textContent=item?'地面试射器 × 1 · 视觉次数 '+item.remaining+'/24':'地面试射器 · 仅此角色可领取一次（24次）';
  const action=(label,op,disabled=false)=>{
   const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=disabled||busy;
   b.addEventListener('click',()=>void command(op));row.append(b);
  };
  if(!item)action('领取','grant');
  else if(!item.equipped)action('装备','equip');
  else{action('显示脚下光效','use',item.remaining===0);action('收起','stow')}
  host.append(row);
 }
 const opts=()=>({credentials:'same-origin',cache:'no-store',redirect:'error',
  headers:{'X-Xile-Map-Mode':'national-63'}});
 async function command(op){
  if(!key||busy||!current(key,ticket))return;
  const role=key,t=ticket;busy=true;render();
  pending=pending?.op===op?pending:{op,requestId:crypto.randomUUID()};
  try{
   const old=opts(),request={...old,method:'POST',headers:{...old.headers,'Content-Type':'application/json'},
    body:JSON.stringify({...pending,scope:role})};
   const r=await fetcher(endpoint,request);const reply=await r.json();
   if(!current(role,t))return;
   pending=null;
   if(!r.ok||!value(reply)){
    if([401,403,404].includes(r.status))clear();
    notice(reply?.error??'暂时无法核对测试物。');return
   }
   last=reply;
   if(reply.effect===true&&op==='use'){
    close();effect(role);
   }else notice(op==='grant'?'测试物已在背包中。':'测试物状态已更新。')
  }catch{if(current(role,t))notice('暂时无法核对结果；重试不会重复使用次数。')}
  finally{if(current(role,t)){busy=false;render()}}
 }
 return {clear,sync(node){
  if(!node)return;host=node;
  const k=visible()&&allowed()?scope():null;
  if(!k){if(key||!host.hidden)clear();return}
  if(k!==key){clear();key=k}
  if(requested){render();return}
  requested=true;
  const t=ticket;
  void fetcher(endpoint,opts()).then(async r=>{
   if(!r.ok||!current(k,t))return;
   const reply=await r.json();
   if(!current(k,t)||!value(reply))return;
   last=reply;render()
  }).catch(()=>{});
 }};
}
