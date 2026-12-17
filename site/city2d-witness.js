import {profile,reaction} from './city2d-reactions.js';
// Short-lived, local observations. Only confirmed actions can start a dispute.
// The server owns community effects, account balances and the incident itself.
const lines={
 armed:['手里拿的是什么？','别往前走，先看看。'],
 shot:['快离开这里！','大家往旁边退！'],
 theft:['有人拿走了箱子里的东西！','请把东西放回去！'],
 missing:['先登记再拿啊！','快把东西还给柜台！','请等一下！'],
 warning:['师傅，有人靠近驾驶台！','等等，别碰操纵台！','请退到黄线后面。'],
 driving:['车还在动，大家站稳！','别挤到轨道边上！','快让开，车开过来了！'],
 intercept:['路口有车，先等等。','往路边靠一靠！'],
 'traffic-contact':['先停一下，看看有没有人需要帮忙。','别挤过去，给他们留点空间。'],
 seize:['松手，那是人家的！','别抢东西！','快来人帮忙！'],
 scuffle:['别打了！','都往后退一点！','先分开，好好说！'],
 race:['快到终点了！','加油！','就差一步啦！'],
 tug:['一、二，拉！','别松劲！','加油！']
};
function hash(id){
 let v=17;
 for(const c of String(id))v=(v*31+c.charCodeAt(0))>>>0;
 return v
}
const serious=k=>k==='shot'||k==='theft';
const friendly=k=>k==='race'||k==='tug';
const ease=f=>Math.min(1,Math.max(0,f));
function describe(p,event,n,caller){
 const k=event.kind;
 const stance=reaction(p,{key:event.key+':'+k,actor:event.actor,trust:p.affinity,severity:k==='warning'?.25:.8});
 if(k==='traffic-contact')return [stance==='object'?'direct':'back',lines[k][n%2],'刚才那边停了车，我往旁边让了一下。'];
 if(p.child&&!friendly(k))return ['back','我去找大人！','刚才吓了我一跳。我先去找老师。'];
 const rail=k==='driving'||k==='warning';
 if(k==='armed')return [stance==='object'?'direct':'back',lines.armed[n%2],'刚才我看到有人拿着枪。'];
 if(serious(k)){
  if(caller)return ['call',k==='shot'?'喂，警察吗？有人开枪！':'有人偷了储物箱里的东西！','刚才我报了警，希望大家都平安。'];
  if(stance==='object'&&k==='theft')return ['direct',lines.theft[n%2],'东西找回来了吗？'];
  if(profile(p).impulse<.36&&n%3===0)return ['direct','先看看情况，别挤过去。','出事时我在旁边看见了。'];
  return ['back',lines[k][n%2],'刚才的事把我吓坏了。'];
 }
 if(k==='missing')return [caller?'call':stance==='object'?'direct':'back',caller?'值班室吗？有件东西没登记！':lines.missing[n%3],'东西还回去了吗？'];
 if(friendly(k))return ['cheer',lines[k][n%lines[k].length],'刚刚的比赛真精彩！下回也叫上我吧。'];
 if(p.attendant&&rail)return ['direct',k==='warning'?'请离开驾驶台！':'站台后退，留出通道！','我在这边疏导乘客，你也先别靠近轨道。'];
 if(p.nurse||/护士|医师|医生/.test(p.job))return ['aid','有人受伤吗？','我在这里等一下，有人不舒服可以叫我。'];
 if(/老师|教师/.test(p.job))return ['direct','孩子们，跟紧我！','先把孩子带离这儿，再来问清楚。'];
 if(caller)return ['call',rail?'喂，站里吗？车出事了！':k==='seize'?'喂，这里有人抢东西！':k==='scuffle'?'喂，这边有人打架！':'这里有车被拦下了。','我看见了，刚才在打电话求助。'];
 return [stance==='object'?'direct':'back',lines[k][n%lines[k].length],rail?'刚才我在等车，差点挤到站台边。':'我看见两个人起了争执，先退到了旁边。']
}
export function incidentSignal(s){
 if(!s||s.route||s.escort>=0)return;
 const kind=s.tram?s.e.stage==='warning'?'warning':'driving':'intercept';
 return {key:'ride-'+s.e.number,kind,x:s.x,y:s.y,dir:s.dir,tram:s.tram,team:s.e.team,aid:s.e.aid}
}
// Sample a short escape on the pavement. Never direct people across the
// tracks, through a building or out through the ends of a platform.
function refuge(p,event,n,pose,canWalk){
 const side=Math.sign(p.x-event.x)||(n%2?1:-1);
 const length=p.platform?(pose==='back'?15:0):pose==='cheer'||pose==='direct'?0:pose==='call'||pose==='aid'?10:32+n%39;
 let x=p.x,y=p.y;
 const dy=p.platform?0:Math.sign(p.y-event.y)*.42;
 for(let d=2;d<=length;d+=2){
  const a=p.x+d*side,b=p.y+d*dy;
  if(p.platform&&(a<p.platform[0]||a>p.platform[1])||!canWalk(a,b))break;
  x=a;y=b
 }
 return {x,y}
}
export function observers(){
 const states=new Map(),calls=new Map();
 const key='ginkgoWitnessJournal';
 let journal={};
 try{journal=JSON.parse(localStorage.getItem(key))||{}}catch{}
 function remember(id,event,memory){
  const previous=journal[id];
  if(!serious(event.kind)||previous?.key===event.key)return;
  delete journal[id];
  journal[id]={key:event.key,memory,trust:Math.max(-10,(previous?.trust||0)-1)};
  const oldest=Object.keys(journal);
  if(oldest.length>160)delete journal[oldest[0]];
  try{localStorage.setItem(key,JSON.stringify(journal))}catch{}
 }
 function update(people,events,t,canWalk=()=>true,room='street'){
  const active=events.filter(e=>e&&!e.settled&&lines[e.kind]&&(!e.room||e.room===room));
  for(const [id,r] of states)if(t-r.seen>30000)states.delete(id);
  for(const [id,at] of calls)if(t-at>30000)calls.delete(id);
  // Select a caller near the scene before moving anyone. An actor at the
  // fringe may lose sight of a moving vehicle before they can lift a phone.
  const visible=[],chosen=new Map();
  for(const e of active){
   if(e.kind==='warning'||e.kind==='armed'||e.kind==='traffic-contact'||friendly(e.kind)||calls.has(e.key))continue;
   let best=Infinity;
   for(const p of people){
    if(p.id===e.target||p.child||p.nurse||p.attendant||/医生|医师|教师|老师|护士/.test(p.job))continue;
    const d=Math.hypot(p.x-e.x,p.y-e.y);
    if(d>=best||d>(e.tram?350:190))continue;
    if(!e.tram&&[.25,.5,.75].some(f=>!canWalk(p.x+(e.x-p.x)*f,p.y+(e.y-p.y)*f)))continue;
    chosen.set(e.key,p.id);best=d
   }
  }
  for(const p of people){
   const id=room+'/'+p.id;
   let r=states.get(id),closest=Infinity,event;
   for(const e of active){
    if(e.target===p.id)continue;
    const dx=Math.max(0,Math.abs(p.x-e.x)-(e.tram?184:0)),dy=p.y-e.y;
    const d=Math.hypot(dx,dy),range=e.tram?235:friendly(e.kind)?147:190;
    if(d>range||d>=closest)continue;
    // Wall/lake check for local altercations. A train itself is visible
    // along its full length even to someone at the far end of the platform.
    if(!e.tram&&[.25,.5,.75].some(f=>!canWalk(p.x+(e.x-p.x)*f,p.y-dy*f)))continue;
    closest=d;event=e
   }
   if(event){
    if(!r||r.key!==event.key||r.kind!==event.kind){
     const n=hash(p.id),k=event.kind;
     const caller=chosen.get(event.key)===p.id;
     const context={...p,affinity:(p.affinity||0)+(p.sharedMemory?0:journal[id]?.trust||0)};
    const [pose,line,memory]=describe(context,event,n,caller);
    remember(id,event,memory);
     if(pose==='call')calls.set(event.key,t);
     const start={...p,x:r?.x??p.x,y:r?.y??p.y};
     r={key:event.key,kind:k,pose,line,memory,first:t+80+n%370,
      from:start.x,base:start.y,x:start.x,y:start.y,goal:refuge(start,event,n,pose,canWalk),
      side:Math.sign(event.x-start.x)||1};
     states.set(id,r)
    }
    if(event.team&&p.attendant&&r.pose==='direct')r.line='跟着工作人员往出口走！';
    if(event.aid&&r.pose==='call'){
     r.pose='direct';r.line='急救车到了，让一下！';r.memory='救护人员已经到了，我们帮忙让了条路。'
    }
    r.seen=t;
    if(calls.has(event.key))calls.set(event.key,t)
   }
   if(!r){
    if(p.sharedMemory||journal[id]){p.greeting=p.sharedMemory||journal[id].memory;p.witness=true}
    continue;
   }
   const age=t-r.first,quiet=t-r.seen;
   if(age<0)continue;
   if(quiet>0&&r.kind==='warning'){
    r.memory='还好刚才及时收手了，大家可以安心等车了。'
   }
   if(quiet>0&&r.kind==='seize'&&events.some(e=>e?.settled&&e.key===r.key)){
    r.memory='东西还回去了，大家都松了口气。'
   }
   p.greeting=quiet>1000&&p.sharedMemory?p.sharedMemory:r.memory;p.witness=true;
   if(quiet>3500)continue;
   const move=ease(age/850),returning=ease((quiet-1000)/2200);
   const u=r.from+(r.goal.x-r.from)*move,v=r.base+(r.goal.y-r.base)*move;
   r.x=p.x=u+(p.x-u)*returning;r.y=p.y=v+(p.y-v)*returning;
   const moving=returning>0||move<1&&Math.abs(r.from-r.goal.x)>2;
   p.step=moving?3*Math.sin(t/68):0;
   p.dir=move<1&&moving?-r.side:r.side;
   p.gesture=quiet>100||age>7500?'':r.pose;p.wave=Math.sin(age/130);
   if(quiet<100&&age<6500){
    p.speech=r.line;p.priority=r.pose==='call'?4:p.attendant?3:r.pose==='aid'?2:1;
    visible.push(p)
   }else if(quiet>100&&quiet<1600&&r.kind==='warning'&&p.attendant){
    p.speech='没事了，按顺序上车。';p.priority=1;visible.push(p)
   }
  }
  return visible.sort((a,b)=>b.priority-a.priority)
 }
 return {update}
}
// Screen-space ink keeps text upright, including when the camera faces south.
export function speech(c,list,cam,x,y,w,h,d){
 const taken=[],said=[];
 if(!list.length)return said;
 c.save();c.setTransform(d,0,0,d,0,0);
 const a=cam.a,cs=Math.cos(a),sn=Math.sin(a),z=cam.scale;
 c.font='bold 14px "Noto Sans CJK SC",sans-serif';c.textAlign='center';
 for(const p of list){
  if(said.includes(p.speech))continue;
  const dx=p.x-x,dy=p.y-y,u=cam.sx+z*(cs*dx-sn*dy),v=cam.sy+z*cam.pitch*(sn*dx+cs*dy);
  const size=Math.ceil(c.measureText(p.speech).width)+20;
  if(u<8||u>w-8||v<40*z+38||v>h)continue;
  const left=Math.max(5,Math.min(w-size-5,u-size/2));
  let top=v-39*z-33;
  const anchor=top+33;
  if(left<cam.sx+90*z&&left+size>cam.sx-75*z&&top<cam.sy+8&&top+32>cam.sy-80*z)
   top=cam.sy-80*z-37;
  if(top<4)continue;
  if(taken.some(([l,t,s])=>left<l+s+10&&left+size+10>l&&Math.abs(t-top)<44))continue;
  taken.push([left,top,size]);said.push(p.speech);
  c.fillStyle=p.gesture==='call'?'#833b30':'#21483f';
  c.beginPath();c.roundRect(left,top,size,28,10);c.fill();
  if(anchor>top+36){
   c.beginPath();c.moveTo(u,top+27);c.lineTo(u,anchor);c.strokeStyle=c.fillStyle;c.lineWidth=1.4;c.stroke()
  }
  c.beginPath();c.moveTo(u-5,top+26);c.lineTo(u,top+34);c.lineTo(u+5,top+26);c.fill();
  c.fillStyle='#ffefca';c.fillText(p.speech,left+size/2,top+19);
  if(said.length>=(w<540?1:2))break
 }
 c.restore();return said
}
