import {rail} from './city2d-corridors.js';
import {upright as stand} from './city2d-projection.js';
import {encounterPoint,escortScene,pickup,escortPair} from './city2d-escort.js';
import {automobile,beams,tramSet,tramLength,tramGroundBody} from './city2d-vehicles.js';
import {fleet,colors,stockPaint} from './city2d-fleet.js';
import {address} from './city2d-jobs.js';
import {figure} from './city2d-art.js';

import * as incidentCalendar from './city2d-world-calendar.js';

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
// The existing hospital and custody panels share one authoritative
// countdown. Estimates never authorize either original finish action.
const releaseStage=stage=>stage==='hospital'||stage==='custody';
function incidentReleaseIdentity(data){
 const e=data?.life?.report;
 if(!releaseStage(e?.stage)||!Number.isSafeInteger(e.number)||!Number.isSafeInteger(e.start)||e.start<0||
    !Number.isSafeInteger(e.due)||e.due<e.start)return null;
 const scope=data.visualReturnScope,cid=data.me?.cid,generation=data.me?.generation??data.life?.generation;
 const formal=data.preview===false||document.body?.hasAttribute?.('data-world63-owner-play');
 if(formal&&(!/^[a-f0-9]{64}$/.test(scope??'')||typeof cid!=='string'||!cid||
    !Number.isSafeInteger(generation)||generation<1||data.life?.generation!=null&&data.life.generation!==generation))return null;
 return JSON.stringify([data.preview===true,scope??null,cid??null,generation??null,e.stage,e.number,e.start]);
}
const inEscort=(e,game)=>e.escortAt!=null&&game<(e.journey?.arrival??e.escortAt+300000);
export function incidentDialog(post,travel,clear){
 let avatar,nonlethal=false;
 const dialog=$('incident'),panel=$('incidentChoices'),note=$('incidentNote'),screen=$('incidentArt');
 const c=screen.getContext('2d');
 let previous=null,key='',custodyRouteKey='',current,stamp=0,frame,stampWorld=0,frozen=false,after;
 let releaseRead=null,releaseLast=null,releaseOwner=null,releaseIdentity=null;
 const originalNow=()=>stampWorld+(frozen?0:(performance.now()-stamp)*50);
 function acceptReleaseClock(data,receivedAt){
  const owner=incidentReleaseIdentity(data);
  if(owner!==releaseOwner){releaseRead=null;releaseLast=null;releaseOwner=owner}
  if(!owner){releaseIdentity=null;releaseRead=null;return}
  releaseIdentity=JSON.stringify([owner,data.life.report.due]);
  const clock=incidentCalendar.readPublicClock?.(data.trafficClock);
  // Missing old cached helper, clock, mismatched pause or regressions never
  // turn a display estimate into a release control.
  const valid=clock&&typeof data.paused==='boolean'&&data.paused===clock.paused&&
   Number.isSafeInteger(data.now)&&data.now>=0&&data.now<=clock.worldMs&&data.life.report.start<=clock.worldMs&&
   (!releaseLast||clock.worldMs>=releaseLast.worldMs)&&
   incidentCalendar.clockAnchorAccepted?.(releaseLast,clock,receivedAt);
  if(!valid||document.hidden){releaseRead=null;return}
  releaseLast=releaseRead={...clock,receivedAt,businessNow:data.now};
 }
 function releaseTiming(){
  const anchor=releaseRead,due=current?.due;
  const fallback=Number.isSafeInteger(stampWorld)&&stampWorld>=0?stampWorld:0;
  if(!anchor||!releaseIdentity||document.hidden||!Number.isSafeInteger(due))
   return {game:fallback,ready:false,remaining:null,text:'等待确认正式世界时钟',admitted:false};
  if(anchor.paused)return {game:anchor.worldMs,ready:false,remaining:null,text:'世界时钟已暂停',admitted:true};
  const game=anchor.worldMs+Math.max(0,performance.now()-anchor.receivedAt)*anchor.rate;
  const remaining=Math.max(0,Math.ceil((due-game)/(anchor.rate*1000)));
  // Custody must also have a due confirmation from the original business
  // snapshot. A newer public clock alone cannot approve its action.
  const ready=anchor.worldMs>=due&&(current.stage!=='custody'||anchor.businessNow>=due);
  return {game,ready,remaining,admitted:true,text:remaining?'约 '+remaining+' 秒':ready?'':'等待最新正式时钟确认'}
 }
 const now=()=>current?.stage==='hospital'?releaseTiming().game:originalNow();
 // Sleep cannot be counted using an old rate/pause sample. The owning
 // ordinary GET will provide a fresh sample when the page wakes.
 const invalidateReleaseClock=()=>{releaseRead=null};
 document.addEventListener?.('visibilitychange',invalidateReleaseClock);
 globalThis.addEventListener?.('pagehide',invalidateReleaseClock);
 globalThis.addEventListener?.('pageshow',event=>{if(event.persisted)invalidateReleaseClock()});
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
   set((e.journey?.dest.name||address(e.city,medical?4:1).name)+(medical?' · 治疗中':' · 拘留中'),result+e.detail+'。'+(medical?'治疗结束后将移交民警。':'期满后可办理离所。'));
   if(ready){
    const finish=option(medical?'办理出院':'办理离所','finish');
    if(releaseStage(e.stage)){
     const opening=releaseIdentity,stage=e.stage,number=e.number,start=e.start,due=e.due;
     finish.onclick=()=>{
      if(finish.isConnected!==false&&!finish.disabled&&!frozen&&opening&&opening===releaseIdentity&&
       current?.stage===stage&&current.number===number&&current.start===start&&current.due===due&&
       (stage!=='custody'||!inEscort(current,originalNow()))&&releaseTiming().ready)act('finish');
     };
    }
   }
  }
  if(frozen)for(const b of panel.querySelectorAll('button'))b.disabled=true;
  dialog.dataset.stage=escort?'escort':e.stage
 }
 function draw(t){
  const e=current;if(!e)return;
  const medical=e.stage==='hospital'?releaseTiming():null;
  const game=medical?medical.game:now(),elapsed=Math.max(0,game-e.start)/50;
  const remaining=medical?medical.remaining:Math.max(0,Math.ceil(((e.due||e.arrival||0)-game)/50000));
  const ready=medical?medical.ready:!remaining;
  // Preserve the original escort phase, movement and station arrival.
  const escortGame=medical?originalNow():game,escort=inEscort(e,escortGame);
  const custody=e.stage==='custody'&&!escort?releaseTiming():null;
  const displayClock=medical||custody;
  screen.hidden=escort||['intercept','warning','driving','lastCall'].includes(e.stage);
  const tokens=[escort,e.number,e.stage,e.powerAt,ready,e.aid,e.team,frozen];
  const routeKey=e.stage==='custody'?tokens.join():'';
  if(displayClock)tokens.push(displayClock.admitted,releaseIdentity,displayClock.ready);
  const token=tokens.join();
  if(token!==key){page(e,custody?custody.ready:ready,previous,escort);key=token;
   if(e.stage==='hospital')travel(address(e.city,4))}
  // Refreshing the timer or invalidating a button must not move the player.
  // Keep the original custody travel triggers independent of these UI updates.
  if(routeKey!==custodyRouteKey){
   custodyRouteKey=routeKey;
   if(routeKey&&!escort)travel(e.journey?.dest||address(e.city,1))
  }
  $('incidentClock').textContent=displayClock&&!escort?displayClock.text:frozen?'世界时钟已暂停':escort&&e.journey?'距抵达约 '+Math.ceil((e.journey.arrival-escortGame)/50000)+' 秒':remaining?'约 '+remaining+' 秒':'';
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
  observe(data){
   avatar=data.avatar;nonlethal=data.worldLifePolicy?.mortality==='disabled';
   const life=data.life;if(!life){releaseRead=null;return}
   const old=current;previous=life;current=life.report;
   stamp=performance.now();stampWorld=data.now;frozen=!!data.paused;
   acceptReleaseClock(data,stamp);
   if(current&&dialog.hidden){
    clear();dialog.hidden=false;dialog.setAttribute('open','');
    document.body.classList.add('handling');draw(stamp)
   }else if(old&&!current){
    dialog.hidden=true;dialog.removeAttribute('open');document.body.classList.remove('handling');cancelAnimationFrame(frame);key=custodyRouteKey='';
    if(old.stage==='warning')after?.();
    else if(old.stage==='intercept')travel({i:Math.floor(old.roadX/840),j:old.row,name:'返回街边'});
    else travel(old.journey?.dest||address(old.city,old.stage==='dead'?4:1));
    after=null
   }
  },
  error(msg){
   if(releaseStage(current?.stage))invalidateReleaseClock();
   if(current)note.textContent=msg;
   else if(after){after();after=null}
  }
 }
}
