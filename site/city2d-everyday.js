import {extraFamilyPlans} from './city2d-family.js';
import {openCulture} from './city2d-culture.js';
import {coreX,coreY} from './city2d-grid.js';
import {national} from './city2d-grid.js';
import {campusCity,centerAt,campusAt,posting,course,clubs,eventAt,familyPlans} from './city2d-life.js';
import {cityNames} from './city2d-cities.js';
import {localDay} from './city2d-leisure.js';
import {hobbies,project,activeHobby} from './city2d-leisure.js';
import {reaction} from './city2d-reactions.js';
import {cleanerRole,counters,emotes,cabinetVisit,cabinetTools,loanItemName} from './city2d-jobs.js';

const groups=[
 {name:'善意行动',solo:['wave','cheer'],pair:['wave','thanks','cheer','sorry'],tip:'向大家致意，或选一位街坊表达善意。'},
 {name:'语言',solo:['help'],pair:['help','quiet','thanks','sorry'],tip:'可以向周围求助，也可以找人单独说话。'},
 {name:'场景行动',solo:['dance','stretch','point','phone','look'],pair:['dance'],contest:'friendly',tip:'使用身边的物品，或和街坊一起活动。'},
 {name:'越轨行动',pair:['rude'],tip:'催促别人可能惹恼对方，影响交情。'},
 {name:'违法犯罪',contest:'conflict',tip:'可能引起旁人制止、物品纠纷或受伤。行动前会再次确认。'}
];

// The existing city-job menu opts into this only on the managed memory page.
export function streetCleanupMenu({menu,choices,body,modal,button,back,
 request=op=>fetch('/api/world/society/street-cleanup-preview',{cache:'no-store',credentials:'same-origin',
  ...(op?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op})}:{})})}){
 let generation=0,active=true;
 const title='街面保洁（隔离）';
 const returnToScene=()=>{active=false;++generation;back()};
 async function show(op){
  const own=++generation;
  menu(title,'读取原街面工单…');
  choices.append(button('返回场景行动',returnToScene));
  let data;try{data=await (await request(op)).json()}catch{}
  if(!active||!modal.open||own!==generation)return;
  const phase=data?.phase;
  const note=phase==='not-supervised'?'等待独立试验监督者授权。':
    phase==='not-at-footpoint'?'请步行到原营造社正门侧的人行落脚点。':
    phase==='completed'?'已完成清扫。没有工资、物品或职位变动。':
    data?.paused?'世界时钟暂停，不能接班或完成。':
    data?.error==='cleaning-in-progress'?'请继续留在安全落脚点，再确认清扫。':
    phase==='claimed'?'已领取清扫任务，留在现场后可确认。':
    phase==='available'?(data.shift==='not-started'?'可在现场接本次隔离班。':'已在现场接班，可领取。'):
    '暂不能核实这项隔离工单。';
  menu(title,(data?.location?data.location+'\n':'')+note);
  const items=data?.paused?null:phase==='available'?(data.shift==='not-started'?['现场接班','start']:['领取清扫任务','claim']):
   phase==='claimed'?['确认完成清扫','complete']:null;
  const add=(text,command)=>{const b=button(text,()=>{if(active&&modal.open&&own===generation&&choices.contains(b))void show(command)});
   choices.append(b)};
  if(items)add(...items);
  if(phase!=='completed')add('刷新现场状态',undefined);
  choices.append(button('返回场景行动',returnToScene));
 }
 return show();
}

