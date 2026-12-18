import {rail} from './city2d-corridors.js';
import {upright as stand} from './city2d-projection.js';
import {encounterPoint,escortScene,pickup,escortPair} from './city2d-escort.js';
import {automobile,beams,tramSet,tramLength,tramGroundBody} from './city2d-vehicles.js';
import {fleet,colors,stockPaint} from './city2d-fleet.js';
import {address} from './city2d-jobs.js';
import {figure} from './city2d-art.js';

const $=id=>document.getElementById(id);
const cream='#fff0c7',ink='#214e43';
function rect(c,x,y,w,h,k,r=0){
 c.fillStyle=k;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
function text(c,x,y,s,k=cream,n=18){
 c.fillStyle=k;c.font='bold '+n+'px system-ui';c.textAlign='center';c.fillText(s,x,y)
}
function station(c,e,elapsed,avatar){
 const ward=e.stage==='hospital',tile=ward?'#afccc2':'#afbc9b';
 rect(c,0,0,720,268,'#e8c397');
 for(let i=0;i<8;i++)for(let j=0;j<12;j++)rect(c,j*61,i*25+107,60,24,ward?'#d8e2ce':'#f7d7a1');
 rect(c,0,0,720,117,tile);rect(c,0,107,720,10,ink);
 for(const x of [34,512]){
  rect(c,x,15,165,75,ink,5);rect(c,x+6,21,153,63,'#96c7bd',3);
  for(let k=1;k<8;k++)rect(c,x+20*k,18,5,70,ward?cream:'#587a73')
 }
 rect(c,239,19,243,53,ink,8);
 text(c,359,52,ward?'医院 · 留观室':'警察局 · 拘留室',cream,21);
 rect(c,45,132,191,53,'#876446',5);rect(c,40,118,201,52,ward?cream:'#d58c56',5);
 rect(c,53,128,46,31,'#fbefc8',6);rect(c,107,128,123,32,ward?'#8fc2bd':'#e9ab70',5);
 rect(c,474,131,195,62,'#845432',6);rect(c,470,111,203,55,'#c59458',4);
 rect(c,513,116,62,38,cream);rect(c,575,116,40,40,'#b36a42');
 for(let j=0;j<4;j++)rect(c,520,124+j*7,43,2,'#8b8c74');
 figure(c,565,124,ward?cream:'#39577b',0,!ward);
 figure(c,280+Math.sin(elapsed/2100)*30,202,'#3067ac',Math.sin(elapsed/220)*1.5,false,0,{avatar});
 for(const x of [32,656]){rect(c,x,205,35,33,'#b37143',6);rect(c,x-8,184,51,32,'#678f4b',14)}
}
// Street encounters use the same world coordinates as traffic. Continuous
// time is anchored to the server so returning to a case cannot restart it.
export function streetScene(e,now){
 if(!e)return;
 if(e.escortAt!=null)return escortScene(e,now);
 if(['intercept','warning','driving','lastCall'].includes(e.stage))return {...encounterPoint(e,now),escort:-1,e}
}
export function streetResponse(c,s,t,actors,focus,lowBeam=false){
 const vehicle=(u,v,angle,color,brake,shape,movement)=>{
  if(lowBeam)beams(c,u,v,angle,shape,'low');
  automobile(c,u,v,angle,color,brake,shape,{...movement,...(lowBeam?{beam:'low'}:{})})
 };
 const {x,y,dir,progress,tram,policeX,escort,e}=s;
 if(s.route){
  const walking=s.phase==='walk',r=s.route;
  vehicle(walking?r.end:x,walking?r.curb:y,walking?Math.PI:s.angle,'#f6f4e8',walking,'v-patrol',{time:t,spin:walking?0:t*.014});
  if(r.remote&&Math.abs(x-r.end)<580){
   c.save();c.translate(r.end,r.door);stand(c);
   rect(c,-61,-91,122,86,'#f2dfb2',4);rect(c,-66,-91,132,26,ink,4);
   text(c,0,-72,'辖区值勤站',cream,15);rect(c,-18,-59,36,56,'#43847a',3);c.restore()
  }
  if(walking){
   figure(c,x,y,'#2468b6',Math.sin(t/90)*3,false,0,{avatar:s.avatar});
   figure(c,x+25,y,'#374e71',Math.sin(t/90)*3,true)
  }
  return
 }
 const angle=dir>0?0:Math.PI;
 const items=[];
 const add=(u,w,paint)=>actors?actors.push({x:u,y:w,draw:paint,range:320,...(u===x&&w===y&&tram?{focus,long:true,rx:tramLength/2,ry:23,tramBody:tramGroundBody(x,y,dir)}:{})}):
   items.push({depth:u*Math.sin(c.orbit||0)+w*Math.cos(c.orbit||0),paint});
 add(x,y,()=>{
  if(tram)tramSet(c,x,y,dir,['#b8523e','#2c767d','#588452'][e.city],progress<1?t:0);
  else vehicle(x,y,angle,colors[stockPaint(e.model)],progress>.6,fleet[e.model][4],{time:t,spin:progress*18})
 });
 if(e.stage==='warning'){items[0]?.paint();return}
 const v=y-(tram?rail.inner+rail.offset:39)*dir;
 const a=Math.max(0,Math.min(1,(progress-.77)/.23));
 add(policeX,v,()=>vehicle(policeX,v,Math.PI-angle-dir*.38*a,'#f6f4e8',a>0,'v-patrol',{time:t,spin:t*.012}));
 const car=pickup(s);
 if(tram)add(car.x,car.y,()=>vehicle(car.x,car.y,angle+dir*.15*a,'#f6f4e8',true,'v-patrol',{time:t}));
 if(e.aid)add(x-dir*128,y+dir*(rail.outer-rail.offset),()=>vehicle(x-dir*128,y+dir*(rail.outer-rail.offset),angle,'#f6f4e8',true,'v-med',{time:t}));
 if(tram&&e.team){
  const px=x-dir*80,py=y+dir*148;
  add(px,py,()=>figure(c,px,py,'#1c7666',0,true,dir,{hair:1,gesture:'direct',wave:Math.sin(t/160)}))
 }
 if(tram&&e.aid){
  const px=x-dir*139,py=y+dir*151;
  add(px,py,()=>figure(c,px,py,'#e5f5dc',0,false,dir,{hair:0,nurse:true,gesture:'aid',wave:Math.sin(t/220)}))
 }
 if(tram&&escort>=0&&escort<3.5){
  const [rider,officer]=escortPair(s,escort);
  const step=Math.sin(t/90)*3;
  add(rider.x,rider.y,()=>figure(c,rider.x,rider.y,'#2468b6',rider.moving?step:0,false,dir,{avatar:s.avatar}));
  add(officer.x,officer.y,()=>figure(c,officer.x,officer.y,'#374e71',officer.moving?-step:0,true,escort<.8?-dir:dir))
 }else if(escort>=0&&escort<3.5){
  const f=Math.min(1,escort/3.2);
  // Walk along the outside of the vehicle, around its nose and to the curb.
  const route=[[0,25],[79,25],[83,-10],[119,-14]];
  const n=Math.min(2,Math.floor(f*3)),k=f*3-n;
  const px=x+dir*(route[n][0]*(1-k)+route[n+1][0]*k),py=y+dir*(route[n][1]*(1-k)+route[n+1][1]*k);
  add(px,py,()=>figure(c,px,py,'#2468b6',Math.sin(t/90)*3,false,dir,{avatar:s.avatar}));
  add(px+dir*24,py+6,()=>figure(c,px+dir*24,py+6,'#374e71',Math.sin(t/90)*3,true,dir))
 }else if(escort<0&&a>.05){
  const px=tram?car.x-dir*28:policeX-32*dir;
  const py=tram?car.y-dir*(26+8*a):v+dir*12*a;
  add(px,py,()=>figure(c,px,py,'#374e71',a<1?Math.sin(t/90)*3:0,true,-dir))
 }
 for(const item of items.sort((l,r)=>l.depth-r.depth))item.paint();
 if(escort<0&&a>.5){
  const u=policeX-dir*60;
  const sign=()=>{c.save();c.translate(u,v);stand(c);rect(c,-53,-57,106,23,ink,9);text(c,0,-41,'请立即停车',cream,14);c.restore()};
  if(actors)actors.push({x:u,y:v,draw:sign});else sign()
 }
}
export function incidentDialog(post,travel,clear){
 let avatar,nonlethal=false;
 const dialog=$('incident'),panel=$('incidentChoices'),note=$('incidentNote'),screen=$('incidentArt');
 const c=screen.getContext('2d');
 let previous=null,key='',current,stamp=0,frame,stampWorld=0,frozen=false,after,wardClock;
 const now=()=>stampWorld+(frozen?0:(performance.now()-stamp)*50);
 // The existing incident view polls every six seconds. An overdue read (two
 // missed polls) is unknown, not authority to complete the formal game stay.
 const wardState=e=>{
  if(e.stage!=='hospital'||wardClock===undefined)return null;
  if(frozen)return 'paused';
  const age=performance.now()-stamp;
  if(!wardClock||age<0||age>12000)return 'unknown';
  return wardClock.worldMs>=e.due?'eligible':'waiting'
 };
 function act(choice,extra={}){
  if(!current)return;
  const ward=wardState(current);
  if(choice==='finish'&&ward!==null&&ward!=='eligible')return;
  const {stage,number}=current;
  note.textContent='正在处理…';
  post({type:choice==='inherit'?'continueLife':'rideDecision',number,stage,choice,...extra})
 }
 dialog.oncancel=e=>e.preventDefault();
 function option(title,choice,extra){
  const b=document.createElement('button');b.type='button';b.textContent=title;
  b.onclick=()=>act(choice,extra?.());panel.append(b);
  return b
 }
 function page(e,ready,life,escort,ward){
  panel.replaceChildren();note.textContent='';
  const set=(title,msg)=>{$('incidentTitle').textContent=title;$('incidentBody').textContent=msg};
  const result=e.strength!=null?'体魄与体力判定 '+e.strength+' 对 '+e.contest+'。':'';
  if(escort){
   set('前往'+(e.journey?.dest.name||'警察局'),'民警已接管车辆。可旋转视角查看沿途街道。')
  }else if(e.stage==='intercept'){
   set('警车拦停',e.detail+'。车辆已被收回，等待民警处理。');
   if(ready)option(e.detain?'随民警前往警察局':'接受警告，离开现场','finish')
  }else if(e.stage==='warning'){
   set('乘务员劝阻','干扰公共交通驾驶属于游戏内违法行为。继续争抢可能被拘留，拒绝停车还可能'+(nonlethal?'受伤。':'受伤或死亡。'));
   option('收手，继续乘车','withdraw');option('仍要争抢驾驶权','continue')
  }else if(e.stage==='driving'||e.stage==='lastCall'){
   const final=e.stage==='lastCall';
   set(final?'最后一次停车警告':ready?'警车已到场':'电车控制权已转移',
     result+(final?(nonlethal?'继续拒停可能导致受伤或拘留。':'继续拒停可能导致警方开枪、受伤或角色死亡。'):'你可以随时停车，配合民警处理。')+(e.aid?' 急救支援已到。':'')+(e.team?' 乘客已得到协助。':''));
   option('停车配合','stop');
   if(!ready&&!final){
    const power=option(e.powerAt!=null?'牵引中':'牵引加速','power');
    power.dataset.power='';power.disabled=e.powerAt!=null
   }
   if(ready)option(final?'确认拒停，承担风险':'拒绝停车','refuse')
  }else if(e.stage==='dead'){
   if(nonlethal){set(life.name+' · 历史档案','此为之前保留的记录。开发期暂停角色接续，原有身份和财产不变。');return}
   set(life.name+' · 生命结束',e.detail+' 请选择游戏亲属或创建新角色。存款、物品、车辆、住房租约、企业和债务全部保留，个人职位不会继承。');
   for(const [i,h] of life.family.entries())option('由'+h.kin+' '+h.name+' 继承','inherit',()=>({heir:i}));
   const name=document.createElement('input');
   name.maxLength=10;name.placeholder='虚构姓名（2 至 10 字）';name.setAttribute('aria-label','新角色姓名');panel.append(name);
   option('创建角色并继承','inherit',()=>({heir:'new',name:name.value}))
  }else{
   const medical=e.stage==='hospital';
   const wardText=ward==='eligible'?'游戏时间已到，可办理出院；后续流程结束前仍不能普通行动。':
    ward==='paused'?'世界时钟已暂停，暂不能办理出院或普通行动。':
    ward==='unknown'?'等待核对游戏时间，尚未确认可出院；仍不能普通行动。':
    ward==='waiting'?'仍在游戏留观，暂不能办理出院或普通行动。':'';
   set((e.journey?.dest.name||address(e.city,medical?4:1).name)+(medical?(ward==='eligible'?' · 待办理出院':' · 治疗中'):' · 拘留中'),
    result+e.detail+'。'+(medical?(wardText?wardText+'治疗结束后将移交民警。':'治疗结束后将移交民警。'):'期满后可办理离所。'));
   if(ready)option(medical?'办理出院':'办理离所','finish')
  }
  if(frozen)for(const b of panel.querySelectorAll('button'))b.disabled=true;
  dialog.dataset.stage=escort?'escort':e.stage
 }
 function draw(t){
  const e=current;if(!e)return;
  const game=now(),elapsed=Math.max(0,game-e.start)/50;
  const ward=wardState(e);
  const remaining=ward===null?Math.max(0,Math.ceil(((e.due||e.arrival||0)-game)/50000)):
   ward==='waiting'?Math.ceil((e.due-wardClock.worldMs)/(1000*wardClock.rate)):0;
  const ready=ward===null?!remaining:ward==='eligible';
  const escort=e.escortAt!=null&&game<(e.journey?.arrival??e.escortAt+300000);
  screen.hidden=escort||['intercept','warning','driving','lastCall'].includes(e.stage);
  const token=[escort,e.number,e.stage,e.powerAt,ready,e.aid,e.team,frozen,ward].join();
  if(token!==key){page(e,ready,previous,escort,ward);key=token;
   if(!escort&&e.stage==='custody')travel(e.journey?.dest||address(e.city,1));
   if(e.stage==='hospital')travel(address(e.city,4))}
  $('incidentClock').textContent=frozen?'世界时钟已暂停':ward==='unknown'?'等待游戏时钟核对':
   ward==='waiting'?'上次核验：约 '+remaining+' 秒后可办理':escort&&e.journey?'距抵达约 '+Math.ceil((e.journey.arrival-game)/50000)+' 秒':remaining?'约 '+remaining+' 秒':'';
  if(screen.hidden){frame=requestAnimationFrame(draw);return}
  c.setTransform(2,0,0,2,0,0);
  if(e.stage==='dead'){
   rect(c,0,0,720,268,'#204741');
   text(c,360,116,'第 '+previous.generation+' 代  ·  '+previous.name,cream,29);
   text(c,360,167,nonlethal?'历史已保留，暂不接续':'家人接续，城市仍在运转','#f3c573',20)
  }else station(c,e,elapsed,avatar);
  frame=requestAnimationFrame(draw)
 }
 return {
  street:()=>{const s=streetScene(current,now());return s&&{...s,avatar}},
  time:now,
  begin(leg,done){
   after=done;
   const station=leg.line.path.indexOf(leg.from);
   post({type:'challengeRide',city:leg.line.railCity,station,dir:Math.sign(leg.line.path.indexOf(leg.to)-station)})
  },
  observe(data,officialClock){
   avatar=data.avatar;nonlethal=data.worldLifePolicy?.mortality==='disabled';
   const life=data.life;
   if(!life){if(wardClock!==undefined)wardClock=null;return}
   const old=current;previous=life;current=life.report;
   stamp=performance.now();stampWorld=data.now;frozen=!!data.paused;
   wardClock=officialClock===undefined?undefined:null;
   const saved=data.me?.incident;
   if(officialClock&&current?.stage==='hospital'&&saved?.stage===current.stage&&
      Number.isSafeInteger(current.number)&&current.number>0&&saved.number===current.number&&
      Number.isSafeInteger(current.due)&&current.due>=0&&saved.due===current.due&&
      Number.isSafeInteger(data.now)&&data.now>=0&&data.now<=officialClock.worldMs&&
      typeof data.paused==='boolean'&&data.paused===officialClock.paused&&
      (officialClock.paused?officialClock.rate===0:officialClock.rate===1.5||officialClock.rate===50))
    wardClock=officialClock;
   if(current&&dialog.hidden){
    clear();dialog.hidden=false;dialog.setAttribute('open','');
    document.body.classList.add('handling');draw(stamp)
   }else if(old&&!current){
    dialog.hidden=true;dialog.removeAttribute('open');document.body.classList.remove('handling');cancelAnimationFrame(frame);key='';
    if(old.stage==='warning')after?.();
    else if(old.stage==='intercept')travel({i:Math.floor(old.roadX/840),j:old.row,name:'返回街边'});
    else travel(old.journey?.dest||address(old.city,old.stage==='dead'?4:1));
    after=null
   }
  },
  error(msg){
   if(current)note.textContent=msg;
   else if(after){after();after=null}
  }
 }
}
