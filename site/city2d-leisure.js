// The same interest and daily project are used by the roster, map and worker.
// No per-tick write for ambient residents.
export const hobbies=[
 ['写生','画速写','银杏树影','屋檐下的猫','下班的人群'],
 ['陶笛','吹陶笛','小院的早晨','风吹麦浪','回家的轮船'],
 ['摄影','拍照','窗里的灯','一对脚印','红色的车'],
 ['舞蹈','练舞','踏步','摆臂','转圈'],
 ['阅读','读书','城市旧事','旅行随笔','湖边的故事'],
 ['园艺','照看盆栽','薄荷','三色堇','四叶草'],
 ['棋艺','摆棋局','双角开局','河岸残局','小院对弈'],
 ['节奏','打手鼓','三拍的小雨','车轮的节拍','集市巡游']
].map(([name,action,...projects])=>({name,action,projects}));
export function favorite(seed){
 let n=Math.imul(seed^0x91e5,0x45d9f3b);
 n=Math.imul(n^(n>>>16),0x45d9f3b);
 return (n^(n>>>16))&7
}
export const localDay=now=>Math.floor((now+28800000)/86400000);
export const project=(i,now)=>hobbies[i].projects[localDay(now)%3];
export function activeHobby(q,spot,now){
 return q&&spot&&q.until>now&&q.room===spot.room&&Math.hypot(spot.x-q.x,spot.y-q.y)<90?q.index:null
}
// Keep a location-bound confirmation tied to the same active dialog and
// session. The world still decides authorization, inventory and settlement.
const pendingAtPlace=new WeakSet();
export function confirmAtPlace(ui,label,command,eligible,accepted){
 const {society,online,modal,button,body,actions,tell}=ui;
 const scope=society.visualReturnScope();
 const active=()=>modal.open&&actions.contains(choice);
 const here=()=>!document.hidden&&scope&&scope===society.visualReturnScope()&&society.live()&&
  !society.sessionRejected()&&ui.current();
 const choice=button(label,async()=>{
  if(!active()||choice.disabled||pendingAtPlace.has(society))return;
  if(!here()){body.textContent='位置或登录状态已变化，请重新靠近后操作。';return}
  pendingAtPlace.add(society);choice.disabled=true;
  const previous=body.textContent;
  try{
   body.textContent='正在核对位置…';
   const synced=await online.refresh();
   if(!active())return;
   if(!synced||!here()||!online.confirmedFooting()){
    body.textContent='未确认当前位置，请留在原处再试。';return
   }
   const before=society.tradeSnapshot();
   if(!before?.me||before.paused!==false||!eligible(before)){
    body.textContent='角色状态已有变化，请关闭后重新查看。';return
   }
   body.textContent='正在提交…';
   const result=await society.compete(command);
   if(!active()||!here())return;
   if(result?.me&&accepted(before,result)){
    modal.close();tell(result.me.history?.[0]||'操作已确认');return
   }
   body.textContent=result?.error||'结果暂未核实，请先查看角色记录。'
  }catch{
   if(active()&&here())body.textContent=previous+'\n暂时无法确认，请先核对角色记录。'
  }finally{
   pendingAtPlace.delete(society);
   if(active())choice.disabled=false
  }
 });
 return choice
}
export function pastime(p,k,note,now,busy){
 if(note?.until>now)return note.hobby;
 if(busy)return;
 // Before going to sleep and while waiting, do something of one's own.
 if(k===7||p.old&&(k===1||k===5)||k===5&&p.index==null){
  const h=(Math.floor(now/3600000)+8)%24;
  if(!p.old&&k===7&&(h<6||h>=23))return;
  return favorite(p.seed)
 }
}
export function drawHobby(c,i,t){
 if(i==null)return;
 const ink='#543d37',gold='#f2af4b',paper='#fff2ce',leaf='#589862',red='#c2593b';
 const box=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const dot=(color,x,y,r)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
 const line=(color,x,y,u,v,w=1.5)=>{c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()};
 const wave=Math.sin(t/180);
 c.save();c.translate(10,-15+wave);
 switch(i){
 case 0:
  c.rotate(-.2);box(ink,-7,-7,15,16);box(paper,-6,-6,13,14);
  box('#986443',-1,1,2,4);dot(leaf,0,0,3);
  line(red,2+wave*3,2,10+wave*3,-8,2.5);break;
 case 1:
  c.translate(-1,-5);c.rotate(-.4);dot('#377c81',1,1,5);box('#397d87',-8,-2,10,4);
  for(let j=-2;j<4;j+=2)dot(ink,j,0,.7);break;
 case 2:
  c.translate(0,-4);box(ink,-8,-5,16,11);box('#c2cbbb',-7,-4,14,3);dot(ink,0,1,4);
  dot('#8abfc2',0,1,2.7);dot(paper,0,0,1);
  if(t%3100<100)dot('#fffde3',5,-4,5);break;
 case 4:
  box(red,-9,-5,18,12);box(paper,-8,-6,16,11);box('#976f53',0,-6,1,12);
  for(let j=-4;j<=3;j+=3)for(const x of [-7,2])box('#a78963',x,j,5,1);break;
 case 5:
  box(red,-5,-1,10,8);box(gold,-6,-2,12,2);line(leaf,0,-2,wave,-9,2);
  dot(leaf,-3,-5,2.6);dot(leaf,3,-6,2.6);dot('#ee8990',wave,-10,3);dot(paper,wave,-10,1.2);break;
 case 6:
  box(ink,-9,-6,18,14);box(gold,-8,-5,16,12);
  for(let j=-4;j<=4;j+=4){line('#98612b',j,-5,j,7,.7);line('#98612b',-8,j+1,8,j+1,.7)}
  dot(ink,-4,1,2);dot(ink,0,5,2);dot(paper,4,-3,2);dot(paper,wave*4,1,1.9);break;
 case 7:
  box(red,-7,-2,14,9);box(paper,-8,-4,16,4);box(gold,-7,5,14,2);
  line(ink,-9,-9,-3,-5+3*wave,2);line(ink,9,-9,3,-5-3*wave,2);break;
 }
 if([1,3,7].includes(i)){
  c.translate(5,-12-t%1100/100);
  dot(gold,0,0,2.5);line(ink,2,0,2,-8);line(ink,2,-8,6,-6,2);
 }
 c.restore()
}

