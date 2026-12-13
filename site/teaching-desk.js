const $=id=>document.getElementById(id),api='/api/world/teaching-desk';
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;n.className=cls;return n};
function button(text,fn,cls=''){const n=el('button',text,cls);n.type='button';n.onclick=fn;return n}
function link(text,href){const n=el('a',text);n.href=href;return n}
function row(...children){const n=el('div','','row');n.append(...children);return n}
const stamp=ms=>new Date(ms+28800000).toISOString().slice(0,16).replace('T',' ');
const count=grade=>grade.marks.split('1').length-1;
let data,busy=false,pending=null,epoch=0,draft=[0,2,4],title=0;
const url=id=>id?'?course='+encodeURIComponent(id):'';
const focusId=()=>new URL(location.href).searchParams.get('course')||'';
function lock(v){
 busy=v;$('workspace').setAttribute('aria-busy',String(v));
 for(const e of document.querySelectorAll('button,select,input'))e.disabled=v;
}
function say(text,retry=false){
 $('message').textContent=text;$('flash').hidden=!text;$('retry').hidden=!retry;
 if(text)$('flash').scrollIntoView({block:'nearest'});
}
function wipe(){
 data=null;for(const id of ['listing','records','classes','editor','current'])$(id).replaceChildren();
 for(const id of ['journal','former','current'])$(id).hidden=true;
}
function menu(label,choices,value,update){
 const l=el('label',label),s=el('select');
 for(const [key,text] of choices){const o=el('option',text);o.value=key;s.append(o)}
 s.value=value;s.onchange=()=>update(Number(s.value));l.append(s);return l;
}
function studio(){
 const box=$('editor');box.replaceChildren();
 if(!data.qualified){
   box.append(el('p','学完银杏路生活课，就能选题、排课，给街坊开一堂微课。'),link('去上生活课 ↗','/school'));return;
 }
 const active=data.own.find(c=>c.closed===null);
 if(active){box.append(el('p','已有一个班在上课。撤下后可以重新编排。'),button('查看授课情况',()=>open(active.id)));return}
 box.append(el('p','三个单元各选一题，调整讲课顺序。每个街区日内最多开四班。','muted'),
   menu('班名',data.names.map((n,i)=>[i,n]),title,x=>title=x));
 draft.forEach((id,i)=>{
   const item=data.items[id],block=el('fieldset');
   const change=(k)=>{draft[i]=k;studio();$('editor').querySelectorAll('fieldset select')[i].focus()};
   const move=dir=>{[draft[i],draft[i+dir]]=[draft[i+dir],draft[i]];studio();$('editor').querySelectorAll('fieldset select')[i+dir].focus()};
   block.append(el('legend',(i+1)+' · '+item.topic),menu('选题',data.items.filter(u=>u.topic===item.topic).map(u=>[u.id,u.title]),id,change),
      el('p',item.reading,'info'),el('p',item.prompt),el('p',item.options.join('　/　'),'info'));
   const moves=row();if(i>0)moves.append(button('↑ 上移',()=>move(-1)));if(i<2)moves.append(button('↓ 下移',()=>move(1)));
   block.append(moves);box.append(block);
 });
 box.append(button('发布微课',()=>send({op:'publish',title,plan:draft.join('')}),'prime'));
}
function open(id){
 if(busy)return;
 history.replaceState(null,'',location.pathname+url(id));sync(true);
}
function summary(c){
 const a=el('article'),when=stamp(c.opened);
 const txt=c.mine?'查看班级':c.grade?'看批阅':data.signedIn?'进入课堂':'旁听';
 a.append(row(el('h3',c.title),button(txt,()=>open(c.id),txt==='进入课堂'?'prime':'')),
 el('p',Array.from(c.plan,id=>data.items[id].title).join(' · '),'info'),
 el('small',when+'　'+(c.closed!==null?'已撤下':c.mine?'我开的班':c.grade?'已交卷':'开放中')+(c.grade?'　'+count(c.grade)+' / 3':'')));
 return a;
}
function lesson(c){
 const box=$('current');box.replaceChildren();box.hidden=false;
 if(!c){box.append(el('p','这节课已撤下或链接无效。'),button('返回课表',()=>open('')));return}
 box.append(row(el('h2',c.title+' · '+(c.mine?'授课记录':c.grade?'作业批阅':'随堂练习')),button('收起',()=>open(''))),
   el('p',stamp(c.opened)+' 开课'+(c.closed===null?'':'　'+stamp(c.closed)+' 撤下'),'info'));
 if(c.mine){
   box.append(el('p',c.stats.count+' 人交卷 · 各题答对人数','note'));
   Array.from(c.plan).forEach((id,i)=>{
     const bar=el('progress');bar.max=Math.max(1,c.stats.count);bar.value=c.stats.hits[i];bar.setAttribute('aria-label',data.items[id].title);
     box.append(row(el('p',(i+1)+'. '+data.items[id].title),el('strong',c.stats.hits[i]+' / '+c.stats.count)),bar);
   });
   if(c.closed===null){
     const w=button('撤下微课',()=>{
       w.replaceWith(el('p','撤下后不能再交卷。已交作业仍可查阅。'),row(button('保留',()=>lesson(c)),button('确认撤下',()=>send({op:'withdraw',course:c.id}),'danger')));
     },'danger');
     box.append(el('p','把本页链接交给同学即可进入这个班。','muted'),w);
   }
   return;
 }
 const form=el('form');form.id='paper';
 if(c.grade)form.append(row(el('span','答对 '+count(c.grade)+' / 3','score'),el('small',stamp(c.grade.when)+' 交卷')));
 else form.append(el('p','读完三段短文再交卷。每个班只记一次，交卷后可看解析。','note'));
 Array.from(c.plan).forEach((id,i)=>{
   const item=data.items[id],block=el('fieldset');
   block.append(el('legend',(i+1)+'. '+item.title),el('p',item.reading,'info'),el('strong',item.prompt));
   if(c.grade){
     const correct=c.grade.marks[i]==='1';
     block.append(el('p',(correct?'✓ 答对了':'再想想')+' · 你的选择：'+item.options[c.grade.answers[i]],correct?'':'warn'),
       el('p',c.grade.notes[i],'note'));
   }else item.options.forEach((text,x)=>{
      const l=el('label'),r=el('input');r.type='radio';r.name='q'+i;r.value=x;r.required=true;l.append(r,text);block.append(l);
   });
   form.append(block);
 });
 if(!c.grade&&data.signedIn){
   const b=el('button','交卷','prime');b.type='submit';form.append(b);
 }else if(!c.grade)form.append(link('登录后交卷 ↗','/account'));
 form.onsubmit=e=>{
   e.preventDefault();if(c.grade||busy||!data.signedIn)return;
   send({op:'submit',course:c.id,answers:[0,1,2].map(i=>form.elements['q'+i].value).join('')});
 };
 box.append(form);
}
function draw(d){
 wipe();data=d;
 $('clock').textContent=stamp(d.worldMs)+'　街区时间 ×'+d.rate;
 if(!d.live.length)$('listing').append(el('p','还没有开课的班级。','muted'));
 for(const [key,box] of [['live','listing'],['own','classes'],['history','records']])$(box).append(...d[key].map(summary));
 $('journal').hidden=!d.history.length;$('former').hidden=!d.own.length;
 studio();if(focusId())lesson(d.focus);
}
async function call(payload){
 const res=await fetch(api+(payload?'':url(focusId())),{cache:'no-store',mode:'same-origin',credentials:'same-origin',redirect:'error',
  signal:AbortSignal.timeout(12000),method:payload?'POST':'GET',headers:payload?{'Content-Type':'application/json'}:{},body:payload?JSON.stringify(payload):undefined});
 const d=await res.json();if(!res.ok||!d.ok)throw {code:res.status,message:d.error};return d;
}
async function sync(scroll=false,payload=null){
 if(busy)return;
 const turn=++epoch;lock(true);say('');let note='';
 try{
   if(payload){
     const receipt=await call(payload);if(turn!==epoch)return;
     pending=null;note={publish:'已开课。',submit:'已交卷。',withdraw:'已撤下。'}[payload.op];
     history.replaceState(null,'',location.pathname+url(receipt.course));
   }
   const d=await call();if(turn!==epoch)return;
   pending=null;draw(d);
   if(scroll&&!$('current').hidden)$('current').focus();
   if(note)say(note);
 }catch(err){
   if(turn!==epoch)return;
   if(err.code<500)pending=null;
   if(!pending){wipe();$('clock').textContent='请刷新课表'}
   say(note+(err.code&&err.code<500?err.message:'暂时未能确认，请刷新课表或重试。'),!!pending);
 }finally{if(turn===epoch)lock(false)}
}
function send(op){if(!busy){pending={...op,requestId:crypto.randomUUID()};sync(true,pending)}}
$('retry').onclick=()=>pending&&sync(true,pending);
$('refresh').onclick=()=>sync();
addEventListener('pagehide',()=>{epoch++;pending=null;wipe();lock(false);say('')});
addEventListener('pageshow',e=>{if(e.persisted)sync()});
sync();
