import {counters,emotes} from './city2d-jobs.js';

export function everyday({button,modal,tell,stop,clearInput,location,people,state,post,remember}){
 const el=id=>document.getElementById(id);
 let act=null;
 const active=()=>act&&act.room===location().room&&performance.now()<act.end?act:null;
 const title=el('title'),body=el('body'),choices=el('rides');
 function menu(name,text){
  stop();clearInput();el('visit').hidden=true;title.textContent=name;body.textContent=text;
  choices.replaceChildren();if(!modal.open)modal.showModal()
 }
 function counter(){
  const {firm}=location(),data=state(),f=data?.firms[firm];
  if(!f)return tell('共享服务暂未连接');
  const [name,item,host]=counters[f.sector],held=data.me.carried;
  menu(f.name+' · '+name,host+'在岗 · '+item+' × '+(f.onShelf??4)+' · 信任变化 '+(data.me.counterTrust||0)+
   (held?' · 随身携带'+counters[held.firm%12][1]+(held.missing?'（未登记）':held.found?'（拾获）':'（已登记）'):''));
  function add(label,choice){
   const b=button(label,async()=>{
    if(choice==='take'&&!b.dataset.confirm){
     b.dataset.confirm='1';b.textContent='确认擅自拿走';
     body.textContent='未经许可拿走物品会影响信任，工作人员会登记缺失，附近的人也可能制止。';return
    }
    for(const child of choices.children)child.disabled=true;
    const res=await post({type:'counter',firm,choice,ticket:held?.ticket});
    if(!modal.open||!choices.contains(b))return;
    if(!res?.me){
     body.textContent=res?.error||'正在同步，请稍后再试';
     for(const child of choices.children)child.disabled=false;
     return
    }
    modal.close();tell(res.me.history[0]);
    const line=choice==='take'?'等等，请回来登记！':choice==='return'?'收到了，谢谢！':choice==='tidy'?'谢谢帮忙清点！':'登记好了。';
    act={room:location().room,end:performance.now()+4200,line}
   });
   choices.append(b)
  }
  if(held?.firm===firm){
   if(held.missing)add('补登记','register');
   add('归还'+item,'return')
  }else if(!held){
   add('登记领用','borrow');add('未经允许拿走','take')
  }else body.textContent+=' · 请先回'+data.firms[held.firm].name+'归还';
  add('帮忙整理','tidy')
 }
 function respond(p,k){
  if(k==='rude')return p.child?'我去找大人。':/警|保安/.test(p.job)?'请遵守秩序！':'别催，大家都在等。';
  if(k==='sorry')return '没关系，下次好好说。';
  if(k==='help')return /医生|护士|药师/.test(p.job)?'哪里不舒服？':p.child?'我去叫大人！':p.witness?'我也很紧张，找别人吧。':'怎么了？我来看看。';
  if(k==='dance')return /值班|司机|警员|医生/.test(p.job)?'还在工作，改天吧！':'我也来！';
  if(k==='quiet')return '好的，我小声些。';
  if(k==='thanks')return '不客气！';
  return k==='wave'?(p.child?'你好！':p.witness?'你也看见了吗？':'嗨，又见面了！'):'谢谢鼓励！'
 }
 function objectOption(label,command){
  choices.append(button(label,async e=>{
   const b=e.currentTarget;b.disabled=true;
   const result=await post(command);
   if(!modal.open||!choices.contains(b))return;
   if(!result?.me){body.textContent=result?.error||'正在同步，请稍后再试';b.disabled=false;return}
   modal.close();tell(result.me.history[0])
  }))
 }
 function gestures(target){
  const {room}=location();
  menu(target?'对'+target.name+'做动作':'自由动作',target?'对方会自行回应。':'选择动作，或先选身边的人。');
  for(const [key,[label]] of Object.entries(emotes))choices.append(button(label,()=>{
   const {x,y}=location();
   const near=people().filter(p=>Math.hypot(x-p.x,y-p.y)<155);
   const p=target?near.find(p=>p.id===target.id):near[0];
   if(target&&!p){body.textContent='对方已走远。';return}
   act={key,room,end:performance.now()+4600,id:p?.id,answer:p&&!p.peer?respond(p,key):''};
   if(p&&!p.peer){
    if(key==='rude')remember(p,-1);
    else if(key==='sorry'&&p.affinity<0)remember(p,1)
   }
   modal.close();tell((p?'对'+p.name+' · ':'')+label+(act.answer?' · '+act.answer:''))
  }));
  if(!target){
   if(state())choices.append(button('刷新身边物品',async e=>{
    const b=e.currentTarget;b.disabled=true;
    const result=await post();
    if(!modal.open||!choices.contains(b))return;
    if(!result?.me){body.textContent=result?.error||'正在同步，请稍后再试';b.disabled=false;return}
    gestures()
   }));
   if(location().counter)choices.append(button('查看物品柜',counter));
   const data=state(),held=data?.me.carried;
   if(held)objectOption('放下'+counters[held.firm%12][1],{type:'setDown',firm:held.firm,ticket:held.ticket});
   else{
    const {room,x,y}=location();
    for(const o of data?.lostObjects||[])if(o.room===room&&Math.hypot(o.x-x,o.y-y)<=80)
     objectOption('拾起'+counters[o.firm%12][1],{type:'pickUp',number:o.number})
   }
   if(held)body.textContent+=' 随身携带'+counters[held.firm%12][1]+'，来自'+data.firms[held.firm].name+'。';
   for(const p of people())choices.append(button('对'+p.name+'…',()=>gestures(p)))
  }
 }
 function pose(k,t){
  if(!emotes[k])return null;
  return {gesture:emotes[k][2],wave:Math.sin(t/106),hair:0}
 }
 function reactions(crowd,players,talking,t){
  const a=active(),{x,y}=location();
  if(a?.line)talking.push({x:166,y:175,speech:a.line});
  if(a?.key){
   talking.push({x,y,speech:emotes[a.key][1]});
   const who=crowd.find(p=>p.id===a.id)??(a.id&&people().find(p=>p.id===a.id));
   if(who&&!who.gesture&&a.answer&&a.end-t<3950&&Math.hypot(who.x-x,who.y-y)<185){
    who.gesture=a.key==='rude'?'back':a.answer==='我也来！'?'cheer':'direct';
    who.dir=Math.sign(x-who.x);who.wave=Math.sin(t/130);who.speech=a.answer;talking.unshift(who)
   }
  }
  for(const p of players)if(p.emote&&emotes[p.emote])talking.push({...p,speech:emotes[p.emote][1]})
 }
 return {gestures,counter,pose,reactions,key:()=>active()?.key}
}

export function parcel(c,i){
 c.fillStyle='#734534';c.fillRect(4,-20,16,14);
 c.fillStyle=i===4?'#f4ffe8':'#eda858';c.fillRect(5,-19,14,12);
 c.fillStyle=i===4?'#338a79':'#974625';c.fillRect(10,-18,4,10);c.fillRect(7,-15,10,4)
}
export function cabinet(c,i,n){
 c.save();c.translate(78,123);
 c.fillStyle='#72432b';c.fillRect(0,0,178,79);
 c.fillStyle='#cb9763';c.fillRect(4,4,170,70);
 c.fillStyle=i===4?'#266861':'#815039';c.fillRect(5,4,168,26);
 c.fillStyle='#fff9dc';c.textAlign='center';c.font='bold 15px sans-serif';
 c.fillText(counters[i][0]+' · '+counters[i][1],89,23);
 for(let j=0;j<n;j++){
  c.save();c.translate(4+j*40,78);c.scale(1.7,1.7);parcel(c,i);c.restore()
 }
 c.restore()
}
