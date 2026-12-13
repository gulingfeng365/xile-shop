const $=s=>document.getElementById(s),url='/api/world/store-shift';
const stamp=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
let d,locked=false;
const sends=new Map();
function text(id,s){$(id).textContent=s;}
function node(type,str){const n=document.createElement(type);if(str)n.textContent=str;return n;}
function setBusy(b){locked=b;$( 'refresh').disabled=b;['shelve','give-back'].forEach(id=>$(id).disabled=b);if(d)document.querySelectorAll('.claim').forEach(n=>n.disabled=b||!!d.carrying||d.today>=5||n.dataset.empty==='yes');}
async function request(op){
 const res=await fetch(url,{cache:'no-store',credentials:'same-origin',...(op?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(op)}:{})});
 const obj=await res.json().catch(()=>null);
 if(!res.ok||!obj?.ok)throw Object.assign(new Error(obj?.error||'未收到服务器确认。'),{status:res.status});
 return obj;
}
async function refresh(){
  d=await request();const fmt=s=>stamp.format(new Date(s));
  text('clock','街区时间 '+fmt(d.worldMs)+'（UTC+8）');
  $('signin').hidden=d.authenticated;
  $('carry').hidden=!d.carrying;
  $('history').hidden=!d.authenticated;
  if(d.carrying){
    const good=d.goods.find(x=>x.sku===d.carrying.sku);
    text('load-title','已领一箱'+good.name+' · '+good.aisle);
    text('load-ready',d.carrying.readyAt>d.worldMs?'可上架时间：'+fmt(d.carrying.readyAt):'已经可以上架。');
  }
  $('goods').replaceChildren(...d.goods.map(g=>{
    const article=node('article');article.className='product';
    article.append(node('h3',g.name+' · '+g.aisle),node('p','后仓 '+g.available+' 箱　货架 '+g.shelved+' 箱　途中 '+g.onDuty+' 箱'));
    if(d.authenticated){
     const b=node('button','领一箱');b.className='claim';b.dataset.empty=g.available?'no':'yes';b.setAttribute('aria-label','领一箱'+g.name);
     b.onclick=()=>submit({action:'claim',sku:g.sku});article.append(b);
    }return article;
  }));
  const lookup=new Map(d.goods.map(g=>[g.sku,g.name]));
  $('logs').replaceChildren(...(d.delivered.length?d.delivered.map(x=>node('li',fmt(x.at)+' · 上架一箱'+lookup.get(x.sku))):[node('li','还没有上架记录。')]));
}
async function load(){
 if(locked)return;setBusy(true);
 try{await refresh();text('status','');}
 catch(e){text('status',e.message);}
 finally{setBusy(false);}
}
async function submit(op){
 if(locked)return;setBusy(true);
 const key=JSON.stringify(op);
 if(!sends.has(key))sends.set(key,crypto.randomUUID());
 text('status','正在保存…');
 try{
  await request({...op,requestId:sends.get(key)});
  sends.delete(key);
  try{await refresh();text('status',({claim:'已领货，刷新页面也能取回这箱货。',shelve:'这箱货已上架。',return:'已退回后仓。'})[op.action]);}
  catch{text('status','操作已保存，刷新查看。');}
 }catch(e){
  if(e.status&&e.status<500&&e.status!==429){sends.delete(key);try{await refresh();}catch{}}
  text('status',e.message||'未收到确认，可重试。');
 }finally{setBusy(false);}
}
$('refresh').onclick=load;
$('shelve').onclick=()=>{if(d?.carrying)submit({action:'shelve',claimId:d.carrying.claimId});};
$('give-back').onclick=()=>{if(d?.carrying)submit({action:'return',claimId:d.carrying.claimId});};
void load();