export function cleanerDayjobMenu({menu,choices,body,modal,button,back,findCleaner,refreshWorld,
 request=(op)=>fetch('/api/world/society/cleaner-dayjob',{cache:'no-store',credentials:'same-origin',
  ...(op?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op})}:{})})}){
 const title='保洁员 · 喜乐城营造社（隔离）';
 let busy=false,inside=true,last;
 const render=async (op,stamp=null)=>{
  if(busy||!inside||stamp&&!choices.contains(stamp))return;
  busy=true;
  let latest,error='';
  try{
   const r=await request(op),p=await r.json();
   if(r.ok)latest=p;
   else error=p.error||'暂不能核实这一步。';
  }catch{error='暂不能核实这一步。'}
  finally{busy=false}
  if(!inside||!modal.open||stamp&&!choices.contains(stamp))return;
  if(latest)last=latest;
  if(!last||error){
   body.textContent=error||'暂不能核实这一步。';
   if(!last)return;
  }
  const p=last;
  const complete=!error&&p.sceneCompletion?.status==='complete'&&Number.isSafeInteger(p.sceneCompletion.completedAt);
  const note=complete?'本班门厅清理已核实。此回执只记录清理，不代表工资已发。':
   p.phase==='paid'?'本班工资已入账：'+p.paid+' 联邦币。':
   p.phase==='awaiting-wage'?'门厅已清理。'+(p.ready?'本班已可结算。':'单位已留存工资，须保有原班次工时后再结算。'):
   p.marker?.phase==='claimed'?'正在清理标记。请留在原位置，达到时间后确认。':
   p.phase==='on-shift'?'到污渍标记旁领取清理。':
   p.phase==='hired'?'到营造社一楼入口门厅接班。':'现有营造社保洁岗位。';
  menu(title,(error?error+'\n':'')+p.venue+'\n'+note);
  function add(label,name){
   const b=button(label,()=>render(name,b));choices.append(b)
  }
  if(!complete&&!error&&p.available&&!p.paused){
   if(p.phase==='not-hired'&&!p.otherJob)add('应聘保洁员','apply');
   if(p.phase==='hired'&&p.near)add('在门厅接班','start');
   if(p.phase==='on-shift'&&p.near)add(p.marker?.phase==='claimed'?'确认清除污渍':'领取污渍清理',p.marker?.phase==='claimed'?'complete':'claim');
   if(p.phase==='awaiting-wage'&&p.ready&&p.near)add('结算本班工资','pay');
  }
  if(!p.near&&p.phase!=='paid')choices.append(button('在找地点中查看营造社',()=>{
   inside=false;modal.close();findCleaner()
  }));
  if(op&&op!=='pulse'&&latest)void refreshWorld?.();
  const returnControl=button('返回城市兼职',()=>{inside=false;back()});
  choices.append(returnControl);
  stopPulse();
  if(!complete&&!error&&p.near&&!p.paused&&['on-shift','awaiting-wage'].includes(p.phase)&&!p.ready){
   timer=setInterval(()=>{if(!inside||!modal.open||!choices.contains(returnControl)){stopPulse();return}
    void render('pulse',returnControl)
   },1800);
   if(typeof timer.unref==='function')timer.unref();
  }
 };
 let timer;
 const stopPulse=()=>{if(timer)clearInterval(timer);timer=null};
 menu(title,'读取已有保洁岗位…');
 const initial=button('返回城市兼职',()=>{inside=false;stopPulse();back()});choices.append(initial);
 return render(null,initial);
}

