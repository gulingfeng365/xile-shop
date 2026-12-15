import {originY} from './city2d-region.js';
import {automobile,transitVehicle} from './city2d-vehicles.js';
import {fleet,colors,stockPaint} from './city2d-fleet.js';
import {avenues} from './city2d-corridors.js';
import {address,towns} from './city2d-jobs.js';
import {figure} from './city2d-art.js';

const $=id=>document.getElementById(id);
const cream='#fff0c7',ink='#214e43';
function rect(c,x,y,w,h,k,r=0){
 c.fillStyle=k;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
function text(c,x,y,s,k=cream,n=18){
 c.fillStyle=k;c.font='bold '+n+'px system-ui';c.textAlign='center';c.fillText(s,x,y)
}
function station(c,e,elapsed){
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
 figure(c,280+Math.sin(elapsed/2100)*30,202,'#3067ac',Math.sin(elapsed/220)*1.5);
 for(const x of [32,656]){rect(c,x,205,35,33,'#b37143',6);rect(c,x-8,184,51,32,'#678f4b',14)}
}
// Street encounters use the same world coordinates as traffic. Continuous
// time is anchored to the server so returning to a case cannot restart it.
export function streetScene(e,now){
 if(!e)return;
 const escort=e.escortAt!=null?(now-e.escortAt)/50000:-1;
 if(escort>=6||escort<0&&!['intercept','warning','driving','lastCall'].includes(e.stage))return;
 const tram=e.model==null,dir=e.dir||1;
 const stop=tram?avenues[e.city*2].stops[e.station]:null;
 const x0=tram?stop.i*840+631:e.roadX;
 const y=tram?originY(stop.j)+399+dir*17:e.roadY;
 const seconds=e.stage==='warning'?0:Math.max(0,((e.escortAt??now)-e.start)/50000);
 const duration=tram?5:3;
 const progress=Math.min(1,seconds/duration);
 const distance=tram?375:122;
 const x=x0+dir*distance*(2*progress-progress*progress);
 const approach=escort>=0?0:Math.max(0,1-progress*1.25);
 const depart=Math.max(0,escort-3.5)**2*59;
 const policeX=x+dir*((tram?190:123)+330*approach**2+depart);
 return {x,y,dir,progress,policeX,escort,tram,e}
}
export function streetResponse(c,s,t){
 const {x,y,dir,progress,tram,policeX,escort,e}=s;
 const angle=dir>0?0:Math.PI;
 if(tram){
  for(const delta of [-52,52]){
   c.save();c.translate(x+delta,y);c.scale(.685,.68);
   transitVehicle(c,0,0,angle,'有轨电车',['#b8523e','#2c767d','#588452'][e.city],progress<1?t:0);
   c.restore()
  }
 }else automobile(c,x,y,angle,colors[stockPaint(e.model)],progress>.6,fleet[e.model][4],{time:t,spin:progress*18});
 if(e.stage==='warning')return;
 const v=y-(tram?90:39)*dir;
 const a=Math.max(0,Math.min(1,(progress-.77)/.23));
 automobile(c,policeX,v,Math.PI-angle-dir*.38*a,'#f6f4e8',a>0,'v-patrol',{time:t,spin:t*.012});
 if(tram)automobile(c,policeX+dir*13,y+dir*73,angle+dir*.38*a,'#f6f4e8',true,'v-police',{time:t});
 if(e.aid)automobile(c,x-dir*128,y+dir*89,angle,'#f6f4e8',true,'v-med',{time:t});
 if(escort>=0&&escort<3.5){
  const f=Math.min(1,escort/3.2),px=x+(policeX-x)*f,py=y+17+(v-y)*f;
  figure(c,px,py,'#2468b6',Math.sin(t/90)*3,false,dir);
  figure(c,px+dir*25,py+6,'#374e71',Math.sin(t/90)*3,true,dir)
 }else if(escort<0&&a>.05){
  figure(c,policeX-dir*(22+36*a),v+dir*(tram?46:34)*a,'#374e71',a<1?Math.sin(t/90)*3:0,true,-dir)
 }
 if(escort<0&&a>.5){
  const u=policeX-dir*60;
  rect(c,u-53,v-57,106,23,ink,9);text(c,u,v-41,'请立即停车',cream,14)
 }
}
export function incidentDialog(post,travel,clear){
 const dialog=$('incident'),panel=$('incidentChoices'),note=$('incidentNote'),screen=$('incidentArt');
 const c=screen.getContext('2d');
 let previous=null,key='',current,stamp=0,frame,stampWorld=0,frozen=false,after;
 const now=()=>stampWorld+(frozen?0:(performance.now()-stamp)*50);
 function act(choice,extra={}){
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
 function page(e,ready,life,escort){
  panel.replaceChildren();note.textContent='';
  const set=(title,msg)=>{$('incidentTitle').textContent=title;$('incidentBody').textContent=msg};
  const result=e.strength!=null?'体魄与体力判定 '+e.strength+' 对 '+e.contest+'。':'';
  if(escort){
   set('前往警察局','民警已接管车辆，正在带你上车。')
  }else if(e.stage==='intercept'){
   set('警车拦停',e.detail+'。车辆已被收回，等待民警处理。');
   if(ready)option(e.detain?'随民警前往警察局':'接受警告，离开现场','finish')
  }else if(e.stage==='warning'){
   set('乘务员劝阻','干扰公共交通驾驶属于游戏内违法行为。继续争抢可能被拘留，拒绝停车还可能受伤或死亡。');
   option('收手，继续乘车','withdraw');option('仍要争抢驾驶权','continue')
  }else if(e.stage==='driving'||e.stage==='lastCall'){
   const final=e.stage==='lastCall';
   set(final?'最后一次停车警告':ready?'警车已到场':'电车控制权已转移',
     result+(final?'继续拒停可能导致警方开枪、受伤或角色死亡。':'你可以随时停车，配合民警处理。')+(e.aid?' 急救支援已到。':'')+(e.team?' 乘客已得到协助。':''));
   option('停车配合','stop');
   if(ready)option(final?'确认拒停，承担风险':'拒绝停车','refuse')
  }else if(e.stage==='dead'){
   set(life.name+' · 生命结束',e.detail+' 请选择游戏亲属或创建新角色。存款、物品、车辆、住房租约、企业和债务全部保留，个人职位不会继承。');
   for(const [i,h] of life.family.entries())option('由'+h.kin+' '+h.name+' 继承','inherit',()=>({heir:i}));
   const name=document.createElement('input');
   name.maxLength=10;name.placeholder='虚构姓名（2 至 10 字）';name.setAttribute('aria-label','新角色姓名');panel.append(name);
   option('创建角色并继承','inherit',()=>({heir:'new',name:name.value}))
  }else{
   const medical=e.stage==='hospital';
   set(address(e.city,medical?4:1).name+(medical?' · 治疗中':' · 拘留中'),result+e.detail+'。'+(medical?'治疗结束后将移交民警。':'期满后可办理离所。'));
   if(ready)option(medical?'办理出院':'办理离所','finish')
  }
  for(const b of panel.querySelectorAll('button'))b.disabled=frozen;
  dialog.dataset.stage=escort?'escort':e.stage
 }
 function draw(t){
  const e=current;if(!e)return;
  const game=now(),elapsed=Math.max(0,game-e.start)/50;
  const remaining=Math.max(0,Math.ceil(((e.due||e.arrival||0)-game)/50000));
  const ready=!remaining;
  const escort=e.escortAt!=null&&game<e.escortAt+300000;
  screen.hidden=escort||['intercept','warning','driving','lastCall'].includes(e.stage);
  const token=[escort,e.number,e.stage,ready,e.aid,e.team,frozen].join();
  if(token!==key){page(e,ready,previous,escort);key=token;
   if(!escort&&e.stage==='custody')travel(address(e.city,1));
   if(e.stage==='hospital')travel(address(e.city,4))}
  $('incidentClock').textContent=frozen?'世界时钟已暂停':remaining?'约 '+remaining+' 秒':'';
  if(screen.hidden){frame=requestAnimationFrame(draw);return}
  c.setTransform(2,0,0,2,0,0);
  if(e.stage==='dead'){
   rect(c,0,0,720,268,'#204741');
   text(c,360,116,'第 '+previous.generation+' 代  ·  '+previous.name,cream,29);
   text(c,360,167,'家人接续，城市仍在运转','#f3c573',20)
  }else station(c,e,elapsed);
  frame=requestAnimationFrame(draw)
 }
 return {
  street:()=>streetScene(current,now()),
  time:now,
  begin(leg,done){
   after=done;
   const station=leg.line.path.indexOf(leg.from);
   post({type:'challengeRide',city:leg.line.railCity,station,dir:Math.sign(leg.line.path.indexOf(leg.to)-station)})
  },
  observe(data){
   const life=data.life;if(!life)return;
   const old=current;previous=life;current=life.report;
   stamp=performance.now();stampWorld=data.now;frozen=!!data.paused;
   if(current&&dialog.hidden){
    clear();dialog.hidden=false;dialog.setAttribute('open','');
    document.body.classList.add('handling');draw(stamp)
   }else if(old&&!current){
    dialog.hidden=true;dialog.removeAttribute('open');document.body.classList.remove('handling');cancelAnimationFrame(frame);key='';
    if(old.stage==='warning')after?.();
    else if(old.stage==='intercept')travel({i:Math.floor(old.roadX/840),j:old.row,name:'返回街边'});
    else travel(address(old.city,old.stage==='dead'?4:1));
    after=null
   }
  },
  error(msg){
   if(current)note.textContent=msg;
   else if(after){after();after=null}
  }
 }
}
