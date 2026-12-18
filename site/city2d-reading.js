// Each shelf has a fixed address on the common classroom furniture plan.
export const stacks=[
 {x:166,y:234,label:'城市',books:[
  ['银杏路的斑马线','校门前的路宽 12 米，行人每秒走 1 米。绿灯剩 9 秒时，小夏决定等下一个绿灯。','过完整条路要多久？','12 秒','9 秒','3 秒'],
  ['夜班车','末班车从云埠港出发，23:48 到花市，停靠 3 分钟。再开 15 分钟到终点。','终点到站时间是？','次日 00:06','23:59','次日 00:03'],
  ['两座桥','通往农场的新桥限重 5 吨。货车空车 3 吨，今天运来四箱各重 400 千克的水果。','车货合计多重？','4.6 吨','7 吨','3.4 吨']]},
 {x:664,y:234,label:'自然',books:[
  ['一片叶子的旅行','秋天风把银杏叶吹进河里，它顺着水流经过两座石桥，停在下游的浅滩。','哪种力量把落叶推向浅滩？','水流','阳光','重力向上'],
  ['林下的影子','清晨太阳从东边升起，操场边的树把长长的影子投在地面。','影子大致朝向哪里？','西边','东边','天空'],
  ['山间茶园','山坡上每一层茶树沿着等高线生长。雨水经过一层层台阶，流得慢了。','梯田有助于减少什么？','水土流失','日照时间','年降雨量']]},
 {x:166,y:421,label:'经营',books:[
  ['一筐青梨','摊主花 35 元进了一筐梨，分成 8 份，每份卖 6 元，全部售完。','不计其他费用，赚了多少？','13 元','48 元','35 元'],
  ['合作社','三家小店拼单采购牛奶，运费共 24 元，决定平均分摊。','每家要付多少运费？','8 元','12 元','24 元'],
  ['午餐计划','学校食堂订了 90 份饭，老师和学生一共来了 104 人。','还需要补多少份？','14 份','10 份','16 份']]},
 {x:664,y:421,label:'人文',books:[
  ['港口来信','信上说「今天港口很安静。」同一天的调度日志却记下了十八次靠岸。','调查实际靠岸次数时，应先核对哪份记录？','调度日志','个人感受','旅游海报'],
  ['老城的名字','旧地图上这条路叫南巷，十年前的报纸记录了南巷改名银杏路的消息。','要查改名的具体日期，哪份材料更有帮助？','当时的改名公告','现在的路牌','今天的天气预报'],
  ['班级调查','想知道全校学生的阅读兴趣，记者只采访了读书会成员。','怎样让调查更有代表性？','从各年级随机抽取学生','只问会长','只问得奖者']]}
];
// This table and open volume already appear in the third-floor library art.
export const libraryTable=Object.freeze({x:420,y:413,box:Object.freeze([365,327,110,62]),radius:24});
export const libraryFloor=(lot,n)=>n===3&&(lot?.plotId==='school'||lot?.schoolIndex!=null);

export function tableReader(){
 let active=null;
 const agrees=c=>c&&active&&active.scope===c.scope&&active.room===c.room;
 return {
  open(c){
   if(active||!c?.scope||!c.room)return false;
   active={scope:c.scope,room:c.room,page:0};return true;
  },
  turn(c,direction){
   if(!agrees(c)||![-1,1].includes(direction))return false;
   const page=active.page+direction;
   if(page<0||page>=stacks.length)return false;
   active.page=page;return true;
  },
  current(c){
   if(!agrees(c))active=null;
   return active?.page??null;
  },
  close(){active=null}
 };
}
export function librarySpread(index){
 const s=Number.isInteger(index)?stacks[index]:null;
 if(!s)return null;
 return {section:s.label,number:index+1,total:stacks.length,
  extracts:s.books.slice(0,2).map(([title,text])=>({title,text}))};
}

