const $=id=>document.getElementById(id),endpoint='/api/world/supply-coop';
const el=(tag,text,cls)=>{
 const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;
};
const button=(id,text,fn,disabled=false)=>{
 const b=el('button',text,'go');b.id=id;b.onclick=fn;b.disabled=disabled;return b;
};
function flower(species){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
 svg.setAttribute('class','flower');svg.setAttribute('aria-hidden','true');use.setAttribute('href','#s-'+species);svg.append(use);return svg;
}
const stamp=ms=>new Date(ms+28800000).toISOString().slice(0,19).replace('T',' ');
let data=null,job='grow',selected={},busy=false,serial=0,ctrl,timer;
const retries=new Map();
function note(text='',bad=false){$('msg').textContent=text;$('msg').dataset.bad=String(bad)}
function lock(flag){
 busy=flag;$('desk').inert=flag||!data;$('desk').setAttribute('aria-busy',String(flag));$('reload').disabled=flag;
}
function reset(){
 data=null;selected={};job='grow';retries.clear();$('date').textContent='';
 $('own').hidden=true;$('login').hidden=true;$('station').replaceChildren();$('parks').replaceChildren();
}
function work(){
 const panel=$('station');panel.replaceChildren();
 if(!data.authenticated)return;
 for(const kind of ['grow','send'])$(kind).setAttribute('aria-pressed',String(job===kind));
 const {remaining:r,plants,parks,mine,worldMs,shipments}=data;
 const tray=mine.find(t=>!t.park);
 panel.append(el('p','今日剩余：土 '+r.soil+' 份 · 水 '+r.water+' 份 · 种子包 '+r.seeds+' 个','stat'));
 if(tray){
   const ready=tray.ready<=worldMs,card=el('div','','item'),detail=el('div');
   detail.append(el('h3',plants[tray.species].name+' · '+(ready?'可以出圃':'生长中')),el('p','播种 '+stamp(tray.started)+' · 出圃 '+stamp(tray.ready)));
   card.append(flower(ready?tray.species:'sprout'),detail);
   if(job==='grow')card.append(button('dispatch','去配送岗',()=>choose('send')));
   panel.append(card);
 }
 if(job==='grow'){
   panel.append(el('p','每个世界日补足 6 份土、6 份水和 3 包种子。每包育一盘两株，发走再播下一盘。'));
   const cards=el('div','','rows');
   for(const [species,p] of Object.entries(plants)){
     const card=el('article','','crop'),can=r.soil>=p.soil&&r.water>=p.water&&r.seeds>0;
     card.append(flower(species),el('h3',p.name),el('p','土 '+p.soil+' · 水 '+p.water+' · 育苗 '+p.minutes+' 分钟'),
       button('seed-'+species,tray?'苗床使用中':can?'播种一盘':'材料不足',()=>update({action:'grow',species}),!!tray||!can));
     cards.append(card);
   }
   panel.append(cards);
 }else{
   if(!tray)panel.append(el('p','没有待运的苗盘。先去育苗岗播种。'),button('back','去育苗岗',()=>choose('grow')));
   else{
     panel.append(el('p','选一处花园。发出即分享整盘，到站后街坊都能取苗栽种。'));
     for(const [park,d] of Object.entries(parks)){
       const capacity=12-shipments.filter(t=>t.park===park).length;
       const used=data.beds.filter(t=>t.park===park).length;
       const row=el('div','','item'),desc=el('div');
       desc.append(el('h3',d.name),el('p','送达需 '+d.minutes+' 分钟 · 空花位 '+(12-used)+' · 可接收 '+capacity+' 盘'));
       row.append(desc,button('to-'+park,'送出 2 株',()=>update({action:'send',park,lot:tray.lot,species:tray.species}),tray.ready>worldMs||!capacity));
       panel.append(row);
     }
   }
   for(const lot of mine.filter(t=>t.park)){
     panel.append(el('p',plants[lot.species].name+' → '+parks[lot.park].name+' · '+(lot.arrival>worldMs?'在途，'+stamp(lot.arrival)+' 到站':'已种 '+(2-lot.units)+' / 2 株'),'stat'));
   }
 }
}
function choose(kind){job=kind;work()}
function gardens(){
 const view=$('parks');view.replaceChildren();
 const {authenticated,plants,worldMs,shipments,beds}=data;
 for(const [park,d] of Object.entries(data.parks)){
   const card=el('article'),stock=shipments.filter(t=>t.park===park),available=stock.filter(t=>t.arrival<=worldMs);
   const units=available.reduce((n,t)=>n+t.units,0);
   const moving=stock.filter(t=>t.arrival>worldMs);
   card.append(el('h3',d.name),el('p','可种 '+units+' 株 · 在途 '+moving.length+' 盘'+(authenticated?' · 我今天还能种 '+data.remaining.plots+' 株':'')));
   if(moving.length)card.append(el('p','下一盘到站 '+stamp(moving[0].arrival)));
   const select=el('select');select.setAttribute('aria-label',d.name+'苗盘');select.id='stock-'+park;
   for(const t of available)select.add(new Option(plants[t.species].name+' · 余 '+t.units+' 株 · '+t.lot.slice(0,6),t.lot));
   if(!available.length)select.add(new Option('等待配送',''));
   if(available.some(t=>t.lot===selected[park]))select.value=selected[park];
   select.disabled=!authenticated||!units;
   select.onchange=()=>{selected[park]=select.value};
   card.append(select);
   const plots=el('div','','beds');
   for(let bed=1;bed<=12;bed++){
     const t=beds.find(row=>row.park===park&&row.bed===bed);
     const cell=button('bed-'+park+'-'+bed,t?'':String(bed),()=>{
       const tray=available.find(r=>r.lot===select.value);
       if(tray)update({action:'plant',bed,park,lot:tray.lot,species:tray.species});
     },!authenticated||!!t||!units||!data.remaining?.plots);
     cell.title=bed+' 号 · '+(t?plants[t.species].name+' · '+(t.mature<=worldMs?'已开花':'生长中')+' · '+stamp(t.until)+' 腾空':'空花位');
     cell.setAttribute('aria-label',d.name+cell.title);
     if(t)cell.append(flower(t.mature<=worldMs?t.species:'sprout'));
     plots.append(cell);
   }
   card.append(plots);
   const next=beds.filter(t=>t.park===park).sort((a,b)=>a.until-b.until)[0];
   if(next)card.append(el('p','下一处腾空：'+next.bed+' 号 · '+stamp(next.until)));
   view.append(card);
 }
}
async function request(body){
 ctrl=new AbortController();
 const t=setTimeout(()=>ctrl.abort(),12000);
 try{
   const r=await fetch(endpoint,{credentials:'same-origin',cache:'no-store',method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined,signal:ctrl.signal});
   const v=await r.json();if(!r.ok)throw {status:r.status,error:v.error};if(!v.ok)throw Error('data');return v;
 }finally{clearTimeout(t)}
}
async function update(change=null,automatic=false){
 if(busy)return;
 const version=++serial;lock(true);clearTimeout(timer);
 let message=automatic?$('msg').textContent:'',bad=false;
 try{
   if(change){
     const body={...change,context:data.context,day:data.day},key=JSON.stringify(body);
     if(!retries.has(key))retries.set(key,crypto.randomUUID());
     try{
       const result=await request({...body,requestId:retries.get(key)});if(serial!==version)return;
       retries.delete(key);message=({grow:'已播种，离开页面也会生长。',send:'已发运，抵达后街坊就能栽种。',plant:'花苗已栽下，库存减少 1 株。'})[result.action];
       if(result.action==='grow')job='send';
     }catch(e){
       if(serial!==version)return;
       if(![401,409].includes(e.status)){note(e.status===429?'操作太快，请稍后再试。':'未能确认结果，请重试原操作或刷新。',true);return}
       message=e.error;bad=true;retries.delete(key);
     }
   }
   const current=await request();if(serial!==version)return;
   if(data?.context!==current.context)reset();
   data=current;
   $('own').hidden=!data.authenticated;$('login').hidden=data.authenticated;
   $('date').textContent='世界时间 '+stamp(data.worldMs);
   work();gardens();note(message||'苗盘和花位已更新。',bad);
   // One scheduled refresh for the user's own active tray; no background global polling.
   const active=data.mine.filter(t=>(t.arrival||t.ready)>data.worldMs).map(t=>t.arrival||t.ready);
   if(active.length&&!document.hidden){
     const delay=Math.min(600000,Math.ceil((Math.min(...active)-data.worldMs)/data.rate)+200);
     timer=setTimeout(()=>{if(!document.hidden)update(null,true)},Math.max(750,delay));
   }
 }catch{if(version===serial){reset();note(message+' 暂时无法读取，请刷新。',true)}}
 finally{if(version===serial)lock(false)}
}
$('reload').onclick=()=>update();$('send').onclick=()=>choose('send');$('grow').onclick=()=>choose('grow');
addEventListener('pagehide',()=>{serial++;clearTimeout(timer);ctrl?.abort();reset();busy=false});
addEventListener('pageshow',e=>{if(e.persisted)update()});
update();