// Public activities use existing ground-floor fixtures. Keep school shelves,
// staffed counters, construction sites and other floors on their own paths.
export function cultureAt(lot,floor){
 if(floor!==1||!/^road-(0|[1-9]\d*)$/.test(lot?.plotId)||lot.closed||lot.site||
    lot.officeCode||lot.schoolIndex!=null||lot.branch!=null||lot.firm!=null||lot.tower)return null;
 if(lot.use==='retail'&&lot.sector==null&&/书店$|书屋$/.test(lot.name))return 'reading';
 if(lot.use!=='civic')return null;
 if(lot.name==='文化馆'&&lot.sector==null)return 'gallery';
 if(/图书馆$/.test(lot.name)&&(lot.sector==null||lot.sector===5))return 'reading';
 if(/小剧场$/.test(lot.name)&&(lot.sector==null||lot.sector===11))return 'stage';
 return null
}

const sessions={
 showcase:{label:'橱窗拼图',index:2},
 gallery:{label:'秋日写生拼图',index:0},
 reading:{label:'翻阅短篇',index:4},
 stage:{label:'排练一段舞',index:3}
};
const excerpts=[
 ['街角的小钟楼拆掉以后，老裁缝还留着一扇旧钟面。每天缝完最后一颗纽扣，他就把指针拨到女儿放学的时刻。',
  '那扇钟面去了哪里？',['学校','裁缝铺','车站'],1],
 ['我在第一站买了一张空白明信片。走过七座桥，每一座都在背面添了一道铅笔画的弧线。寄出时，七道弧线恰好围成了一朵花。',
  '明信片上的花是怎么画成的？',['连起七座桥的弧线','描下花瓣','拓印一片叶子'],0],
 ['雨停了，两个孩子在湖边放纸船。风把船吹回岸边，他们拾起湿纸，夹在书里。第二天打开书，纸上留下了细细的水纹。',
  '书里的水纹从哪里来？',['下雨时敞着窗户','打翻了水杯','夹进了湿纸船'],2]
];

function postcard(gallery){
 const picture=document.createElement('canvas');picture.width=480;picture.height=280;
 const c=picture.getContext('2d');
 const box=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const disc=(color,x,y,r)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
 const sky=c.createLinearGradient(0,0,0,240);
 sky.addColorStop(0,gallery?'#7ebec0':'#243556');sky.addColorStop(1,gallery?'#f8ecc5':'#cd8472');
 box(sky,0,0,480,280);disc('#fff4bb',395,56,33);
 for(let n=0;n<14;n++){
  const h=44+(n*37)%99;
  box(gallery?'#739580':'#4d526d',n*38,236-h,36,h);
  for(let j=0;j<h-12;j+=16)box(gallery?'#abc5a9':'#ddaa80',n*38+7,242-h+j,8,6)
 }
 box(gallery?'#dee29e':'#424558',0,226,480,54);
 if(gallery){
  box('#70563a',188,95,24,147);
  for(const [x,y,r] of [[105,117,61],[184,77,65],[278,116,70],[220,143,45],[135,147,40]]){
   disc('#d18433',x,y,r);disc('#e7a236',x-1,y-12,r-7);disc('#f9ce54',x-7,y-23,r-16)
  }
  for(let j=0;j<19;j++)disc(j%2?'#cf853c':'#f5b644',(j*71)%470,228+(j*13)%49,5);
  box('#866749',307,213,108,11);box('#866749',315,221,8,27);box('#866749',397,221,8,27)
 }else{
  box('#6d4147',46,44,292,200);box('#ffd381',65,68,254,148);
  box('#e2684d',29,27,326,30);
  for(let j=0;j<7;j++)box('#ffe7bb',42+j*46,27,24,30);
  for(let j=0;j<3;j++){
   const x=101+88*j;box('#834448',x,58,4,38);
   disc('#e56743',x,107,20);disc('#fff9ce',x,110,14)
  }
  for(let j=0;j<6;j++)box(j%2?'#35756a':'#c5544b',76+j*39,155+j%3*11,32,61-j%3*11);
  box('#733840',185,56,9,166);box('#733840',51,132,276,7);
  for(let j=0;j<3;j++)box('#f0b35d',52+j*71,253+j*8,107,4)
 }
 return picture
}