// The actual in-room pages change markings and spread number when turned.
export function paintLibraryReadingBook(ctx,index=null){
 ctx.save();
 if(index===null){
  ctx.fillStyle='#43616c';ctx.beginPath();ctx.roundRect(390,333,60,42,3);ctx.fill();
  ctx.fillStyle='#e4c487';ctx.fillRect(395,338,3,33);
  ctx.font='8px system-ui';ctx.textAlign='center';ctx.fillText('馆内选读',423,355);
  ctx.restore();return
 }
 const page=Math.max(0,Math.min(stacks.length-1,index));
 const strip=['#42606d','#638655','#9c6733','#786188'][page];
 for(const [side,x] of [383,420].entries()){
  ctx.fillStyle='#fff4d4';ctx.beginPath();ctx.roundRect(x,332,36,44,2);ctx.fill();
  ctx.fillStyle=strip;ctx.fillRect(x+4,338,26,3);
  ctx.fillStyle='#bc9972';
  for(let n=0;n<4;n++)ctx.fillRect(x+4,345+n*6,24-(page+side+n)%4*3,1);
  ctx.fillStyle=strip;ctx.font='7px system-ui';ctx.textAlign='right';ctx.fillText(String(2*page+side+1),x+31,373);
 }
 ctx.restore();
}

export function volume(index,day,campus){
 const shelf=stacks[index];
 const n=(day+campus+index)%shelf.books.length;
 const [title,text,prompt,...answers]=shelf.books[n];
 const offset=(day+index+2*campus)%3;
 return {title,text,prompt,choices:answers.map((_,i)=>answers[(i+3-offset)%3]),correct:offset}
}
export function libraryPanel({lot,index,modal,button,society,online}){
 const campus=lot.schoolIndex??-1;
 const title=document.getElementById('title'),body=document.getElementById('body');
 const actions=document.getElementById('rides');
 document.getElementById('visit').hidden=true;
 const data=society?.tradeSnapshot(),scope=society?.visualReturnScope?.()??null;
 const cid=data?.me?.cid,generation=data?.me?.generation??1;
 const sameReader=s=>!!s?.me&&s.me.cid===cid&&(s.me.generation??1)===generation&&
  (scope===null||society?.visualReturnScope?.()===scope)&&(s.visualReturnScope==null||s.visualReturnScope===scope);
 const gameDay=s=>Number.isFinite(s?.now)?Math.floor((s.now+28800000)/86400000):null;
 const day=gameDay(data)??0,learners=[['self','本人'],['child','孩子']];
 const snapshot=()=>{const s=society?.tradeSnapshot();return sameReader(s)?s:null};
 const savedNote=(s,person,label)=>{
  const reading=s?.me?.students?.[person]?.reading;
  if(!sameReader(s)||gameDay(s)!==day||reading?.day!==day)return null;
  const line=document.createElement('p');line.className='actionHint';
  line.textContent=label+'今天已记读书笔记'+(typeof reading.title==='string'&&reading.title?'：《'+reading.title+'》':'。');
  return line
 };
 const shelf=stacks[index],book=volume(index,day,campus+1);
 title.textContent=shelf.label+'书架 · 《'+book.title+'》';
 body.textContent=book.text+'\n'+book.prompt;
 actions.replaceChildren();
 for(const [person,label] of learners){
  const line=savedNote(data,person,label);
  if(line)actions.append(line)
 }
 let waiting=false;
 for(const [i,option] of book.choices.entries())actions.append(button(option,()=>{
  if(waiting)return;
  if(i!==book.correct){body.textContent='再想想。'+book.text+'\n'+book.prompt;return}
  body.textContent='答对了！'+book.title+' · '+option;
  actions.replaceChildren();
  const fresh=snapshot();
  for(const [person,label] of learners){
   const line=savedNote(fresh,person,label);
   if(line){actions.append(line);continue}
   const student=fresh?.me?.students?.[person];
   if(!student||student.finished||student.graduated||gameDay(fresh)!==day)continue;
   const save=button('记入'+label+'的读书笔记',async()=>{
    const visible=()=>modal.open&&actions.contains(save)&&!!snapshot();
    const showSaved=s=>{
     const entry=savedNote(s,person,label);
     if(entry)save.replaceWith(entry);
     return !!entry
    };
    if(waiting||!visible()||showSaved(snapshot()))return;
    waiting=true;save.disabled=true;
    try{
     await online.refresh();
     if(!visible()||showSaved(snapshot()))return;
     if(gameDay(snapshot())!==day){body.textContent='书目已更新，请重新打开书架。';return}
     const result=await society.compete({type:'school',op:'read',person,campus,index,day,answer:i});
     if(!visible())return;
     body.textContent=result?.error||result?.me?.history?.[0]||'同步中，请再试一次。';
     showSaved(result)||showSaved(snapshot())
    }catch{
     if(visible())body.textContent='同步中，请再试一次。'
    }finally{waiting=false;save.disabled=false}
   });
   actions.append(save)
  }
  if(!actions.childElementCount)body.textContent+=' · 在读学生还可把摘记计入学业。'
 }));
 modal.showModal()
}
