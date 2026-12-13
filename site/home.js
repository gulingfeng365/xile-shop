(() => {
 'use strict';
 const returnBanner=document.getElementById('home-return-banner');
 if(returnBanner&&new URLSearchParams(location.search).get('return')==='arena')returnBanner.hidden=false;
 const by=id=>document.getElementById(id);
 const page={
  title:by('home-title'), kicker:by('home-kicker'), intro:by('home-intro'),
  status:by('home-status'), actions:by('home-actions'), retry:by('home-load'),
  signin:by('home-signin'), own:by('home-own'), form:by('home-form'),
  name:by('home-name'), list:by('home-member-list'), count:by('home-member-count'),
  add:by('home-add'), save:by('home-save'), dirty:by('home-dirty'),
  visitor:by('home-visitor'), visitorTitle:by('home-visitor-title'),
  visitorList:by('home-visitor-list'), visitorBack:by('home-visitor-back')
 };
 const limits=Object.freeze({homeName:32,name:24,relation:24,bio:160,members:8});
 const make=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
 const str=value=>typeof value==='string'?value:'';
 const normalizedMember=m=>({name:str(m?.name).trim(),relation:str(m?.relation).trim(),bio:str(m?.bio).trim()});
 function status(message,kind=''){page.status.textContent=message;page.status.dataset.kind=kind;}
 function controls({retry=false,signin=false,own=false,label='重试'}={}){
  page.actions.hidden=!retry&&!signin&&!own;page.retry.hidden=!retry;
  page.retry.textContent=label;page.signin.hidden=!signin;page.own.hidden=!own;
 }
 let homeCost=null;
 function paintHomeZone(zone){
  const card=by('home-zone-card'), buy=by('home-zone-buy'), pay=by('home-zone-pay');
  if(!card||typeof zone?.resident!=='boolean')return false;
  card.hidden=false;
  if(Number.isInteger(zone.homeCost)&&zone.homeCost>0)homeCost=zone.homeCost;
  by('home-zone-description').textContent=zone.resident?'你的家位于北侧对练区，可以在网上向对练区分店下单。':'你的家位于南侧生活区。需要购买北侧住宅才可在线向对练区分店下单。';
  buy.hidden=zone.resident||homeCost===null;
  by('home-zone-confirm').hidden=true;
  if(homeCost!==null){
   buy.textContent='购买对练区一居小屋 · '+homeCost+' 联邦币';
   pay.textContent='确认支付 '+homeCost+' 联邦币';
   const cost=by('home-zone-cost');if(cost)cost.textContent=homeCost+' 联邦币';
  }
  return true;
 }
 async function loadHomeZone(){
  try{
   const response=await fetch('/api/arena-store',{credentials:'same-origin',cache:'no-store'});
   return response.ok?paintHomeZone(await response.json()):false;
  }catch{return false;}
 }
 by('home-zone-buy')?.addEventListener('click',()=>{const c=by('home-zone-confirm');c.hidden=false;c.open=true;});
 by('home-zone-pay')?.addEventListener('click',async()=>{
  const button=by('home-zone-pay'),notice=by('home-zone-message');if(button.disabled||homeCost===null)return;
  button.disabled=true;
  try{
   const res=await fetch('/api/arena-store',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'acquire-home',price:homeCost})});
   const data=await res.json();if(!res.ok)throw Error(data.error||'未能买下住宅。');
   if(!paintHomeZone(data)&&!await loadHomeZone()){notice.textContent='服务器已接收购房结果，住址待同步。刷新页面后确认，不必再次支付。';by('home-zone-confirm').hidden=true;return;}
   notice.textContent=data.unchanged?'你已经住在对练区，未再次扣费。':'搬家已完成。家人的设定没有改动。';
  }catch(e){notice.textContent=e.message;}finally{button.disabled=false;}
 });
 const params=new URLSearchParams(window.location.search);
 if(params.has('npc')){
  const raw=params.get('npc')||'';
  const match=/^NPC-(\d{3})$/i.exec(raw);
  const index=match?Number(match[1])-1:-1;
  if(index<0||index>=150){
   page.title.textContent='没找到这户街坊';page.kicker.textContent='虚构街坊 · 拜访';
   page.intro.textContent='街坊小屋使用 NPC-001 至 NPC-150 的编号。';
   status('这个编号没有对应的 NPC 小屋。','error');controls({own:true});return;
  }
  // Identity numbering mirrors the public, fully fictional neighbors.js cast.
  const lead=['岚见','麦穗气泡','遥川','纸月','苏棠','北窗'];
  const roots=['朝雾','桥湾','栀野','枝白','浅湾','松汀','方屿','鹭枝','云缝','江雁','青檐','柳晴','野杉','澄溪','湖灯','槐影','觅舟','余澈','秋舟','星埠','风帘','池霁','榆墨','石岑'];
  const tails=['拾签','听潮','沏茶','折页','数灯','捡句'];
  const offset=index-lead.length;
  const number=index+1;
  const uid='NPC-'+String(number).padStart(3,'0');
  const citizen=window.XileNpcDirectory?.get(uid);
  const resident=citizen?.name||lead[index]||(roots[Math.floor(offset/6)]+tails[offset%6]);
  const doors=['风铃小院','榆荫住处','纸灯小屋','青石门廊','晚潮居','晴台人家','沿溪灯房','近窗公寓','白瓦院'];
  const given=['春迟','禾木','阿蕴','望澜','一盏','燕宁','小枫','南浮','云苓','阿砚','齐舟','溪客','稻叶','木舟','音屿','秋枝','桔梗','林影','青鸟','孟爻','秦藻','沐白','阿余','书溪'];
  const relations=['伴侣','姐姐','弟弟','表亲','姑姑','舅舅','祖母','祖父','同住的家人'];
  const scenes=['下雨前会先去把门边的花搬进来。','最爱在早餐桌边读一页书。','总能记住街区哪家小店最早开门。','最近在学把写废的信纸折成书签。','喜欢和屋里的人比赛谁能煮出更香的汤。','晚上会给门边留一盏灯。','打理窗台的小植物，也收藏手绘地图。','每周挑一天把旧明信片翻出来看。'];
  const title=resident+'的'+doors[(number*5)%doors.length];
  page.title.textContent=title;page.kicker.textContent=(citizen?.homeDistrict==='arena'?'北侧对练区':'南侧生活区')+' · 拜访 '+uid;
  document.title=title+'｜喜乐街区';
  page.intro.textContent='敲一敲门，认识'+resident+'和故事里与这间小屋相连的人。';
  page.visitorTitle.textContent=resident+'的家人';
  page.visitorBack.href='/neighbors?player='+encodeURIComponent(uid);
  const roster=Array.from({length:1+(number*7)%4},(_,i)=>({
   name:given[(number*5+i*7)%given.length],
   relation:relations[(number*2+i*5)%relations.length],
   bio:scenes[(number*3+i*3)%scenes.length]
  }));
  for(const member of roster){
   const card=make('li');card.append(make('strong',member.name),make('span',member.relation),make('p',member.bio));page.visitorList.append(card);
  }
  page.visitor.hidden=false;status('');controls();return;
 }
 let revision=null,rows=[],baseline='',dirty=false,busy=false,blocked=false,nextId=0;
 function current(){
  return {
   homeName:page.name.value.trim(),
   members:rows.map(row=>normalizedMember({name:row.name.value,relation:row.relation.value,bio:row.bio.value}))
  };
 }
 function update(){
  dirty=!page.form.hidden&&JSON.stringify(current())!==baseline;
  page.count.textContent=rows.length+' / '+limits.members;
  page.dirty.textContent=busy?'正在处理…':dirty?'有未保存的改动':'没有未保存的改动';
  page.name.disabled=busy;
  page.add.disabled=busy||rows.length>=limits.members;
  page.save.disabled=busy||blocked||!dirty;
  for(const row of rows)row.group.disabled=busy;
 }
 function empty(){
  if(rows.length){by('home-empty')?.remove();return;}
  if(by('home-empty'))return;
  const p=make('p','名单还是空的。想好了就加一位，不必凑满。');
  p.id='home-empty';p.className='home-empty';page.list.append(p);
 }
 function makeField(parent,id,label,field,value,limit,placeholder,required=false){
  const wrap=make('div'),title=make('label',label),input=make(field);
  title.htmlFor=id;input.id=id;input.name=id;input.value=value;
  input.maxLength=limit;input.placeholder=placeholder;input.required=required;
  if(field==='textarea')input.rows=3;
  wrap.append(title,input);parent.append(wrap);return input;
 }
 function appendRow(data={},focus=false){
  if(rows.length>=limits.members)return;
  by('home-empty')?.remove();
  const id='home-member-'+(++nextId);
  const group=make('fieldset'),legend=make('legend'),fields=make('div');
  group.className='home-member';fields.className='home-fields';
  const member=normalizedMember(data);
  const name=makeField(fields,id+'-name','名字','input',member.name,limits.name,'故事里怎么称呼？',true);
  const relation=makeField(fields,id+'-relation','与我的关系','input',member.relation,limits.relation,'例如：伴侣、妹妹、家人',true);
  group.append(legend,fields);
  const bio=makeField(group,id+'-bio','一句介绍（选填）','textarea',member.bio,limits.bio,'一点习惯、爱好，或你们的故事');
  const remove=make('button','移除这位家人');
  remove.type='button';remove.className='home-remove home-member-remove';
  group.append(remove);
  const row={group,legend,name,relation,bio,remove};rows.push(row);page.list.append(group);
  remove.addEventListener('click',()=>{
   const where=rows.indexOf(row);
   rows=rows.filter(item=>item!==row);group.remove();relabel();empty();update();
   (rows[Math.min(where,rows.length-1)]?.name||page.add).focus();
   status('已从草稿移除。保存后才会更新。');
  });
  for(const input of [name,relation,bio]) input.addEventListener('input',()=>{
   input.setCustomValidity('');update();
  });
  relabel();update();if(focus)name.focus();
 }
 function relabel(){
  rows.forEach((row,index)=>{
   row.legend.textContent='家人 '+(index+1);
   row.remove.setAttribute('aria-label','移除家人 '+(index+1));
  });
 }
 function apply(data){
  const area=data?.home||data;
  if(!area||typeof area.homeName!=='string'||!Array.isArray(area.members)||
     !(typeof area.revision==='number'||typeof area.revision==='string'||area.revision===null)){
   throw new Error('小屋服务返回了无法识别的数据。请重试。');
  }
  revision=area.revision;blocked=false;
  page.form.hidden=false;page.name.value=area.homeName;
  loadHomeZone();
  rows=[];page.list.replaceChildren();
  for(const m of area.members.slice(0,limits.members))appendRow(m);
  baseline=JSON.stringify(current());
  page.title.textContent=area.homeName.trim()||'我的家';
  page.intro.textContent='给小屋起个名字，也给故事里的家人留一扇窗。';
  empty();controls();update();
 }
 async function fetchHome(options={}){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),12000);
  try{
   const response=await fetch('/api/home',{
    credentials:'same-origin',cache:'no-store',signal:controller.signal,
    headers:{Accept:'application/json',...(options.body?{'Content-Type':'application/json'}:{})},...options
   });
   const payload=await response.json().catch(()=>null);
   if(!response.ok)throw Object.assign(new Error(str(payload?.error)||'小屋数据暂时无法读取。'),{status:response.status});
   return payload;
  }catch(err){
   if(err?.name==='AbortError')throw new Error('连接超时。可以重试；如果正在保存，也可先刷新确认。');
   if(err instanceof TypeError)throw new Error('无法连接小屋服务，请检查网络后重试。');
   throw err;
  }finally{clearTimeout(timer);}
 }
 async function load(force=false){
  if(busy)return;
  if(force&&dirty&&!window.confirm('放弃本页未保存的修改，读取服务器上的最新小屋？'))return;
  busy=true;page.retry.disabled=true;update();status('正在读取小屋…');
  try{apply(await fetchHome());status('');}
  catch(err){
   if(err.status===401){
    blocked=true;status('请先登录，再打开你的私人小屋。','error');
    controls({signin:true});
   }else{
    status(err.message||'没能打开小屋。请重试。','error');
    controls({retry:true,label:dirty?'重新读取最新小屋':'重试'});
   }
  }finally{busy=false;page.retry.disabled=false;update();}
 }
 page.name.addEventListener('input',()=>{page.name.setCustomValidity('');update();});
 page.add.addEventListener('click',()=>{if(!busy)appendRow({},true);});
 page.retry.addEventListener('click',()=>{void load(true);});
 page.form.addEventListener('submit',async event=>{
  event.preventDefault();if(busy||blocked||!dirty)return;
  const fields=[[page.name,'请填写小屋名称。']];
  for(const row of rows)fields.push([row.name,'请填写这位家人的名字。'],[row.relation,'请填写这位家人与我的关系。']);
  for(const [field,message] of fields){
   field.setCustomValidity(field.value.trim()?'':message);
   if(!field.reportValidity())return;
  }
  const data=current();busy=true;update();status('正在保存…');
  try{
   apply(await fetchHome({method:'POST',body:JSON.stringify({...data,revision})}));
   status('小屋已保存到你的账号。','success');
  }catch(err){
   if(err.status===401){
    blocked=true;status('登录已过期。这一页的未保存改动还在，重新登录后才能保存。','error');
    controls({signin:true});
   }else if(err.status===409){
    blocked=true;status('另一个页面更新了小屋，本页草稿没有覆盖它。你可以先复制想保留的内容，然后读取最新版。','error');
    controls({retry:true,label:'重新读取最新小屋'});
   }else status(err.message||'保存失败。改动仍留在本页，请重试。','error');
  }finally{busy=false;update();}
 });
 window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
 empty();void load();
})();
