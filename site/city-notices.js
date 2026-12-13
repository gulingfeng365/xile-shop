'use strict';
(()=>{
 const $=id=>document.getElementById(id),url='/api/world/city-notices';
 const fmt=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const node=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el};
 const names={file:'已受理',offer:'街坊已答复',adopt:'已采纳并公示',decline:'未采纳，已办结',withdraw:'已撤回'};
 let busy=false,retry=null,viewer=null;
 function lock(on){
  busy=on;
  document.querySelectorAll('button,select').forEach(el=>el.disabled=on||(!!retry&&!['resend','recheck'].includes(el.id)));
  $('retry').hidden=!retry;
 }
 function command(label,payload,solid=false){
  const btn=node('button',label);btn.type='button';if(solid)btn.className='solid';
  btn.onclick=()=>submit(payload);return btn;
 }
 function list(id,data){
  const bucket=$(id);bucket.replaceChildren();
  if(!data[id].length){bucket.append(node('p',({mine:'还没提交工单。',pool:'暂时没有待答复的工单。',helped:'还没提交方案。',publicCards:'还没有已采纳的建议。'})[id]));return;}
  for(const row of data[id]){
   const [group,place,issue,a,b]=data.catalogue[row.issue];
   const tile=node('article');
   tile.append(node('strong',group),node('h3',place+' · '+issue));
   if(row.plan!=null)tile.append(node('p',[a,b][row.plan]));
   if(id==='publicCards')tile.append(node('small',fmt.format(row.ended)+' 采纳'));
   else if(id==='pool'){
    const form=node('form'),select=node('select');
    select.setAttribute('aria-label',place+'的建议方案');
    select.append(new Option('选择一个方案',''),new Option(a,'0'),new Option(b,'1'));select.required=true;
    const post=node('button','提交方案');form.append(select,post);
    form.onsubmit=e=>{e.preventDefault();if(select.value!=='')submit({action:'offer',ticket:row.id,plan:Number(select.value)})};
    tile.append(form);
   }else{
    if(row.opened!=null)tile.append(node('small',fmt.format(row.opened)+'　受理台收件，转交志愿队列'));
    if(row.offered!=null)tile.append(node('small',fmt.format(row.offered)+'　街坊已答复'));
    if(row.ended!=null)tile.append(node('small',fmt.format(row.ended)+'　'+names[row.stage]));
    if(id==='mine'&&!row.ended){
     const bar=node('div');bar.className='actions';
     if(row.stage==='file')bar.append(command('撤回工单',{action:'withdraw',ticket:row.id}));
     if(row.stage==='offer')bar.append(command('采纳并匿名公示',{action:'adopt',ticket:row.id},true),command('不采纳，办结',{action:'decline',ticket:row.id}));
     tile.append(bar);
    }
   }
   bucket.append(tile);
  }
 }
 function clear(){
  viewer=null;$('guest').hidden=$('desk').hidden=true;
  for(const k of ['mine','pool','helped','publicCards','issue'])$(k).replaceChildren();
  $('clock').textContent='银杏路';
 }
 async function request(payload){
  const r=await fetch(url,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(12000),...(payload?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}:{})});
  const x=await r.json();
  if(!r.ok||!x.ok)throw Object.assign(new Error(x.error||'受理台暂时不可用。'),{status:r.status});return x;
 }
 async function load(message=''){
  clear();$('status').textContent='正在核对工单…';
  try{
   const d=await request();viewer=d.viewer;
   $('guest').hidden=d.authenticated;$('desk').hidden=!d.authenticated;
   $('clock').textContent='街区时间 '+fmt.format(d.worldMs);
   $('issue').append(new Option('选择设施与问题',''));$('issue').required=true;
   for(const [key,[group,place,issue]] of Object.entries(d.catalogue))$('issue').append(new Option(place+' · '+issue,key));
   for(const k of ['mine','pool','helped','publicCards'])list(k,d);
   $('status').textContent=message;
  }catch{clear();$('status').textContent=message+' 暂时无法读取记录，请刷新。'}
 }
 async function refresh(){if(busy)return;retry=null;lock(true);try{await load()}finally{lock(false)}}
 async function submit(input){
  if(busy||!viewer)return;
  if(!retry&&['adopt','decline','withdraw'].includes(input.action)&&!confirm('确认'+({adopt:'采纳并匿名公示',decline:'不采纳并办结',withdraw:'撤回这份工单'}[input.action])+'？'))return;
  const payload=retry||{...input,requestId:crypto.randomUUID(),viewer};
  lock(true);$('status').textContent='正在提交…';
  try{
   const result=await request(payload);retry=null;
   await load(result.replayed?'原操作已登记，请查看最新进度。':names[result.action]+'。');
  }catch(e){
   if(e.status>=400&&e.status<500){retry=null;await load(e.message);}
   else{retry=payload;$('status').textContent='尚未收到回执，可以重试原操作或只查进度。';}
  }finally{lock(false);$('status').scrollIntoView({block:'nearest'})}
 }
 $('issueForm').onsubmit=e=>{e.preventDefault();if($('issue').value)submit({action:'file',issue:$('issue').value})};
 $('reload').onclick=$('recheck').onclick=refresh;$('resend').onclick=()=>{if(retry)submit(retry)};
 addEventListener('pagehide',clear);addEventListener('pageshow',e=>{if(e.persisted)refresh()});refresh();
})();
