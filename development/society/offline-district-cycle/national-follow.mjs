// Standalone browser helper. Screen geometry is projected solely from the
// checkpoint; missing samples never become interpolated resident positions.
export function mountFollow({$,clock,moment,activity,mode,seek,show,read=(...args)=>fetch(...args)}){
 const canvas=$('routeMap'),play=$('follow'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let person,day,minute,trace,controller,timer,playing=false;
 function stop(){
  clearTimeout(timer);
  controller?.abort();
  controller=null;playing=false;
  play.textContent='播放';play.setAttribute('aria-pressed','false');
 }
 function motion(m,action,how,posAvailable){
  const j=person.job;
  if(action==='shopping'){
   const duration=person.routes?.shopMinutes;
   if(!posAvailable)return '采购';
   if(duration==null)return '采购';
   if(m<person.shopAt+duration)return '步行去领取点';
   return m<person.shopAt+60-duration?'在领取点采购':'采购后步行回家';
  }
  if(!['outbound','returning'].includes(action))return activity[action]??'暂无活动记录';
  const trip=j?.bus?.[action==='outbound'?'outbound':'inbound'];
  let label=mode[how]??'';
  if(trip){
   if(how==='bus')label='乘车 · '+trip.seat+' 号座';
   if(how==='waiting')label=m*60000>=trip.arriveMs?'候岗':'候车';
   if(how==='walk')label=m*60000>=trip.alightMs?'出站步行':'步行进站';
  }
  return activity[action]+(label?' · '+label:'');
 }

 function paint(position,how){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  const scale=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  const c=canvas.getContext('2d');
  c.scale(scale,scale);
  c.fillStyle='#eff5f0';c.fillRect(0,0,w,h);
  c.fillStyle='#cddfd4';
  for(let x=10;x<w;x+=18)for(let y=9;y<h;y+=18)c.fillRect(x,y,1.4,1.4);
  const xy=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
  const r=person.routes??{},bus=person.worked&&person.job?.bus,lines=[];
  const add=(path,color,dash=[])=>{
   if(Array.isArray(path)&&path.length>1&&path.every(xy))lines.push({path,color,dash});
  };
  if(person.worked&&!bus)add(r.walk,'#527b91');
  if(person.buyer)add(r.shop,'#b26b20',[5,4]);
  if(bus){
   for(const leg of [bus.outbound,bus.inbound]){
    add(leg.access,'#527b91');add(leg.last,'#527b91');
   }
   // Join adjacent onboard observations only. A bus line between two
   // station coordinates alone would invent a route.
   let path=[];
   for(const [,travel,point] of trace?.points??[]){
    if(travel==='bus'&&xy(point))path.push(point);
    else if(path.length){add(path,'#196b59');path=[]}
   }
   add(path,'#196b59');
  }
  const pins=[['家',r.home,'#245c50'],['岗',person.worked&&r.work,'#345d82'],
   ['购',person.buyer&&r.shop?.at(-1),'#9c561a']];
  if(bus)for(const leg of [bus.outbound,bus.inbound]){
   pins.push(['站',leg.access?.at(-1),'#487267'],['站',leg.last?.[0],'#487267']);
  }
  const all=[position,...pins.map(p=>p[1]),...lines.flatMap(l=>l.path)].filter(xy);
  if(!all.length){
   c.textAlign='center';c.fillStyle='#435c54';c.font='14px sans-serif';
   c.fillText('此时段没有记录位置',w/2,h/2);return;
  }
  const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]);
  const x1=Math.min(...xs),x2=Math.max(...xs),y1=Math.min(...ys),y2=Math.max(...ys);
  const k=Math.min((w-55)/Math.max(.001,x2-x1),(h-52)/Math.max(.001,y2-y1));
  const point=([x,y])=>[w/2+(x-(x1+x2)/2)*k,h/2+(y-(y1+y2)/2)*k];
  c.lineJoin='round';c.lineCap='round';
  for(const {path,color,dash} of lines){
   c.beginPath();c.moveTo(...point(path[0]));for(const p of path.slice(1))c.lineTo(...point(p));
   c.lineWidth=6;c.strokeStyle='#fff';c.stroke();
   c.lineWidth=3;c.strokeStyle=color;c.setLineDash(dash);c.stroke();c.setLineDash([]);
  }
  function dot(x,y,r,color){
   c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  const labels=[];
  for(const [name,pos,color] of pins){
   if(!xy(pos))continue;
   const [x,y]=point(pos);
   if(labels.some(([a,b])=>Math.hypot(a-x,b-y)<23))continue;
   labels.push([x,y]);dot(x,y,11,'white');dot(x,y,9,color);
   c.textAlign='center';c.font='bold 12px sans-serif';c.fillStyle='#fff';c.fillText(name,x,y+4);
  }
  if(xy(position)){
   const [x,y]=point(position);
   c.beginPath();c.arc(x,y,14,0,Math.PI*2);c.strokeStyle='#d4522b';c.lineWidth=3;c.stroke();
   if(how==='bus'){
    c.fillStyle='#b23c20';c.fillRect(x-10,y-6,20,12);
    c.fillStyle='#fff';c.fillRect(x-7,y-4,14,5);
    dot(x-6,y+6,2,'#142522');dot(x+6,y+6,2,'#142522');
   }else if(!labels.some(([a,b])=>Math.hypot(x-a,y-b)<12)){
    dot(x,y,7,'white');dot(x,y,5,'#d4522b');
   }
  }
 }

 function frame(){
  if(!person)return;
  const [action,how,pos]=playing&&trace?trace.points[minute]:[person.activity,person.travelMode,person.position];
  const text=motion(minute,action,how,!!pos);
  $('homeClock').textContent=clock(minute);
  moment.value=minute;
  moment.setAttribute('aria-valuetext',clock(minute)+' '+text);
  $('followState').textContent='居民 '+person.slot+' · '+text;
  $('followPoint').textContent=pos?'坐标 '+pos.map(v=>v.toFixed(3)).join(' / ')+' km':'此刻暂无位置记录';
  canvas.setAttribute('aria-label',clock(minute)+' '+text+'，'+$('followPoint').textContent);
  paint(pos,how);
 }
 function tick(){
  if(!playing)return;
  if(minute===1439){stop();seek(minute);return}
  minute++;
  frame();
  timer=setTimeout(tick,reduced.matches?900:250);
 }
 function pause(){stop();seek(minute)}
 play.onclick=async()=>{
  if(playing){pause();return}
  const request=controller=new AbortController();
  playing=true;
  play.textContent='暂停';play.setAttribute('aria-pressed','true');
  $('familyMessage').textContent='';
  try{
   if(!trace){
    const url=new URL('trace',location.href);
    url.searchParams.set('slot',person.slot);
    const res=await read(url,{signal:request.signal,cache:'no-store',credentials:'omit'});
    if(!res.ok)throw Error();
    const data=await res.json();
    if(controller!==request)return;
    if(data.slot!==person.slot||data.day!==day||data.points.length!==1440)throw Error();
    trace=data;
   }
   if(minute===1439)minute=-1;
   // Other family members have only a point-in-time reading. Refresh them
   // on pause rather than presenting stale activities during playback.
   for(const span of $('members').querySelectorAll('span'))span.textContent='切换跟随';
   tick();
  }catch{
   if(controller!==request)return;
   stop();$('familyMessage').textContent='轨迹读取失败，请重新查询该居民。';
  }
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause()});
 new ResizeObserver(()=>{if(person&&!play.disabled)frame()}).observe(canvas);
 function set(p,x){
  stop();
  if(day!==x.day||p.slot!==person?.slot)trace=null;
  person=p;minute=x.minute;day=x.day;
  play.hidden=!x.canTrace;play.disabled=false;
  play.setAttribute('aria-label','播放或暂停居民 '+p.slot+' 的一天');
  const list=$('milestones');list.replaceChildren();
  const events=[];
  if(p.worked){
   const j=p.job;
   events.push(['出发',j.depart],['开班',j.start],['下班',j.end],['到家',j.arrive]);
   if(j.bus)for(const [key,prefix] of [['outbound','去'],['inbound','返']]){
    const leg=j.bus[key];
    for(const [label,field] of [['到站','queueMs'],['上车','boardMs'],['下车','alightMs']])
     events.push([prefix+'·'+label,Math.ceil(leg[field]/60000)]);
   }
  }
  if(p.buyer){
   events.push(['采购',p.shopAt]);
   if(p.routes?.shopMinutes!=null)events.push(['领取点',p.shopAt+p.routes.shopMinutes]);
   events.push(['买完回家',p.shopAt+60]);
  }
  for(const [label,m] of events.sort((a,b)=>a[1]-b[1])){
   if(!Number.isInteger(m)||m<0||m>=1440)continue;
   const b=show(list,'button',label+' '+clock(m));
   b.onclick=()=>{seek(m);moment.focus({preventScroll:true});$('followCard').scrollIntoView({block:'nearest'})};
  }
  frame();
 }
 return {set,stop,disable(){stop();play.disabled=true}};
}

export const followPanel=`<section id="followCard" aria-label="个人轨迹">
<div id="followState"></div><canvas id="routeMap" role="img"></canvas>
<div id="mapNotes"><span>模拟示意 · 橙圈为本人</span><span id="followPoint"></span></div>
<div id="milestones" aria-label="跳到活动时刻"></div></section>`;