function puzzle(ui,gallery,day,done){
 const {actions,button,body}=ui;
 const image=postcard(gallery),board=document.createElement('div');
 board.style.cssText='grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;gap:3px;width:min(100%,330px);justify-self:center';
 const order=[[2,0,3,1],[1,3,0,2],[3,0,1,2]][day];
 const regions=gallery?['树冠左侧','树冠右侧与太阳','树干和落叶','长椅和落叶']:
  ['左侧雨篷','右侧雨篷与月亮','橱窗左下角','橱窗右下角与街道'];
 let selected=-1;
 function render(){
  const count=order.filter((n,i)=>n===i).length;
  body.textContent=count===4?'拼好了。可把这次练习记入生活相册。':
   (selected<0?'依次点两块交换位置。':'再选一块交换，点原块取消。')+'已归位 '+count+' / 4';
  for(const [i,b] of [...board.children].entries()){
   const piece=order[i],c=b.firstChild.getContext('2d');
   c.drawImage(image,piece%2*240,Math.floor(piece/2)*140,240,140,0,0,240,140);
   b.setAttribute('aria-pressed',String(selected===i));
   b.setAttribute('aria-label','第 '+(i+1)+' 块 · '+regions[piece]);
   b.style.borderColor=selected===i?'#f07d3b':'#fff8e2';
   b.disabled=count===4
  }
  if(count===4)done()
 }
 for(let i=0;i<4;i++){
  const tile=document.createElement('canvas');tile.width=240;tile.height=140;
  tile.style.cssText='position:static;pointer-events:none;display:block;width:100%;height:auto';
  const b=button('',()=>{
   if(selected<0)selected=i;
   else{[order[i],order[selected]]=[order[selected],order[i]];selected=-1}
   render()
  });
  b.style.cssText='min-width:0;padding:0;border:3px solid;border-radius:6px;overflow:hidden';
  b.append(tile);board.append(b)
 }
 actions.append(board);render()
}

function reading(ui,day,done){
 const {actions,button,body}=ui;
 const [text,question,answers,correct]=excerpts[day];
 body.textContent=text;
 actions.append(button('读完了',()=>{
  body.textContent=question;
  actions.replaceChildren(...answers.map((answer,i)=>button(answer,()=>{
   if(i!==correct){body.textContent=text+'\n'+question;return}
   actions.replaceChildren();body.textContent='答对了。'+text;done()
  })))
 }))
}

function rehearsal(ui,day,done){
 const {actions,button,body}=ui,steps=hobbies[3].projects;
 const order=[day,(day+1)%3,day,(day+2)%3,(day+1)%3];
 let count=0;
 body.textContent='记住动作顺序，开始后按顺序排练。\n'+order.map(i=>steps[i]).join(' → ');
 actions.append(button('开始排练',()=>{
  body.textContent='第 1 个动作是什么？';
  actions.replaceChildren(...steps.map((step,i)=>button(step,()=>{
   if(i!==order[count]){
    actions.replaceChildren();rehearsal(ui,day,done);body.textContent='动作没对上，再试一次。\n'+body.textContent;return
   }
   if(++count===order.length){
    actions.replaceChildren();body.textContent='完整跳完了一段舞。';done()
   }else body.textContent='完成 '+count+' / '+order.length+'，请继续。'
  })))
 }))
}

export function addVenueActivity(ui,kind,venue){
 const spec=sessions[kind];
 if(!spec)return;
 const {society,actions,modal,body,title,button}=ui,scope=society.visualReturnScope();
 const start=button(spec.label,()=>{
  const data=society.tradeSnapshot();
  if(!modal.open||!actions.contains(start)||document.hidden||!scope||scope!==society.visualReturnScope()||
     !ui.current()||!society.live()||society.sessionRejected()||!data?.me||data.paused!==false||
     !Number.isFinite(data.now)||data.now<0)return;
  const {index}=spec,day=localDay(data.now)%3;
  const theme=hobbies[index].projects[kind==='gallery'||kind==='showcase'?0:day];
  title.textContent=venue+' · 《'+theme+'》';actions.replaceChildren();
  const done=()=>{
   const finish=confirmAtPlace({...ui,current:()=>scope===society.visualReturnScope()&&ui.current()},
    '记录'+hobbies[index].name+'练习',{type:'leisure',op:'solo',index,theme},d=>!d.me.tram,
    (_,result)=>{
     const q=result.me.leisure?.active;
     return q?.index===index&&q.theme===theme&&q.room===ui.room&&q.open===false
    });
   actions.append(finish,button('仅体验',()=>modal.close()));finish.focus()
  };
  if(kind==='reading')reading(ui,day,done);
  else if(kind==='stage')rehearsal(ui,day,done);
  else puzzle(ui,kind==='gallery',day,done)
 });
 actions.append(start)
}
