import {automobile,transitVehicle} from './city2d-vehicles.js';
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
export function patrol(c,x,y,d,t){
 c.save();c.translate(x,y);c.scale(d,1);
 for(const n of [-1,1]){
  automobile(c,12*n,78*n,n>0?2.7:.4,'#f6f4e8',true,n===1?'v-patrol':'v-police',{time:t});
  figure(c,-42,57*n,'#364e71',0,true);
  for(let i=0;i<3;i++){
   const Y=n*(9+i*14);
   rect(c,-18,Y,9,8,'#bd5435',2);rect(c,-17,Y+2,7,3,cream)
  }
 }
 c.restore()
}
function crossing(c,e,elapsed,t,arrived){
 const moving=e.stage==='driving'||e.stage==='lastCall';
 rect(c,0,0,720,268,'#6b786e');
 const shift=moving&& !arrived?(elapsed*.088)%180:0;
 for(let j=-1;j<6;j++){
  const x=180*j-shift;
  rect(c,x,0,175,27,'#d8b07d');rect(c,x,251,175,18,'#d8b07d');
  rect(c,x+37,49,60,3,cream);rect(c,x+51,215,60,3,cream);
  rect(c,x+93,1,48,21,'#659752',10)
 }
 rect(c,0,103,720,61,'#aaac77');
 for(let x=0;x<916;x+=13)rect(c,x-shift,116,5,38,'#766242');
 for(const y of [121,148]){rect(c,0,y,720,5,ink);rect(c,0,y,720,2,'#e2dcc2')}
 for(const delta of [-75,75])transitVehicle(c,268+delta,145,0,'有轨电车',['#b8523e','#2c767d','#588452'][e.city],t);
 if(moving){
  const approach=arrived?0:Math.max(0,225-elapsed*.045);
  patrol(c,560+approach,132,1,t);
  if(e.aid)automobile(c,98,221,0,'#f7f6ed',true,'v-med',{time:t});
  rect(c,173,24,190,35,ink,8);text(c,268,48,arrived?'警方要求立即停车':'电车正在行驶')
 }else{
  figure(c,462,192,'#396fb7',0);figure(c,509,187,'#975332',0,true)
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
 function page(e,ready,life){
  panel.replaceChildren();note.textContent='';
  const set=(title,msg)=>{$('incidentTitle').textContent=title;$('incidentBody').textContent=msg};
  const result=e.strength!=null?'体魄与体力判定 '+e.strength+' 对 '+e.contest+'。':'';
  if(e.stage==='warning'){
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
  dialog.dataset.stage=e.stage
 }
 function draw(t){
  const e=current;if(!e)return;
  const game=now(),elapsed=Math.max(0,game-e.start)/50;
  const remaining=Math.max(0,Math.ceil(((e.due||e.arrival||0)-game)/50000));
  const ready=!remaining;
  const token=[e.number,e.stage,ready,e.aid,e.team,frozen].join();
  if(token!==key){page(e,ready,previous);key=token}
  $('incidentClock').textContent=frozen?'世界时钟已暂停':remaining?'约 '+remaining+' 秒':'';
  c.setTransform(2,0,0,2,0,0);
  if(e.stage==='dead'){
   rect(c,0,0,720,268,'#204741');
   text(c,360,116,'第 '+previous.generation+' 代  ·  '+previous.name,cream,29);
   text(c,360,167,'家人接续，城市仍在运转','#f3c573',20)
  }else if(['custody','hospital'].includes(e.stage))station(c,e,elapsed);
  else crossing(c,e,elapsed,t,ready||e.stage==='lastCall');
  frame=requestAnimationFrame(draw)
 }
 return {
  begin(leg,done){
   after=done;
   const station=leg.line.path.indexOf(leg.from);
   post({type:'challengeRide',city:leg.line.railCity,station,dir:Math.sign(leg.line.path.indexOf(leg.to)-station)})
  },
  observe(data){
   const life=data.life;if(!life)return;
   const old=current;previous=life;current=life.report;
   stamp=performance.now();stampWorld=data.now;frozen=!!data.paused;
   if(current&&!dialog.open){
    clear();dialog.showModal();draw(stamp)
   }else if(old&&!current){
    dialog.close();cancelAnimationFrame(frame);key='';
    if(old.stage==='warning')after?.();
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