export function everyday({follow,classNow,leaveClass,walkTo,contest,button,modal,tell,stop,clearInput,location,people,state,post,remember,sceneActions,meetResident,publicCabinetTools=false,findCleaner=()=>{},refreshCleanerWorld}){
 const el=id=>document.getElementById(id);
 let act=null,watch;
 function update(){
  if(!watch)return;
  if(!modal.open||!choices.contains(watch.tabs)){watch=null;return}
  const q=classNow();
  if(watch.phase!==q?.phase)watch.redraw()
 }
 const active=()=>act&&act.room===location().room&&performance.now()<act.end?act:null;
 const title=el('title'),body=el('body'),choices=el('rides');
 function menu(name,text){
  stop();clearInput();el('visit').hidden=true;title.textContent=name;body.textContent=text;
  choices.replaceChildren();if(!modal.open)modal.showModal()
 }
 function counter(restricted=false,back){
  const {firm}=location(),data=state(),f=data?.firms[firm];
  if(!f)return tell('共享服务暂未连接');
  const [name,item,host]=counters[f.sector],held=data.me.carried;
  const tool=publicCabinetTools&&cabinetTools.find(row=>row.sector===f.sector);
  const theft=data.law?.statutes.find(rule=>rule.id==='theft')?.enabled??true;
  menu(f.name+' · '+name,host+'在岗 · '+item+' × '+(f.onShelf??4)+' · 信任变化 '+(data.me.counterTrust||0)+
   (held?' · 随身携带'+loanItemName(held)+(held.missing?'（未登记）':held.found?'（拾获）':'（已登记）'):''));
  function add(label,choice,fields={}){
   const b=button(label,async()=>{
    if(choice==='take'&&theft&&!b.dataset.confirm){
     b.dataset.confirm='1';b.textContent='确认擅自拿走';
     body.textContent='未经许可拿走物品会影响信任，工作人员会登记缺失，附近的人也可能制止。';return
    }
    for(const child of choices.children)child.disabled=true;
    const res=await post({type:'counter',firm,choice,ticket:held?.ticket,...fields});
    if(!modal.open||!choices.contains(b))return;
    if(!res?.me){
     body.textContent=(choice==='visit'?fieldsPrompt+'\n':'')+(res?.error||'正在同步，请稍后再试');
     for(const child of choices.children)child.disabled=false;
     return
    }
    modal.close();tell(res.me.history[0]);
    if(choice==='take'&&!res.me.carried?.missing)return;
    const line=choice==='visit'?'有你帮忙，轻松多了！':choice==='take'?'等等，请回来登记！':choice==='return'?'收到了，谢谢！':choice==='tidy'?'谢谢帮忙清点！':'登记好了。';
    act={room:location().room,end:performance.now()+4200,line}
   });
   choices.append(b)
  }
  if(restricted){
   if(!held)add('未经允许拿走','take');
   choices.append(button('回到自由行动',back));return
  }
  if(tool){
   body.textContent+=' · '+tool.name+(f.loanTool?'已借出':'可领用');
   if(held?.firm===firm&&held?.tool===tool.id)add('归还'+tool.name,'returnTool',{tool:tool.id});
   else if(!held&&!f.loanTool)add('登记领用'+tool.name,'borrowTool',{tool:tool.id});
  }
  const task=held&&!held.tool&&cabinetVisit(held,data.tick);
  const fieldsPrompt=task&&task.title+' · '+task.prompt;
  if(task?.firm===firm&&!held.missing&&!held.found){
   if(held.packed)body.textContent+=' · 先从装备取出物品，再来协作。';
   else if(data.me.visitTick===data.tick||f.visitTick===data.tick)body.textContent+=' · 本班协作已完成。';
   else choices.append(button('协作 · '+task.title,()=>{
    menu(f.name+' · '+counters[held.firm%12][1],fieldsPrompt+'\n完成后消耗 4 点体力，帮忙分担本班工作。');
    task.options.forEach((option,answer)=>add(option,'visit',{answer,tick:data.tick,origin:held.firm}));
    choices.append(button('回到柜台',()=>counter(false,back)))
   }))
  }
  if(held?.firm===firm){
   if(held.missing)add('补登记','register');
   if(!held.tool)add('归还'+item,'return')
  }else if(!held){
   add('登记领用','borrow');add('未经允许拿走','take')
  }else body.textContent+=' · 请先回'+data.firms[held.firm].name+'归还';
  add('帮忙整理','tidy');
  if(back)choices.append(button('回到自由行动',back))
 }
 function respond(p,k){
  const response=reaction(p,{role:'social',key:k+'-'+Math.floor((state()?.now||0)/300000),
   actor:state()?.me,trust:p.affinity,severity:k==='rude'?1:k==='dance'||k==='help'?.55:.18});
  if(response==='refuse'){
   if(k==='rude')return '你凶什么？排队去！';
   if(k==='dance')return '今天没心情跳舞。';
   if(k==='help'&&!/医|护士/.test(p.job))return '我赶时间，你问问别人吧。';
   if(k==='quiet')return '我说话已经够轻了。';
   if(k==='wave')return '嗯，先忙了。'
  }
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
 function lifeMenu(section,back,feedback='',data=state()){
  const {me,now}=data,day=localDay(now),book=me.daily||{},spot=location();
  const show=(name,info)=>{
   menu(name,(feedback?feedback+'\n':'')+info)
  };
  const add=(label,op,index,kinKey)=>{
   const b=button(label,async()=>{
    b.disabled=true;
    const result=await post({type:'daylife',op,index,day,kinKey});
    if(!modal.open||!choices.contains(b))return;
    if(!result?.me){body.textContent=result?.error||'正在同步，请稍后再试';b.disabled=false;return}
    lifeMenu(section,back,result.me.history[0],result)
   });
   choices.append(b)
  };
  if(section==='family'){
   show('家人',national?'可在银杏路家门口或租住房一楼团聚。在租住房团聚后，家人今天可帮忙建设当地校园食堂。':'可以随时打电话。答应后，到银杏路家门口一起活动。改约后再取消会降低亲密度。');
   const pos=location();
   if(pos.room==='street'&&Math.hypot(pos.x-coreX-160,pos.y-coreY-200)>78&&Math.hypot(pos.x-coreX-160,pos.y-coreY-200)<2400){
    choices.append(button('走到银杏路家门口',()=>{modal.close();walkTo(coreX+160,coreY+200)}))
   }
   [...data.life.family,...(data.life.additionalFamily??[])].forEach(({kin,name,key},i)=>{
    const q=book.generation===data.life.generation&&(key?book.kinContacts?.[key]:book.family?.[i]);
    const [line,action]=key?extraFamilyPlans[key].plan:familyPlans[i];
    const label=kin+' '+name+' · 亲密 '+(q?.closeness||0);
    if(!q?.pending&&q?.day!==day)add('打给'+label,'call',i,key);
    else{
     const text=document.createElement('div');text.className='actionHint';
     text.textContent=label+(q.pending?feedback.endsWith(line)?'':' · '+line:' · 今天已经联系过');choices.append(text);
     if(q.pending){
      add(action,'visit',i,key);
      if(q.pending==='asked')add('约个别的时间','later',i,key);
      add('这次不去了','decline',i)
     }
    }
   })
  }else if(section==='school'){
   const q=course(now),study=book.school||{};
   show('校园生活','学分 '+(study.credits||0)+' · 课堂信任 '+(me.classTrust||0)+'。累计 3 学分后，亲自处理职业事件少消耗 2 点体力。\n'+
    (campusAt(spot)?study.day===day?'今天已交卷':q.name+'课 · '+q.title:'请到银杏路校门、三城大学一二楼或新增城市中心的大学一楼。'));
   if(national){
    const city=campusCity(spot),site=data.schoolProjects?.[city];
    if(book.parcel)body.textContent+='\n'+book.parcel.shop+' · 请送到'+cityNames[book.parcel.city]+'大学一楼';
    if(city>=0){
     body.textContent+='\n'+(site?.level?'食堂已开放 · '+site.builder:'校园配餐 · 建设进度 '+Math.min(2,site?.delivered||0)+'/2')+
      ' · 余餐 '+(site?.meals||0)+'，交卷时有餐可恢复 '+(site?.level?6:2)+' 体力';
     if(book.parcel?.city===city)add('交付学生餐 · 运费 6 元','unloadMeals',0);
     if(site?.delivered>=2&&!site.level)add('协建食堂 · 报酬 8 元','buildKitchen',0)
    }
   }
   if(campusAt(spot)){
    if(study.day!==day)q.choices.forEach((value,i)=>add('回答 · '+value,'class',i));
    if(study.clubDay!==day)clubs.forEach(([name,first,show],i)=>add(name+' · '+(study.rehearsal===i?show:first),'club',i))
   }
  }else if(section==='job'){
   const city=centerAt(spot),gig=book.gig;
   show('城市兼职','每个游戏日可结算一单，消耗 4 体力。报酬 '+((book.reputation||0)>0?10:8)+' 元。\n'+
    (book.gigDay===day?'今天已交付':gig?.day===day?'回到'+cityNames[gig.city]+'中心交付 '+posting(gig.city,gig.index,day).number+' 号单。':
    city<0?'在远行菜单选择任一城市中心，抵达后可接单。':cityNames[city]+' · 今日委托'));
   if(national){
    if(book.parcel)body.textContent+='\n待送学生餐 · '+cityNames[book.parcel.city]+'大学一楼，在校园生活中交付';
    else if(city>=0&&book.mealDay!==day)add('领取本市学生餐 · 配送至大学一楼','collectMeals',0)
   }
   if(gig?.day===day){
    if(city===gig.city)posting(city,gig.index,day).labels.forEach((v,i)=>add(v,'deliver',i));
    add('退回委托','cancelGig',0)
   }else if(city>=0&&book.gigDay!==day){
    for(let i=0;i<3;i++){
     const job=posting(city,i,day);
     add(job.title+' · '+job.task+' · 已完成 '+(book.jobs?.[city*3+i]||0)+' 单','applyGig',i)
    }
   }
   if(data.preview===true&&document.body.hasAttribute('data-cleaner-dayjob-memory-preview'))
    choices.append(button('保洁员 · 门厅清理（隔离）',()=>cleanerDayjobMenu({
     menu,choices,body,modal,button,back:()=>lifeMenu('job',back),findCleaner,refreshWorld:refreshCleanerWorld
    })));
  }else{
   const firm=data.firms[me.firm],active=me.work&&!me.work.done&&firm&&me.role!==cleanerRole;
   const event=active&&eventAt(firm,me.role),counts=book.career;
   show('职业事件','职业口碑 '+(book.reputation||0)+' · 处理 '+(counts?.handled||0)+' · 上报 '+(counts?.reported||0)+' · 搁置 '+(counts?.missed||0)+'\n'+
    (!active?'到单位接班后，完成本职任务前可以处理当班事件。':me.work.event?'已处理当班事件':event.title+' · '+event.news));
   if(active&&!me.work.event){
    add(event.solve+' · 消耗 '+(book.school?.credits>=3?2:4)+' 体力 · 口碑 +2','workEvent',0);
    add('上报负责人 · 口碑 +1','workEvent',1);
    add('先搁置 · 同事可能加班 · 口碑 −2','workEvent',2)
   }
  }
  choices.append(button('返回场景行动',back));modal.scrollTop=0
 }
 function leisure(back){
  const data=state(),book=data.me.leisure;
  menu('我的闲暇','可以独自练习，也可开放给附近一位玩家。每天每项爱好记录一次练习和一次结伴。');
  const notify=async(e,op,index,theme)=>{
   const b=e.currentTarget;b.disabled=true;
   const response=await post({type:'leisure',op,index,theme});
   if(!modal.open||!choices.contains(b))return;
   if(!response?.me){body.textContent=response?.error||'稍后再试';b.disabled=false;return}
   modal.close();tell(response.me.history[0])
  };
  if(activeHobby(book?.active,location(),data.now)!=null)
   choices.append(button('结束当前活动',e=>notify(e,'end')));
  hobbies.forEach(({name},i)=>{
   const skill=book?.skills[i];
   choices.append(button(name+' · '+(skill?.days||0)+' 天',()=>{
    menu(name,'已练习 '+(skill?.days||0)+' 天，其中 '+(skill?.together||0)+' 天有旅伴。');
    const label=document.createElement('label'),select=document.createElement('select');
    label.textContent='练习主题 ';
    for(const theme of hobbies[i].projects){
     select.add(new Option(theme,theme));
    }
    select.value=project(i,data.now);
    label.append(select);
    choices.append(label,button('独自练习',e=>notify(e,'solo',i,select.value)),
     button('邀请附近玩家 · 40 秒',e=>notify(e,'host',i,select.value)),
     button('换个爱好',()=>leisure(back)))
   }))
  });
  if(book?.album.length)choices.append(button('翻看生活相册',()=>{
   menu('生活相册','最近十二次活动');
   for(const entry of book.album){
    const line=document.createElement('div');line.className='actionHint';line.textContent=entry.line;choices.append(line)
   }
   choices.append(button('回到闲暇',()=>leisure(back)))
  }));
  choices.append(button('回到自由行动',back));
  modal.scrollTop=0
 }
 function gestures(target,group=groups[0]){
  const {room,x,y,counter:atShelf}=location(),data=state(),held=data?.me.carried;
  const lesson=classNow();
  const nearby=people(),selected=target&&nearby.find(p=>p.id===target.id);
  menu('自由行动',target&&!selected?'对方已走远，请重新选择。':group.tip);
  const tabs=document.createElement('nav');
  tabs.className='actionGroups';tabs.setAttribute('aria-label','行动分类');
  for(const g of groups){
   const tab=button(g.name,()=>{
    gestures(selected,g);
    choices.querySelector('[aria-pressed=true]').focus({preventScroll:true})
   });
   tab.setAttribute('aria-pressed',String(group===g));tabs.append(tab)
  }
  choices.append(tabs);
  function row(text,kind='actionHint'){
   const node=document.createElement(kind==='actionHeading'?'h3':'div');
   node.className=kind;node.textContent=text;choices.append(node)
  }
  function current(){
   const p=people().find(p=>p.id===selected?.id);
   if(!p)gestures(selected,group);
   return p
  }
  function gesture(key,pair){
   const label=pair?emotes[key][0]:({wave:'向大家挥手',cheer:'为大家鼓掌',help:'大声求助',dance:'独自跳舞'})[key]||emotes[key][0];
   const b=button(label,()=>{
    const p=pair?current():null;
    if(pair&&!p)return;
    act={key,room,end:performance.now()+4600,id:p?.id,answer:p&&!p.peer?respond(p,key):''};
    if(p&&!p.peer){
     if(key==='rude')remember(p,-1);
     else if(key==='sorry'&&p.affinity<0)remember(p,1)
    }
    modal.close();tell((p?'对'+p.name+' · ':'')+label+(act.answer?' · '+act.answer:''))
   });
   b.disabled=pair&&!selected;choices.append(b)
  }
  const back=()=>gestures(selected,group);
  watch=lesson?{tabs,phase:lesson.phase,redraw:back}:null;
  function lessonOption(label,choice){
   if(!lesson.options.includes(choice))return;
   const b=button(label,async()=>{
    if(['kick','skip','window','throw'].includes(choice)&&!b.dataset.warn){
     b.dataset.warn='1';b.textContent='确认'+label;
     body.textContent=choice==='skip'?'提前离开会记一次缺勤。':'同学会看到你的行为，课堂信任会下降。';return
    }
    b.disabled=true;
    const result=await post({type:'lesson',city:lesson.city,start:lesson.start,phase:lesson.phase,choice});
    if(!modal.open||!choices.contains(b))return;
    if(!result?.me){body.textContent=result?.error||'正在同步，请稍后再试';b.disabled=false;return}
    modal.close();tell(result.me.history[0]);
    if(choice==='skip'||choice==='excuse')leaveClass()
   });
   choices.append(b)
  }
  if(data&&group===groups[1])choices.append(button('街坊通讯录',()=>{
   const contacts=Object.entries(data.me.streetBonds||{}).filter(([,q])=>q.contact);
   menu('街坊通讯录',contacts.length?'选择一位街坊，跟随地图指引前往。':'走近街坊，聊聊近况，熟悉后可以交换联系方式。');
   for(const [id,q] of contacts){
    const when=q.appointment?' · '+(q.appointment>data.now?'稍后赴约':'可以赴约'):'';
    choices.append(button(q.name+' · 交情 '+q.trust+when,()=>{modal.close();follow(id)}))
   }
   choices.append(button('返回语言',back))
  }));
  if(data&&group===groups[2])for(const [key,label] of [['family','家人'],['school','校园生活'],['job','城市兼职'],['work','职业事件']])
   choices.append(button(label,()=>lifeMenu(key,back)));
  if(data?.preview===true&&group===groups[2]&&document.body.hasAttribute('data-cleaner-street-memory-preview'))
   choices.append(button('街面保洁（隔离）',()=>streetCleanupMenu({menu,choices,body,modal,button,back})));
  if(data&&group===groups[2])choices.append(button('我的闲暇',()=>leisure(back)));
  if(data?.culture&&group===groups[2])choices.append(button('创作与阅读',()=>openCulture({menu,choices,body,modal,state,post,button,back})));
  if(lesson){
   body.textContent='银杏观察课 · '+(lesson.attending?'正在旁听':lesson.phase==='idle'?'等待入座':'课堂进行中')+
    ' · 课堂信任 '+(data.me.classTrust||0)+' · 缺勤 '+(data.me.absences||0);
   if(group===groups[1])lessonOption('向邻座认真道歉','apologize');
   if(group===groups[0]){
    if(lesson.near){
     row(lesson.outside?'楼外窗下':'互动行动 · 邻座','actionHeading');lessonOption(lesson.outside?'捡起笔交还失主':'帮邻座捡起笔','return')
    }else row(lesson.pos?'先走近地上的笔。':lesson.phase==='window'?'笔掉到大学楼外的窗下了。':'眼下没有人需要帮忙。');
    modal.scrollTop=0;return
   }
   if(group===groups[3]){
    if(lesson.options.some(c=>['kick','throw','window','skip'].includes(c))){
     row('单人行动','actionHeading');
     lessonOption('踢走铅笔','kick');lessonOption('从门口扔到走廊','throw');lessonOption('从窗户扔出去','window');lessonOption('溜出教室逃课','skip')
    }
   }
  }
  if(group.solo||group.contest==='conflict'&&atShelf&&!held){
   row('单人行动','actionHeading');
   for(const key of group.solo||[])gesture(key,false)
  }
  if(group.contest==='friendly'){
   if(lesson){
    lessonOption('入座旁听','join');lessonOption('向讲师请假离开','excuse');
    if(lesson.pos&&!lesson.near)choices.append(button('走到笔旁',()=>{modal.close();walkTo(...lesson.pos)}));
    if(!lesson.outside&&!lesson.attending&&!lesson.options.includes('join'))row('到旁听座位查看本节课的入座情况。')
   }
   if(data)choices.append(button('刷新身边物品',async e=>{
    const b=e.currentTarget;b.disabled=true;
    const result=await post();
    if(!modal.open||!choices.contains(b))return;
    if(!result?.me){body.textContent=result?.error||'正在同步，请稍后再试';b.disabled=false;return}
    back()
   }));
   if(atShelf)choices.append(button('查看物品柜',()=>counter(false,back)));
   if(held){
    const item=counters[held.firm%12][1];
    objectOption('放下'+item,{type:'setDown',firm:held.firm,ticket:held.ticket});
    row('随身携带'+item+'，来自'+data.firms[held.firm].name+'。')
   }else for(const o of data?.lostObjects||[]){
    if(o.room===room&&Math.hypot(o.x-x,o.y-y)<=80)
     objectOption('拾起'+counters[o.firm%12][1],{type:'pickUp',number:o.number})
   }
  }
  const pairActions=[];
  for(const action of sceneActions?.(group===groups[1]?'language':group===groups[3]?'misconduct':
   group===groups[4]?'crime':group===groups[2]?'scene':'kind',selected)||[]){
   const choice=button(action.label,async e=>{
    const b=e.currentTarget;b.disabled=true;
    if(typeof action.local==='function'){
     const result=action.local();
     if(!result?.message){body.textContent=result?.error||'这里现在不能这样做。';b.disabled=false;return}
     act=null;modal.close();tell(result.message);return;
    }
    const response=await post(action.command);
    if(!modal.open||!choices.contains(b))return;
    if(response?.error||!response?.me){
     body.textContent=response?.error||'正在同步，请稍后再试';b.disabled=false;return;
    }
    modal.close();tell(response.me.history[0]);
   });
   if(action.command?.alias||action.command?.resident!=null)pairActions.push(choice);
   else choices.append(choice)
  }
  if(group.contest==='conflict'){
   if(atShelf&&!held)choices.append(button('擅自取物',()=>counter(true,back)));

  }
  row('互动行动','actionHeading');
  const picker=document.createElement('select');
  picker.setAttribute('aria-label','互动对象');
  picker.add(new Option(nearby.length?'选择附近的人':'附近暂时没有人',''));
  for(const p of nearby){
   const invite=data?.me.social?.[p.id];
   const label=invite?.incoming&&invite.until>data.now?'邀你一起'+hobbies[invite.index].name:
    p.invitation?p.invitation.line:p.peer?(p.joinUntil?'邀请一起'+hobbies[p.hobby].action:'玩家'):p.job||'街坊';
   picker.add(new Option(p.name+' · '+label,p.id))
  }
  picker.value=selected?.id||'';picker.disabled=!nearby.length;
  picker.onchange=()=>{
   gestures(nearby.find(p=>p.id===picker.value),group);
   choices.querySelector('select').focus({preventScroll:true})
  };
  choices.append(picker,...pairActions);
  if(selected?.activity&&meetResident)choices.append(button('行程与邀约',()=>{
   const p=current();if(p){modal.close();meetResident(p)}
  }));
  const pair=lesson&&group===groups[1]?['wave','thanks','help','sorry','quiet','cheer']:group.pair;
  for(const key of pair||[])gesture(key,true);
  if(group.contest&&!(lesson&&group.contest==='friendly')){
   const eligible=p=>p&&!p.peer&&(p.seat!=null||/^civic-\d+$/.test(p.id)&&Number(p.id.slice(6))<180)&&
    Math.hypot(p.x-x,p.y-y)<125&&data&&!data.paused;
   if(eligible(selected)){
    choices.append(button(lesson?'动手打人':group.contest==='friendly'?'友好比试':'冲突与争抢',()=>{
     const p=current();
     if(!p)return;
     if(!eligible(p)){body.textContent='请再靠近一点。';return}
     modal.close();contest(p,group.contest)
    }))
   }else row(lesson?'请先选一位在身边的课堂人物。':'靠近在岗或出行的单位职工，可查看'+(group.contest==='friendly'?'友好比试。':'冲突与争抢选项。'))
  }
  modal.scrollTop=0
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
 // A resident's independent gesture is keyed by world time. Re-entering
 // the street cannot restart it. Never overwrite an interaction or a rush.
 function ambient(crowd,now,talking,t,x,y){
  if(!Number.isFinite(now))return;
  const secs=now/50000;
  for(const p of crowd){
   if(!p.activity||p.gesture||p.witness||p.hobby!=null||p.speech||!Number.isInteger(p.seed))continue;
   const phase=secs+Math.abs(p.seed%83);
   if(phase%83>=4)continue;
   const moving=Math.abs(p.step||0)>.01;
   const choices=moving?['wave','point','phone','look']:['stretch','phone','look','dance','cheer'];
   const key=choices[(Math.floor(phase/83)+Math.abs(p.seed))%choices.length];
   const action=pose(key,t);
   p.gesture=action.gesture;p.wave=action.wave;
   if(!talking.length&&Math.hypot(p.x-x,p.y-y)<138)
    talking.push({...p,speech:key==='phone'&&p.recent?p.recent.slice(0,17):emotes[key][1]})
  }
 }
 function depart(){
  menu('提前离开课堂','可以向讲师请假，也可以溜走。未经请假会记一次缺勤。');
  choices.append(button('请假离开',()=>gestures(null,groups[2])),button('逃课',()=>gestures(null,groups[3])))
 }
 return {gestures,update,ambient,depart,detention:()=>gestures(null,groups[4]),classroom:()=>gestures(null,groups[2]),counter,pose,reactions,key:()=>active()?.key}
}

export function parcel(c,i){
 // Shared small illustrations for the cabinet, the equipment sheet, the
 // carrier's hand and the object left on the floor.
 const ink='#344c46',paper='#fff0c7',yellow='#ffc755',red='#b95637',green='#42846b';
 const box=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const dot=(color,x,y,r)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
 const poly=(color,...pts)=>{
  c.beginPath();c.moveTo(pts[0],pts[1]);
  for(let j=2;j<pts.length;j+=2)c.lineTo(pts[j],pts[j+1]);
  c.closePath();c.fillStyle=color;c.fill()
 };
 if(i===0){
  poly(ink,7,-11,18,-23,20,-22,13,-7);
  poly(red,7,-12,17,-22,20,-20,12,-8);
  poly(yellow,9,-15,11,-17,16,-13,14,-11);
  box(ink,8,-10,2,5);box(ink,5,-7,4,2);box(ink,5,-9,2,3);return
 }
 if(i===1){
  poly('#cc642f',4,-7,6,-20,10,-22,13,-16,16,-22,20,-20,22,-7);
  for(const x of [8,16])box(yellow,x,-20,2,13);
  box(paper,5,-13,16,2);box(ink,12,-15,1,8);return
 }
 if(i===2){
  box('#5d3331',5,-22,16,17);box(paper,7,-18,13,12);box('#8f4031',5,-22,16,14);
  box(yellow,7,-21,1,12);box(yellow,10,-19,9,2);box(paper,11,-15,6,1);
  box(red,16,-9,2,5);return
 }
 if(i===3){
  box(ink,6,-23,14,18);box('#b2d587',8,-21,10,4);
  for(let u=0;u<3;u++)for(let v=0;v<3;v++)box(u===2?yellow:paper,8+4*u,-16+v*3.4,2.3,2.1);
  return
 }
 if(i===6){
  box(ink,2,-19,21,12);box('#abb8ad',3,-18,19,10);box('#646f68',5,-17,15,8);
  for(const x of [8,13,18]){dot('#cd8140',x,-13,2.6);dot(yellow,x,-14,1.8)}return
 }
 if(i===7){
  c.save();c.translate(13,-14);c.rotate(-.6);
  box('#9f6228',-11,-3,22,7);box(yellow,-11,-3,22,6);
  for(let x=-9;x<=9;x+=2)box(ink,x,-3,.75,x%3===0?3:1.6);
  c.restore();return
 }
 if(i===8){
  box(ink,3,-22,6,2);box(ink,6,-21,2,13);box(green,6,-10,17,3);
  box('#9b643b',10,-18,11,8);box('#e7ab5e',11,-17,9,6);box(paper,15,-17,2,6);
  for(const x of [8,20]){dot(ink,x,-6,2.5);dot(paper,x,-6,1)}return
 }
 if(i===9){
  for(let j=0;j<3;j++){
   c.save();c.translate(8,-7);c.rotate(.15+j*.47);
   box(ink,-3,-16,7,18);box(paper,-2,-15,5,15);
   box([green,yellow,red][j],-2,-15,5,8);c.restore()
  }
  dot(ink,8,-7,1.5);return
 }
 if(i===10){
  dot(ink,7,-15,5);dot(paper,7,-15,3);
  box(green,7,-19,12,12);box('#95bf8d',8,-17,9,2);box(ink,10,-21,7,3);
  poly(green,17,-11,22,-21,24,-20,18,-8);box(ink,21,-22,4,3);return
 }
 if(i===11){
  box(ink,8,-23,10,18);box('#93b6ad',9,-22,8,3);box('#abdbbd',10,-17,6,4);
  dot(red,13,-10,2.1);box(paper,10,-20,6,.7);return
 }
 if(i===5){
  c.fillStyle='#365553';c.fillRect(4,-21,17,15);
  c.fillStyle='#ffedc3';c.fillRect(7,-19,14,13);
  c.fillStyle='#4e8071';c.fillRect(4,-21,16,13);
  c.fillStyle='#b4d3a2';c.fillRect(7,-19,2,9);
  c.beginPath();c.ellipse(13,-15,3.1,2.6,-.48,0,Math.PI*2);c.fill();
  return;
 }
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
